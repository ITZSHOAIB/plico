/** The two files of the agent on the page. They run as shown: see /docs/refund-agent */
const tool = (approval: string) => `import { defineTool } from "@plico-ai/sdk";

export default defineTool({
  name: "issue_refund",
  description: "Refund an order.",
  inputSchema: {
    type: "object",
    properties: { orderId: { type: "string" } },
    required: ["orderId"],
  },
  capabilities: ["payments:write"],
  approval: ${approval},
  handler: async ({ orderId }) => ({ orderId, status: "refunded" }),
});`;

export const SOURCES = {
  agent: `# Refund Agent

You help support staff with refund requests.

- Refund an order with \`issue_refund\` when they ask.`,
  asks: tool('{ required: true, reason: "Refunds cannot be undone." }'),
  acts: tool("{ required: false }"),
};

/** Where a line of a file is, by what it says */
export const lineOf = (file: keyof typeof SOURCES, text: string) =>
  SOURCES[file].split("\n").findIndex((line) => line.includes(text));
