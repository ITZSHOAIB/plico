import type { ProjectConfig } from "@plico-ai/contracts";
import { MODEL_WINDOWS, PROVIDER_WINDOWS } from "./model-windows.js";

/** The window Plico assumes when neither the config nor the catalog knows the model. */
export const DEFAULT_CONTEXT_WINDOW = 128_000;

/**
 * The model's context window in tokens: `model.contextWindow`, else the models.dev snapshot for
 * that provider, else the snapshot's usual value for the model name, else 128k.
 */
export function resolveContextWindow(model: ProjectConfig["model"]): {
  tokens: number;
  known: boolean;
} {
  if (model?.contextWindow !== undefined) return { tokens: model.contextWindow, known: true };
  if (model) {
    // Gateways name models `vendor/model`; the catalog also knows them by the bare name.
    const bare = model.name.slice(model.name.lastIndexOf("/") + 1);
    const tokens =
      PROVIDER_WINDOWS[model.provider]?.[model.name] ??
      MODEL_WINDOWS[model.name] ??
      MODEL_WINDOWS[bare];
    if (tokens !== undefined) return { tokens, known: true };
  }
  return { tokens: DEFAULT_CONTEXT_WINDOW, known: false };
}
