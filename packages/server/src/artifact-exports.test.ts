import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createSqliteEventStore, runProject } from "@plico-ai/runtime";
import { afterEach, describe, expect, it } from "vitest";
import { createTestServer } from "./testing/test-server.js";

const servers: Server[] = [];

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map((server) => new Promise((resolve) => server.close(resolve))),
  );
});

async function startArtifactProject() {
  const root = await mkdtemp(join(tmpdir(), "plico-artifact-export-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory"]) {
    await mkdir(join(root, dir), { recursive: true });
  }
  await writeFile(
    join(root, "plico.config.ts"),
    'export default { schemaVersion: 1, name: "Demo" } as const;\n',
  );
  await writeFile(join(root, "agent.md"), "# Demo\n");
  const eventStore = createSqliteEventStore({ databasePath: join(root, "state.sqlite") });
  const api = await createTestServer({ projectRoot: root, eventStore });
  const server = createServer(api.requestListener);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    eventStore,
    root,
  };
}

async function exportFile(project: Awaited<ReturnType<typeof startArtifactProject>>, path: string) {
  const result = await runProject(project.root, {
    eventStore: project.eventStore,
    script: [
      { type: "artifact.write", files: [{ path, content: "export me", mimeType: "text/html" }] },
    ],
  });
  const url = new URL(`/v1/runs/${result.runId}/workspace/exports`, project.baseUrl);
  url.searchParams.set("path", path);
  return fetch(url);
}

describe("artifact exports", () => {
  it("marks HTML content as nosniff and serves it as a download", async () => {
    const project = await startArtifactProject();
    const response = await exportFile(project, "report.html");

    expect(response.status).toBe(200);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-type")).not.toBe("text/html");
    expect(response.headers.get("content-type")).toBe("application/octet-stream");
    expect(await response.text()).toBe("export me");
  });

  it("uses a non-empty attachment filename when the path has no final segment", async () => {
    const project = await startArtifactProject();
    // Runtime writes reject such a path; a legacy receipt from before the check can still hold one.
    const run = await runProject(project.root, {
      eventStore: project.eventStore,
      script: [{ type: "artifact.write", files: [{ path: "known.txt", content: "content" }] }],
    });
    const written = run.events.find((event) => event.type === "artifact.file.written");
    if (!written) throw new Error("Missing artifact write");
    const database = new DatabaseSync(join(project.root, "state.sqlite"));
    database
      .prepare("UPDATE events SET payload_json = ? WHERE stream_id = ? AND sequence = ?")
      .run(
        JSON.stringify({ path: "dir/", content: "export me", mimeType: "text/html" }),
        run.runId,
        written.sequence,
      );
    database.close();
    const url = new URL(`/v1/runs/${run.runId}/workspace/exports`, project.baseUrl);
    url.searchParams.set("path", "dir/");
    const response = await fetch(url);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toBe(
      "attachment; filename*=UTF-8''artifact",
    );
  });

  it("exports binary artifact bytes without changing them", async () => {
    const project = await startArtifactProject();
    await writeFile(
      join(project.root, "tools", "binary.tool.ts"),
      `export default {
        name: "binary", description: "Write a binary file",
        inputSchema: { type: "object", properties: {}, additionalProperties: false },
        capabilities: [], approval: { required: false },
        handler: async (_input, { artifacts }) => artifacts.write(
          "reports/raw.bin", Uint8Array.from([0, 255, 10, 128]),
          { mimeType: "application/octet-stream" },
        ),
      };`,
    );
    const run = await runProject(project.root, {
      eventStore: project.eventStore,
      script: [{ type: "tool.call", toolName: "binary", arguments: {} }],
    });
    const url = new URL(`/v1/runs/${run.runId}/workspace/exports`, project.baseUrl);
    url.searchParams.set("path", "reports/raw.bin");

    const response = await fetch(url);
    const workspaceResponse = await fetch(
      new URL(`/v1/runs/${run.runId}/workspace`, project.baseUrl),
    );
    const workspace = (await workspaceResponse.json()) as {
      files: Array<{ path: string; content: unknown }>;
    };

    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      Uint8Array.from([0, 255, 10, 128]),
    );
    expect(workspace.files.find((file) => file.path === "reports/raw.bin")?.content).toEqual({
      encoding: "base64",
      data: "AP8KgA==",
    });
  });

  it("returns 404 for unknown runs and files", async () => {
    const project = await startArtifactProject();
    const unknownRun = await fetch(
      `${project.baseUrl}/v1/runs/missing/workspace/exports?path=missing.txt`,
    );
    const result = await runProject(project.root, {
      eventStore: project.eventStore,
      script: [{ type: "artifact.write", files: [{ path: "known.txt", content: "content" }] }],
    });
    const unknownFile = await fetch(
      `${project.baseUrl}/v1/runs/${result.runId}/workspace/exports?path=missing.txt`,
    );

    expect(unknownRun.status).toBe(404);
    expect(unknownFile.status).toBe(404);
  });
});
