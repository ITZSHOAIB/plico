import type { ModelRequest } from "../types/index.js";

/** The most recent tool results stay verbatim. */
const KEEP_RECENT_RESULTS = 3;
/** Results shorter than this, about 1k tokens, cost too little to clear. */
const MIN_CLEARED_CHARS = 4000;

type Message = ModelRequest["messages"][number];

/** Tool calls whose results are old and large enough to clear, oldest first. */
export function clearableToolResults(messages: Message[], cleared: ReadonlySet<string>): string[] {
  const results = messages.filter((message) => message.role === "tool");
  return results
    .slice(0, Math.max(0, results.length - KEEP_RECENT_RESULTS))
    .filter(
      (message) =>
        message.toolCallId !== undefined &&
        !cleared.has(message.toolCallId) &&
        (message.content?.length ?? 0) > MIN_CLEARED_CHARS,
    )
    .map((message) => message.toolCallId as string);
}

/** The messages with each cleared result replaced by a placeholder that names where it came from. */
export function withClearedResults(messages: Message[], cleared: ReadonlySet<string>): Message[] {
  if (cleared.size === 0) return messages;
  const paths = new Map<string, string>();
  for (const message of messages)
    for (const call of message.toolCalls ?? []) {
      const path = (call.arguments as { path?: unknown } | null)?.path;
      if (call.id !== undefined && typeof path === "string") paths.set(call.id, path);
    }
  return messages.map((message) => {
    const id = message.toolCallId;
    if (message.role !== "tool" || id === undefined || !cleared.has(id)) return message;
    const path = paths.get(id);
    return {
      ...message,
      content: `[cleared: ${message.toolName ?? "tool"} ${id}${path === undefined ? "" : ` → ${path}`}]`,
    };
  });
}
