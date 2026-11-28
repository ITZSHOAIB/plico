import { createHash } from "node:crypto";
import type {
  ArtifactContent,
  ArtifactFile,
  ArtifactFileMetadata,
  ArtifactSnapshot,
  ArtifactSnapshotDetail,
  ArtifactVersion,
  ArtifactWorkspace,
  PlicoEvent,
} from "./types/index.js";

export function encodeArtifactContent(content: string | Uint8Array): ArtifactContent {
  return typeof content === "string"
    ? content
    : { encoding: "base64", data: Buffer.from(content).toString("base64") };
}

export function decodeArtifactContent(content: ArtifactContent): string | Uint8Array {
  if (typeof content === "string") return content;
  return decodeBase64(content.data);
}

export function artifactContentBytes(content: ArtifactContent): Uint8Array {
  return typeof content === "string" ? Buffer.from(content, "utf8") : decodeBase64(content.data);
}

function decodeBase64(data: string): Buffer {
  const bytes = Buffer.from(data, "base64");
  if (bytes.toString("base64") !== data)
    throw new Error("Artifact content has invalid base64 data.");
  return bytes;
}

export function hashArtifactContent(content: ArtifactContent): string {
  return createHash("sha256").update(artifactContentBytes(content)).digest("hex");
}

export function artifactFileMetadata(file: ArtifactFile): ArtifactFileMetadata {
  return {
    path: file.path,
    sizeBytes: artifactContentBytes(file.content).byteLength,
    mimeType: file.mimeType,
    version: file.version,
    contentHash: file.contentHash,
  };
}

interface Projection {
  files: Map<string, ArtifactFile>;
  versions: ArtifactVersion[];
  /** Latest version per path, deletes included, so a rewrite after a delete keeps counting. */
  latest: Map<string, number>;
}

function newProjection(): Projection {
  return { files: new Map(), versions: [], latest: new Map() };
}

function applyFileWritten(
  projection: Projection,
  event: PlicoEvent<"artifact.file.written">,
): ArtifactFile {
  const { path, from, agentId } = event.payload;
  const version = event.payload.version ?? (projection.latest.get(path) ?? 0) + 1;
  const contentHash = event.payload.contentHash ?? hashArtifactContent(event.payload.content);
  const file = {
    path,
    content: event.payload.content,
    mimeType: event.payload.mimeType,
    version,
    contentHash,
  };
  projection.files.set(path, file);
  projection.latest.set(path, version);
  projection.versions.push({
    path,
    mimeType: file.mimeType,
    version,
    contentHash,
    runId: event.runId,
    createdAt: event.timestamp,
    ...(agentId === undefined ? {} : { agentId }),
    ...(from === undefined ? {} : { from }),
  });
  return file;
}

function applyFileDeleted(projection: Projection, event: PlicoEvent<"artifact.file.deleted">) {
  const { path, version, agentId } = event.payload;
  const removed = projection.files.get(path);
  projection.files.delete(path);
  projection.latest.set(path, version);
  if (!removed) return;
  projection.versions.push({
    path,
    mimeType: removed.mimeType,
    version,
    contentHash: removed.contentHash,
    runId: event.runId,
    createdAt: event.timestamp,
    ...(agentId === undefined ? {} : { agentId }),
    deleted: true,
  });
}

function applyFileEvent(projection: Projection, event: PlicoEvent): ArtifactFile | undefined {
  if (event.type === "artifact.file.written") return applyFileWritten(projection, event);
  if (event.type === "artifact.file.deleted") applyFileDeleted(projection, event);
  return undefined;
}

/** Returns a historical file version using the same replay rules as the workspace projection. */
export function readArtifactVersion(
  events: PlicoEvent[],
  path: string,
  targetVersion: number,
): ArtifactFile | undefined {
  const projection = newProjection();
  for (const event of events) {
    const file = applyFileEvent(projection, event);
    if (file?.path === path && file.version === targetVersion) return file;
  }
  return undefined;
}

function toSnapshot(event: PlicoEvent<"artifact.snapshot.created">): ArtifactSnapshot {
  return {
    snapshotId: event.payload.snapshotId,
    runId: event.runId,
    fileCount: event.payload.fileCount,
    createdAt: event.timestamp,
  };
}

export function buildArtifactWorkspace(
  runId: string,
  events: PlicoEvent[],
): ArtifactWorkspace | undefined {
  const created = events.find((event) => event.type === "artifact.workspace.created");
  if (!created) return undefined;

  const projection = newProjection();
  const snapshots: ArtifactSnapshot[] = [];
  for (const event of events) {
    applyFileEvent(projection, event);
    if (event.type === "artifact.snapshot.created") snapshots.push(toSnapshot(event));
  }

  return {
    workspaceId: created.payload.workspaceId,
    runId,
    files: [...projection.files.values()],
    versions: projection.versions,
    snapshots,
    createdAt: created.timestamp,
  };
}

export function readArtifactSnapshot(
  events: PlicoEvent[],
  snapshotId: string,
): ArtifactSnapshotDetail | undefined {
  const index = events.findIndex(
    (event) =>
      event.type === "artifact.snapshot.created" && event.payload.snapshotId === snapshotId,
  );
  const snapshot = events[index];
  // This narrows the event for TypeScript and also returns early when the snapshot is missing.
  if (snapshot?.type !== "artifact.snapshot.created") return undefined;

  const workspace = buildArtifactWorkspace(snapshot.runId, events.slice(0, index + 1));
  return { ...toSnapshot(snapshot), files: workspace?.files ?? [] };
}
