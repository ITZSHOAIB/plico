import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createOpenAICompatibleProvider,
  createSqliteEventStore,
  createSqliteThreadStore,
  type ModelChunk,
  type ModelRequest,
  runProject,
} from "../index.js";
import { compacted, compactionProject, done, fakeProvider } from "../testing/compaction.js";

const REPORT = "reports/q3.md";
const REPORT_TEXT = "Q3 revenue: 42 million";

/** Earlier turns: the report's path, run ID and tool-call ID, then long filler that forces a summary. */
function history(runId: string) {
  return [
    { role: "user" as const, content: "Write the Q3 report." },
    {
      role: "assistant" as const,
      content: `Saved the report to ${REPORT} in run ${runId} (tool call call_w1).`,
    },
    ...Array.from({ length: 6 }, (_, index) => ({
      role: index % 2 === 0 ? ("user" as const) : ("assistant" as const),
      content: `filler ${index} ${"z".repeat(4000)}`,
    })),
    { role: "user" as const, content: "Thanks." },
    { role: "assistant" as const, content: "Anything else?" },
  ];
}

/** A thread whose first run wrote the report, so the workspace still holds the original. */
async function threadWithReport() {
  const root = await compactionProject(
    'model: { provider: "openai", name: "unlisted-model", contextWindow: 6000 }',
  );
  const databasePath = join(root, "state.sqlite");
  const eventStore = createSqliteEventStore({ databasePath });
  const thread = await createSqliteThreadStore({ databasePath }).createThread();
  const writer = fakeProvider((request): ModelChunk[] =>
    request.messages.some((message) => message.role === "tool")
      ? done()
      : [
          {
            type: "tool.call",
            call: {
              id: "call_w1",
              name: "write_file",
              arguments: { path: REPORT, content: REPORT_TEXT },
            },
          },
          { type: "finish", usage: { inputTokens: 1, outputTokens: 1 } },
        ],
  );
  const first = await runProject(root, {
    message: "Write the Q3 report.",
    provider: writer,
    eventStore,
    threadId: thread.id,
  });
  expect(first.status).toBe("completed");
  return { root, eventStore, threadId: thread.id, firstRunId: first.runId };
}

/** Reads back the first artifact path the conversation mentions, then answers with the result. */
const reader = (request: ModelRequest): ModelChunk[] => {
  const tool = request.messages.find((message) => message.role === "tool");
  if (tool) return [{ type: "text", text: tool.content }, ...done().slice(1)];
  const path = request.messages
    .map((message) => /reports\/\S+\.md/.exec(message.content)?.[0])
    .find(Boolean);
  return [
    { type: "tool.call", call: { id: "call_r1", name: "read_file", arguments: { path } } },
    { type: "finish", usage: { inputTokens: 1, outputTokens: 1 } },
  ];
};

describe("summary recovery", () => {
  it("asks the summarizer to keep paths and IDs, and read_file gets the content back", async () => {
    const { root, eventStore, threadId, firstRunId } = await threadWithReport();
    // The fake summarizer keeps only the references it finds; the filler is dropped.
    const provider = fakeProvider(reader, (request) => {
      const prompt = request.messages[1]?.content ?? "";
      const kept = [REPORT, firstRunId, "call_w1"].filter((ref) => prompt.includes(ref));
      return [
        { type: "text", text: `References: ${kept.join(", ")}` },
        { type: "finish", usage: { inputTokens: 10, outputTokens: 5 } },
      ];
    });

    const run = await runProject(root, {
      message: "What did the report say?",
      provider,
      eventStore,
      threadId,
      history: history(firstRunId),
    });

    expect(run.status).toBe("completed");
    const instructions = provider.summaries[0]?.messages[0]?.content ?? "";
    expect(instructions).toMatch(/artifact paths, run IDs and tool-call IDs exactly/);
    expect(compacted(run.events).at(-1)).toMatchObject({
      kind: "summary",
      summary: expect.stringContaining(`${REPORT}, ${firstRunId}, call_w1`),
    });
    // The summary replaced the message that named the report, and the agent still found it.
    const sent = provider.requests[0]?.messages.map((message) => message.content) ?? [];
    expect(sent.some((content) => content.startsWith("Saved the report"))).toBe(false);
    expect(run.output).toContain(REPORT_TEXT);
  });

  it.skipIf(
    process.env.PLICO_LIVE_PROVIDER_TEST !== "1" ||
      !process.env.OPENAI_API_KEY ||
      !process.env.PLICO_LIVE_MODEL,
  )("keeps paths and IDs in a live model's summary", { timeout: 120_000 }, async () => {
    const { root, eventStore, threadId, firstRunId } = await threadWithReport();
    const live = createOpenAICompatibleProvider({ model: process.env.PLICO_LIVE_MODEL ?? "" });
    const provider = fakeProvider(reader, () => []);
    provider.stream = async function* (request, options) {
      if (request.messages[0]?.content.startsWith("You compress conversations"))
        yield* live.stream(request, options);
      else yield* reader(request);
    };

    const run = await runProject(root, {
      message: "What did the report say?",
      provider,
      eventStore,
      threadId,
      history: history(firstRunId),
    });

    const summary = compacted(run.events).at(-1)?.summary ?? "";
    expect(summary).toContain(REPORT);
    expect(summary).toContain(firstRunId);
    expect(summary).toContain("call_w1");
    expect(run.output).toContain(REPORT_TEXT);
  });
});
