import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { validateProject } from "./index.js";

async function project(fields: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "plico-limits-config-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory"])
    await mkdir(join(root, dir), { recursive: true });
  await writeFile(
    join(root, "plico.config.ts"),
    `export default { schemaVersion: 1, name: "Limits", ${fields} };`,
  );
  await writeFile(join(root, "agent.md"), "# Limits\n\nHelp with internal operations.\n");
  return root;
}

describe("limits config", () => {
  it("accepts a token and a time budget", async () => {
    const result = await validateProject(
      await project("limits: { maxTokens: 200000, maxDurationMs: 600000 }"),
    );

    expect(result.errors).toEqual([]);
    expect(result.project?.config.limits).toEqual({ maxTokens: 200000, maxDurationMs: 600000 });
  });

  it.each([
    ["a zero token budget", "limits: { maxTokens: 0 }"],
    ["a fractional time budget", "limits: { maxDurationMs: 1.5 }"],
    ["a spend limit", "limits: { maxCost: 5 }"],
    ["a non-object", "limits: 100"],
  ])("rejects %s", async (_label, fields) => {
    const result = await validateProject(await project(fields));

    expect(result.ok).toBe(false);
    expect(result.errors[0]?.message).toContain("Expected limits");
  });
});
