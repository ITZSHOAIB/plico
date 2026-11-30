import type { RunContext } from "../engine/index.js";
import type { InMemoryEventLog } from "../events.js";
import type { ArtifactFileInput, EventStore } from "../types/index.js";
import type { ToolScope } from "./agents/types.js";
import { createStagedArtifactContext } from "./artifact-tool-context.js";
import { appendArtifactChanges, runAgentId, runScope } from "./tool-step.js";

/**
 * Writes a script's `artifact.write` files through the same staged context as tools, so a
 * scripted run sees the thread workspace, continues its versions, and validates each file.
 */
export async function runArtifactWriteStep(
  ctx: RunContext,
  events: InMemoryEventLog,
  eventStore: EventStore | undefined,
  files: ArtifactFileInput[],
  stepIndex: number,
  scope: ToolScope = runScope(ctx.runId, events, eventStore),
): Promise<string> {
  // Recorded, so a replay keeps the versions it staged instead of counting its own writes again.
  const recorded = await ctx.step(`artifact:${stepIndex}`, async () => {
    const staged = createStagedArtifactContext(
      scope.workspaceRunId,
      scope.threadId,
      await scope.history(),
      runAgentId(events),
    );
    for (const file of files) {
      await staged.context.write(
        file.path,
        file.content,
        file.mimeType === undefined ? undefined : { mimeType: file.mimeType },
      );
    }
    return {
      createWorkspace: staged.workspaceCreated(),
      workspaceId: staged.workspaceId,
      writes: staged.writes(),
      fileCount: (await staged.context.list()).length,
    };
  });

  await appendArtifactChanges(events, recorded);
  await events.append("artifact.snapshot.created", {
    snapshotId: `${ctx.runId}:snapshot:${stepIndex}`,
    fileCount: recorded.fileCount,
  });
  return `Artifact workspace ${recorded.workspaceId} created with ${files.length} files`;
}
