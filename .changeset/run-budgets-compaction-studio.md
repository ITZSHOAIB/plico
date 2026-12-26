---
"@plico-ai/contracts": minor
"@plico-ai/core": minor
"@plico-ai/runtime": minor
"@plico-ai/cli": minor
---

Add run budgets. `limits: { maxTokens, maxDurationMs }` in `plico.config.ts` stops a run before its next model call once it passes either budget, with `run.error` phase `budget`. Child runs count toward the root run, time spent waiting for an approval or down after a crash does not count, and a resumed run makes the same decision. `plico readiness` now reports where each model's context window comes from under `compaction.window` and warns on the 128k fallback. Summaries keep artifact paths, run IDs and tool-call IDs exactly. Studio shows compaction rows in the run timeline and an "Earlier messages summarized" divider in Chat that opens to the summary.
