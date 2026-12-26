import type { ProjectConfig } from "@plico-ai/contracts";
import { RunCancelled, type RunContext } from "../engine/index.js";
import { ModelProviderError, RuntimeDiagnosticError } from "../errors.js";
import { modelFromRef } from "../evals/judge/models.js";
import type { ModelOverflow } from "../run/model-step.js";
import type { ModelProvider, ModelRequest, RunProjectOptions } from "../types/index.js";
import { resolveContextWindow } from "./window.js";

/** The model that writes summaries, the provider that serves it, and its context window. */
export interface Summarizer {
  provider: ModelProvider;
  model: ProjectConfig["model"];
  window: number;
  /** The `compaction.model` the host could not serve, so the agent's model stands in. */
  fallback?: string;
}

export interface Summary {
  summary: string;
  usage: { inputTokens: number; outputTokens: number };
}

const INSTRUCTIONS = [
  "You compress conversations so an assistant can continue them with less context.",
  "Summarize the conversation you are given. Keep every fact, decision, name, number, file path,",
  "open question and commitment the assistant will need. Copy artifact paths, run IDs and",
  "tool-call IDs exactly, so the assistant can read the original content back from its workspace.",
  "Merge any earlier summary into yours. Write plain notes, not a reply to anyone.",
].join(" ");

/** `compaction.model` when the host can serve it, else the agent's own model and provider. */
export function resolveSummarizer(
  config: ProjectConfig,
  model: ProjectConfig["model"],
  provider: ModelProvider,
  providerForModel: RunProjectOptions["providerForModel"],
): Summarizer {
  const ref = config.compaction?.model;
  const configured = ref === undefined ? undefined : modelFromRef(ref, model);
  const served = configured && providerForModel?.(configured);
  if (served) {
    // `modelFromRef` keeps the agent's endpoint settings, but its window describes another model.
    const same = configured.provider === model?.provider && configured.name === model?.name;
    const { contextWindow: _agentWindow, ...own } = configured;
    const window = resolveContextWindow(same ? configured : own).tokens;
    return { provider: served, model: configured, window };
  }
  return {
    provider,
    model,
    window: resolveContextWindow(model).tokens,
    ...(ref === undefined ? {} : { fallback: ref }),
  };
}

/**
 * Writes a summary as durable step `compaction:<n>`, so replay reuses it. A request too long for
 * the summarizer comes back as a `ModelOverflow`, recorded like any result.
 */
export async function summarize(
  ctx: RunContext,
  summarizer: Summarizer,
  index: number,
  previous: string | undefined,
  messages: ModelRequest["messages"],
): Promise<Summary | ModelOverflow> {
  const transcript = messages.map((message) => `${message.role}: ${message.content}`).join("\n\n");
  const request: ModelRequest = {
    messages: [
      { role: "system", content: INSTRUCTIONS },
      {
        role: "user",
        content: `${previous === undefined ? "" : `Earlier summary:\n${previous}\n\n`}Conversation:\n${transcript}`,
      },
    ],
    maxSteps: 1,
    tools: [],
  };
  return ctx.step(`compaction:${index}`, async ({ signal }) => {
    let summary = "";
    let usage: Summary["usage"] | undefined;
    try {
      for await (const chunk of summarizer.provider.stream(request, { signal })) {
        if (chunk.type === "text") summary += chunk.text;
        else if (chunk.type === "finish") usage = chunk.usage;
      }
    } catch (error) {
      if (signal.aborted) throw new RunCancelled();
      if (error instanceof ModelProviderError && error.kind === "context_length")
        return { overflow: error.message };
      throw new RuntimeDiagnosticError({
        phase: "compaction",
        message: `Could not summarize the thread: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
    if (signal.aborted) throw new RunCancelled();
    if (!summary.trim())
      throw new RuntimeDiagnosticError({
        phase: "compaction",
        message: "Could not summarize the thread: the summary was empty.",
      });
    return { summary: summary.trim(), usage: usage ?? { inputTokens: 0, outputTokens: 0 } };
  });
}
