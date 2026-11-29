import type { ProjectConfig } from "@plico-ai/contracts";
import { RunCancelled, type RunContext } from "../engine/index.js";
import { RuntimeDiagnosticError } from "../errors.js";
import { modelFromRef } from "../evals/judge/models.js";
import type { ModelProvider, ModelRequest, RunProjectOptions } from "../types/index.js";

/** The model that writes summaries and the provider that serves it. */
export interface Summarizer {
  provider: ModelProvider;
  model: ProjectConfig["model"];
}

export interface Summary {
  summary: string;
  usage: { inputTokens: number; outputTokens: number };
}

const INSTRUCTIONS = [
  "You compress conversations so an assistant can continue them with less context.",
  "Summarize the conversation you are given. Keep every fact, decision, name, number, file path,",
  "open question and commitment the assistant will need. Merge any earlier summary into yours.",
  "Write plain notes, not a reply to anyone.",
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
  return served ? { provider: served, model: configured } : { provider, model };
}

/** Writes a summary as durable step `compaction:<n>`, so replay reuses it. */
export async function summarize(
  ctx: RunContext,
  summarizer: Summarizer,
  index: number,
  previous: string | undefined,
  messages: ModelRequest["messages"],
): Promise<Summary> {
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
