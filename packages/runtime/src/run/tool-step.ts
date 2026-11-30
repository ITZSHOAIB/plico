import { encodeArtifactContent } from "../artifacts.js";
import type { RunContext } from "../engine/index.js";
import type { InMemoryEventLog } from "../events.js";
import type { DeclaredTool, EventStore, ToolArtifactContext } from "../types/index.js";
import type { ToolScope } from "./agents/types.js";
import {
  artifactWriteEventPayload,
  createStagedArtifactContext,
  type StagedArtifactChange,
} from "./artifact-tool-context.js";

interface RecordedToolStep {
  result?: unknown;
  failure?: { message: string };
  writes: StagedArtifactChange[];
  createWorkspace: boolean;
  workspaceId: string;
}

export async function runToolStep(
  ctx: RunContext,
  events: InMemoryEventLog,
  eventStore: EventStore | undefined,
  tool: DeclaredTool,
  input: unknown,
  stepName: string,
  idempotencyKey: string,
  scope: ToolScope = runScope(ctx.runId, events, eventStore),
): Promise<unknown> {
  const { threadId, context } = scope;
  let staged: ReturnType<typeof createStagedArtifactContext> | undefined;
  const workspaceId = threadId ? `${threadId}:workspace` : `${scope.workspaceRunId}:workspace`;
  const ensureStaged = async () => {
    if (staged) return staged;
    staged = createStagedArtifactContext(
      scope.workspaceRunId,
      threadId,
      await scope.history(),
      runAgentId(events),
    );
    return staged;
  };
  const artifacts: ToolArtifactContext = {
    async read(path) {
      return (await ensureStaged()).context.read(path);
    },
    async write(path, content, options) {
      return (await ensureStaged()).context.write(path, content, options);
    },
    async list() {
      return (await ensureStaged()).context.list();
    },
    async copy(from, to, options) {
      return (await ensureStaged()).context.copy(from, to, options);
    },
    async move(from, to, options) {
      return (await ensureStaged()).context.move(from, to, options);
    },
    async delete(path) {
      return (await ensureStaged()).context.delete(path);
    },
  };

  let startedHere = false;
  if (tool.mcp) {
    await ctx.step(`mcp-start:${stepName}`, async () => {
      startedHere = true;
      return null;
    });
  }
  const recorded = await ctx.step(stepName, async ({ signal }): Promise<RecordedToolStep> => {
    let result: unknown;
    try {
      if (tool.mcp && !startedHere && !tool.mcp.replayOnCrash)
        throw new Error(
          `MCP tool ${tool.name}: outcome is unknown after interruption; crash replay is disabled. Inspect the server before starting a new call.`,
        );
      result = await tool.handler(input, {
        signal,
        idempotencyKey,
        artifacts,
        ...(context === undefined ? {} : { context }),
      });
    } catch (error) {
      if (!tool.mcp || signal.aborted) throw error;
      // A later approval wait must replay this known failure, not repeat the remote call.
      return {
        failure: { message: error instanceof Error ? error.message : "MCP tool call failed." },
        writes: [],
        createWorkspace: false,
        workspaceId,
      };
    }
    return {
      result: normalizeToolResult(result),
      writes: staged?.writes() ?? [],
      createWorkspace: staged?.workspaceCreated() ?? false,
      workspaceId: staged?.workspaceId ?? workspaceId,
    };
  });

  if (recorded.failure) throw new Error(recorded.failure.message);
  await events.append("tool.result", { toolName: tool.name, result: recorded.result });
  await appendArtifactChanges(events, recorded);
  return recorded.result;
}

/** Appends the events for staged artifact changes, after the workspace's creation when it is new. */
export async function appendArtifactChanges(
  events: InMemoryEventLog,
  {
    createWorkspace,
    workspaceId,
    writes,
  }: Pick<RecordedToolStep, "createWorkspace" | "workspaceId" | "writes">,
): Promise<void> {
  if (createWorkspace) await events.append("artifact.workspace.created", { workspaceId });
  for (const change of writes) {
    if ("deleted" in change) {
      const { path, version, agentId } = change;
      await events.append("artifact.file.deleted", {
        path,
        version,
        ...(agentId === undefined ? {} : { agentId }),
      });
    } else await events.append("artifact.file.written", artifactWriteEventPayload(change));
  }
}

export function runAgentId(events: InMemoryEventLog): string | undefined {
  const started = events.all().find((event) => event.type === "run.started");
  return started?.type === "run.started" ? started.payload.agentId : undefined;
}

/** The scope of a run with no children: its own events after the thread's earlier runs. */
export function runScope(
  runId: string,
  events: InMemoryEventLog,
  eventStore: EventStore | undefined,
): ToolScope {
  const started = events.all().find((event) => event.type === "run.started");
  const threadId = started?.payload.threadId;
  return {
    workspaceRunId: runId,
    threadId,
    context: started?.payload.context,
    history: async () => [
      ...(threadId && eventStore?.getThreadRunEvents
        ? (await eventStore.getThreadRunEvents(threadId)).filter((event) => event.runId !== runId)
        : []),
      ...events.all(),
    ],
  };
}

function normalizeToolResult(value: unknown): unknown {
  if (value instanceof Uint8Array) return encodeArtifactContent(value);
  if (Array.isArray(value)) return value.map(normalizeToolResult);
  if (
    value !== null &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype
  )
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, normalizeToolResult(entry)]),
    );
  return value;
}
