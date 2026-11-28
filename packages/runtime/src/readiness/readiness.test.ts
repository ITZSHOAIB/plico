import { mkdir, mkdtemp, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkReadiness, createSqliteEventStore } from "../index.js";
import { project, serverFile, ticket } from "../testing/mcp-project.js";

async function scaffold(options: { tools?: boolean; config?: string } = {}): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "plico-readiness-unit-"));
  for (const dir of ["skills", "evals", "artifacts", "memory"]) {
    await mkdir(join(root, dir), { recursive: true });
  }
  if (options.tools !== false) await mkdir(join(root, "tools"), { recursive: true });
  await writeFile(
    join(root, "plico.config.ts"),
    options.config ?? 'export default { schemaVersion: 1, name: "Demo" } as const;\n',
  );
  await writeFile(join(root, "agent.md"), "# Demo\n");
  return root;
}

describe("checkReadiness", () => {
  it("reports MCP connectivity and exposes configured tools with approval policy", async () => {
    const { root } = await project({
      tickets: {
        transport: "stdio",
        command: process.execPath,
        args: [join(process.cwd(), "packages/runtime/src/testing/mcp-server.mjs")],
        tools: ["get_ticket"],
      },
    });
    await writeFile(join(root, "mcp-fixture.json"), JSON.stringify({ tools: [ticket] }));
    const report = await checkReadiness(root);
    expect(report.diagnostics).toContainEqual(
      expect.objectContaining({ subsystem: "mcp.tickets", severity: "ok" }),
    );
  });
  it("reports an unreachable MCP server without failing the readiness check", async () => {
    const { root } = await project({
      tickets: {
        transport: "stdio",
        command: process.execPath,
        args: ["-e", "process.exit(1)"],
        tools: ["get_ticket"],
      },
    });

    const report = await checkReadiness(root);

    expect(report.diagnostics).toContainEqual(
      expect.objectContaining({ subsystem: "mcp.tickets", severity: "error" }),
    );
  });

  it("reports an allowlisted MCP tool that the server does not advertise", async () => {
    const { root } = await project({
      tickets: {
        transport: "stdio",
        command: process.execPath,
        args: [serverFile],
        tools: ["get_ticket"],
      },
    });
    await writeFile(join(root, "mcp-fixture.json"), JSON.stringify({ tools: [] }));

    const report = await checkReadiness(root);

    expect(report.diagnostics).toContainEqual(
      expect.objectContaining({
        subsystem: "mcp.tickets",
        severity: "error",
        message: expect.stringContaining("get_ticket"),
      }),
    );
  });

  it("reports a diagnostic instead of throwing when tools/ is missing", async () => {
    const root = await scaffold({ tools: false });

    const report = await checkReadiness(root);

    expect(report.diagnostics.some((d) => d.severity === "error")).toBe(true);
  });

  it("does not create files or directories while checking", async () => {
    const root = await scaffold();
    const before = await readdir(root, { recursive: true });

    await checkReadiness(root);

    expect(await readdir(root, { recursive: true })).toEqual(before);
  });

  it("treats an attached event store as persistence being available", async () => {
    const root = await scaffold();
    const databasePath = join(root, "elsewhere.sqlite");
    const eventStore = createSqliteEventStore({ databasePath });

    const report = await checkReadiness(root, { eventStore });

    const persistence = report.diagnostics.filter((d) => d.subsystem === "persistence.storage");
    expect(persistence.map((d) => d.severity)).toEqual(["ok"]);
  });

  it("reports the configured model-facing artifact access", async () => {
    const root = await scaffold({
      config:
        'export default { schemaVersion: 1, name: "Demo", artifacts: { access: "read-only" } } as const;\n',
    });

    const report = await checkReadiness(root);

    expect(report.diagnostics).toContainEqual({
      severity: "ok",
      subsystem: "artifacts.access",
      path: "plico.config.ts",
      message: 'Model-facing artifact tools access is "read-only"; offering list_files, read_file.',
    });
  });

  it("reports the opt-in artifact tools that access leaves offered", async () => {
    const root = await scaffold({
      config:
        'export default { schemaVersion: 1, name: "Demo", artifacts: { access: "read-only", tools: ["read_file", "search_files", "delete_file"] } } as const;\n',
    });

    const report = await checkReadiness(root);

    expect(report.diagnostics).toContainEqual({
      severity: "ok",
      subsystem: "artifacts.access",
      path: "plico.config.ts",
      message:
        'Model-facing artifact tools access is "read-only"; offering read_file, search_files.',
    });
  });

  it("accepts approval policy for built-in artifact tools", async () => {
    const root = await scaffold({
      config:
        'export default { schemaVersion: 1, name: "Demo", artifacts: { access: "read-write", tools: ["read_file", "delete_file"] }, approvals: { tools: { delete_file: "required" } } } as const;\n',
    });

    const report = await checkReadiness(root);

    expect(
      report.diagnostics.filter(
        (d) => d.subsystem === "approvals.policy" && d.severity === "warning",
      ),
    ).toEqual([]);
  });

  it("warns when approval policy refers to a tool that is not declared", async () => {
    const root = await scaffold({
      config:
        'export default { schemaVersion: 1, name: "Demo", approvals: { tools: { delelte_ticket: "required" } } } as const;\n',
    });

    const report = await checkReadiness(root);

    expect(report.diagnostics).toContainEqual({
      severity: "warning",
      subsystem: "approvals.policy",
      path: "plico.config.ts",
      message: 'Approval policy refers to undeclared tool "delelte_ticket".',
    });
  });

  it("warns when policy attempts to disable a tool-declared approval", async () => {
    const root = await scaffold({
      config:
        'export default { schemaVersion: 1, name: "Demo", approvals: { tools: { delete_ticket: "none" } } } as const;\n',
    });
    await writeFile(
      join(root, "tools", "delete-ticket.tool.ts"),
      'export default { name: "delete_ticket", description: "Delete a ticket", inputSchema: { type: "object" }, capabilities: ["ticket:delete"], approval: { required: true }, handler: async () => ({}) };\n',
    );

    const report = await checkReadiness(root);

    expect(report.diagnostics).toContainEqual({
      severity: "warning",
      subsystem: "approvals.policy",
      message:
        'Tool "delete_ticket" requires approval in its declaration; the "none" override has no effect.',
    });
  });

  it("warns when a delegated specialist inherits a tool that needs approval", async () => {
    const root = await scaffold();
    await mkdir(join(root, "agents"));
    await writeFile(
      join(root, "agent.md"),
      "---\nagents: [researcher, writer]\ntools: []\n---\n# Demo\n",
    );
    await writeFile(
      join(root, "agents", "researcher.md"),
      "---\ndescription: Finds facts.\n---\nResearch.\n",
    );
    await writeFile(
      join(root, "agents", "writer.md"),
      "---\ndescription: Writes.\ntools: []\n---\nWrite.\n",
    );
    await writeFile(
      join(root, "tools", "delete-ticket.tool.ts"),
      'export default { name: "delete_ticket", description: "Delete a ticket", inputSchema: { type: "object" }, capabilities: ["ticket:delete"], approval: { required: true }, handler: async () => ({}) };\n',
    );

    const report = await checkReadiness(root);

    const warnings = report.diagnostics.filter((d) => d.subsystem === "agents.tools");
    expect(warnings).toEqual([
      expect.objectContaining({
        severity: "warning",
        path: "agents/researcher.md",
        message: expect.stringContaining(
          'Agent "researcher" is delegated to and inherits every project tool, including "delete_ticket"',
        ),
      }),
    ]);
  });

  it("warns when a supervisor inherits every project tool", async () => {
    const root = await scaffold();
    await mkdir(join(root, "agents"));
    await writeFile(join(root, "agent.md"), "---\nagents: [researcher]\n---\n# Demo\n");
    await writeFile(
      join(root, "agents", "researcher.md"),
      "---\ndescription: Finds facts.\ntools: []\n---\nResearch.\n",
    );
    await writeFile(
      join(root, "tools", "lookup.tool.ts"),
      'export default { name: "lookup", description: "Look up", inputSchema: { type: "object" }, capabilities: [], approval: { required: false }, handler: async () => ({}) };\n',
    );

    const report = await checkReadiness(root);

    expect(report.diagnostics.filter((d) => d.subsystem === "agents.tools")).toEqual([
      expect.objectContaining({
        severity: "warning",
        path: "agent.md",
        message: expect.stringContaining('Agent "main" delegates and inherits every project tool'),
      }),
    ]);
  });

  it("checks credentials for each provider an agent uses", async () => {
    const root = await scaffold({
      config:
        'export default { schemaVersion: 1, name: "Demo", model: { provider: "openai", name: "a" } } as const;\n',
    });
    await mkdir(join(root, "agents"));
    await writeFile(
      join(root, "agents", "writer.md"),
      "---\nmodel:\n  provider: anthropic\n  name: small\n---\nWrite.\n",
    );
    const saved = { ...process.env };
    process.env.OPENAI_API_KEY = "x";
    delete process.env.ANTHROPIC_API_KEY;
    try {
      const report = await checkReadiness(root);
      expect(report.diagnostics).toContainEqual(
        expect.objectContaining({
          severity: "warning",
          subsystem: "provider.credentials",
          path: "agents/writer.md",
          message: 'Set ANTHROPIC_API_KEY to run the model of agent "writer".',
        }),
      );
    } finally {
      process.env = saved;
    }
  });

  it("does not report a policy target as undeclared when a tool fails to load", async () => {
    const root = await scaffold({
      config:
        'export default { schemaVersion: 1, name: "Demo", approvals: { tools: { broken_tool: "required" } } } as const;\n',
    });
    await writeFile(join(root, "tools", "broken.tool.ts"), "export default { name: ;\n");

    const report = await checkReadiness(root);
    const policy = report.diagnostics.filter(
      (diagnostic) => diagnostic.subsystem === "approvals.policy",
    );

    expect(policy.some((diagnostic) => diagnostic.message.includes("undeclared tool"))).toBe(false);
  });

  it("reports duplicate tool names with the same message as project validation", async () => {
    const root = await scaffold();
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

    const report = await checkReadiness(root);

    expect(report.diagnostics).toContainEqual({
      severity: "error",
      subsystem: "tools.discovery",
      path: "tools/b.tool.ts",
      message: 'Duplicate tool name "lookup" declared in tools/a.tool.ts and tools/b.tool.ts',
    });
  });
});
