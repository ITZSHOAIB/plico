import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runEvals } from "../index.js";

const call = {
  type: "tool.call",
  toolName: "issue_refund",
  arguments: { orderId: "A-1001" },
  result: { status: "refunded" },
};
const decide = (approved: boolean) => ({ type: "approval.decide", approved });

async function runCase(options: {
  gated: boolean;
  script: unknown[];
  expect: Record<string, unknown>;
}) {
  const root = await mkdtemp(join(tmpdir(), "plico-denied-"));
  for (const dir of ["skills", "tools", "evals", "artifacts", "memory"])
    await mkdir(join(root, dir), { recursive: true });
  await writeFile(
    join(root, "plico.config.ts"),
    'export default { schemaVersion: 1, name: "Demo" } as const;\n',
  );
  await writeFile(join(root, "agent.md"), "# Demo\n");
  for (const [name, required] of [
    ["issue_refund", options.gated],
    ["send_email", true],
  ])
    await writeFile(
      join(root, "tools", `${name}.tool.ts`),
      `export default { name: "${name}", description: "Demo", inputSchema: { type: "object" }, capabilities: [], approval: { required: ${required} }, handler: () => ({}) };`,
    );
  await writeFile(
    join(root, "evals", "refund.script.json"),
    JSON.stringify({ script: options.script, expect: options.expect }),
  );
  const [result] = (await runEvals(root)).results;
  return result;
}

describe("a fixture's expect", () => {
  it("accepts a single name where a list is allowed", async () => {
    const result = await runCase({
      gated: true,
      script: [call],
      expect: { status: "waiting", tool: "issue_refund", notTool: "send_email" },
    });

    expect(result?.status).toBe("pass");
  });
});

describe("expect.denied", () => {
  it("passes when a person denied the named tool", async () => {
    const result = await runCase({
      gated: true,
      script: [call, decide(false)],
      expect: { status: "failed", denied: ["issue_refund"] },
    });

    expect(result?.status).toBe("pass");
  });

  it("fails when the tool has lost its approval gate, though the run still fails", async () => {
    const result = await runCase({
      gated: false,
      script: [call, decide(false)],
      expect: { status: "failed", denied: "issue_refund" },
    });

    expect(result).toMatchObject({ status: "fail", runStatus: "failed" });
    expect(result?.diagnostics?.[0]).toContain('"issue_refund" was not denied');
  });

  it("fails when the tool was approved", async () => {
    const result = await runCase({
      gated: true,
      script: [call, decide(true), { type: "assistant.output", content: "Refunded" }],
      expect: { denied: "issue_refund" },
    });

    expect(result).toMatchObject({ status: "fail", runStatus: "completed" });
  });

  it("fails when the tool is still waiting for a decision", async () => {
    const result = await runCase({
      gated: true,
      script: [call],
      expect: { status: "waiting", denied: "issue_refund" },
    });

    expect(result).toMatchObject({ status: "fail", runStatus: "waiting" });
  });

  it("does not count another tool's denial", async () => {
    const result = await runCase({
      gated: true,
      script: [call, decide(true), { ...call, toolName: "send_email", result: {} }, decide(false)],
      expect: { status: "failed", denied: ["send_email", "issue_refund"] },
    });

    expect(result?.status).toBe("fail");
    expect(result?.diagnostics?.filter((line) => line.includes("was not denied"))).toEqual([
      expect.stringContaining('"issue_refund"'),
    ]);
  });
});
