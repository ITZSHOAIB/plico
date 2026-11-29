import type { ModelRequest } from "../types/index.js";

/** Characters per token, the usual rule of thumb for English text and JSON. */
const CHARS_PER_TOKEN = 4;

/** A rough token count of a request: its messages, tool calls and tool schemas, by length. */
export function estimateTokens(
  messages: ModelRequest["messages"],
  tools: ModelRequest["tools"] = [],
): number {
  let chars = 0;
  for (const message of messages) {
    // A tool that returns nothing leaves `content` undefined.
    chars += message.content?.length ?? 0;
    if (message.toolCalls) chars += JSON.stringify(message.toolCalls).length;
  }
  chars += JSON.stringify(tools).length;
  return Math.ceil(chars / CHARS_PER_TOKEN);
}
