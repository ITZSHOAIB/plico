import { mkdir, mkdtemp, readFile, unlink, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ArtifactVersion, PlicoEventPayloads, ToolInspection } from "@plico-ai/contracts";
import {
  createSqliteEngine,
  createSqliteEventStore,
  createSqliteThreadStore,
  runProject,
} from "@plico-ai/runtime";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { createTestServer } from "./testing/test-server.js";

type Shape = string | Shape[] | { [key: string]: Shape };

function isRecord(value: Shape): value is { [key: string]: Shape } {
  return typeof value === "object" && !Array.isArray(value);
}

function merge(left: Shape, right: Shape): Shape {
  if (Array.isArray(left) && Array.isArray(right)) {
    if (left.length === 0) return right;
    if (right.length === 0) return left;
    return [merge(left[0] as Shape, right[0] as Shape)];
  }
  if (isRecord(left) && isRecord(right)) {
    const merged: { [key: string]: Shape } = {};
    for (const key of Object.keys({ ...left, ...right }).sort()) {
      const [a, b] = [left[key], right[key]];
      merged[key] = a === undefined ? (b as Shape) : b === undefined ? a : merge(a, b);
    }
    return merged;
  }

  if (JSON.stringify(left) === JSON.stringify(right)) return left;
  return [...new Set(`${String(left)}|${String(right)}`.split("|"))].sort().join("|");
}

function shapeOf(value: unknown): Shape {
  if (value === null) return "null";
  if (Array.isArray(value)) {
    const shapes = value.map(shapeOf);
    return shapes.length === 0 ? [] : [shapes.reduce(merge)];
  }
  if (typeof value === "object") {
    const entries = Object.entries(value).sort(([a], [b]) => a.localeCompare(b));
    return Object.fromEntries(entries.map(([key, item]) => [key, shapeOf(item)]));
  }
  return typeof value;
}

let server: Server;
let baseUrl: string;
let root: string;
let providerRunId: string;
let eventStore: ReturnType<typeof createSqliteEventStore>;
let threadStore: ReturnType<typeof createSqliteThreadStore>;
let engine: ReturnType<typeof createSqliteEngine>;
let plico: Awaited<ReturnType<typeof createTestServer>>["plico"];

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "plico-contract-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory"]) {
    await mkdir(join(root, dir), { recursive: true });
  }
  await writeFile(
    join(root, "plico.config.ts"),
    'export default { schemaVersion: 1, name: "Demo", execution: { leaseMs: 30000 } } as const;\n',
  );
  await writeFile(join(root, "agent.md"), "# Demo\n");
  const script = [{ type: "assistant.output", content: "Hi" }];
  await writeFile(
    join(root, "evals", "pass.script.json"),
    JSON.stringify({ description: "Says hi", script }),
  );
  await writeFile(
    join(root, "evals", "fail.script.json"),
    JSON.stringify({ script, expect: { outputContains: "nope" } }),
  );

  const databasePath = join(root, "state.sqlite");
  eventStore = createSqliteEventStore({ databasePath });
  threadStore = createSqliteThreadStore({ databasePath });
  await writeFile(
    join(root, "plico.config.ts"),
    'export default { schemaVersion: 1, name: "Demo", execution: { leaseMs: 30000 }, model: { provider: "openai-compatible", name: "test" } } as const;\n',
  );
  await writeFile(
    join(root, "tools", "lookup.tool.ts"),
    `export default { name: "lookup", description: "Look up a record", inputSchema: { type: "object" }, capabilities: [], approval: { required: false }, handler: () => "found" };`,
  );
  let turn = 0;
  const providerRun = await runProject(root, {
    message: "Find it",
    eventStore,
    provider: {
      async *stream() {
        if (turn++ === 0) {
          yield { type: "text", text: "Searching" };
          yield {
            type: "tool.call",
            call: {
              id: "call-1",
              name: "lookup",
              arguments: {},
              providerMetadata: { callToken: "opaque" },
            },
          };
          yield {
            type: "finish",
            usage: { inputTokens: 2, outputTokens: 1 },
            providerMetadata: { cursor: "opaque" },
          };
        } else {
          yield { type: "text", text: "Found" };
          yield { type: "finish", usage: { inputTokens: 2, outputTokens: 1 } };
        }
      },
    },
  });
  if (providerRun.status !== "completed") throw new Error("Provider fixture did not complete");
  providerRunId = providerRun.runId;
  await writeFile(
    join(root, "plico.config.ts"),
    'export default { schemaVersion: 1, name: "Demo", execution: { leaseMs: 30000 } } as const;\n',
  );
  await unlink(join(root, "tools", "lookup.tool.ts"));
  engine = createSqliteEngine({ databasePath });
  const api = await createTestServer({
    allowScript: true,
    projectRoot: root,
    eventStore,
    engine,
    threadStore,
    provider: {
      async *stream() {
        yield { type: "text", text: "Hello" };
        yield { type: "finish", usage: { inputTokens: 1, outputTokens: 1 } };
      },
    },
  });
  plico = api.plico;
  server = createServer(api.requestListener);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

async function shape(path: string, init?: RequestInit): Promise<Shape> {
  const response = await fetch(`${baseUrl}${path}`, init);
  return shapeOf(await response.json());
}

function post(body: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

it("records additive structured output fields without changing legacy output", async () => {
  await writeFile(
    join(root, "agent.md"),
    "---\noutput:\n  type: object\n  properties:\n    ticket:\n      type: string\n  required: [ticket]\n---\nTriage tickets.\n",
  );
  try {
    const result = await runProject(root, {
      message: "Triage",
      eventStore,
      provider: {
        supportsStructuredOutput: true,
        async *stream() {
          yield { type: "text", text: '{"ticket":"T-1"}' };
          yield { type: "finish", usage: { inputTokens: 1, outputTokens: 1 } };
        },
      },
    });
    expect(result.status).toBe("completed");
    expect(result.output).toBe('{"ticket":"T-1"}');
    const response = await fetch(`${baseUrl}/v1/runs/${result.runId}/events`);
    expect(response.status).toBe(200);
    const events = (await response.json()) as typeof result.events;
    expect(
      shapeOf({
        structuredOutput: result.structuredOutput,
        completed: events.find((event) => event.type === "run.completed")?.payload,
        pinnedSchema: events.find((event) => event.type === "instructions.composed")?.payload
          .outputSchema,
        requestedSchema: events.find((event) => event.type === "model.request")?.payload
          .outputSchema,
      }),
    ).toMatchInlineSnapshot(`
      {
        "completed": {
          "output": "string",
          "structuredOutput": {
            "ticket": "string",
          },
        },
        "pinnedSchema": {
          "properties": {
            "ticket": {
              "type": "string",
            },
          },
          "required": [
            "string",
          ],
          "type": "string",
        },
        "requestedSchema": {
          "properties": {
            "ticket": {
              "type": "string",
            },
          },
          "required": [
            "string",
          ],
          "type": "string",
        },
        "structuredOutput": {
          "ticket": "string",
        },
      }
    `);
    const summary = await (await fetch(`${baseUrl}/v1/runs/${result.runId}`)).json();
    const schemas = await (await fetch(`${baseUrl}/v1/schemas`)).json();
    expect(shapeOf({ summary, schemas })).toMatchInlineSnapshot(`
      {
        "schemas": {
          "output": {
            "properties": {
              "ticket": {
                "type": "string",
              },
            },
            "required": [
              "string",
            ],
            "type": "string",
          },
        },
        "summary": {
          "agentId": "string",
          "endedAt": "string",
          "output": "string",
          "projectName": "string",
          "projectRoot": "string",
          "runId": "string",
          "startedAt": "string",
          "status": "string",
          "structuredOutput": {
            "ticket": "string",
          },
        },
      }
    `);
  } finally {
    await writeFile(join(root, "agent.md"), "# Demo\n");
  }
});

// A failure here means a wire shape changed. Additive changes: update the snapshot
// with vitest -u. Breaking changes after the first publish: see product/adrs/0006.
it("keeps the /v1 response shapes stable", async () => {
  const dryRun = post({
    script: [
      { type: "assistant.output", content: "Hi" },
      { type: "artifact.write", files: [{ path: "a.md", content: "one" }] },
      { type: "artifact.write", files: [{ path: "a.md", content: "two" }] },
    ],
  });
  const run = (await (await fetch(`${baseUrl}/v1/runs/dry`, dryRun)).json()) as { runId: string };
  const runPath = `/v1/runs/${run.runId}`;
  const healthResponse = await fetch(`${baseUrl}/health`);
  expect(healthResponse.status).toBe(200);
  expect(await healthResponse.json()).toEqual({ ok: true });
  const missingRunResponse = await fetch(`${baseUrl}/v1/runs/missing-contract-run`);
  expect(missingRunResponse.status).toBe(404);
  const streamResponse = await fetch(`${baseUrl}${runPath}/events/stream`);
  expect(streamResponse.status).toBe(200);
  expect(streamResponse.headers.get("content-type")).toContain("text/event-stream");
  expect(await streamResponse.text()).toContain("run.completed");
  const workspace = (await (await fetch(`${baseUrl}${runPath}/workspace`)).json()) as {
    snapshots: Array<{ snapshotId: string }>;
  };

  await writeFile(
    join(root, "tools", "archive.tool.ts"),
    'export default { name: "archive", description: "Archive a record", inputSchema: { type: "object" }, capabilities: [], approval: { required: true }, handler: () => "archived" };',
  );
  const approvalRun = await runProject(root, {
    runId: "approval-contract",
    script: [{ type: "tool.call", toolName: "archive", arguments: {} }],
    eventStore,
    engine,
  });
  if (approvalRun.status !== "waiting") throw new Error("Approval fixture did not wait");

  const providerEvents = (await (
    await fetch(`${baseUrl}/v1/runs/${providerRunId}/events`)
  ).json()) as Array<{ type: string }>;
  const providerShapes = Object.fromEntries(
    ["model.request", "model.attempt", "model.delta", "model.response"].map((type) => {
      const matching = providerEvents.filter((event) => event.type === type);
      if (matching.length === 0) throw new Error(`Missing provider event: ${type}`);
      return [type, shapeOf(matching)];
    }),
  );

  const createdThread = (await (
    await fetch(`${baseUrl}/v1/threads`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ metadata: { tenant: "acme" } }),
    })
  ).json()) as { id: string };
  const threadArtifactRun = await runProject(root, {
    runId: "thread-artifact-contract",
    threadId: createdThread.id,
    metadata: { tenant: "acme" },
    eventStore,
    script: [
      { type: "artifact.write", files: [{ path: "thread.md", content: "Thread artifact" }] },
    ],
  });
  if (threadArtifactRun.status !== "completed")
    throw new Error("Thread artifact fixture did not complete");
  const threadPath = `/v1/threads/${createdThread.id}`;
  const posted = (await (
    await fetch(`${baseUrl}${threadPath}/messages`, post({ content: "Hello" }))
  ).json()) as { runId: string };
  await vi.waitFor(async () => {
    const response = await fetch(`${baseUrl}/v1/runs/${posted.runId}`);
    const run = (await response.json()) as { status: string };
    expect(run.status).toBe("completed");
  });

  const decisionResponse = await fetch(`${baseUrl}/v1/runs/${approvalRun.runId}/signal`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: `approval:${approvalRun.runId}:0`, value: { approved: true } }),
  });
  const decisionResult = await decisionResponse.json();
  expect(decisionResponse.status).toBe(200);
  await vi.waitFor(async () => {
    const response = await fetch(`${baseUrl}/v1/runs/${approvalRun.runId}`);
    const run = (await response.json()) as { status: string };
    expect(run.status).toBe("completed");
  });
  // A host decides through the programmatic API, which is the only way to record who decided.
  const contextRun = await runProject(root, {
    runId: "approval-context-contract",
    script: [{ type: "tool.call", toolName: "archive", arguments: {} }],
    context: { userId: "requester" },
    eventStore,
    engine,
  });
  if (contextRun.status !== "waiting") throw new Error("Context fixture did not wait");
  await plico.approvals.decide(contextRun.runId, `${contextRun.runId}:0`, true, {
    context: { userId: "approver" },
  });
  await vi.waitFor(async () => {
    expect((await eventStore.getRun(contextRun.runId))?.status).toBe("completed");
  });
  const contextEvents = (await (
    await fetch(`${baseUrl}/v1/runs/${contextRun.runId}/events`)
  ).json()) as Array<{ type: string }>;
  const approvalEvents = (await (
    await fetch(`${baseUrl}/v1/runs/${approvalRun.runId}/events`)
  ).json()) as Array<{ type: string }>;
  await unlink(join(root, "tools", "archive.tool.ts"));
  const renamed = (await (
    await fetch(`${baseUrl}${threadPath}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "Contract thread" }),
    })
  ).json()) as unknown;

  // MCP configuration is additive to GET /v1/project. Exercise it without changing the
  // runtime fixtures: connectivity and execution are covered through the runtime APIs.
  const configPath = join(root, "plico.config.ts");
  const originalConfig = await readFile(configPath, "utf8");
  let mcpProject: Shape;
  try {
    await writeFile(
      configPath,
      `export default ${JSON.stringify({
        schemaVersion: 1,
        name: "MCP",
        mcpServers: {
          local: {
            transport: "stdio",
            command: "node",
            args: ["server.mjs"],
            env: ["MCP_TOKEN"],
            tools: ["lookup"],
            callTimeoutMs: 4500,
            replayOnCrash: ["lookup"],
          },
          remote: {
            transport: "streamable-http",
            url: "https://example.com/mcp",
            headersEnv: { Authorization: "MCP_AUTH" },
            tools: ["search"],
          },
        },
      })};`,
    );
    mcpProject = await shape("/v1/project");
  } finally {
    await writeFile(configPath, originalConfig);
  }

  const shapes = {
    "Tool inspection": shapeOf({
      name: "mcp_local__lookup",
      description: "Lookup",
      source: "mcp:local/lookup",
      capabilities: [],
      approval: { required: true },
      mcp: { serverId: "local", toolName: "lookup" },
    } satisfies ToolInspection),
    "MCP tools.discovered identity": shapeOf({
      serverId: "local",
      toolName: "lookup",
    } satisfies NonNullable<PlicoEventPayloads["tools.discovered"]["tools"][number]["mcp"]>),
    "run.warning payload": shapeOf({
      phase: "mcp.discovery",
      serverId: "local",
      message: "Safe failure reason",
    } satisfies PlicoEventPayloads["run.warning"]),
    "GET /v1/project (MCP configuration)": mcpProject,
    // Legacy rows predate receipts and omit contentHash/version; the runtime replays them with derived values.
    "Legacy artifact.file.written payload": shapeOf({
      path: "legacy.md",
      content: "body",
      mimeType: "text/plain",
    }),
    "Binary artifact content": shapeOf({ encoding: "base64", data: "AP8K" }),
    "Copied artifact.file.written payload": shapeOf({
      path: "copy.md",
      content: "body",
      mimeType: "text/plain",
      contentHash: "hash",
      version: 1,
      from: "legacy.md",
      agentId: "writer",
    } satisfies PlicoEventPayloads["artifact.file.written"]),
    "artifact.file.deleted payload": shapeOf({
      path: "legacy.md",
      version: 2,
      agentId: "writer",
    } satisfies PlicoEventPayloads["artifact.file.deleted"]),
    "Artifact version (copied or deleted)": shapeOf({
      path: "copy.md",
      mimeType: "text/plain",
      version: 2,
      contentHash: "hash",
      runId: "run-1",
      createdAt: "2026-11-28T00:00:00.000Z",
      agentId: "writer",
      from: "legacy.md",
      deleted: true,
    } satisfies ArtifactVersion),
    "POST /v1/threads": shapeOf(createdThread),
    "PATCH /v1/threads/:id": shapeOf(renamed),
    "POST /v1/threads/:id/messages": shapeOf(posted),
    "GET /v1/threads": await shape("/v1/threads"),
    "GET /v1/threads/:id": await shape(threadPath),
    "GET /v1/threads/:id/workspace": await shape(`${threadPath}/workspace`),
    "GET /v1/runs/:id/workspace (thread)": await shape(
      `/v1/runs/${threadArtifactRun.runId}/workspace`,
    ),
    "GET /v1/threads/:id/messages": await shape(`${threadPath}/messages`),
    "GET /v1/runs/:id/events (provider)": providerShapes,
    "GET /v1/runs/:id/events (approval)": approvalEvents
      .filter((event) => event.type === "approval.decided")
      .map((event) => shapeOf(event)),
    "GET /v1/runs/:id/events (context)": contextEvents
      .filter((event) => event.type === "run.started" || event.type === "approval.decided")
      .map((event) => shapeOf(event)),
    "POST /v1/runs/:id/signal (approval)": shapeOf(decisionResult),
    "POST /v1/runs/dry": await shape("/v1/runs/dry", dryRun),
    "GET /v1/project": await shape("/v1/project"),
    "GET /v1/tools": await shape("/v1/tools"),
    "GET /v1/instructions": await shape("/v1/instructions"),
    "GET /v1/schemas": await shape("/v1/schemas"),
    "GET /v1/runs": await shape("/v1/runs"),
    "GET /v1/runs/:id": await shape(runPath),
    "GET /v1/runs/:id/events": await shape(`${runPath}/events`),
    "GET /v1/runs/:id/workspace": await shape(`${runPath}/workspace`),
    "GET /v1/runs/:id/workspace/files/:path": await shape(`${runPath}/workspace/files/a.md`),
    "GET /v1/runs/:id/workspace/diffs": await shape(
      `${runPath}/workspace/diffs?path=a.md&fromVersion=1&toVersion=2`,
    ),
    "GET /v1/runs/:id/workspace/snapshots/:id": await shape(
      `${runPath}/workspace/snapshots/${workspace.snapshots[0]?.snapshotId}`,
    ),
    "POST /v1/eval": await shape("/v1/eval", { method: "POST" }),
    "GET /v1/eval": await shape("/v1/eval"),
    "GET /v1/evals/reports": await shape("/v1/evals/reports"),
    "GET /v1/evals/reports/:id": await (async () => {
      const reports = (await (await fetch(`${baseUrl}/v1/evals/reports`)).json()) as {
        id: string;
      }[];
      return shape(`/v1/evals/reports/${reports[0]?.id}`);
    })(),
    "GET /v1/eval/:name": await shape("/v1/eval/fail"),
    "GET /v1/readiness": await shape("/v1/readiness"),
    "POST /v1/runs": await shape("/v1/runs", post({})),
    error: await shape("/v1/runs/missing"),
  };

  await expect(`${JSON.stringify(shapes, null, 2)}\n`).toMatchFileSnapshot("./v1-contract.snap");
}, 30_000);

it("serves supported reports when an unsupported report version is stored alongside them", async () => {
  const path = join(root, ".plico", "evals", "future-version.json");
  await mkdir(join(root, ".plico", "evals"), { recursive: true });
  await writeFile(path, JSON.stringify({ schemaVersion: 999, id: "future-version" }));
  try {
    const response = await fetch(`${baseUrl}/v1/evals/reports`);
    expect(response.status).toBe(200);
    const reports = (await response.json()) as { schemaVersion: number; id: string }[];
    expect(reports.length).toBeGreaterThan(0);
    expect(reports.every((report) => report.schemaVersion === 2)).toBe(true);
    expect((await fetch(`${baseUrl}/v1/evals/reports/future-version`)).status).toBe(404);
  } finally {
    await unlink(path);
  }
});
