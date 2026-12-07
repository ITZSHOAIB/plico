import { join } from "node:path";
import type { ReadinessDiagnostic, ReadinessOptions, ReadinessReport } from "../types/index.js";
import { checkAgentProviders } from "./checks/agent-providers.js";
import { checkArtifactAccess } from "./checks/artifact-access.js";
import { checkArtifacts } from "./checks/artifacts.js";
import { checkCompactionWindow } from "./checks/compaction-window.js";
import { checkEnv } from "./checks/env.js";
import { checkEvalJudge } from "./checks/eval-judge.js";
import { checkEvals } from "./checks/evals.js";
import { checkMcpServers } from "./checks/mcp.js";
import { checkPersistence } from "./checks/persistence.js";
import { checkProject } from "./checks/project.js";
import { checkProvider } from "./checks/provider.js";
import { checkRunOutput } from "./checks/run-output.js";
import { checkServerConfig } from "./checks/server-config.js";
import { checkStudio } from "./checks/studio.js";
import { checkThreadStore } from "./checks/thread-store.js";
import { checkTools } from "./checks/tools.js";
import { openDatabase } from "./open-database.js";

export async function checkReadiness(
  projectRoot: string,
  options: ReadinessOptions = {},
): Promise<ReadinessReport> {
  const projectCheck = await checkProject(projectRoot);
  const diagnostics: ReadinessDiagnostic[] = [...projectCheck.diagnostics];

  if (!projectCheck.project) {
    return summarize(projectRoot, diagnostics);
  }

  const databasePath = options.databasePath ?? join(projectRoot, ".plico", "plico.sqlite");
  const database = openDatabase(databasePath, options.eventStore);

  diagnostics.push(
    ...checkEnv(projectRoot),
    ...checkProvider(projectCheck.project.config.model),
    ...(await checkAgentProviders(projectCheck.project)),
    ...(await checkRunOutput(projectCheck.project)),
    ...(await checkCompactionWindow(projectCheck.project)),
    checkArtifactAccess(projectCheck.project.config),
    ...(await checkTools(projectCheck.project)),
    ...(await checkMcpServers(projectCheck.project)),
    ...(await checkEvals(projectRoot, database.eventStore)),
    ...(await checkEvalJudge(projectCheck.project)),
    ...checkThreadStore(database.eventStore, options.threadStore),
    ...(await checkPersistence(databasePath, database)),
    ...(await checkArtifacts(projectRoot)),
    ...(await checkServerConfig(projectRoot)),
    ...(await checkStudio(options.studioPath)),
  );

  return summarize(projectRoot, diagnostics);
}

function summarize(projectRoot: string, diagnostics: ReadinessDiagnostic[]): ReadinessReport {
  const count = (severity: ReadinessDiagnostic["severity"]): number =>
    diagnostics.filter((d) => d.severity === severity).length;

  return {
    projectRoot,
    timestamp: new Date().toISOString(),
    diagnostics,
    summary: { ok: count("ok"), warning: count("warning"), error: count("error") },
  };
}
