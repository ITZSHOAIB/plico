import type { LoadedProject } from "@plico-ai/core";
import { readAgents, resolveAgentModel } from "@plico-ai/core";
import { resolveContextWindow } from "../../compaction/window.js";
import type { ReadinessDiagnostic } from "../../types/index.js";
import { makeDiagnostic } from "../diagnostic.js";

const SUBSYSTEM = "compaction.window";

/**
 * Compaction triggers at a share of each model's context window. Reports where the project's and
 * every agent's window comes from, and warns where Plico falls back to its 128k guess.
 */
export async function checkCompactionWindow(
  project: LoadedProject,
): Promise<ReadinessDiagnostic[]> {
  const { config } = project;
  if (!config.model) return [];
  if (config.compaction?.enabled === false)
    return [
      makeDiagnostic(
        "ok",
        SUBSYSTEM,
        "Context compaction is off, so a thread longer than the model's context window fails.",
        "plico.config.ts",
      ),
    ];

  const models = [{ model: config.model, label: "", source: "plico.config.ts" }];
  const seen = new Set([`${config.model.provider}:${config.model.name}`]);
  for (const agent of (await readAgents(project.root)).agents) {
    const model = agent.model ? resolveAgentModel(config.model, agent.model) : undefined;
    const ref = model && `${model.provider}:${model.name}`;
    if (!model || !ref || seen.has(ref)) continue;
    seen.add(ref);
    models.push({ model, label: ` (agent "${agent.id}")`, source: agent.source });
  }

  return models.map(({ model, label, source }) => {
    const ref = `${model.provider}:${model.name}${label}`;
    const window = resolveContextWindow(model);
    if (window.source === "default")
      return makeDiagnostic(
        "warning",
        SUBSYSTEM,
        `Plico does not know the context window of ${ref}, so compaction assumes ${window.tokens} tokens. Set model.contextWindow.`,
        source,
      );
    const from = window.source === "config" ? "model.contextWindow" : "Plico's model catalog";
    return makeDiagnostic(
      "ok",
      SUBSYSTEM,
      `${ref} has a ${window.tokens}-token context window, from ${from}.`,
      source,
    );
  });
}
