import type {
  ArtifactContent,
  ArtifactFile,
  ArtifactFileMetadata,
  PlicoEvent,
  PlicoEventPayloads,
} from "@plico-ai/contracts";
import {
  artifactFileMetadata,
  buildArtifactWorkspace,
  decodeArtifactContent,
  encodeArtifactContent,
  hashArtifactContent,
} from "../artifacts.js";
import type { ToolArtifactContext, ToolArtifactFile } from "../types/index.js";

const maxArtifactContentBytes = 1024 * 1024;
const maxArtifactPathLength = 1024;

export interface StagedArtifactWrite {
  path: string;
  content: ArtifactContent;
  mimeType: string;
  contentHash: string;
  version: number;
  from?: string;
  agentId?: string;
}

export interface StagedArtifactDelete {
  deleted: true;
  path: string;
  version: number;
  agentId?: string;
}

/** Steps recorded before deletes existed hold writes only, which have no `deleted` field. */
export type StagedArtifactChange = StagedArtifactWrite | StagedArtifactDelete;

interface StagedArtifactContext {
  context: ToolArtifactContext;
  writes(): StagedArtifactChange[];
  workspaceCreated(): boolean;
  workspaceId: string;
}

export function createStagedArtifactContext(
  runId: string,
  threadId: string | undefined,
  history: PlicoEvent[],
  agentId?: string,
): StagedArtifactContext {
  const workspaceId = threadId ? `${threadId}:workspace` : `${runId}:workspace`;
  const initialWorkspace = buildArtifactWorkspace(workspaceId, history);
  const files = new Map<string, ArtifactFile>(
    (initialWorkspace?.files ?? []).map((file) => [file.path, file]),
  );
  // Deleted paths keep counting, so a later write never reuses a version number.
  const latest = new Map<string, number>();
  for (const { path, version } of initialWorkspace?.versions ?? [])
    latest.set(path, Math.max(version, latest.get(path) ?? 0));
  for (const file of files.values())
    latest.set(file.path, Math.max(file.version, latest.get(file.path) ?? 0));
  const writesList: StagedArtifactChange[] = [];
  const attribution = agentId === undefined ? {} : { agentId };
  const nextVersion = (path: string) => (latest.get(path) ?? 0) + 1;

  const stage = (file: ArtifactFile, from?: string) => {
    files.set(file.path, file);
    latest.set(file.path, file.version);
    writesList.push({
      path: file.path,
      content: file.content,
      mimeType: file.mimeType,
      contentHash: file.contentHash,
      version: file.version,
      ...(from === undefined ? {} : { from }),
      ...attribution,
    });
    return { path: file.path, version: file.version };
  };
  const existing = (path: string) => {
    validateArtifactPath(path);
    const file = files.get(path);
    if (!file) throw new Error(`Artifact not found: ${path}`);
    return file;
  };
  const remove = (path: string) => {
    existing(path);
    const version = nextVersion(path);
    files.delete(path);
    latest.set(path, version);
    writesList.push({ deleted: true, path, version, ...attribution });
    return { path, version };
  };
  const copy = (from: string, to: string, overwrite = false) => {
    const source = existing(from);
    validateArtifactPath(to);
    if (from === to) throw new Error(`Artifact source and target are the same: ${to}`);
    if (files.has(to) && !overwrite)
      throw new Error(`Artifact already exists: ${to}. Pass overwrite to replace it.`);
    return stage({ ...source, path: to, version: nextVersion(to) }, from);
  };

  const context: ToolArtifactContext = {
    async read(path): Promise<ToolArtifactFile | undefined> {
      const file = files.get(path);
      if (!file) return undefined;
      return { ...file, content: decodeArtifactContent(file.content) };
    },
    async write(path, content, options): Promise<{ path: string; version: number }> {
      validateArtifactPath(path);
      validateArtifactContent(content);
      const encoded = encodeArtifactContent(content);
      return stage({
        path,
        content: encoded,
        mimeType:
          options?.mimeType ??
          (typeof content === "string" ? "text/plain" : "application/octet-stream"),
        version: nextVersion(path),
        contentHash: hashArtifactContent(encoded),
      });
    },
    async list(): Promise<ArtifactFileMetadata[]> {
      return [...files.values()].map(artifactFileMetadata);
    },
    async copy(from, to, options) {
      return copy(from, to, options?.overwrite);
    },
    async move(from, to, options) {
      const moved = copy(from, to, options?.overwrite);
      remove(from);
      return moved;
    },
    async delete(path) {
      return remove(path);
    },
  };

  return {
    context,
    writes: () => [...writesList],
    workspaceCreated: () => initialWorkspace === undefined && writesList.length > 0,
    workspaceId,
  };
}

export function validateArtifactPath(path: string): void {
  const segments = path.split(/[\\/]/);
  if (
    path.length === 0 ||
    path.length > maxArtifactPathLength ||
    path.startsWith("/") ||
    path.startsWith("\\") ||
    /^[a-zA-Z]:/.test(path) ||
    segments.some((segment) => segment === ".." || segment === "")
  ) {
    throw new Error(
      `Invalid artifact path: expected a non-empty relative path without '..' and at most ${maxArtifactPathLength} characters.`,
    );
  }
}

function validateArtifactContent(content: string | Uint8Array): void {
  const sizeBytes =
    typeof content === "string" ? Buffer.byteLength(content, "utf8") : content.byteLength;
  if (sizeBytes > maxArtifactContentBytes)
    throw new Error("Artifact content exceeds the 1 MiB write limit.");
}

export function artifactWriteEventPayload(
  write: StagedArtifactWrite,
): PlicoEventPayloads["artifact.file.written"] {
  const content: ArtifactContent = write.content;
  return {
    path: write.path,
    content,
    mimeType: write.mimeType,
    contentHash: write.contentHash,
    version: write.version,
    ...(write.from === undefined ? {} : { from: write.from }),
    ...(write.agentId === undefined ? {} : { agentId: write.agentId }),
  };
}
