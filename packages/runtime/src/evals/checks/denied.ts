import type { EvalCheck } from "./types.js";

/** Reads the recorded decisions, because a run can also end as `failed` without a denial. */
export const deniedCheck: EvalCheck = (expect, run) => {
  const deniedRequests = new Set(
    run.events.flatMap((event) =>
      event.type === "approval.decided" && !event.payload.approved ? [event.payload.requestId] : [],
    ),
  );
  const denied = new Set(
    run.events.flatMap((event) =>
      event.type === "approval.requested" && deniedRequests.has(event.payload.requestId)
        ? [event.payload.toolName]
        : [],
    ),
  );
  return (expect.denied ?? [])
    .filter((name) => !denied.has(name))
    .map((name) => ({ fail: `Tool "${name}" was not denied by an approval decision.` }));
};
