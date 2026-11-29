---
"@plico-ai/contracts": minor
"@plico-ai/core": minor
"@plico-ai/runtime": minor
---

Add context compaction. Before each model call Plico estimates the request, and at 85% of the model's context window it clears older large tool results, then summarizes older thread history. The log keeps every original message. A context-length error from the provider forces one compaction and retry. Configure it with `compaction` in `plico.config.ts`, and set `model.contextWindow` for a model the bundled models.dev catalog does not know. New `context.compacted` event, and `contextTokens` on `model.request`. Summary usage counts toward a run's token totals and eval token budgets. A second context-length rejection after compaction fails the run with phase `compaction`.
