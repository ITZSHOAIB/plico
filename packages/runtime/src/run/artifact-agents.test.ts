import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import {
  buildArtifactWorkspace,
  createSqliteEventStore,
  type ModelRequest,
  runProject,
} from "../index.js";

async function scaffold(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "plico-artifact-agents-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory", "agents"])
    await mkdir(join(root, dir));
  await writeFile(
    join(root, "plico.config.ts"),
    'export default { schemaVersion: 1, name: "Desk", model: { provider: "openai", name: "big" } };',
  );
  await writeFile(join(root, "agent.md"), "---\nagents: [writer, reviewer]\n---\nYou edit.\n");
  await writeFile(
    join(root, "agents", "writer.md"),
    "---\ndescription: Writes drafts.\n---\nYou write.\n",
  );
  await writeFile(
    join(root, "agents", "reviewer.md"),
    "---\ndescription: Reviews drafts.\nartifacts: read-only\n---\nYou review.\n",
  );
  return root;
}

/** Each agent runs its calls in order, then answers with the last tool result. */
function scriptedAgents(
  calls: Record<string, Array<{ name: string; arguments: unknown }>>,
  offered: Record<string, string[]>,
) {
  const turns: Record<string, number> = {};
  return {
    async *stream(request: ModelRequest) {
      const system = request.messages[0]?.content ?? "";
      const agent = system.includes("You write")
        ? "writer"
        : system.includes("You review")
          ? "reviewer"
          : "main";
      offered[agent] ??= request.tools?.map((tool) => tool.name) ?? [];
      const turn = turns[agent] ?? 0;
      turns[agent] = turn + 1;
      const call = calls[agent]?.[turn];
      if (call) yield { type: "tool.call" as const, call: { id: `${agent}-${turn}`, ...call } };
      else {
        const last = [...request.messages].reverse().find((message) => message.role === "tool");
        yield { type: "text" as const, text: last?.content ?? "" };
      }
      yield { type: "finish" as const, usage: { inputTokens: 1, outputTokens: 1 } };
    },
  };
}

it("shares one workspace across child runs, narrows access per agent and records the writer", async () => {
  const root = await scaffold();
  const store = createSqliteEventStore({ databasePath: join(root, "state.sqlite") });
  const offered: Record<string, string[]> = {};
  const provider = scriptedAgents(
    {
      main: [
        { name: "write_file", arguments: { path: "brief.md", content: "Write about tides" } },
        { name: "delegate_writer", arguments: { task: "Draft from brief.md" } },
        { name: "delegate_reviewer", arguments: { task: "Review draft.md" } },
      ],
      writer: [
        { name: "read_file", arguments: { path: "brief.md" } },
        { name: "write_file", arguments: { path: "draft.md", content: "Tides rise." } },
      ],
      reviewer: [{ name: "read_file", arguments: { path: "draft.md" } }],
    },
    offered,
  );

  const run = await runProject(root, {
    runId: "desk",
    message: "Write and review",
    eventStore: store,
    provider,
    providerForModel: () => provider,
  });
  const tree = await store.getRunTreeEvents?.("desk");
  const workspace = buildArtifactWorkspace("desk", tree ?? []);

  expect(run.status).toBe("completed");
  expect(offered.reviewer).toEqual(["list_files", "read_file"]);
  expect(offered.writer).toEqual(["list_files", "read_file", "write_file", "edit_file"]);
  expect(run.output).toContain("Tides rise.");
  expect(workspace?.versions.map((version) => [version.path, version.agentId])).toEqual([
    ["brief.md", "main"],
    ["draft.md", "writer"],
  ]);
});
