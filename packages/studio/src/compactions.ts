import type { PlicoEvent } from "./types";

/** A summary that stands in for the first `threadMessages` messages of a thread. */
export interface ThreadCompaction {
  threadMessages: number;
  summary: string;
}

/**
 * Every place a summary replaced the thread's earlier messages, in thread order. Where runs
 * summarized up to the same message, the latest summary wins.
 */
export function threadCompactions(events: readonly PlicoEvent[]): ThreadCompaction[] {
  const byPosition = new Map<number, string>();
  for (const event of events)
    if (
      event.type === "context.compacted" &&
      event.payload.kind === "summary" &&
      event.payload.threadMessages &&
      event.payload.summary
    )
      byPosition.set(event.payload.threadMessages, event.payload.summary);
  return [...byPosition]
    .sort(([a], [b]) => a - b)
    .map(([threadMessages, summary]) => ({ threadMessages, summary }));
}
