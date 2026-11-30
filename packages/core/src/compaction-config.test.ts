import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { resolveAgentModel, validateProject } from "./index.js";

async function project(fields: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "plico-compaction-config-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory"])
    await mkdir(join(root, dir), { recursive: true });
  await writeFile(
    join(root, "plico.config.ts"),
    `export default { schemaVersion: 1, name: "Compaction", ${fields} };`,
  );
  await writeFile(join(root, "agent.md"), "# Compaction\n\nHelp with internal operations.\n");
  return root;
}

describe("compaction config", () => {
  it("accepts compaction settings and a model context window", async () => {
    const result = await validateProject(
      await project(
        'model: { provider: "openai", name: "gpt-5", contextWindow: 400000 }, compaction: { enabled: true, threshold: 0.7, model: "openai:gpt-5-mini" }',
      ),
    );

    expect(result.errors).toEqual([]);
    expect(result.project?.config.model?.contextWindow).toBe(400000);
    expect(result.project?.config.compaction).toEqual({
      enabled: true,
      threshold: 0.7,
      model: "openai:gpt-5-mini",
    });
  });

  it.each([
    ["a threshold of 1", "compaction: { threshold: 1 }"],
    ["a non-boolean enabled", 'compaction: { enabled: "yes" }'],
    ["a model without a provider", 'compaction: { model: "gpt-5-mini" }'],
    ["an unknown key", "compaction: { keep: 3 }"],
  ])("rejects %s", async (_label, fields) => {
    const result = await validateProject(await project(fields));

    expect(result.ok).toBe(false);
    expect(result.errors[0]?.message).toContain("Expected compaction");
  });

  it("rejects a context window that is not a positive integer", async () => {
    const result = await validateProject(
      await project('model: { provider: "openai", name: "gpt-5", contextWindow: 0 }'),
    );

    expect(result.ok).toBe(false);
    expect(result.errors[0]?.message).toContain("model.contextWindow");
  });
});

describe("agent context windows", () => {
  const project = { provider: "openai", name: "gpt-5", contextWindow: 400000 };

  it("keeps the project's window for an agent on the same model", () => {
    expect(resolveAgentModel(project, { maxSteps: 4 })?.contextWindow).toBe(400000);
  });

  it("drops it for an agent on another model", () => {
    expect(resolveAgentModel(project, { name: "gpt-5-mini" })?.contextWindow).toBeUndefined();
  });
});
