import { formatRunId } from "../format-run-id";
import type { ArtifactVersion } from "../types";

// Versions written before attribution, or by scripted steps, have no agentId.
export function artifactVersionLabel(version: ArtifactVersion): string {
  const agent = version.agentId;
  const author = version.deleted
    ? agent
      ? `deleted by ${agent}`
      : "deleted"
    : [agent, version.from && `(from ${version.from})`].filter(Boolean).join(" ");
  const parts = [
    `v${version.version}`,
    author,
    `run ${formatRunId(version.runId)}`,
    version.createdAt,
  ];
  return parts.filter(Boolean).join(" · ");
}
