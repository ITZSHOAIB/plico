import { useEffect, useRef, useState } from "react";
import { fetchArtifactDiff } from "../api";
import type { ArtifactDiff, ArtifactVersion } from "../types";
import { Button } from "../ui/Button";
import { CodeBlock, Notice, sectionHeadingClass } from "../ui/Page";
import { artifactVersionLabel } from "./artifact-version-label";

export function ArtifactVersionReview({
  runId,
  path,
  versions,
}: {
  runId: string;
  path: string;
  versions: ArtifactVersion[];
}) {
  const history = versions.filter((version) => version.path === path);
  // A deletion has no content to compare, so it is listed but cannot be picked.
  const comparable = history.filter((version) => !version.deleted);
  const firstVersion = comparable[0]?.version ?? 1;
  const latestVersion = comparable.at(-1)?.version ?? firstVersion;
  const [fromVersionOverride, setFromVersionOverride] = useState<number | null>(null);
  const [toVersionOverride, setToVersionOverride] = useState<number | null>(null);
  const fromVersion = comparable.some((version) => version.version === fromVersionOverride)
    ? (fromVersionOverride ?? firstVersion)
    : firstVersion;
  const toVersion = comparable.some((version) => version.version === toVersionOverride)
    ? (toVersionOverride ?? latestVersion)
    : latestVersion;
  const [diff, setDiff] = useState<ArtifactDiff | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const request = useRef(0);
  useEffect(() => () => void request.current++, []);

  if (history.length === 0) return null;

  async function compare() {
    const currentRequest = ++request.current;
    setLoading(true);
    setError(null);
    setDiff(null);
    try {
      const result = await fetchArtifactDiff(runId, path, fromVersion, toVersion);
      if (currentRequest === request.current) setDiff(result);
    } catch (error) {
      if (currentRequest === request.current)
        setError(
          error instanceof Error && error.message
            ? error.message
            : "Could not compare these artifact versions.",
        );
    } finally {
      if (currentRequest === request.current) setLoading(false);
    }
  }

  return (
    <section aria-label="Artifact version history" className="mt-5">
      <h3 className={sectionHeadingClass}>Version history</h3>
      <ol className="m-0 mb-3 list-none p-0 text-caption text-muted">
        {history.map((version) => (
          <li key={version.version} title={`Run ID ${version.runId}`}>
            {artifactVersionLabel(version)}
          </li>
        ))}
      </ol>
      {comparable.length >= 2 && (
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-caption text-muted">
            From version
            <select
              value={fromVersion}
              onChange={(event) => setFromVersionOverride(Number(event.currentTarget.value))}
              className="min-h-9 rounded-control border border-line bg-surface px-2 text-small text-fg"
            >
              {history.map(versionOption)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-caption text-muted">
            To version
            <select
              value={toVersion}
              onChange={(event) => setToVersionOverride(Number(event.currentTarget.value))}
              className="min-h-9 rounded-control border border-line bg-surface px-2 text-small text-fg"
            >
              {history.map(versionOption)}
            </select>
          </label>
          <Button onClick={() => void compare()} disabled={loading || fromVersion === toVersion}>
            {loading ? "Comparing…" : "Compare versions"}
          </Button>
        </div>
      )}
      {error && <Notice>{error}</Notice>}
      {diff && (
        <section aria-label="Version diff" className="mt-3">
          <p className="mb-2 text-caption text-muted">
            {path} · v{diff.fromVersion} → v{diff.toVersion}
          </p>
          <CodeBlock>{diff.diff}</CodeBlock>
        </section>
      )}
    </section>
  );
}

function versionOption(version: ArtifactVersion) {
  return (
    <option
      key={version.version}
      value={version.version}
      disabled={version.deleted === true}
      title={`Run ID ${version.runId}`}
    >
      {artifactVersionLabel(version)}
    </option>
  );
}
