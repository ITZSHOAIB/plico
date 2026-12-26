import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ModelChunk, PlicoEvent } from "../index.js";
import { createSqliteEngine, createSqliteEventStore, recoverRuns, runProject } from "../index.js";
import { compactionProject, done, fakeProvider } from "../testing/compaction.js";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const model = 'model: { provider: "openai", name: "gpt-5" }';

/** Calls `fetch` every turn, reporting 100 input and 10 output tokens. */
const fetchForever = (onTurn: () => void = () => {}) =>
  fakeProvider((_request, turn): ModelChunk[] => {
    onTurn();
    return [
      { type: "tool.call", call: { id: `c${turn}`, name: "fetch", arguments: { path: "a.md" } } },
      { type: "finish", usage: { inputTokens: 100, outputTokens: 10 } },
    ];
  });

function stopped(events: PlicoEvent[]) {
  return events.filter((event) => event.type === "run.error" || event.type === "run.failed");
}

async function until(check: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < 400; i++) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error("Condition not reached.");
}

describe("run budgets", () => {
  it("stops the run before the model call that would follow passing limits.maxTokens", async () => {
    const root = await compactionProject(`${model}, limits: { maxTokens: 250 }`);
    const provider = fetchForever();

    const run = await runProject(root, { message: "Read", provider });

    expect(run.status).toBe("failed");
    // 110 and 220 tokens stay under the budget; the third turn reaches 330.
    expect(provider.requests).toHaveLength(3);
    expect(stopped(run.events)).toMatchObject([
      {
        type: "run.error",
        payload: {
          phase: "budget",
          message: "The run used 330 tokens, over limits.maxTokens (250).",
        },
      },
      { type: "run.failed" },
    ]);
  });

  it("counts child runs toward the root run's token budget", async () => {
    const root = await compactionProject(`${model}, limits: { maxTokens: 300 }`);
    await mkdir(join(root, "agents"));
    await writeFile(join(root, "agent.md"), "---\nagents: [researcher]\n---\n# Desk");
    await writeFile(
      join(root, "agents", "researcher.md"),
      "---\ndescription: Reads notes.\ntools: [fetch]\n---\nYou research.",
    );
    // The supervisor delegates once; the researcher keeps fetching.
    const provider = fakeProvider((request, turn): ModelChunk[] =>
      request.messages[0]?.content.includes("You research")
        ? [
            {
              type: "tool.call",
              call: { id: `r${turn}`, name: "fetch", arguments: { path: "a.md" } },
            },
            { type: "finish", usage: { inputTokens: 100, outputTokens: 10 } },
          ]
        : request.messages.some((message) => message.role === "tool")
          ? done()
          : [
              {
                type: "tool.call",
                call: { id: "d", name: "delegate_researcher", arguments: { task: "Read" } },
              },
              { type: "finish", usage: { inputTokens: 100, outputTokens: 10 } },
            ],
    );

    const run = await runProject(root, { message: "Answer", provider });

    expect(run.status).toBe("failed");
    // The supervisor's 110 plus the researcher's 110 and 220 reach 330 inside the child.
    expect(provider.requests).toHaveLength(3);
    // The supervisor stops with the child instead of reading its failure as a tool result.
    expect(run.events.slice(-3)).toMatchObject([
      { type: "agent.returned", payload: { status: "failed" } },
      { type: "run.error", payload: { phase: "budget" } },
      { type: "run.failed" },
    ]);
  });

  it("stops the run once its working time passes limits.maxDurationMs", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const root = await compactionProject(`${model}, limits: { maxDurationMs: 5000 }`);
    const provider = fetchForever(() => vi.setSystemTime(Date.now() + 2000));

    const run = await runProject(root, { message: "Read", provider });

    expect(run.status).toBe("failed");
    expect(provider.requests).toHaveLength(3);
    expect(stopped(run.events)[0]).toMatchObject({
      type: "run.error",
      payload: { phase: "budget", message: expect.stringContaining("limits.maxDurationMs (5000)") },
    });
  });

  it("does not count time spent waiting for an approval", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const root = await compactionProject(`${model}, limits: { maxDurationMs: 5000 }`, {
      gated: `export default {
        name: "gated", description: "Needs approval",
        inputSchema: { type: "object", properties: {}, additionalProperties: false },
        capabilities: [], approval: { required: true },
        handler: async () => "ok",
      };`,
    });
    const provider = fakeProvider((request): ModelChunk[] => {
      vi.setSystemTime(Date.now() + 1000);
      return request.messages.some((message) => message.role === "tool")
        ? done()
        : [
            { type: "tool.call", call: { id: "g", name: "gated", arguments: {} } },
            { type: "finish", usage: { inputTokens: 1, outputTokens: 1 } },
          ];
    });
    const databasePath = join(root, "state.sqlite");
    const eventStore = createSqliteEventStore({ databasePath });
    const engine = createSqliteEngine({ databasePath });

    const waiting = await runProject(root, {
      runId: "run-1",
      message: "Do it",
      provider,
      eventStore,
      engine,
    });
    expect(waiting.status).toBe("waiting");
    vi.setSystemTime(Date.now() + 10 * 60 * 1000);
    await engine.signal("run-1", "approval:run-1:0:0", { approved: true });
    await until(async () => (await eventStore.getRun("run-1"))?.status !== "waiting");

    expect((await eventStore.getRun("run-1"))?.status).toBe("completed");
  });

  it("counts a workflow's own steps", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.stubGlobal("work", (ms: number) => vi.setSystemTime(Date.now() + ms));
    const root = await compactionProject(`${model}, limits: { maxDurationMs: 5000 }`);
    await mkdir(join(root, "agents"));
    await writeFile(join(root, "agents", "writer.md"), "You write.");
    await mkdir(join(root, "workflows"));
    await writeFile(
      join(root, "workflows", "report.ts"),
      `export default {
        description: "Collect, then write.",
        async run({ agent, step }) {
          await step("collect", () => { globalThis.work(6000); });
          return agent("writer", { task: "Write" });
        },
      };`,
    );
    const provider = fakeProvider(done);

    const run = await runProject(root, { workflow: "report", message: "Go", provider });

    expect(provider.requests).toHaveLength(0);
    expect(stopped(run.events)[0]).toMatchObject({
      payload: { message: "The run worked for 6000 ms, over limits.maxDurationMs (5000)." },
    });
  });

  describe("with a crash", () => {
    const hour = 60 * 60 * 1000;

    /** Works 1 s per turn. The process "dies" inside two model calls, each time for an hour. */
    async function crashTwice(maxDurationMs: number) {
      vi.useFakeTimers({ toFake: ["Date"] });
      const root = await compactionProject(`${model}, limits: { maxDurationMs: ${maxDurationMs} }`);
      const databasePath = join(root, "state.sqlite");
      const eventStore = createSqliteEventStore({ databasePath });
      let calls = 0;
      const dyingAt = (turn: number) => {
        let reach = () => {};
        const reached = new Promise<void>((resolve) => {
          reach = resolve;
        });
        const provider = {
          async *stream(): AsyncGenerator<ModelChunk> {
            const now = calls++;
            vi.setSystemTime(Date.now() + 1000);
            if (now === turn) {
              reach();
              await new Promise(() => {});
            }
            if (now >= 5) yield* done();
            else {
              yield {
                type: "tool.call",
                call: { id: `c${now}`, name: "fetch", arguments: { path: "a.md" } },
              };
              yield { type: "finish", usage: { inputTokens: 1, outputTokens: 1 } };
            }
          },
        };
        return { provider, reached };
      };
      const attempt = () => ({
        eventStore,
        engine: createSqliteEngine({ databasePath }),
        providerRecoveryKey: "key",
      });

      const first = dyingAt(1);
      const started = runProject(root, {
        ...attempt(),
        runId: "run-1",
        message: "Read",
        provider: first.provider,
      });
      await Promise.race([first.reached, started]);
      vi.setSystemTime(Date.now() + hour);
      const second = dyingAt(3);
      const recovered = recoverRuns({ ...attempt(), provider: second.provider });
      await Promise.race([second.reached, recovered]);
      vi.setSystemTime(Date.now() + hour);
      await recoverRuns({ ...attempt(), provider: dyingAt(-1).provider });
      return { run: await eventStore.getRun("run-1"), events: await eventStore.getEvents("run-1") };
    }

    it("does not count the time the run was down", async () => {
      const { run, events } = await crashTwice(60_000);

      expect(stopped(events)).toEqual([]);
      expect(run?.status).toBe("completed");
    });

    it("still stops a recovered run that works past the budget", async () => {
      const { run, events } = await crashTwice(2500);

      expect(run?.status).toBe("failed");
      expect(stopped(events)[0]).toMatchObject({
        payload: {
          phase: "budget",
          message: "The run worked for 3000 ms, over limits.maxDurationMs (2500).",
        },
      });
    });
  });
});
