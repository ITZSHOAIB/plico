import { parseModelRef } from "./model-ref.js";
import type { ProjectConfig, ValidationIssue } from "./types.js";

/** Checks `compaction` in `plico.config.ts`: a boolean `enabled`, a threshold and a `provider:model`. */
export function validateCompactionConfig(
  compaction: unknown,
  configFile: string,
): ValidationIssue[] {
  const value = compaction as Record<string, unknown>;
  const valid =
    typeof compaction === "object" &&
    compaction !== null &&
    !Array.isArray(compaction) &&
    Object.keys(value).every((key) => ["enabled", "threshold", "model"].includes(key)) &&
    (!Object.hasOwn(value, "enabled") || typeof value.enabled === "boolean") &&
    (!Object.hasOwn(value, "threshold") ||
      (typeof value.threshold === "number" && value.threshold > 0 && value.threshold < 1)) &&
    (!Object.hasOwn(value, "model") || parseModelRef(value.model) !== undefined);
  return valid
    ? []
    : [
        {
          path: configFile,
          message:
            'Expected compaction to have a boolean enabled, a threshold between 0 and 1, and a model such as "openai:gpt-5-mini"',
          severity: "error",
        },
      ];
}

/** The known `compaction` keys of a validated config. */
export function normalizeCompactionConfig(
  compaction: NonNullable<ProjectConfig["compaction"]>,
): NonNullable<ProjectConfig["compaction"]> {
  return {
    ...(compaction.enabled === undefined ? {} : { enabled: compaction.enabled }),
    ...(compaction.threshold === undefined ? {} : { threshold: compaction.threshold }),
    ...(compaction.model === undefined ? {} : { model: compaction.model }),
  };
}
