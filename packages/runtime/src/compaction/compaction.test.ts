import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  createSqliteEventStore,
  createSqliteThreadStore,
  type RunProjectOptions,
  runProject,
  runUsage,
} from "../index.js";
import {
  compacted,
  compactionProject,
  done,
  fakeProvider,
  threadHistory,
} from "../testing/compaction.js";

const toolLoop = () =>
  fakeProvider((_request, turn) =>
    turn < 5
      ? [
          {
            type: "tool.call",
            call: { id: `c${turn}`, name: "fetch", arguments: { path: `notes/${turn}.md` } },
          },
          { type: "finish", usage: { inputTokens: 0, outputTokens: 1 } },
        ]
      : done(),
  );
const smallWindow = (window: number, extra = "") =>
  `model: { provider: "openai", name: "unlisted-model", contextWindow: ${window} }${extra}`;

describe("context compaction", () => {
  it("clears older large tool results once the request nears the window", async () => {
    const root = await compactionProject(smallWindow(4000));
    const provider = toolLoop();

    const run = await runProject(root, { message: "Read the notes", provider });

    expect(run.status).toBe("completed");
    expect(compacted(run.events)).toMatchObject([
      { kind: "tool-results", toolCallIds: ["c0"], contextWindow: 4000 },
      { kind: "tool-results", toolCallIds: ["c1"], contextWindow: 4000 },
    ]);
    const results = provider.requests
      .at(-1)
      ?.messages.filter((message) => message.role === "tool")
      .map((message) => message.content);
    expect(results?.slice(0, 2)).toEqual([
      "[cleared: fetch c0 → notes/0.md]",
      "[cleared: fetch c1 → notes/1.md]",
    ]);
    expect(results?.slice(2).every((content) => content.length === 5002)).toBe(true);
    // The log keeps every original result.
    const logged = run.events.filter((event) => event.type === "tool.result");
    expect(logged.every((event) => (event.payload.result as string).length === 5000)).toBe(true);
    const requests = run.events.filter((event) => event.type === "model.request");
    expect(requests.every((event) => typeof event.payload.contextTokens === "number")).toBe(true);
  });

  it("summarizes older thread history and keeps the recent exchange verbatim", async () => {
    const root = await compactionProject(smallWindow(6000));
    const provider = fakeProvider(() => done());

    const run = await runProject(root, { message: "now", provider, history: threadHistory(6) });

    expect(run.status).toBe("completed");
    // History over the summarizer's share of its window is summarized in parts.
    expect(compacted(run.events).at(-1)).toMatchObject({
      kind: "summary",
      threadMessages: 6,
      summary: "SUMMARY",
      contextWindow: 6000,
      model: { provider: "openai", name: "unlisted-model" },
      usage: { inputTokens: 50, outputTokens: 5 },
    });
    const prompts = provider.summaries.map((request) => request.messages[1]?.content ?? "");
    expect(prompts.at(-1)).toContain("h5 ");
    expect(prompts.some((prompt) => prompt.includes("recent question"))).toBe(false);
    expect(provider.requests[0]?.messages.map((message) => message.content.slice(0, 20))).toEqual([
      "# Demo",
      "Summary of the earli",
      "recent question",
      "recent answer",
      "now",
    ]);
    // The summarizer's own request is not logged as a model turn, but its usage counts.
    expect(run.events.filter((event) => event.type === "model.request")).toHaveLength(1);
    const parts = provider.summaries.length;
    expect(runUsage(run.events)).toEqual({ inputTokens: 50 * parts, outputTokens: 5 * parts + 1 });
  });

  it("starts a thread run from the latest summary an earlier run wrote", async () => {
    const provider = fakeProvider(() => done());

    const run = await runAfterSummary("", 6, {
      message: "now",
      provider,
      history: threadHistory(6),
    });

    expect(run.status).toBe("completed");
    expect(provider.summaries).toEqual([]);
    expect(provider.requests[0]?.messages.map((message) => message.content)).toEqual([
      "# Demo",
      "Summary of the earlier conversation in this thread:\n\nEARLIER",
      "recent question",
      "recent answer",
      "now",
    ]);
  });

  it("builds a new summary on top of the earlier one", async () => {
    const provider = fakeProvider(() => done());

    const run = await runAfterSummary(smallWindow(6000), 2, {
      message: "now",
      provider,
      history: threadHistory(8),
    });

    expect(run.status).toBe("completed");
    const prompt = provider.summaries[0]?.messages[1]?.content;
    expect(prompt).toContain("Earlier summary:\nEARLIER");
    expect(prompt).toContain("h2 ");
    expect(prompt).not.toContain("h1 ");
    expect(compacted(run.events).at(-1)).toMatchObject({ kind: "summary", threadMessages: 8 });
  });

  it("leaves requests untouched when compaction is off", async () => {
    const root = await compactionProject(smallWindow(4000, ", compaction: { enabled: false }"));
    const provider = toolLoop();

    const run = await runProject(root, { message: "Read the notes", provider });

    expect(run.status).toBe("completed");
    expect(compacted(run.events)).toEqual([]);
    const requests = run.events.filter((event) => event.type === "model.request");
    expect(requests.some((event) => event.payload.contextTokens !== undefined)).toBe(false);
    expect(
      provider.requests
        .at(-1)
        ?.messages.filter((message) => message.content.startsWith("[cleared")),
    ).toEqual([]);
  });
});

/** Runs a thread whose earlier run summarized its first `threadMessages` messages as "EARLIER". */
async function runAfterSummary(
  fields: string,
  threadMessages: number,
  options: Pick<RunProjectOptions, "message" | "provider" | "history">,
) {
  const root = await compactionProject(fields);
  const databasePath = join(root, "state.sqlite");
  const eventStore = createSqliteEventStore({ databasePath });
  const thread = await createSqliteThreadStore({ databasePath }).createThread();
  vi.spyOn(eventStore, "getThreadRunEvents").mockResolvedValue([
    {
      schemaVersion: 1,
      streamType: "run",
      streamId: "run-old",
      runId: "run-old",
      id: "evt-0001",
      sequence: 1,
      timestamp: new Date(0).toISOString(),
      type: "context.compacted",
      payload: {
        kind: "summary",
        threadMessages,
        summary: "EARLIER",
        tokensBefore: 9000,
        tokensAfter: 100,
        contextWindow: 128000,
      },
    },
  ]);
  return runProject(root, { ...options, eventStore, threadId: thread.id });
}
