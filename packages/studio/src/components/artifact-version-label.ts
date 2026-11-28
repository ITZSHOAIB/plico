import { formatRunId } from "../format-run-id";
import type { ArtifactVersion } from "../types";

export function artifactVersionLabel(version: ArtifactVersion): string {
  const agent = version.agentId ?? "unknown agent";
  const author = version.deleted
    ? `deleted by ${agent}`
    : version.from
      ? `${agent} (from ${version.from})`
      : agent;
  return `v${version.version} · ${author} · run ${formatRunId(version.runId)} · ${version.createdAt}`;
}
