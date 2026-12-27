import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkReadiness } from "../index.js";

async function project(config: string, agents: Record<string, string> = {}): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "plico-window-readiness-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory", "agents"])
    await mkdir(join(root, dir), { recursive: true });
  await writeFile(
    join(root, "plico.config.ts"),
    `export default { schemaVersion: 1, name: "Demo"${config} };`,
  );
  const names = Object.keys(agents);
  await writeFile(
    join(root, "agent.md"),
    names.length ? `---\nagents: [${names.join(", ")}]\n---\n# Demo\n` : "# Demo\n",
  );
  for (const [name, text] of Object.entries(agents))
    await writeFile(join(root, "agents", `${name}.md`), text);
  return root;
}

async function windowDiagnostics(root: string) {
  const report = await checkReadiness(root, { databasePath: join(root, "state.sqlite") });
  return report.diagnostics
    .filter((d) => d.subsystem === "compaction.window")
    .map(({ severity, message }) => ({ severity, message }));
}

describe("compaction.window readiness", { timeout: 30_000 }, () => {
  it("says nothing without a model", async () => {
    expect(await windowDiagnostics(await project(""))).toEqual([]);
  });

  it("reports a window from the config and from the catalog", async () => {
    const configured = await project(
      ', model: { provider: "openai", name: "gpt-5", contextWindow: 200000 }',
    );
    const cataloged = await project(', model: { provider: "openai", name: "gpt-5" }');

    expect(await windowDiagnostics(configured)).toEqual([
      {
        severity: "ok",
        message: "openai:gpt-5 has a 200000-token context window, from model.contextWindow.",
      },
    ]);
    expect(await windowDiagnostics(cataloged)).toEqual([
      {
        severity: "ok",
        message: expect.stringMatching(
          /^openai:gpt-5 has a \d+-token context window, from Plico's model catalog\.$/,
        ),
      },
    ]);
  });

  it("warns when a model falls back to the 128k default, agents included", async () => {
    const root = await project(', model: { provider: "openai", name: "gpt-5" }', {
      local: "---\ndescription: Runs locally.\nmodel:\n  name: house-model\n---\nYou help.\n",
    });

    expect(await windowDiagnostics(root)).toEqual([
      expect.objectContaining({ severity: "ok" }),
      {
        severity: "warning",
        message:
          'Plico does not know the context window of openai:house-model (agent "local"), so compaction assumes 128000 tokens. Set model.contextWindow.',
      },
    ]);
  });

  it("notes when compaction is off", async () => {
    const root = await project(
      ', model: { provider: "openai", name: "gpt-5" }, compaction: { enabled: false }',
    );

    expect(await windowDiagnostics(root)).toEqual([
      {
        severity: "ok",
        message:
          "Context compaction is off, so a thread longer than the model's context window fails.",
      },
    ]);
  });
});
