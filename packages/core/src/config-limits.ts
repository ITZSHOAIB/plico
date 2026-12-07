import type { ProjectConfig, ValidationIssue } from "./types.js";

const KEYS = ["maxTokens", "maxDurationMs"] as const;

/** Checks `limits` in `plico.config.ts`: positive integer `maxTokens` and `maxDurationMs`. */
export function validateLimitsConfig(limits: unknown, configFile: string): ValidationIssue[] {
  const value = limits as Record<string, unknown>;
  const valid =
    typeof limits === "object" &&
    limits !== null &&
    !Array.isArray(limits) &&
    Object.keys(value).every((key) => (KEYS as readonly string[]).includes(key)) &&
    KEYS.every(
      (key) =>
        !Object.hasOwn(value, key) || (Number.isSafeInteger(value[key]) && Number(value[key]) > 0),
    );
  return valid
    ? []
    : [
        {
          path: configFile,
          message: "Expected limits to have positive integer maxTokens and maxDurationMs",
          severity: "error",
        },
      ];
}

/** The known `limits` keys of a validated config. */
export function normalizeLimitsConfig(
  limits: NonNullable<ProjectConfig["limits"]>,
): NonNullable<ProjectConfig["limits"]> {
  return {
    ...(limits.maxTokens === undefined ? {} : { maxTokens: limits.maxTokens }),
    ...(limits.maxDurationMs === undefined ? {} : { maxDurationMs: limits.maxDurationMs }),
  };
}
