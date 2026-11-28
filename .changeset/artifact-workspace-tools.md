---
"@plico-ai/contracts": patch
"@plico-ai/sdk": patch
"@plico-ai/core": patch
"@plico-ai/runtime": patch
"@plico-ai/server": patch
"@plico-ai/cli": patch
"create-plico": patch
---

Agents get more file operations on the artifact workspace. `ctx.artifacts` adds `copy`, `move` and `delete`, and `artifacts.tools` in `plico.config.ts` can enable the opt-in model tools `search_files`, `delete_file` and `move_file`; read-only access keeps only the reading tools. A delete appends the new `artifact.file.deleted` event, and copies and moves are versions with a `from` path, so earlier versions stay comparable through the diffs API and Studio. `search_files` uses RE2 regular expressions, which run in linear time. Write and delete events record the writing `agentId`, and Studio shows the agent and deletions in version history. `plico readiness` lists the artifact tools the model is offered. The names `search_files`, `delete_file` and `move_file` are now reserved, so a project tool with one of these names must be renamed.
