import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { expect, it, vi } from "vitest";
import {
  buildArtifactWorkspace,
  createSqliteEngine,
  createSqliteEventStore,
  createSqliteThreadStore,
  recoverRuns,
  runProject,
} from "../index.js";

const execFileAsync = promisify(execFile);

it("lets a TypeScript tool write, read, and list staged artifacts through runProject", async () => {
  const root = await mkdtemp(join(tmpdir(), "plico-tool-artifacts-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory"])
    await mkdir(join(root, dir));
  await writeFile(
    join(root, "plico.config.ts"),
    'export default { schemaVersion: 1, name: "Demo" };',
  );
  await writeFile(join(root, "agent.md"), "# Demo");
  await writeFile(
    join(root, "tools", "report.tool.ts"),
    `export default {
      name: "report", description: "Write a report",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      capabilities: [], approval: { required: false },
      handler: async (_input, { artifacts }) => {
        const write = await artifacts.write("reports/daily.bin", Uint8Array.from([0, 255, 10]), { mimeType: "application/octet-stream" });
        const read = await artifacts.read("reports/daily.bin");
        return { write, bytes: read?.content instanceof Uint8Array ? [...read.content] : [], files: await artifacts.list() };
      },
    };`,
  );

  let requests = 0;
  const run = await runProject(root, {
    runId: "run-artifact-tool",
    eventStore: createSqliteEventStore({ databasePath: join(root, "state.sqlite") }),
    message: "Create a binary report",
    provider: {
      async *stream() {
        requests++;
        if (requests === 1) {
          yield { type: "tool.call", call: { name: "report", arguments: {} } };
        } else {
          yield { type: "text", text: "Created" };
        }
        yield { type: "finish", usage: { inputTokens: 1, outputTokens: 1 } };
      },
    },
  });

  expect(run.status).toBe("completed");
  expect(requests).toBe(2);
  expect(run.events.map((event) => event.type)).toContain("artifact.file.written");
  const toolResultIndex = run.events.findIndex((event) => event.type === "tool.result");
  const artifactWriteIndex = run.events.findIndex(
    (event) => event.type === "artifact.file.written",
  );
  expect(toolResultIndex).toBeGreaterThan(-1);
  expect(artifactWriteIndex).toBeGreaterThan(toolResultIndex);
  const toolResult = run.events[toolResultIndex];
  expect(toolResult?.type === "tool.result" ? toolResult.payload.result : undefined).toMatchObject({
    write: { path: "reports/daily.bin", version: 1 },
    bytes: [0, 255, 10],
    files: [
      { path: "reports/daily.bin", sizeBytes: 3, mimeType: "application/octet-stream", version: 1 },
    ],
  });
});

it("keeps artifact reads and versions in a thread workspace across runs", async () => {
  const root = await mkdtemp(join(tmpdir(), "plico-thread-artifacts-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory"])
    await mkdir(join(root, dir));
  await writeFile(
    join(root, "plico.config.ts"),
    'export default { schemaVersion: 1, name: "Demo" };',
  );
  await writeFile(join(root, "agent.md"), "# Demo");
  await writeFile(
    join(root, "tools", "workspace.tool.ts"),
    `export default {
      name: "workspace", description: "Read or write a report",
      inputSchema: { type: "object", properties: { action: { type: "string" } }, required: ["action"], additionalProperties: false },
      capabilities: [], approval: { required: false },
      handler: async ({ action }, { artifacts }) => {
        if (action === "write") return artifacts.write("reports/daily.txt", "First version");
        const file = await artifacts.read("reports/daily.txt");
        return { content: file?.content, files: await artifacts.list() };
      },
    };`,
  );
  const databasePath = join(root, "state.sqlite");
  const eventStore = createSqliteEventStore({ databasePath });
  const thread = await createSqliteThreadStore({ databasePath }).createThread();

  const first = await runProject(root, {
    runId: "run-thread-artifact-1",
    threadId: thread.id,
    eventStore,
    script: [{ type: "tool.call", toolName: "workspace", arguments: { action: "write" } }],
  });
  const second = await runProject(root, {
    runId: "run-thread-artifact-2",
    threadId: thread.id,
    eventStore,
    script: [{ type: "tool.call", toolName: "workspace", arguments: { action: "read" } }],
  });
  const resultEvent = second.events.find((event) => event.type === "tool.result");

  expect(first.status).toBe("completed");
  expect(second.status).toBe("completed");
  expect(
    resultEvent?.type === "tool.result" ? resultEvent.payload.result : undefined,
  ).toMatchObject({
    content: "First version",
    files: [{ path: "reports/daily.txt", version: 1, sizeBytes: 13 }],
  });
});

it("does not load thread artifact history for a tool that does not use artifacts", async () => {
  const root = await mkdtemp(join(tmpdir(), "plico-tool-no-artifacts-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory"])
    await mkdir(join(root, dir));
  await writeFile(
    join(root, "plico.config.ts"),
    'export default { schemaVersion: 1, name: "Demo" };',
  );
  await writeFile(join(root, "agent.md"), "# Demo");
  await writeFile(
    join(root, "tools", "plain.tool.ts"),
    `export default {
    name: "plain", description: "Ignore artifacts",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    capabilities: [], approval: { required: false }, handler: async () => "ok",
  };`,
  );
  const databasePath = join(root, "state.sqlite");
  const baseStore = createSqliteEventStore({ databasePath });
  const thread = await createSqliteThreadStore({ databasePath }).createThread();
  const getThreadRunEvents = vi.spyOn(baseStore, "getThreadRunEvents");

  const run = await runProject(root, {
    runId: "run-tool-no-artifacts",
    threadId: thread.id,
    eventStore: baseStore,
    script: [{ type: "tool.call", toolName: "plain", arguments: {} }],
  });

  expect(run.status).toBe("completed");
  expect(getThreadRunEvents).not.toHaveBeenCalled();
});

it.each([
  ["traversal path", "../x", "Uint8Array.from([1])"],
  ["oversized bytes", "large.bin", "new Uint8Array(1024 * 1024 + 1)"],
])(
  "rejects artifact writes with a %s without appending a write event",
  async (_label, path, contentExpression) => {
    const root = await mkdtemp(join(tmpdir(), "plico-invalid-artifact-"));
    for (const dir of ["skills", "tools", "evals", "artifacts", "memory"])
      await mkdir(join(root, dir));
    await writeFile(
      join(root, "plico.config.ts"),
      'export default { schemaVersion: 1, name: "Demo" };',
    );
    await writeFile(join(root, "agent.md"), "# Demo");
    await writeFile(
      join(root, "tools", "invalid.tool.ts"),
      `export default {
    name: "invalid", description: "Try invalid write",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    capabilities: [], approval: { required: false },
    handler: async (_input, { artifacts }) => artifacts.write(${JSON.stringify(path)}, ${contentExpression}),
  };`,
    );
    const run = await runProject(root, {
      runId: `run-invalid-${String(path).replace(/[^a-z]/g, "")}`,
      script: [{ type: "tool.call", toolName: "invalid", arguments: {} }],
    });

    expect(run.status).toBe("failed");
    expect(run.events.some((event) => event.type === "artifact.file.written")).toBe(false);
    expect(run.events.find((event) => event.type === "run.error")).toMatchObject({
      payload: { message: expect.stringMatching(/artifact path|artifact content.*1 MiB/i) },
    });
  },
);

it("encodes a Uint8Array returned by a tool as a tagged artifact value", async () => {
  const root = await mkdtemp(join(tmpdir(), "plico-tool-binary-result-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory"])
    await mkdir(join(root, dir));
  await writeFile(
    join(root, "plico.config.ts"),
    'export default { schemaVersion: 1, name: "Demo" };',
  );
  await writeFile(join(root, "agent.md"), "# Demo");
  await writeFile(
    join(root, "tools", "binary.tool.ts"),
    `export default {
    name: "binary", description: "Return bytes",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    capabilities: [], approval: { required: false }, handler: async () => Uint8Array.from([0, 255, 10]),
  };`,
  );
  const run = await runProject(root, {
    runId: "run-binary-tool-result",
    script: [{ type: "tool.call", toolName: "binary", arguments: {} }],
  });
  const result = run.events.find((event) => event.type === "tool.result");

  expect(run.status).toBe("completed");
  expect(result?.type === "tool.result" ? result.payload.result : undefined).toEqual({
    encoding: "base64",
    data: "AP8K",
  });
});

it("discards staged writes when a tool fails after reading them", async () => {
  const root = await mkdtemp(join(tmpdir(), "plico-tool-artifact-failure-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory"])
    await mkdir(join(root, dir));
  await writeFile(
    join(root, "plico.config.ts"),
    'export default { schemaVersion: 1, name: "Demo" };',
  );
  await writeFile(join(root, "agent.md"), "# Demo");
  await writeFile(
    join(root, "tools", "fail.tool.ts"),
    `export default {
    name: "fail", description: "Fail after staged read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    capabilities: [], approval: { required: false },
    handler: async (_input, { artifacts }) => {
      await artifacts.write("reports/staged.txt", "visible inside step");
      const read = await artifacts.read("reports/staged.txt");
      if (read?.content !== "visible inside step") throw new Error("staged write was not readable");
      throw new Error("stop after read");
    },
  };`,
  );
  const run = await runProject(root, {
    runId: "run-tool-artifact-failure",
    script: [{ type: "tool.call", toolName: "fail", arguments: {} }],
  });

  expect(run.status).toBe("failed");
  expect(run.events.some((event) => event.type === "artifact.file.written")).toBe(false);
});

it("replays staged artifact writes, moves and deletes after a crash without rerunning the completed tool step", {
  timeout: 30_000,
}, async () => {
  const root = await mkdtemp(join(tmpdir(), "plico-artifact-recovery-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory"])
    await mkdir(join(root, dir));
  await writeFile(
    join(root, "plico.config.ts"),
    'export default { schemaVersion: 1, name: "Demo" };',
  );
  await writeFile(join(root, "agent.md"), "# Demo");
  const markerPath = join(root, "tool-runs.txt");
  const databasePath = join(root, "state.sqlite");
  await writeFile(markerPath, "");
  const toolSource = [
    'import { appendFileSync } from "node:fs";',
    "export default {",
    '  name: "write", description: "Write a report",',
    '  inputSchema: { type: "object", properties: {}, additionalProperties: false },',
    "  capabilities: [], approval: { required: false },",
    '  handler: async (_input, { artifacts }) => { appendFileSync(process.env.PLICO_MARKS, "called\\n"); await artifacts.write("reports/recovered.txt", String(Date.now())); await artifacts.move("reports/recovered.txt", "reports/final.txt"); return "saved"; },',
    "};",
  ].join("\n");
  await writeFile(join(root, "tools", "write.tool.ts"), toolSource);

  const moduleUrl = pathToFileURL(join(process.cwd(), "packages/runtime/src/index.ts")).href;
  const childProgram = [
    `import { createSqliteEngine, createSqliteEventStore, runProject } from ${JSON.stringify(moduleUrl)};`,
    "const [root, databasePath] = process.argv.slice(1);",
    "const base = createSqliteEventStore({ databasePath });",
    'const store = { ...base, appendEvent: async (event) => { await base.appendEvent(event); if (event.type === "tool.result") process.kill(process.pid, "SIGKILL"); } };',
    'await runProject(root, { runId: "run-artifact-crash", script: [{ type: "tool.call", toolName: "write", arguments: {} }], engine: createSqliteEngine({ databasePath }), eventStore: store });',
  ].join("\n");
  await expect(
    execFileAsync(
      process.execPath,
      ["--import", "tsx", "--input-type=module", "-e", childProgram, root, databasePath],
      { env: { ...process.env, PLICO_MARKS: markerPath } },
    ),
  ).rejects.toThrow();

  const eventStore = createSqliteEventStore({ databasePath });
  const recovered = await recoverRuns({ engine: createSqliteEngine({ databasePath }), eventStore });

  expect(recovered).toEqual([{ runId: "run-artifact-crash", state: "completed" }]);
  expect((await readFile(markerPath, "utf8")).trim().split("\n")).toEqual(["called"]);
  expect((await eventStore.getEvents("run-artifact-crash")).map((event) => event.type)).toEqual([
    "run.started",
    "instructions.composed",
    "tools.discovered",
    "tool.call",
    "tool.result",
    "artifact.workspace.created",
    "artifact.file.written",
    "artifact.file.written",
    "artifact.file.deleted",
    "run.completed",
  ]);
});

it("lets a TypeScript tool copy, move, and delete artifacts as versioned workspace events", async () => {
  const root = await mkdtemp(join(tmpdir(), "plico-tool-artifact-ops-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory"])
    await mkdir(join(root, dir));
  await writeFile(
    join(root, "plico.config.ts"),
    'export default { schemaVersion: 1, name: "Demo" };',
  );
  await writeFile(join(root, "agent.md"), "# Demo");
  await writeFile(
    join(root, "tools", "tidy.tool.ts"),
    `export default {
      name: "tidy", description: "Reorganise reports",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      capabilities: [], approval: { required: false },
      handler: async (_input, { artifacts }) => {
        await artifacts.write("draft.md", "Draft", { mimeType: "text/markdown" });
        await artifacts.write("notes.md", "Notes");
        const copy = await artifacts.copy("draft.md", "reports/draft.md");
        const blocked = await artifacts.move("notes.md", "reports/draft.md").catch((error) => error.message);
        const move = await artifacts.move("notes.md", "reports/draft.md", { overwrite: true });
        const removed = await artifacts.delete("draft.md");
        const missing = await artifacts.delete("draft.md").catch((error) => error.message);
        return {
          copy, blocked, move, removed, missing,
          deleted: (await artifacts.read("draft.md")) ?? null,
          paths: (await artifacts.list()).map((file) => file.path + "@" + file.version),
        };
      },
    };`,
  );

  const run = await runProject(root, {
    runId: "run-artifact-ops",
    script: [{ type: "tool.call", toolName: "tidy", arguments: {} }],
  });
  const result = run.events.find((event) => event.type === "tool.result");
  const workspace = buildArtifactWorkspace(run.runId, run.events);

  expect(run.status).toBe("completed");
  expect(result?.type === "tool.result" ? result.payload.result : undefined).toEqual({
    copy: { path: "reports/draft.md", version: 1 },
    blocked: "Artifact already exists: reports/draft.md. Pass overwrite to replace it.",
    move: { path: "reports/draft.md", version: 2 },
    removed: { path: "draft.md", version: 2 },
    missing: "Artifact not found: draft.md",
    deleted: null,
    paths: ["reports/draft.md@2"],
  });
  expect(
    run.events
      .filter((event) => event.type.startsWith("artifact.file."))
      .map((event) => [event.type, event.payload]),
  ).toMatchObject([
    ["artifact.file.written", { path: "draft.md", version: 1 }],
    ["artifact.file.written", { path: "notes.md", version: 1 }],
    ["artifact.file.written", { path: "reports/draft.md", from: "draft.md", version: 1 }],
    ["artifact.file.written", { path: "reports/draft.md", from: "notes.md", version: 2 }],
    ["artifact.file.deleted", { path: "notes.md", version: 2 }],
    ["artifact.file.deleted", { path: "draft.md", version: 2 }],
  ]);
  expect(workspace?.files.map((file) => [file.path, file.content, file.version])).toEqual([
    ["reports/draft.md", "Notes", 2],
  ]);
  expect(workspace?.versions.filter((version) => version.deleted).map((v) => v.path)).toEqual([
    "notes.md",
    "draft.md",
  ]);
});
