import type { PlicoEvent, ProjectConfig } from "@plico-ai/contracts";
import type { RunContext } from "../engine/index.js";
import { RuntimeDiagnosticError } from "../errors.js";

type Limits = ProjectConfig["limits"];

/** A step result journaled together with how long the step worked. */
interface TimedResult {
  $plicoWorkedMs: number;
  value?: unknown;
}

/** Working time per run tree, keyed by the tree's `observed` events, which every run in it shares. */
const workedMs = new WeakMap<readonly PlicoEvent[], number>();

/** True for the error a run budget stops with, which stops every run in the tree. */
export function isBudgetStop(error: unknown): boolean {
  return error instanceof RuntimeDiagnosticError && error.payload.phase === "budget";
}

/**
 * Adds up how long the tree's steps work, retries included. With `maxDurationMs` set, each step's
 * time is journaled with its result, so replay reads the same total. Time outside a step is left
 * out: approval waits, downtime, and the unfinished attempt a crash cut short.
 */
export function timedContext(
  ctx: RunContext,
  limits: Limits,
  observed: readonly PlicoEvent[],
): RunContext {
  return {
    runId: ctx.runId,
    get signal() {
      return ctx.signal;
    },
    wait: (name, options) => ctx.wait(name, options),
    async step<T>(...[name, fn, options]: Parameters<typeof ctx.step<T>>): Promise<T> {
      let startedAt: number | undefined;
      const recorded = await ctx.step<T | TimedResult>(
        name,
        async (attempt) => {
          startedAt ??= Date.now();
          const value = await fn(attempt);
          return limits?.maxDurationMs === undefined
            ? value
            : { $plicoWorkedMs: Date.now() - startedAt, value: value ?? null };
        },
        options,
      );
      // A step journaled before the limit was set has no time and counts as zero.
      if (!isTimed(recorded)) return recorded;
      workedMs.set(observed, (workedMs.get(observed) ?? 0) + recorded.$plicoWorkedMs);
      return recorded.value as T;
    },
  };
}

function isTimed(result: unknown): result is TimedResult {
  return typeof result === "object" && result !== null && "$plicoWorkedMs" in result;
}

/**
 * Throws a `budget` error when the tree has passed `limits`. It reads only recorded events and
 * recorded step times, so replay makes the same decision.
 */
export function checkBudget(limits: Limits, observed: readonly PlicoEvent[]): void {
  if (limits?.maxTokens !== undefined) {
    const tokens = tokensUsed(observed);
    if (tokens > limits.maxTokens)
      throw new RuntimeDiagnosticError({
        phase: "budget",
        message: `The run used ${tokens} tokens, over limits.maxTokens (${limits.maxTokens}).`,
      });
  }
  if (limits?.maxDurationMs !== undefined) {
    const elapsed = workedMs.get(observed) ?? 0;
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
