# @plico-ai/sdk

## 0.8.1

### Patch Changes

- @plico-ai/contracts@0.8.1

## 0.8.0

### Patch Changes

- Updated dependencies [7a30633]
  - @plico-ai/contracts@0.8.0

## 0.7.0

### Patch Changes

- Updated dependencies [f72d5e5]
  - @plico-ai/contracts@0.7.0

## 0.6.3

### Patch Changes

- 853eeeb: Agents get more file operations on the artifact workspace. `ctx.artifacts` adds `copy`, `move` and `delete`, and `artifacts.tools` in `plico.config.ts` can enable the opt-in model tools `search_files`, `delete_file` and `move_file`; read-only access keeps only the reading tools. A delete appends the new `artifact.file.deleted` event, and copies and moves are versions with a `from` path, so earlier versions stay comparable through the diffs API and Studio. `search_files` uses RE2 regular expressions, which run in linear time. Write and delete events record the writing `agentId`, and Studio shows the agent and deletions in version history. `plico readiness` lists the artifact tools the model is offered. The names `search_files`, `delete_file` and `move_file` are now reserved, so a project tool with one of these names must be renamed.
- Updated dependencies [853eeeb]
  - @plico-ai/contracts@0.6.3

## 0.6.2

### Patch Changes

- c24c462: Projects can add specialist agents in `agents/` that a supervisor calls through `delegate_<id>` tools, and TypeScript workflows in `workflows/` that call agents with `agent()` and `step()`. Each call is a child run with its own events: approvals route to the root run, cancelling the root cancels the tree, and token usage adds up in the parent. Select an agent or workflow with `plico run --agent/--workflow` or `POST /v1/runs`, bind a thread to an agent, and see child runs in Studio. `create-plico` scaffolds a researcher and a draft, review and revise workflow. `plico validate` and `plico readiness` check every agent's `model.provider`, `plico validate` reports a tool file without a name against that file, `plico run` keeps child output out of the terminal, a dry run answers an `output` schema with a stub value, and readiness warns when a supervisor inherits every project tool.
- Updated dependencies [c24c462]
  - @plico-ai/contracts@0.6.2

## 0.6.1

### Patch Changes

- Updated dependencies [9f5ed25]
  - @plico-ai/contracts@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies [d7e9084]
  - @plico-ai/contracts@0.6.0

## 0.5.4

### Patch Changes

- Updated dependencies [c5512d7]
  - @plico-ai/contracts@0.5.4

## 0.5.3

### Patch Changes

- 313f061: Add typed stdio and Streamable HTTP MCP source configuration with explicit tool allowlists and offline validation. Credentials are referenced by environment variable name. MCP discovery and execution will follow in subsequent slices.
- Updated dependencies [313f061]
  - @plico-ai/contracts@0.5.3

## 0.5.2

### Patch Changes

- @plico-ai/contracts@0.5.2

## 0.5.1

### Patch Changes

- @plico-ai/contracts@0.5.1

## 0.5.0

### Patch Changes

- Updated dependencies [252526c]
  - @plico-ai/contracts@0.5.0

## 0.4.0

### Patch Changes

- Updated dependencies [6d433d2]
  - @plico-ai/contracts@0.4.0

## 0.3.0

### Patch Changes

- @plico-ai/contracts@0.3.0

## 0.2.0

### Minor Changes

- e630671: Eval cases can be Markdown: `evals/<name>.md` with `expect` checks in frontmatter (`status`, `contains`, `tool`, `notTool`, `artifact`, `output` fields of `structuredOutput`, and `maxTokens` and `maxLatencyMs` for live runs) and judge criteria as bullets, replayed from a `<name>.script.json` fixture beside it. Custom scorers live in `evals/scorers/` and use `defineScorer` from `@plico-ai/sdk`. `plico validate` points at the line of a mistake, and `plico eval` lists cases it skipped. `plico eval --from-run` now writes `<name>.md` plus the fixture, and `evalCaseFromRun` records `contains` or `output` instead of `outputContains`. Fixture-only `*.script.json` cases keep working. `plico validate` also checks a case's `input` against the agent's input schema.
  
  Breaking: a `.md` file in `evals/` that starts with a `---` frontmatter block is now read as an eval case. If it is not one, `plico validate` reports its unknown keys as errors and `plico eval` stops on it; move such notes out of `evals/` or drop their frontmatter. `runEvals` now also returns `skipped`.

### Patch Changes

- Updated dependencies [e630671]
  - @plico-ai/contracts@0.2.0

## 0.1.6

### Patch Changes

- @plico-ai/contracts@0.1.6

## 0.1.5

### Patch Changes

- @plico-ai/contracts@0.1.5

## 0.1.4

### Patch Changes

- Updated dependencies [2197cc3]
  - @plico-ai/contracts@0.1.4

## 0.1.3

### Patch Changes

- Updated dependencies [af1a206]
  - @plico-ai/contracts@0.1.3

## 0.1.2

### Patch Changes

- Updated dependencies [c5f5a13]
  - @plico-ai/contracts@0.1.2

## 0.1.1

### Patch Changes

- @plico-ai/contracts@0.1.1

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
