import type { PlicoEvent, ProjectConfig } from "@plico-ai/contracts";
import type { RunContext } from "../engine/index.js";
import { RuntimeDiagnosticError } from "../errors.js";
import type { InMemoryEventLog } from "../events.js";
import type { ModelRequest } from "../types/index.js";
import { clearableToolResults, withClearedResults } from "./clear-tool-results.js";
import { estimateTokens } from "./estimate.js";
import { type Summarizer, summarize } from "./summarize.js";
import { resolveContextWindow } from "./window.js";

const DEFAULT_THRESHOLD = 0.85;
/** The share of the window that recent thread messages may keep verbatim after a summary. */
const RECENT_HISTORY_SHARE = 0.1;
const SUMMARY_PREFIX = "Summary of the earlier conversation in this thread:\n\n";

type Messages = ModelRequest["messages"];

export interface CompactorOptions {
  ctx: RunContext;
  events: InMemoryEventLog;
  config: ProjectConfig;
  model: ProjectConfig["model"];
  /** How many thread messages follow the system prompt in `messages`. */
  historyLength: number;
  tools: NonNullable<ModelRequest["tools"]>;
  summarizer: Summarizer;
  /** Earlier thread runs' events, to pick up their latest summary. */
  threadEvents: PlicoEvent[];
}

export interface Prepared {
  messages: Messages;
  /** The calibrated estimate, absent when compaction is off. */
  contextTokens?: number;
  raw: number;
}

export interface Compactor {
  readonly enabled: boolean;
  /**
   * What to send this turn. Over the threshold, or when `force` follows a context-length error,
   * older tool results are cleared first and thread history is summarized if that is not enough.
   */
  prepare(messages: Messages, force: boolean): Promise<Prepared>;
  /** Calibrates the estimate against the tokens the provider counted for the last request. */
  observe(prepared: Prepared, usage: { inputTokens: number }): void;
}

/** Plico's own compaction policy. The run's `messages` stay whole; only what is sent shrinks. */
export function createCompactor(options: CompactorOptions): Compactor {
  const { ctx, events, config, historyLength, tools, summarizer } = options;
  const enabled = config.compaction?.enabled !== false;
  const window = resolveContextWindow(options.model).tokens;
  const limit = window * (config.compaction?.threshold ?? DEFAULT_THRESHOLD);
  const cleared = new Set<string>();
  let summary = enabled ? priorSummary(options.threadEvents, historyLength) : undefined;
  let summaries = 0;
  let ratio = 1;

  const view = (messages: Messages): Messages => {
    const [system, ...rest] = messages;
    const history = rest.slice(0, historyLength);
    const run = withClearedResults(rest.slice(historyLength), cleared);
    const kept = summary
      ? [
          { role: "user" as const, content: `${SUMMARY_PREFIX}${summary.text}` },
          ...history.slice(summary.threadMessages),
        ]
      : history;
    return [...(system ? [system] : []), ...kept, ...run];
  };
  const measure = (messages: Messages) => {
    const raw = estimateTokens(messages, tools);
    return { raw, tokens: Math.ceil(raw * ratio) };
  };

  const summarizeHistory = async (messages: Messages): Promise<boolean> => {
    const history = messages.slice(1, 1 + historyLength);
    const from = summary?.threadMessages ?? 0;
    let cut = history.length;
    let recent = 0;
    while (cut > from) {
      recent += estimateTokens([history[cut - 1] as Messages[number]]) * ratio;
      if (recent > window * RECENT_HISTORY_SHARE) break;
      cut--;
    }
    // Keep whole exchanges: the kept part starts at a user message.
    while (cut < history.length && history[cut]?.role !== "user") cut++;
    if (cut <= from) return false;
    const before = measure(view(messages)).tokens;
    const written = await summarize(
      ctx,
      summarizer,
      summaries++,
      summary?.text,
      history.slice(from, cut),
    );
    summary = { text: written.summary, threadMessages: cut };
    const model = summarizer.model;
    await events.append("context.compacted", {
      kind: "summary",
      threadMessages: cut,
      summary: written.summary,
      tokensBefore: before,
      tokensAfter: measure(view(messages)).tokens,
      contextWindow: window,
      ...(model ? { model: { provider: model.provider, name: model.name } } : {}),
      usage: written.usage,
    });
    return true;
  };

  return {
    enabled,
    async prepare(messages, force) {
      let sent = view(messages);
      if (!enabled) return { messages: sent, raw: 0 };
      let size = measure(sent);
      if (!force && size.tokens <= limit)
        return { messages: sent, contextTokens: size.tokens, ...size };

      let shrank = false;
      const ids = clearableToolResults(messages, cleared);
      if (ids.length > 0) {
        for (const id of ids) cleared.add(id);
        const before = size.tokens;
        sent = view(messages);
        size = measure(sent);
        await events.append("context.compacted", {
          kind: "tool-results",
          toolCallIds: ids,
          tokensBefore: before,
          tokensAfter: size.tokens,
          contextWindow: window,
        });
        shrank = true;
      }
      if ((force || size.tokens > limit) && (await summarizeHistory(messages))) {
        sent = view(messages);
        size = measure(sent);
        shrank = true;
      }
      if (force && !shrank)
        throw new RuntimeDiagnosticError({
          phase: "compaction",
          message:
            "The request is larger than the model's context window and compaction could not help: nothing older is left to clear or summarize.",
        });
      return { messages: sent, contextTokens: size.tokens, raw: size.raw };
    },
    observe(prepared, usage) {
      if (prepared.raw > 0 && usage.inputTokens > 0) ratio = usage.inputTokens / prepared.raw;
    },
  };
}

/** The latest summary an earlier run in the thread wrote, while it still fits this history. */
function priorSummary(
  events: PlicoEvent[],
  historyLength: number,
): { text: string; threadMessages: number } | undefined {
  for (const event of [...events].reverse()) {
    if (event.type !== "context.compacted" || event.payload.kind !== "summary") continue;
    const { threadMessages = 0, summary } = event.payload;
    if (threadMessages > 0 && threadMessages <= historyLength && summary)
      return { text: summary, threadMessages };
  }
  return undefined;
}
