import { useEffect, useState } from "react";
import { fetchEvents } from "../api";
import type { PlicoEvent, ThreadMessage } from "../types";

/**
 * The events of every run in a thread, for its token total and compactions. It reads each run's
 * events again when the set of runs changes or a reply finishes, so both follow the conversation.
 */
export function useThreadEvents(
  threadId: string | undefined,
  messages: readonly ThreadMessage[],
  running: boolean,
): PlicoEvent[] | null {
  const [events, setEvents] = useState<PlicoEvent[] | null>(null);
  const runIds = [...new Set(messages.map((message) => message.runId).filter(Boolean))].join(",");

  useEffect(() => {
    let current = true;
    if (!threadId || !runIds || running) {
      if (!runIds) setEvents(null);
      return;
    }
    Promise.all(runIds.split(",").map((runId) => fetchEvents(runId))).then(
      (lists) => {
        if (current) setEvents(lists.flat());
      },
      () => {
        if (current) setEvents(null);
      },
    );
    return () => {
      current = false;
    };
  }, [threadId, runIds, running]);

  return events;
}
