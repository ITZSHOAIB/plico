import { useState } from "react";
import type { ArtifactFile, ArtifactVersion } from "../types";
import { Icon } from "../ui/Icon";
import { listRowClass, sectionHeadingClass } from "../ui/Page";
import { ArtifactVersionReview } from "./ArtifactVersionReview";
import { artifactVersionLabel } from "./artifact-version-label";

export function DeletedArtifacts({
  runId,
  files,
  versions,
}: {
  runId: string;
  files: ArtifactFile[];
  versions: ArtifactVersion[];
}) {
  const [openPath, setOpenPath] = useState<string | null>(null);
  const current = new Set(files.map((file) => file.path));
  const latest = new Map<string, ArtifactVersion>();
  for (const version of versions) latest.set(version.path, version);
  const deleted = [...latest.values()].filter(
    (version) => version.deleted && !current.has(version.path),
  );
  if (deleted.length === 0) return null;

  return (
    <section aria-label="Deleted files">
      <h3 className={sectionHeadingClass}>Deleted files</h3>
      <ul className="m-0 mb-4 list-none overflow-hidden rounded-panel border border-line bg-surface p-0">
        {deleted.map((version) => (
          <li key={version.path}>
            <button
              type="button"
              aria-expanded={openPath === version.path}
              onClick={() => setOpenPath(openPath === version.path ? null : version.path)}
              className={listRowClass}
              title={`Run ID ${version.runId}`}
            >
              <span className="text-faint">
                <Icon name="file" />
              </span>
              <span className="min-w-0 flex-1 truncate font-mono text-small text-muted line-through">
                {version.path}
              </span>
              <span className="shrink-0 text-caption text-faint">
                {artifactVersionLabel(version)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {openPath && (
        <ArtifactVersionReview key={openPath} runId={runId} path={openPath} versions={versions} />
      )}
    </section>
  );
}
