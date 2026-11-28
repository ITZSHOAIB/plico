import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadProject } from "@plico-ai/core";
import { describe, expect, it } from "vitest";
import { discoverTools } from "../index.js";

const toolSource = (name: string) =>
  [
    "export default {",
    `  name: "${name}",`,
    '  description: "A tool.",',
    '  inputSchema: { type: "object", properties: {}, additionalProperties: false },',
    "  capabilities: [],",
    "  approval: { required: false },",
    "  handler: async () => ({}),",
    "};",
    "",
  ].join("\n");

async function scaffold(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "plico-tools-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory"]) {
    await mkdir(join(root, dir), { recursive: true });
  }
  await writeFile(
    join(root, "plico.config.ts"),
    'export default { schemaVersion: 1, name: "Demo" } as const;\n',
  );
  await writeFile(join(root, "agent.md"), "# Demo\n");
  return root;
}

describe("discoverTools", () => {
  it("normalizes Zod inputs to JSON Schema and validates with the declared schema", async () => {
    const root = await scaffold();
    await writeFile(join(root, "package.json"), '{"type":"module"}\n');
    await symlink(
      fileURLToPath(new URL("../../node_modules", import.meta.url)),
      join(root, "node_modules"),
      "junction",
    );
    await writeFile(
      join(root, "tools", "zod.tool.ts"),
      [
        'import { z } from "zod";',
        "export default {",
        '  name: "zod_input",',
        '  description: "A Zod input tool.",',
        "  inputSchema: z.object({ title: z.string().min(3) }),",
        "  capabilities: [],",
        "  approval: { required: false },",
        "  handler: async (input) => input,",
        "};",
      ].join("\n"),
    );

    const [tool] = await discoverTools(await loadProject(root));

    expect(tool?.inputSchema).toMatchObject({
      type: "object",
      properties: { title: { type: "string", minLength: 3 } },
      required: ["title"],
    });
    await expect(tool?.validateInput({ title: "no" })).resolves.toMatch(/title/i);
    await expect(tool?.validateInput({ title: "valid" })).resolves.toBeUndefined();
  });

  it("rejects a Zod 3 schema with a message that points to Zod 4", async () => {
    const root = await scaffold();
    await writeFile(join(root, "package.json"), '{"type":"module"}\n');
    await symlink(
      fileURLToPath(new URL("../../node_modules", import.meta.url)),
      join(root, "node_modules"),
      "junction",
    );
    await writeFile(
      join(root, "tools", "zod-v3.tool.ts"),
      [
        'import { z } from "zod/v3";',
        "export default {",
        '  name: "zod_v3_input",',
        '  description: "A Zod 3 input tool.",',
        "  inputSchema: z.object({ title: z.string() }),",
        "  capabilities: [],",
        "  approval: { required: false },",
        "  handler: async (input) => input,",
        "};",
      ].join("\n"),
    );

    await expect(discoverTools(await loadProject(root))).rejects.toThrow(/Zod 4/);
  });

  it("validates keywords from full JSON Schema", async () => {
    const root = await scaffold();
    await writeFile(
      join(root, "tools", "json-schema.tool.ts"),
      [
        "export default {",
        '  name: "json_schema_input",',
        '  description: "A JSON Schema input tool.",',
        '  inputSchema: { type: "object", properties: { title: { type: "string", minLength: 3 } }, required: ["title"], additionalProperties: false },',
        "  capabilities: [],",
        "  approval: { required: false },",
        "  handler: async (input) => input,",
        "};",
      ].join("\n"),
    );

    const [tool] = await discoverTools(await loadProject(root));

    await expect(tool?.validateInput({ title: 5 })).resolves.toMatch(/title/i);
    await expect(tool?.validateInput({ title: "no" })).resolves.toMatch(/title/i);
    await expect(tool?.validateInput({ title: "valid" })).resolves.toBeUndefined();
  });

  it("loads a TypeScript tool and sibling import in plain Node without project package.json", async () => {
    const root = await scaffold();
    await writeFile(join(root, "tools", "helper.ts"), 'export const toolName = "plain_node";\n');
    await writeFile(
      join(root, "tools", "plain-node.tool.ts"),
      [
        'import { toolName } from "./helper.ts";',
        "export default {",
        "  name: toolName,",
        '  description: "A tool.",',
        '  inputSchema: { type: "object", properties: {}, additionalProperties: false },',
        "  capabilities: [],",
        "  approval: { required: false },",
        "  handler: async () => ({}),",
        "};",
      ].join("\n"),
    );
    const runtimeModule = fileURLToPath(new URL("../../dist/tools/load.js", import.meta.url));
    const toolPath = join(root, "tools", "plain-node.tool.ts");
    const script = [
      `import { loadToolFile } from ${JSON.stringify(pathToFileURL(runtimeModule).href)};`,
      `const tool = await loadToolFile(${JSON.stringify(toolPath)}, "tools/plain-node.tool.ts");`,
      'if (tool.name !== "plain_node") throw new Error("Unexpected tool name: " + tool.name);',
    ].join("\n");
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
      cwd: root,
      encoding: "utf8",
    });

    expect(result.status, result.stderr).toBe(0);
  });

  it("reloads an edited tool when loaded again", async () => {
    const root = await scaffold();
    await writeFile(join(root, "package.json"), '{"type":"module"}\n');
    const toolPath = join(root, "tools", "changing.tool.ts");
    await writeFile(toolPath, toolSource("before_edit"));

    const project = await loadProject(root);
    const first = (await discoverTools(project))[0];
    await writeFile(toolPath, toolSource("after_edit"));
    const second = (await discoverTools(project))[0];

    expect(first?.name).toBe("before_edit");
    expect(second?.name).toBe("after_edit");
  });

  it("rejects two tool files that declare the same tool name", async () => {
    const root = await scaffold();
    await writeFile(join(root, "tools", "a.tool.ts"), toolSource("lookup"));
    await writeFile(join(root, "tools", "b.tool.ts"), toolSource("lookup"));

    await expect(discoverTools(await loadProject(root))).rejects.toThrow(
      /Duplicate tool name "lookup".*a\.tool\.ts.*b\.tool\.ts/,
    );
  });

  it("ignores directories whose names look like tool files", async () => {
    const root = await scaffold();
    await mkdir(join(root, "tools", "folder.tool.ts"));
    await writeFile(join(root, "tools", "real.tool.ts"), toolSource("real"));

    const tools = await discoverTools(await loadProject(root));

    expect(tools.map((tool) => tool.name)).toEqual(["real"]);
  });

  it("loads tools with sibling and npm package imports", async () => {
    const root = await scaffold();
    await symlink(
      fileURLToPath(new URL("../../node_modules", import.meta.url)),
      join(root, "node_modules"),
      "junction",
    );
    await writeFile(join(root, "tools", "helper.ts"), 'export const toolName = "with_imports";\n');
    await writeFile(
      join(root, "tools", "with-imports.tool.ts"),
      [
        'import { toolName } from "./helper.ts";',
        'import { tool } from "ai";',
        "export default {",
        "  name: toolName,",
        '  description: "A tool.",',
        '  inputSchema: { type: "object", properties: {}, additionalProperties: false },',
        "  capabilities: [],",
        "  approval: { required: false },",
        '  handler: async () => ({ imported: await tool({ execute: async () => "called" }).execute() }),',
        "};",
      ].join("\n"),
    );

    const tools = await discoverTools(await loadProject(root));

    expect(tools[0]).toMatchObject({ name: "with_imports" });
    await expect(
      tools[0]?.handler(
        {},
        {
          signal: new AbortController().signal,
          idempotencyKey: "test",
          artifacts: {
            async read() {
              return undefined;
            },
            async write(path) {
              return { path, version: 1 };
            },
            async list() {
              return [];
            },
            async copy(_from, to) {
              return { path: to, version: 1 };
            },
            async move(_from, to) {
              return { path: to, version: 1 };
            },
            async delete(path) {
              return { path, version: 2 };
            },
          },
        },
      ),
    ).resolves.toEqual({ imported: "called" });
  });
});
