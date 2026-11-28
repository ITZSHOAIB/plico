import type { ProjectConfig } from "@plico-ai/contracts";
import { offeredArtifactTools } from "@plico-ai/core";
import type { ReadinessDiagnostic } from "../../types/index.js";
import { makeDiagnostic } from "../diagnostic.js";

export function checkArtifactAccess(config: ProjectConfig): ReadinessDiagnostic {
  const access = config.artifacts?.access ?? "read-write";
  const offered = offeredArtifactTools(access, config.artifacts?.tools);
  return makeDiagnostic(
    "ok",
    "artifacts.access",
    `Model-facing artifact tools access is "${access}"; ${
      offered.length > 0 ? `offering ${offered.join(", ")}` : "no artifact tools are offered"
    }.`,
    "plico.config.ts",
  );
}
