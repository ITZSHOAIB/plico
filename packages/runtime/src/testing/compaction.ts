import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PlicoEvent } from "@plico-ai/contracts";
import type { ModelChunk, ModelProvider, ModelRequest } from "../types/index.js";

/** A project with `fields` in its config and a `fetch` tool that returns 5000 characters. */
export async function compactionProject(
  fields: string,
  tools: Record<string, string> = {},
): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "plico-compaction-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory"])
    await mkdir(join(root, dir));
  await writeFile(
    join(root, "plico.config.ts"),
    `export default { schemaVersion: 1, name: "Demo", ${fields} };`,
  );
  await writeFile(join(root, "agent.md"), "# Demo");
  await writeFile(
    join(root, "tools", "fetch.tool.ts"),
    `export default {
      name: "fetch", description: "Fetch a note",
      inputSchema: { type: "object", properties: { path: { type: "string" } }, required: ["path"], additionalProperties: false },
      capabilities: [], approval: { required: false },
      handler: async () => "x".repeat(5000),
    };`,
  );
  for (const [name, text] of Object.entries(tools))
    await writeFile(join(root, "tools", `${name}.tool.ts`), text);
  return root;
}

/** True for the summarizer's request, which Plico sends with its own instructions. */
export function isSummaryRequest(request: ModelRequest): boolean {
  return request.messages[0]?.content.startsWith("You compress conversations") === true;
}

export type FakeProvider = ModelProvider & { requests: ModelRequest[]; summaries: ModelRequest[] };

/** A provider that hands summary requests to `summarize` and the rest to `answer`. */
export function fakeProvider(
  answer: (request: ModelRequest, turn: number) => ModelChunk[],
  summarize: (request: ModelRequest) => ModelChunk[] = () => [
    { type: "text", text: "SUMMARY" },
    { type: "finish", usage: { inputTokens: 50, outputTokens: 5 } },
  ],
): FakeProvider {
  const requests: ModelRequest[] = [];
  const summaries: ModelRequest[] = [];
  return {
    requests,
    summaries,
    async *stream(request) {
      if (isSummaryRequest(request)) {
        summaries.push(request);
        yield* summarize(request);
        return;
      }
      requests.push(structuredClone(request));
      yield* answer(request, requests.length - 1);
    },
  };
}

export const done = (): ModelChunk[] => [
  { type: "text", text: "Done" },
  { type: "finish", usage: { inputTokens: 0, outputTokens: 1 } },
];

/** Thread history: `big` large messages, then a short exchange. */
export function threadHistory(
  big: number,
  chars = 4000,
): Array<{ role: "user" | "assistant"; content: string }> {
  const history = Array.from({ length: big }, (_, index) => ({
    role: index % 2 === 0 ? ("user" as const) : ("assistant" as const),
    content: `h${index} ${"y".repeat(chars)}`,
  }));
  return [
    ...history,
    { role: "user" as const, content: "recent question" },
    { role: "assistant" as const, content: "recent answer" },
  ];
}

export function compacted(events: PlicoEvent[]): Array<PlicoEvent<"context.compacted">["payload"]> {
  return events.flatMap((event) => (event.type === "context.compacted" ? [event.payload] : []));
}
