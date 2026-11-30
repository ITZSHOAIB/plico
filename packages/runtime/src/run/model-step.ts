import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import type { JsonValue, ProjectConfig } from "@plico-ai/contracts";
import { RunCancelled, type RunContext } from "../engine/index.js";
import { ModelProviderError } from "../errors.js";
import type { InMemoryEventLog } from "../events.js";
import type { ModelProvider, ModelRequest, ModelResponse } from "../types/index.js";

/** A context-length error, recorded as the step's result so replay takes the same retry. */
export interface ModelOverflow {
  overflow: string;
}

/**
 * Executes and journals one streamed model turn; replay does not call the provider again. With
 * `allowOverflow`, a context-length error comes back as a `ModelOverflow` instead of failing.
 */
export async function requestModel(
  ctx: RunContext,
  provider: ModelProvider,
  modelRequest: ModelRequest,
  events: InMemoryEventLog,
  turn: number,
  model: ProjectConfig["model"],
  contextTokens?: number,
  allowOverflow = false,
): Promise<(ModelResponse & { attemptId: string }) | ModelOverflow> {
  await events.append("model.request", {
    ...(model ? { model: { provider: model.provider, name: model.name } } : {}),
    messages: modelRequest.messages,
    maxSteps: modelRequest.maxSteps,
    tools: modelRequest.tools ?? [],
    ...(modelRequest.outputSchema === undefined ? {} : { outputSchema: modelRequest.outputSchema }),
    ...(contextTokens === undefined ? {} : { contextTokens }),
  });

  const modelResponse = await ctx.step(
    `model:${turn}`,
    async ({ signal, attempt }) => {
      events.skipModelDeltas(turn);
      if (attempt > 0)
        await delay((model?.retryDelayMs ?? 100) * 2 ** (attempt - 1), undefined, { signal });
      const attemptId = randomUUID();
      await events.append("model.attempt", { turn, attemptId });
      let content = "";
      const toolCalls: NonNullable<ModelResponse["toolCalls"]> = [];
      let providerMetadata: JsonValue | undefined;
      let usage: ModelResponse["usage"] | undefined;
      try {
        for await (const chunk of provider.stream(modelRequest, { signal })) {
          if (chunk.type === "text") {
            content += chunk.text;
            await events.append("model.delta", { turn, attemptId, text: chunk.text });
          } else if (chunk.type === "tool.call") toolCalls.push(chunk.call);
          else {
            usage = chunk.usage;
            providerMetadata = chunk.providerMetadata;
          }
        }
      } catch (error) {
        if (allowOverflow && error instanceof ModelProviderError && error.kind === "context_length")
          return { overflow: error.message };
        throw error;
      }
      if (signal.aborted) throw new RunCancelled();
      if (!usage) throw new Error("Model stream ended without a finish.");
      return {
        content,
        usage,
        attemptId,
        ...(providerMetadata === undefined ? {} : { providerMetadata }),
        ...(toolCalls.length ? { toolCalls } : {}),
      };
    },
    {
      retries: model?.retries ?? 2,
      shouldRetry: (error) => error instanceof ModelProviderError && error.retryable,
    },
  );
  events.skipModelDeltas(turn);
  if ("overflow" in modelResponse) return modelResponse;

  await events.append("model.response", {
    attemptId: modelResponse.attemptId,
    ...(modelResponse.providerMetadata === undefined
      ? {}
      : { providerMetadata: modelResponse.providerMetadata }),
    content: modelResponse.content,
    usage: modelResponse.usage,
    toolCalls: modelResponse.toolCalls,
  });

  return modelResponse;
}
