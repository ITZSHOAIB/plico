import type { ProjectConfig } from "@plico-ai/contracts";
import type { RunContext } from "../engine/index.js";
import { RuntimeDiagnosticError } from "../errors.js";
import type { InMemoryEventLog } from "../events.js";
import { requestModel } from "../run/model-step.js";
import type { ModelProvider, ModelRequest, ModelResponse } from "../types/index.js";
import type { Compactor } from "./compactor.js";

/**
 * One model turn through the compactor. A context-length error forces compaction and retries
 * once; a second one fails the run in the `compaction` phase.
 */
export async function requestCompacted(
  ctx: RunContext,
  provider: ModelProvider,
  compactor: Compactor,
  request: Omit<ModelRequest, "messages">,
  messages: ModelRequest["messages"],
  events: InMemoryEventLog,
  turn: number,
  model: ProjectConfig["model"],
): Promise<ModelResponse & { attemptId: string }> {
  let prepared = await compactor.prepare(messages, false);
  const send = (allowOverflow: boolean) =>
    requestModel(
      ctx,
      provider,
      { ...request, messages: prepared.messages },
      events,
      turn,
      model,
      prepared.contextTokens,
      allowOverflow,
    );
  let response = await send(compactor.enabled);
  if ("overflow" in response) {
    await events.append("run.warning", {
      phase: "compaction",
      message: `The model rejected the request as too long, so Plico compacted and retried: ${response.overflow}`,
    });
    prepared = await compactor.prepare(messages, true);
    response = await send(true);
  }
  if ("overflow" in response)
    throw new RuntimeDiagnosticError({
      phase: "compaction",
      message: `The request is still larger than the model's context window after compaction, and compaction could not help: ${response.overflow}`,
    });
  compactor.observe(prepared, response.usage);
  return response;
}
