# @plico-ai/runtime

## 0.8.1

### Patch Changes

- e98f622: Refresh the models.dev context window snapshot.
- @plico-ai/contracts@0.8.1
  - @plico-ai/core@0.8.1

## 0.8.0

### Minor Changes

- 7a30633: Add run budgets. `limits: { maxTokens, maxDurationMs }` in `plico.config.ts` stops a run before its next model call once it passes either budget, with `run.error` phase `budget`. Child runs count toward the root run, time spent waiting for an approval or down after a crash does not count, and a resumed run makes the same decision. `plico readiness` now reports where each model's context window comes from under `compaction.window` and warns on the 128k fallback. Summaries keep artifact paths, run IDs and tool-call IDs exactly. Studio shows compaction rows in the run timeline and an "Earlier messages summarized" divider in Chat that opens to the summary.

### Patch Changes

- 9449a74: Eval cases can check that a tool was denied: `expect.denied` names the tools, and passes only when an approval decision denied them. `status: failed` alone also passes when the tool has lost its approval gate. Names under `expect` in a `.script.json` file can now be a single name as well as a list, as in Markdown cases.
- f84bcd4: Refresh the models.dev context window snapshot.
- Updated dependencies [9449a74]
- Updated dependencies [7a30633]
  - @plico-ai/core@0.8.0
  - @plico-ai/contracts@0.8.0

## 0.7.0

### Minor Changes

- f72d5e5: Add context compaction. Before each model call Plico estimates the request, and at 85% of the model's context window it clears older large tool results, then summarizes older thread history. The log keeps every original message. A context-length error from the provider forces one compaction and retry. Configure it with `compaction` in `plico.config.ts`, and set `model.contextWindow` for a model the bundled models.dev catalog does not know. New `context.compacted` event, and `contextTokens` on `model.request`. Summary usage counts toward a run's token totals and eval token budgets. A second context-length rejection after compaction fails the run with phase `compaction`.

### Patch Changes

- 981ccd4: Scripted `artifact.write` steps now write like a tool's `ctx.artifacts.write`. In a thread they continue the thread's workspace and versions instead of starting over in each run, invalid paths and content over 1 MiB fail the run, and each snapshot counts every file in the workspace.
- 4d95e63: Call delegated agents subagents instead of specialists. The `delegate_<id>` tool's task description and the scaffolded `AGENTS.md` now say "subagent". Files, config keys and the API are unchanged.
- Updated dependencies [f72d5e5]
  - @plico-ai/contracts@0.7.0
  - @plico-ai/core@0.7.0

## 0.6.3

### Patch Changes

- 853eeeb: Agents get more file operations on the artifact workspace. `ctx.artifacts` adds `copy`, `move` and `delete`, and `artifacts.tools` in `plico.config.ts` can enable the opt-in model tools `search_files`, `delete_file` and `move_file`; read-only access keeps only the reading tools. A delete appends the new `artifact.file.deleted` event, and copies and moves are versions with a `from` path, so earlier versions stay comparable through the diffs API and Studio. `search_files` uses RE2 regular expressions, which run in linear time. Write and delete events record the writing `agentId`, and Studio shows the agent and deletions in version history. `plico readiness` lists the artifact tools the model is offered. The names `search_files`, `delete_file` and `move_file` are now reserved, so a project tool with one of these names must be renamed.
- Updated dependencies [853eeeb]
  - @plico-ai/contracts@0.6.3
  - @plico-ai/core@0.6.3

## 0.6.2

### Patch Changes

- c24c462: Projects can add specialist agents in `agents/` that a supervisor calls through `delegate_<id>` tools, and TypeScript workflows in `workflows/` that call agents with `agent()` and `step()`. Each call is a child run with its own events: approvals route to the root run, cancelling the root cancels the tree, and token usage adds up in the parent. Select an agent or workflow with `plico run --agent/--workflow` or `POST /v1/runs`, bind a thread to an agent, and see child runs in Studio. `create-plico` scaffolds a researcher and a draft, review and revise workflow. `plico validate` and `plico readiness` check every agent's `model.provider`, `plico validate` reports a tool file without a name against that file, `plico run` keeps child output out of the terminal, a dry run answers an `output` schema with a stub value, and readiness warns when a supervisor inherits every project tool.
- Updated dependencies [c24c462]
  - @plico-ai/contracts@0.6.2
  - @plico-ai/core@0.6.2

## 0.6.1

### Patch Changes

- 9f5ed25: Report MCP server reachability and allowlist gaps in readiness checks, and expose declared and configured MCP tools with effective approval policy through `GET /v1/tools` and Studio's Tools view.
- Updated dependencies [9f5ed25]
  - @plico-ai/contracts@0.6.1
  - @plico-ai/core@0.6.1

## 0.6.0

### Minor Changes

- d7e9084: Execute allowlisted stdio and HTTP MCP tools through approval policy, cancellation and durable recovery. Skip unavailable sources with warnings in provider runs, preserve offline scripts, and reject actual name collisions. Interrupted calls fail by default; exact tools may opt into crash replay with replayOnCrash. Add per-server callTimeoutMs and stable policy fingerprints.
  
  Stricter recovery fingerprints also pin approvals for TypeScript-only projects. Waiting runs saved with older tool-only fingerprints or no fingerprint fail recovery after upgrading, even if the project is unchanged. Finish those waits before upgrading or restart them afterward.

### Patch Changes

- a49eb20: Update dependencies: `@ai-sdk/anthropic` ^4.0.104 → ^4.0.106, `@ai-sdk/google` ^4.0.120 → ^4.0.122, `@ai-sdk/openai` ^4.0.117 → ^4.0.121, `@ai-sdk/openai-compatible` ^3.0.92 → ^3.0.93, `@hono/node-server` 2.1.8 → 2.1.9, `ai` ^7.0.172 → ^7.0.176, `hono` 4.13.18 → 4.13.19, `lucide-react` ^1.72.0 → ^1.75.0.
- Updated dependencies [d7e9084]
  - @plico-ai/core@0.6.0
  - @plico-ai/contracts@0.6.0

## 0.5.4

### Patch Changes

- c5512d7: Add explicit MCP tool discovery for stdio and Streamable HTTP sources. Return allowlisted Plico metadata with bounded connections, credential references and cleanup, without enabling MCP execution in runs.
- 5e7c30c: Retain safe MCP discovery error codes, enforce the 64-character normalized tool name limit, and identify the MCP client with the runtime package version.
- Updated dependencies [c5512d7]
  - @plico-ai/contracts@0.5.4
  - @plico-ai/core@0.5.4

## 0.5.3

### Patch Changes

- Updated dependencies [313f061]
  - @plico-ai/contracts@0.5.3
  - @plico-ai/core@0.5.3

## 0.5.2

### Patch Changes

- @plico-ai/contracts@0.5.2
  - @plico-ai/core@0.5.2

## 0.5.1

### Patch Changes

- @plico-ai/contracts@0.5.1
  - @plico-ai/core@0.5.1

## 0.5.0

### Minor Changes

- 252526c: Save eval reports with scores and trial transcripts; compare baselines with tolerance, rescore saved runs, export Markdown and JUnit, and read reports over HTTP.

### Patch Changes

- Updated dependencies [252526c]
  - @plico-ai/contracts@0.5.0
  - @plico-ai/core@0.5.0

## 0.4.0

### Minor Changes

- 6d433d2: `plico eval --live` now grades cases with a judge model. Each bullet in a case body is a criterion the judge answers yes or no, and `scorers` take a `rubric` (levels 0 to n, scored as the level picked over the top level, passing at 0.7) and a `factuality` check against an expected answer (passing at 0.6), each with an optional `threshold` and `judge`. The judge is the entry's `judge`, then the case's, then the new `evals.judge` in `plico.config.ts`, then the agent's model in `plico.config.ts`; `--model` changes only the agent, never the judge. Each check is one model call at temperature 0, retried like the agent's calls, and failed checks print the judge's reasons; a run that failed is not judged. Judge calls count toward `--max-tokens`, and `plico readiness` warns when judged cases have no judge, a judge lacks its key, or the judge is the agent's own model. `runEvals` returns each case's `scores` with what the judge was asked and answered; `POST /v1/eval` does not serve them yet. `EvalScorerRef` is now a union of code, rubric and factuality scorers, model requests take an optional `temperature`, and the finish chunk carries the `modelId` that answered. The scaffold's README mentions the judged checks. The judge prompts are adapted from autoevals (MIT), credited in NOTICE.

### Patch Changes

- Updated dependencies [6d433d2]
  - @plico-ai/contracts@0.4.0
  - @plico-ai/core@0.4.0

## 0.3.0

### Minor Changes

- bd62633: `plico eval --live` runs eval cases against the configured model: each case's `input` is sent as `plico run --input` sends it, and the same `expect` checks and scorers run on the result, with `maxTokens` and `maxLatencyMs` now applied. A case's `mocks` give fixed tool results, and `--mock-tools` takes every tool result from the case's `.script.json` fixture so no handler runs. `trials: n` runs a case n times and passes only when every trial does. `--model <provider:model>` runs the suite on another model, `--max-tokens` caps the suite's tokens, starting no model call expected to pass the cap even under concurrency (exiting 1 when a case did not run), and `--concurrency` sets how many live runs go at once (4 by default). `runEvals` takes these as `live` and returns `tokenCapReached`; `runProject` takes `mockToolResult`. Live results are not stored as the project's eval report, and `POST /v1/eval` stays scripted.

### Patch Changes

- @plico-ai/contracts@0.3.0
  - @plico-ai/core@0.3.0

## 0.2.0

### Minor Changes

- e630671: Eval cases can be Markdown: `evals/<name>.md` with `expect` checks in frontmatter (`status`, `contains`, `tool`, `notTool`, `artifact`, `output` fields of `structuredOutput`, and `maxTokens` and `maxLatencyMs` for live runs) and judge criteria as bullets, replayed from a `<name>.script.json` fixture beside it. Custom scorers live in `evals/scorers/` and use `defineScorer` from `@plico-ai/sdk`. `plico validate` points at the line of a mistake, and `plico eval` lists cases it skipped. `plico eval --from-run` now writes `<name>.md` plus the fixture, and `evalCaseFromRun` records `contains` or `output` instead of `outputContains`. Fixture-only `*.script.json` cases keep working. `plico validate` also checks a case's `input` against the agent's input schema.
  
  Breaking: a `.md` file in `evals/` that starts with a `---` frontmatter block is now read as an eval case. If it is not one, `plico validate` reports its unknown keys as errors and `plico eval` stops on it; move such notes out of `evals/` or drop their frontmatter. `runEvals` now also returns `skipped`.

### Patch Changes

- Updated dependencies [e630671]
  - @plico-ai/contracts@0.2.0
  - @plico-ai/core@0.2.0

## 0.1.6

### Patch Changes

- 27d9123: Update dependencies: `@ai-sdk/anthropic` ^4.0.99 → ^4.0.104, `@ai-sdk/google` ^4.0.114 → ^4.0.120, `@ai-sdk/openai` ^4.0.111 → ^4.0.117, `@ai-sdk/openai-compatible` ^3.0.84 → ^3.0.92, `@clack/prompts` ^1.6.0 → ^1.9.0, `@hono/node-server` 2.1.6 → 2.1.8, `@opentelemetry/api` 1.9.0 → 1.9.1, `@tailwindcss/vite` ^4.3.4 → ^4.3.5, `ai` ^7.0.162 → ^7.0.172, `hono` 4.13.17 → 4.13.18, `lucide-react` ^1.67.0 → ^1.72.0, `picomatch` 4.0.4 → 4.0.7, `react` ^19.1.0 → ^19.3.1, `react-dom` ^19.1.0 → ^19.3.1, `tailwindcss` ^4.3.4 → ^4.3.5, `tsx` 4.22.4 → 4.23.15.
- @plico-ai/contracts@0.1.6
  - @plico-ai/core@0.1.6

## 0.1.5

### Patch Changes

- Updated dependencies [bedb438]
  - @plico-ai/core@0.1.5
  - @plico-ai/contracts@0.1.5

## 0.1.4

### Patch Changes

- 2197cc3: Expose typed run schemas and results: `GET /v1/schemas` returns the agent's `input` and `output` schemas as JSON Schema (also on scoped mounts), run summaries from `GET /v1/runs` and `GET /v1/runs/<run-id>` include `structuredOutput`, and Studio shows the declared schemas under Instructions and the validated result in the run inspector.
- Updated dependencies [2197cc3]
  - @plico-ai/contracts@0.1.4
  - @plico-ai/core@0.1.4

## 0.1.3

### Patch Changes

- af1a206: Enforce agent output schemas with native structured responses or a submit_result tool with one repair turn. Record validated structuredOutput on completed runs and final events, pin the schema across resume, and report structured output in readiness.
- Updated dependencies [af1a206]
  - @plico-ai/contracts@0.1.3
  - @plico-ai/core@0.1.3

## 0.1.2

### Patch Changes

- 959276e: Scripts can decide approvals: an `approval.decide` step (`approved: true` or `false`) right after a gated `tool.call` records the decision instead of waiting, so evals can cover the approved and denied paths. `--script` also accepts an eval case object, and script errors list the valid shapes. The `create-plico` scaffold now writes an `AGENTS.md` and `CLAUDE.md` for coding agents and prints the docs link.
- 102dea6: A server that rejects the reasoning text Plico replays after a tool call (Groq does) now gets one retry without it, so tool calls work. A provider rejection (HTTP 4xx) now ends with the provider's own message, such as an unknown model name. New Google projects use `gemini-3.5-flash`, because `gemini-2.5-flash` returns 404.
- c5f5a13: `agent.md` frontmatter is now parsed as YAML, so nested values work, and invalid YAML is a `plico validate` error. `agent.md` and `plico.config.ts` accept optional `input` and `output` JSON Schemas, and `plico validate` rejects a schema that is not valid. Runs do not enforce them yet.
- c6d5eb9: In a run with a real model, an unknown tool, invalid tool arguments, or a throwing tool handler is now returned to the model as the tool result (`{ "error": "..." }`) so it can correct the call, instead of ending the run. A run allows 2 such failures; the third fails it as before. This makes small local models, which often send numbers as strings, usable. Scripted runs are unchanged.
- 0ab0e80: Breaking: tool `inputSchema` supports Zod 4 and JSON Schema only. A Zod 3 schema is rejected with a message that says so. Projects on `zod` 3.25 can switch to `import { z } from "zod/v4"` without upgrading the package.
- Updated dependencies [9b529c9]
- Updated dependencies [c5f5a13]
- Updated dependencies [73426c2]
- Updated dependencies [0ab0e80]
  - @plico-ai/core@0.1.2
  - @plico-ai/contracts@0.1.2

## 0.1.1

### Patch Changes

- @plico-ai/contracts@0.1.1
  - @plico-ai/core@0.1.1

## 0.1.0

### Minor Changes

- cfd453f: First public developer preview of Plico, a TypeScript-first agent app kit. A folder of Markdown instructions, skills, TypeScript tools, config, evals, memory and artifacts becomes a runnable, inspectable agent app.
  
  - Start a project with `npm create plico`, then use `plico validate`, `plico run`, `plico eval`, `plico readiness` and `plico serve --studio`.
  - Every run is recorded in a durable event log, with approvals, cancel, threads, artifacts and OpenTelemetry tracing.
  - Embed Plico in your backend with `createPlico` from `@plico-ai/server`. Write tools and config with `defineTool` and `defineConfig` from `@plico-ai/sdk`.
  - Needs Node 22.18 or later.
  
  What may change: this is a `0.x` release, so the TypeScript exports of every package can change in any minor version. The HTTP API under `/v1` takes additive changes only from this release on; a breaking change would be `/v2`. Saved data such as events and eval reports carries its own `schemaVersion`.

### Patch Changes

- Updated dependencies [cfd453f]
  - @plico-ai/contracts@0.1.0
  - @plico-ai/core@0.1.0
