import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { runProject } from "../index.js";

const optIn =
  '["list_files", "read_file", "write_file", "search_files", "delete_file", "move_file"]';

async function scaffold(artifacts: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "plico-model-artifact-options-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory"])
    await mkdir(join(root, dir));
  await writeFile(
    join(root, "plico.config.ts"),
    `export default { schemaVersion: 1, name: "Demo", artifacts: ${artifacts} };`,
  );
  await writeFile(join(root, "agent.md"), "# Demo");
  return root;
}

async function runCalls(root: string, calls: Array<{ name: string; arguments: unknown }>) {
  let turn = 0;
  let offered: string[] = [];
  const run = await runProject(root, {
    message: "Tidy the workspace",
    provider: {
      async *stream(request) {
        if (turn === 0) offered = request.tools?.map((tool) => tool.name) ?? [];
        const call = calls[turn++];
        if (call) yield { type: "tool.call", call };
        else yield { type: "text", text: "Done" };
        yield { type: "finish", usage: { inputTokens: 1, outputTokens: 1 } };
      },
    },
  });
  const results = run.events
    .filter((event) => event.type === "tool.result")
    .map((event) => (event.type === "tool.result" ? event.payload.result : undefined));
  return { run, offered, results };
}

it("offers the artifact tools listed in artifacts.tools, narrowed by access", async () => {
  const listed = await runCalls(await scaffold(`{ access: "read-write", tools: ${optIn} }`), []);
  const readOnly = await runCalls(await scaffold(`{ access: "read-only", tools: ${optIn} }`), []);

  expect(listed.offered).toEqual([
    "list_files",
    "read_file",
    "write_file",
    "search_files",
    "delete_file",
    "move_file",
  ]);
  expect(readOnly.offered).toEqual(["list_files", "read_file", "search_files"]);
});

it("refuses a provider call to an artifact tool that artifacts.tools leaves out", async () => {
  const { run } = await runCalls(await scaffold('{ access: "read-write" }'), [
    { name: "delete_file", arguments: { path: "report.md" } },
  ]);

  expect(run.status).toBe("failed");
  expect(run.events.find((event) => event.type === "run.error")?.payload).toMatchObject({
    phase: "tool.access",
    toolName: "delete_file",
    message: expect.stringContaining("artifacts.tools"),
  });
});

it("lets a provider search, move, and delete artifacts", async () => {
  const { run, results } = await runCalls(
    await scaffold(`{ access: "read-write", tools: ${optIn} }`),
    [
      { name: "write_file", arguments: { path: "notes/a.md", content: "alpha\nTODO: ship\n" } },
      { name: "write_file", arguments: { path: "notes/b.txt", content: "todo later\n" } },
      { name: "search_files", arguments: { pattern: "todo" } },
      {
        name: "search_files",
        arguments: { pattern: "todo", glob: "**/*.txt", caseSensitive: false },
      },
      { name: "search_files", arguments: { pattern: "(" } },
      { name: "move_file", arguments: { from: "notes/a.md", to: "notes/b.txt" } },
      { name: "move_file", arguments: { from: "notes/a.md", to: "done/a.md" } },
      { name: "delete_file", arguments: { path: "notes/b.txt" } },
      { name: "read_file", arguments: { path: "notes/b.txt" } },
    ],
  );

  expect(run.status).toBe("completed");
  expect(results.slice(2)).toEqual([
    { matches: [{ path: "notes/b.txt", line: 1, text: "todo later" }] },
    { matches: [{ path: "notes/b.txt", line: 1, text: "todo later" }] },
    { error: expect.stringContaining("Invalid search pattern") },
    { error: "Artifact already exists: notes/b.txt. Pass overwrite to replace it." },
    { path: "done/a.md", version: 1 },
    { path: "notes/b.txt", version: 2 },
    { error: "Artifact not found: notes/b.txt" },
  ]);
  expect(
    run.events
      .filter((event) => event.type === "artifact.file.deleted")
      .map((event) => event.payload),
  ).toEqual([
    { path: "notes/a.md", version: 2, agentId: "main" },
    { path: "notes/b.txt", version: 2, agentId: "main" },
  ]);
});

it("bounds search_files output and marks it truncated", async () => {
  const lines = `${"x".repeat(300)} hit\n`.repeat(150);
  const { results } = await runCalls(await scaffold(`{ access: "read-write", tools: ${optIn} }`), [
    { name: "write_file", arguments: { path: "big.txt", content: lines } },
    { name: "search_files", arguments: { pattern: "hit" } },
  ]);
  const search = results[1] as { matches: Array<{ text: string }>; truncated?: boolean };

  expect(search.truncated).toBe(true);
  expect(search.matches).toHaveLength(100);
  expect(search.matches[0]?.text).toHaveLength(200);
  expect(Buffer.byteLength(JSON.stringify(search))).toBeLessThanOrEqual(32 * 1024);
});

it("searches in linear time, so a backtracking pattern cannot stall the server", async () => {
  const { results } = await runCalls(await scaffold(`{ access: "read-write", tools: ${optIn} }`), [
    { name: "write_file", arguments: { path: "trap.txt", content: `${"a".repeat(40)}!\nTODO\n` } },
    { name: "search_files", arguments: { pattern: "(a+)+$" } },
    { name: "search_files", arguments: { pattern: "todo", caseSensitive: false } },
  ]);

  expect(results[1]).toEqual({ matches: [] });
  expect(results[2]).toEqual({ matches: [{ path: "trap.txt", line: 2, text: "TODO" }] });
}, 2000);

it("waits for approval before delete_file when approval policy requires it", async () => {
  const root = await scaffold(`{ access: "read-write", tools: ${optIn} }`);
  const config = join(root, "plico.config.ts");
  await writeFile(
    config,
    `export default { schemaVersion: 1, name: "Demo", artifacts: { access: "read-write", tools: ${optIn} }, approvals: { tools: { delete_file: "required" } } };`,
  );
  const { run } = await runCalls(root, [
    { name: "write_file", arguments: { path: "report.md", content: "Draft" } },
    { name: "delete_file", arguments: { path: "report.md" } },
  ]);

  expect(run.status).toBe("waiting");
  expect(run.events.find((event) => event.type === "approval.requested")?.payload).toMatchObject({
    toolName: "delete_file",
  });
  expect(run.events.some((event) => event.type === "artifact.file.deleted")).toBe(false);
});
