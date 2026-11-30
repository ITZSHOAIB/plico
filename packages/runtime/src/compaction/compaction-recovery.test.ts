import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ModelProviderError } from "../errors.js";
import { createSqliteEngine, createSqliteEventStore, runProject } from "../index.js";
import {
  compacted,
  compactionProject,
  done,
  fakeProvider,
  threadHistory,
} from "../testing/compaction.js";

const tooLong = () => {
  throw new ModelProviderError("context_length", "prompt is too long");
};
const hasSummary = (messages: Array<{ content: string }>) =>
  messages.some((message) => message.content.startsWith("Summary of the earlier"));

async function until(check: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < 400; i++) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error("Condition not reached.");
}

describe("context compaction recovery", () => {
  it("compacts and retries once when the provider rejects the request as too long", async () => {
    // Under the threshold of the catalog's 272k window, so only the provider's error compacts.
    const root = await compactionProject('model: { provider: "openai", name: "gpt-5-mini" }');
    const provider = fakeProvider((request) => (hasSummary(request.messages) ? done() : tooLong()));

    const run = await runProject(root, {
      message: "now",
      provider,
      history: threadHistory(4, 120_000),
    });

    expect(run.status).toBe("completed");
    expect(run.output).toBe("Done");
    expect(run.events.find((event) => event.type === "run.warning")?.payload).toMatchObject({
      phase: "compaction",
    });
    expect(compacted(run.events)).toMatchObject([
      { kind: "summary", threadMessages: 4, contextWindow: 272000 },
    ]);
    expect(provider.requests).toHaveLength(2);
  });

  it("fails the run when compaction has nothing left to shrink", async () => {
    const root = await compactionProject("");
    const provider = fakeProvider(() => tooLong());

    const run = await runProject(root, { message: "now", provider });

    expect(run.status).toBe("failed");
    expect(run.events.find((event) => event.type === "run.error")?.payload).toMatchObject({
      phase: "compaction",
      message: expect.stringContaining("compaction could not help"),
    });
  });

  it("fails the run when the retry after compaction is rejected too", async () => {
    const root = await compactionProject('model: { provider: "openai", name: "gpt-5-mini" }');
    const provider = fakeProvider(() => tooLong());

    const run = await runProject(root, {
      message: "now",
      provider,
      history: threadHistory(4, 120_000),
    });

    expect(run.status).toBe("failed");
    expect(provider.requests).toHaveLength(2);
    expect(run.events.find((event) => event.type === "run.error")?.payload).toMatchObject({
      phase: "compaction",
      message: expect.stringContaining("compaction could not help"),
    });
  });

  it("fails the run in the compaction phase when the summary cannot be written", async () => {
    const root = await compactionProject(
      'model: { provider: "openai", name: "unlisted-model", contextWindow: 6000 }',
    );
    const provider = fakeProvider(
      () => done(),
      () => {
        throw new Error("summarizer offline");
      },
    );

    const run = await runProject(root, { message: "now", provider, history: threadHistory(6) });

    expect(run.status).toBe("failed");
    expect(run.events.find((event) => event.type === "run.error")?.payload).toMatchObject({
      phase: "compaction",
      message: expect.stringContaining("summarizer offline"),
    });
  });

  it("reuses the recorded summary when an approval resumes the run", async () => {
    const root = await compactionProject(
      'model: { provider: "openai", name: "unlisted-model", contextWindow: 6000 }',
      {
        archive: `export default {
          name: "archive", description: "Archive the thread",
          inputSchema: { type: "object", properties: {}, additionalProperties: false },
          capabilities: [], approval: { required: true },
          handler: async () => "archived",
        };`,
      },
    );
    const databasePath = join(root, "state.sqlite");
    const eventStore = createSqliteEventStore({ databasePath });
    const engine = createSqliteEngine({ databasePath });
    let asked = false;
    const provider = fakeProvider(() => {
      if (asked) return done();
      asked = true;
      return [
        { type: "tool.call", call: { id: "a0", name: "archive", arguments: {} } },
        { type: "finish", usage: { inputTokens: 0, outputTokens: 1 } },
      ];
    });

    const waiting = await runProject(root, {
      runId: "run-1",
      message: "now",
      provider,
      eventStore,
      engine,
      history: threadHistory(6),
    });
    expect(waiting.status).toBe("waiting");
    const written = provider.summaries.length;
    expect(written).toBeGreaterThan(0);
    await engine.signal("run-1", "approval:run-1:0:0", { approved: true });
    await until(async () => (await eventStore.getRun("run-1"))?.status === "completed");

    expect(provider.summaries).toHaveLength(written);
    expect(compacted(await eventStore.getEvents("run-1"))).toHaveLength(written);
  });

  it("summarizes in parts when the summary request is too long for the summarizer", async () => {
    const root = await compactionProject(
      'model: { provider: "openai", name: "unlisted-model", contextWindow: 6000 }, compaction: { model: "openai:small-summarizer" }',
    );
    const agent = fakeProvider(() => done());
    // A summarizer that rejects any request over about 2000 estimated tokens.
    const summarizer = fakeProvider(
      () => done(),
      (request) =>
        JSON.stringify(request.messages).length / 4 > 2000
          ? tooLong()
          : [
              { type: "text", text: `part ${summarizer.summaries.length}` },
              { type: "finish", usage: { inputTokens: 10, outputTokens: 1 } },
            ],
    );

    const run = await runProject(root, {
      message: "now",
      provider: agent,
      providerForModel: (model) => (model.name === "small-summarizer" ? summarizer : undefined),
      history: threadHistory(6),
    });

    expect(run.status).toBe("completed");
    expect(agent.summaries).toEqual([]);
    const summaries = compacted(run.events).filter((event) => event.kind === "summary");
    expect(summaries.length).toBeGreaterThan(1);
    expect(summaries.at(-1)).toMatchObject({
      threadMessages: 6,
      model: { provider: "openai", name: "small-summarizer" },
    });
    expect(summarizer.summaries.at(-1)?.messages[1]?.content).toContain("Earlier summary:");
  });

  it("warns when compaction.model cannot be served and the agent's model summarizes", async () => {
    const root = await compactionProject(
      'model: { provider: "openai", name: "unlisted-model", contextWindow: 6000 }, compaction: { model: "anthropic:claude-haiku-5-5" }',
    );
    const provider = fakeProvider(() => done());

    const run = await runProject(root, { message: "now", provider, history: threadHistory(6) });

    expect(run.status).toBe("completed");
    expect(provider.summaries.length).toBeGreaterThan(0);
    expect(run.events.find((event) => event.type === "run.warning")?.payload).toMatchObject({
      phase: "compaction",
      message: expect.stringContaining("anthropic:claude-haiku-5-5"),
    });
  });
});
