// @vitest-environment jsdom
import { fireEvent, render, within } from "@testing-library/react";
import { expect, it } from "vitest";
import type { ArtifactFile, ArtifactVersion, ArtifactWorkspace, RunSummary } from "../types";
import { ArtifactsView } from "./ArtifactsView";

const run: RunSummary = {
  runId: "run-1",
  projectRoot: "/desk",
  projectName: "Desk",
  status: "completed",
  startedAt: "2026-11-28T00:00:00.000Z",
  endedAt: "2026-11-28T00:01:00.000Z",
};

const version = (fields: Partial<ArtifactVersion> & { path: string; version: number }) => ({
  mimeType: "text/markdown",
  contentHash: `hash-${fields.path}-${fields.version}`,
  runId: "run-1",
  createdAt: "2026-11-28T00:00:00.000Z",
  ...fields,
});

const moved: ArtifactFile = {
  path: "reports/final.md",
  content: "Final",
  mimeType: "text/markdown",
  version: 1,
  contentHash: "hash-reports/final.md-1",
};

const workspace: ArtifactWorkspace = {
  workspaceId: "run-1:workspace",
  runId: "run-1",
  files: [moved],
  versions: [
    version({ path: "draft.md", version: 1, agentId: "writer" }),
    version({ path: "reports/final.md", version: 1, agentId: "writer", from: "draft.md" }),
    version({ path: "draft.md", version: 2, agentId: "writer", deleted: true }),
  ],
  snapshots: [],
  createdAt: "2026-11-28T00:00:00.000Z",
};

function view(previewFile: ArtifactFile | null) {
  return render(
    <ArtifactsView
      selectedRun={run}
      workspace={workspace}
      workspaceError={null}
      workspaceLoading={false}
      previewFile={previewFile}
      onPreviewFile={() => {}}
    />,
  );
}

it("lists deleted files with the agent that deleted them", () => {
  const { container } = view(null);
  const deleted = within(container).getByRole("region", { name: "Deleted files" });

  expect(deleted.textContent).toContain("draft.md");
  expect(deleted.textContent).toContain("v2 · deleted by writer");
});

it("opens the history of a deleted file", () => {
  const { container } = view(null);
  const deleted = within(container).getByRole("region", { name: "Deleted files" });

  fireEvent.click(within(deleted).getByRole("button", { name: /draft\.md/ }));

  const history = within(container).getByRole("region", { name: "Artifact version history" });
  expect(history.textContent).toContain("v1 · writer");
  expect(history.textContent).toContain("v2 · deleted by writer");
});

it("shows the history of a file with one version, including where it came from", () => {
  const { container } = view(moved);
  const history = within(container).getByRole("region", { name: "Artifact version history" });

  expect(history.textContent).toContain("v1 · writer (from draft.md)");
  expect(within(history).queryByRole("button", { name: "Compare versions" })).toBeNull();
});
