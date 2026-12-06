import type { PlicoEvent, ProjectConfig } from "@plico-ai/contracts";
import { RuntimeDiagnosticError } from "../errors.js";

/** True for the error a run budget stops with, which stops every run in the tree. */
export function isBudgetStop(error: unknown): boolean {
  return error instanceof RuntimeDiagnosticError && error.payload.phase === "budget";
}

/**
 * Throws a `budget` error when the tree has passed `limits`. It reads only events the tree reached,
 * timestamps included, so replay makes the same decision. Time runs from the root's first event to
 * the latest one, less each wait from `run.waiting` to its `approval.decided`.
 */
export function checkBudget(
  limits: ProjectConfig["limits"],
  rootRunId: string,
  observed: readonly PlicoEvent[],
): void {
  if (limits?.maxTokens !== undefined) {
    const tokens = tokensUsed(observed);
    if (tokens > limits.maxTokens)
      throw new RuntimeDiagnosticError({
        phase: "budget",
        message: `The run used ${tokens} tokens, over limits.maxTokens (${limits.maxTokens}).`,
      });
  }
  if (limits?.maxDurationMs !== undefined) {
    const elapsed = workingMs(rootRunId, observed);
    if (elapsed > limits.maxDurationMs)
      throw new RuntimeDiagnosticError({
        phase: "budget",
        message: `The run worked for ${elapsed} ms, over limits.maxDurationMs (${limits.maxDurationMs}).`,
      });
  }
}

/** Model turns and summaries in every run of the tree. A child's total in `agent.returned` is not added again. */
function tokensUsed(events: readonly PlicoEvent[]): number {
  let total = 0;
  for (const event of events)
    if (event.type === "model.response" || event.type === "context.compacted")
      total += (event.payload.usage?.inputTokens ?? 0) + (event.payload.usage?.outputTokens ?? 0);
  return total;
}

function workingMs(rootRunId: string, events: readonly PlicoEvent[]): number {
  // Children relay their waits and decisions to the root, so its stream has every wait once.
  const root = events.filter((event) => event.runId === rootRunId);
  const first = root[0];
  const last = events.at(-1);
  if (!first || !last) return 0;
  let waited = 0;
  let waitStart: number | undefined;
  for (const event of root) {
    if (event.type === "run.waiting") waitStart ??= Date.parse(event.timestamp);
    else if (event.type === "approval.decided" && waitStart !== undefined) {
      waited += Date.parse(event.timestamp) - waitStart;
      waitStart = undefined;
    }
  }
  return Date.parse(last.timestamp) - Date.parse(first.timestamp) - waited;
}
