import { mkdir, mkdtemp, rmdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ARTIFACT_TOOL_NAMES,
  getProjectPaths,
  getProjectRelativePaths,
  loadProject,
  PROJECT_LAYOUT,
  REQUIRED_PROJECT_DIRECTORIES,
  validateProject,
} from "./index.js";

async function writeValidProject(root: string, options: { configBody?: string } = {}) {
  await mkdir(join(root, "skills"), { recursive: true });
  await mkdir(join(root, "tools"), { recursive: true });
  await mkdir(join(root, "evals"), { recursive: true });
  await mkdir(join(root, "artifacts"), { recursive: true });
  await mkdir(join(root, "memory"), { recursive: true });

  await writeFile(
    join(root, "plico.config.ts"),
    options.configBody ??
      [
        "export default {",
        "  schemaVersion: 1,",
        '  name: "Internal Ops Agent",',
        '  template: "internal-ops",',
        "} as const;",
        "",
      ].join("\n"),
    "utf8",
  );

  await writeFile(
    join(root, "agent.md"),
    [
      "# Internal Ops Agent",
      "",
      "This project is organized file-first.",
      "",
      "Use the local Markdown instructions as the source of truth.",
      "",
    ].join("\n"),
    "utf8",
  );
}

describe("Project Layout", () => {
  it("exposes the source project roles and root-based paths", () => {
    const root = join(tmpdir(), "plico-layout");

    expect(PROJECT_LAYOUT).toEqual({
      configFile: "plico.config.ts",
      agentFile: "agent.md",
      directories: {
        skills: "skills",
        tools: "tools",
        evals: "evals",
        artifacts: "artifacts",
        memory: "memory",
      },
    });
    expect(REQUIRED_PROJECT_DIRECTORIES).toEqual([
      "skills",
      "tools",
      "evals",
      "artifacts",
      "memory",
    ]);
    expect(getProjectRelativePaths()).toEqual({
      configFile: "plico.config.ts",
      agentFile: "agent.md",
      directories: PROJECT_LAYOUT.directories,
    });
    expect(getProjectPaths(root)).toEqual({
      configFile: join(root, "plico.config.ts"),
      agentFile: join(root, "agent.md"),
      directories: {
        skills: join(root, "skills"),
        tools: join(root, "tools"),
        evals: join(root, "evals"),
        artifacts: join(root, "artifacts"),
        memory: join(root, "memory"),
      },
    });
  });
});

describe("validateProject", () => {
  it("defaults artifact access to read-write and retains explicit access settings", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-artifact-access-"));
    await writeValidProject(root);

    expect((await loadProject(root)).config.artifacts).toEqual({ access: "read-write" });

    await writeValidProject(root, {
      configBody:
        'export default { schemaVersion: 1, name: "Demo", artifacts: { access: "read-only" } };',
    });
    expect((await loadProject(root)).config.artifacts).toEqual({ access: "read-only" });

    await writeValidProject(root, {
      configBody:
        'export default { schemaVersion: 1, name: "Demo", artifacts: { access: "unknown" } };',
    });
    expect((await validateProject(root)).errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ message: expect.stringContaining("Expected artifacts.access") }),
      ]),
    );
  });

  it("keeps the artifact tools a project lists and rejects unknown names", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-artifact-tools-"));
    await writeValidProject(root, {
      configBody:
        'export default { schemaVersion: 1, name: "Demo", artifacts: { access: "read-write", tools: ["read_file", "search_files"] } };',
    });
    expect((await loadProject(root)).config.artifacts).toEqual({
      access: "read-write",
      tools: ["read_file", "search_files"],
    });

    await writeValidProject(root, {
      configBody:
        'export default { schemaVersion: 1, name: "Demo", artifacts: { access: "read-write", tools: ["read_file", "copy_file"] } };',
    });
    expect((await validateProject(root)).errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ message: expect.stringContaining("unknown: copy_file") }),
      ]),
    );
  });

  it.each(ARTIFACT_TOOL_NAMES)(
    "reserves built-in artifact tool name %s for Plico",
    async (name) => {
      const root = await mkdtemp(join(tmpdir(), "plico-reserved-artifact-tool-"));
      await writeValidProject(root);
      await writeFile(
        join(root, "tools", "conflict.tool.ts"),
        `export default { name: ${JSON.stringify(name)}, description: "Project tool", inputSchema: { type: "object" }, capabilities: [], approval: { required: false }, handler: () => [] };`,
      );

      expect((await validateProject(root)).errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ message: expect.stringContaining(`"${name}" is reserved`) }),
        ]),
      );
    },
  );

  it("reserves the built-in task tool name for Plico", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-reserved-task-tool-"));
    await writeValidProject(root);
    await writeFile(
      join(root, "tools", "conflict.tool.ts"),
      `export default { name: "task", description: "Project tool", inputSchema: { type: "object" }, capabilities: [], approval: { required: false }, handler: () => [] };`,
    );

    expect((await validateProject(root)).errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ message: expect.stringContaining(`"task" is reserved`) }),
      ]),
    );
  });

  it("validates and retains the execution lease setting", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await writeValidProject(root, {
      configBody:
        'export default { schemaVersion: 1, name: "Demo", execution: { leaseMs: 1234 } };',
    });
    expect((await validateProject(root)).project?.config.execution).toEqual({ leaseMs: 1234 });
    await writeValidProject(root, {
      configBody: 'export default { schemaVersion: 1, name: "Demo", execution: { leaseMs: 0 } };',
    });
    expect((await validateProject(root)).ok).toBe(false);
  });

  it("loads a computed config export from plico.config.ts", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await writeValidProject(root, {
      configBody: [
        'const parts = ["Internal", "Ops", "Agent"];',
        'const name = parts.join(" ");',
        "export default {",
        "  schemaVersion: 1,",
        "  name,",
        '  template: "internal-ops",',
        "} as const;",
        "",
      ].join("\n"),
    });

    const project = await loadProject(root);

    expect(project.config.name).toBe("Internal Ops Agent");
    expect(project.config.template).toBe("internal-ops");
  });

  it("rejects a config without a default export", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await writeValidProject(root, {
      configBody: [
        "export const schemaVersion = 1;",
        'export const name = "Internal Ops Agent";',
        "",
      ].join("\n"),
    });

    const result = await validateProject(root);

    expect(result.ok).toBe(false);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "plico.config.ts",
          message: "Missing default export in plico.config.ts",
          severity: "error",
        }),
      ]),
    );
  });

  it("rejects a malformed default export", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await writeValidProject(root, {
      configBody: ['export default "nope";', ""].join("\n"),
    });

    const result = await validateProject(root);

    expect(result.ok).toBe(false);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "plico.config.ts",
          message: "Expected default export to be an object",
          severity: "error",
        }),
      ]),
    );
  });

  it("rejects a config that throws during load", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await writeValidProject(root, {
      configBody: ['throw new Error("boom");', ""].join("\n"),
    });

    const result = await validateProject(root);

    expect(result.ok).toBe(false);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "plico.config.ts",
          message: expect.stringContaining("Failed to load plico.config.ts: boom"),
          severity: "error",
        }),
      ]),
    );
  });

  it("preserves multiline config load errors in validation diagnostics", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-config-lines-"));
    await writeValidProject(root, { configBody: 'throw new Error("a\\nb at line 3");' });

    const result = await validateProject(root);

    expect(result.errors[0]?.message).toContain("b at line 3");
  });

  it("accepts a valid internal-ops project", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await writeValidProject(root);

    const result = await validateProject(root);

    expect(result.ok).toBe(true);
    expect(result.issues).toHaveLength(0);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
    expect(result.project?.config.name).toBe("Internal Ops Agent");
  });

  it("rejects tool modules that declare the same shorthand name", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await writeValidProject(root);
    const tool = (name: string) =>
      [
        `const name = "${name}";`,
        "export default {",
        "  name,",
        '  description: "A test tool.",',
        '  inputSchema: { type: "object" },',
        "  capabilities: [],",
        "  approval: { required: false },",
        "  handler: async () => ({}),",
        "} as const;",
        "",
      ].join("\n");
    await writeFile(join(root, "tools", "a.tool.ts"), tool("lookup"));
    await writeFile(join(root, "tools", "b.tool.ts"), tool("lookup"));

    const result = await validateProject(root);

    expect(result.ok).toBe(false);
    expect(result.errors).toContainEqual({
      path: "tools/b.tool.ts",
      message: 'Duplicate tool name "lookup" declared in tools/a.tool.ts and tools/b.tool.ts',
      severity: "error",
    });
  });

  it("reports a tools path that is a file without aborting validation", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await writeValidProject(root);
    await rmdir(join(root, "tools"));
    await writeFile(join(root, "tools"), "not a directory");

    const result = await validateProject(root);

    expect(result.errors).toContainEqual({
      path: "tools",
      message: "Expected tools to be a directory",
      severity: "error",
    });
  });

  it("uses a later object spread when checking effective tool names", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await writeValidProject(root);
    await writeFile(
      join(root, "tools", "a.tool.ts"),
      [
        'const overrides = { name: "resolve" };',
        "export default {",
        '  name: "lookup",',
        "  ...overrides,",
        '  description: "A test tool.",',
        '  inputSchema: { type: "object" },',
        "  capabilities: [],",
        "  approval: { required: false },",
        "  handler: async () => ({}),",
        "} as const;",
        "",
      ].join("\n"),
    );
    await writeFile(
      join(root, "tools", "b.tool.ts"),
      [
        "export default {",
        '  name: "lookup",',
        '  description: "A test tool.",',
        '  inputSchema: { type: "object" },',
        "  capabilities: [],",
        "  approval: { required: false },",
        "  handler: async () => ({}),",
        "} as const;",
        "",
      ].join("\n"),
    );

    const result = await validateProject(root);

    expect(result.errors.some((issue) => issue.message.includes("Duplicate tool name"))).toBe(
      false,
    );
  });

  it("finishes validation when tool object and name aliases are circular", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await writeValidProject(root);
    await writeFile(
      join(root, "tools", "object-cycle.tool.ts"),
      ["const tool = otherTool;", "const otherTool = tool;", "export default tool;", ""].join("\n"),
    );
    await writeFile(
      join(root, "tools", "name-cycle.tool.ts"),
      [
        "const name = otherName;",
        "const otherName = name;",
        "export default {",
        "  name,",
        '  description: "A test tool.",',
        '  inputSchema: { type: "object" },',
        "  capabilities: [],",
        "  approval: { required: false },",
        "  handler: async () => ({}),",
        "} as const;",
        "",
      ].join("\n"),
    );

    const result = await validateProject(root);

    expect(result.project?.config.name).toBe("Internal Ops Agent");
  });

  it("rejects a project without plico.config.ts", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await mkdir(join(root, "skills"), { recursive: true });
    await mkdir(join(root, "tools"), { recursive: true });
    await mkdir(join(root, "evals"), { recursive: true });
    await mkdir(join(root, "artifacts"), { recursive: true });
    await mkdir(join(root, "memory"), { recursive: true });
    await writeFile(join(root, "agent.md"), "# Agent", "utf8");

    const result = await validateProject(root);

    expect(result.ok).toBe(false);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "plico.config.ts",
          message: "Missing required file: plico.config.ts",
          severity: "error",
        }),
      ]),
    );
  });

  it("rejects a config missing required fields", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await mkdir(join(root, "skills"), { recursive: true });
    await mkdir(join(root, "tools"), { recursive: true });
    await mkdir(join(root, "evals"), { recursive: true });
    await mkdir(join(root, "artifacts"), { recursive: true });
    await mkdir(join(root, "memory"), { recursive: true });

    await writeFile(
      join(root, "plico.config.ts"),
      ["export default { schemaVersion: 1 } as const;", ""].join("\n"),
      "utf8",
    );
    await writeFile(join(root, "agent.md"), "# Agent", "utf8");

    const result = await validateProject(root);

    expect(result.ok).toBe(false);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "plico.config.ts",
          message: "Missing required field: name",
          severity: "error",
        }),
      ]),
    );
  });

  it("rejects configs with wrong field types", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await mkdir(join(root, "skills"), { recursive: true });
    await mkdir(join(root, "tools"), { recursive: true });
    await mkdir(join(root, "evals"), { recursive: true });
    await mkdir(join(root, "artifacts"), { recursive: true });
    await mkdir(join(root, "memory"), { recursive: true });

    await writeFile(
      join(root, "plico.config.ts"),
      ["export default {", '  schemaVersion: "1",', "  name: 123,", "} as const;", ""].join("\n"),
      "utf8",
    );
    await writeFile(join(root, "agent.md"), "# Agent", "utf8");

    const result = await validateProject(root);

    expect(result.ok).toBe(false);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "plico.config.ts",
          message: "Expected schemaVersion to be an integer",
          severity: "error",
        }),
        expect.objectContaining({
          path: "plico.config.ts",
          message: "Expected name to be a string",
          severity: "error",
        }),
      ]),
    );
  });

  it("rejects a project without agent.md", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await mkdir(join(root, "skills"), { recursive: true });
    await mkdir(join(root, "tools"), { recursive: true });
    await mkdir(join(root, "evals"), { recursive: true });
    await mkdir(join(root, "artifacts"), { recursive: true });
    await mkdir(join(root, "memory"), { recursive: true });

    await writeFile(
      join(root, "plico.config.ts"),
      [
        "export default {",
        "  schemaVersion: 1,",
        '  name: "Internal Ops Agent",',
        "} as const;",
        "",
      ].join("\n"),
      "utf8",
    );

    const result = await validateProject(root);

    expect(result.ok).toBe(false);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "agent.md",
          message: "Missing required file: agent.md",
          severity: "error",
        }),
      ]),
    );
  });

  it("rejects an empty agent.md", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await mkdir(join(root, "skills"), { recursive: true });
    await mkdir(join(root, "tools"), { recursive: true });
    await mkdir(join(root, "evals"), { recursive: true });
    await mkdir(join(root, "artifacts"), { recursive: true });
    await mkdir(join(root, "memory"), { recursive: true });

    await writeFile(
      join(root, "plico.config.ts"),
      [
        "export default {",
        "  schemaVersion: 1,",
        '  name: "Internal Ops Agent",',
        "} as const;",
        "",
      ].join("\n"),
      "utf8",
    );
    await writeFile(join(root, "agent.md"), "   \n", "utf8");

    const result = await validateProject(root);

    expect(result.ok).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "agent.md",
          message: "agent.md must not be empty",
          severity: "error",
        }),
      ]),
    );
  });

  it("warns when agent.md looks like placeholder content", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await writeValidProject(root, {
      configBody: [
        "export default {",
        "  schemaVersion: 1,",
        '  name: "Internal Ops Agent",',
        "} as const;",
        "",
      ].join("\n"),
    });
    await writeFile(join(root, "agent.md"), "# Agent\n\nFollow the project instructions.", "utf8");

    const result = await validateProject(root);

    expect(result.ok).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "agent.md",
          message: "agent.md looks like placeholder content",
          severity: "warning",
        }),
      ]),
    );
  });

  it("rejects a project missing required directories", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await writeFile(
      join(root, "plico.config.ts"),
      [
        "export default {",
        "  schemaVersion: 1,",
        '  name: "Internal Ops Agent",',
        "} as const;",
        "",
      ].join("\n"),
      "utf8",
    );
    await writeFile(join(root, "agent.md"), "# Agent", "utf8");

    const result = await validateProject(root);

    expect(result.ok).toBe(false);
    expect(result.issues.map((issue) => issue.path)).toEqual(
      expect.arrayContaining(["skills", "tools", "evals", "artifacts", "memory"]),
    );
  });

  it("rejects unsupported schema versions", async () => {
    const root = await mkdtemp(join(tmpdir(), "plico-core-"));
    await mkdir(join(root, "skills"), { recursive: true });
    await mkdir(join(root, "tools"), { recursive: true });
    await mkdir(join(root, "evals"), { recursive: true });
    await mkdir(join(root, "artifacts"), { recursive: true });
    await mkdir(join(root, "memory"), { recursive: true });

    await writeFile(
      join(root, "plico.config.ts"),
      [
        "export default {",
        "  schemaVersion: 2,",
        '  name: "Internal Ops Agent",',
        "} as const;",
        "",
      ].join("\n"),
      "utf8",
    );
    await writeFile(join(root, "agent.md"), "# Agent", "utf8");

    const result = await validateProject(root);

    expect(result.ok).toBe(false);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "plico.config.ts",
          message: "Unsupported schemaVersion. Expected 1.",
          severity: "error",
        }),
      ]),
    );
  });
});
