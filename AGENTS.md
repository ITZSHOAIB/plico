# Plico Agent

Plico is a TypeScript library for building AI agents with just a few files: instructions in Markdown, tools in TypeScript and one config file.

The core message everywhere is "Build AI agents. It's as simple as a few files." Before you write public copy (website, docs, README, Studio, release posts), read "Core message" in `product/prds/plico-agent-app-kit-prd.md` and follow its rules.

Keep the public mental model file-first and local-first. Do not let LangGraph, Mastra, OpenAI Agents SDK, or provider-specific shapes leak into the v1 project contract.

## Current Scope

The project contract, runtime spine, durable event log, native HTTP API, bundled Studio, scripted evals, and readiness checks exist. Delivery follows the epics in GitHub Issues, grouped by milestone. The plans in `product/plans/` are reference; where order differs, the epics win.

- Build on `pnpm`, ESM-only TypeScript, `tsc`, and Vitest.
- Keep `plico.config.ts` as the project anchor.
- Required project files/directories are `agent.md`, `skills/`, `tools/`, `evals/`, `artifacts/`, and `memory/`.
- Current packages are `@plico-ai/contracts` (types only), `@plico-ai/sdk` (the `defineConfig`, `defineTool` and `defineWorkflow` authoring helpers, depending on contracts only), `@plico-ai/core`, `@plico-ai/runtime`, `@plico-ai/server`, `@plico-ai/cli`, `@plico-ai/studio`, `@plico-ai/docs` (the private website: homepage and docs, Fumadocs on a Next.js static export), and `create-plico`. Dependency direction: contracts <- sdk <- core <- runtime <- server <- cli; studio depends on contracts only.
- `@plico-ai/core` owns `loadProject(root)` and `validateProject(root)`.
- `@plico-ai/cli` currently exposes `plico validate [path]`, `plico run --dry`, `plico runs`, `plico events`, `plico eval`, `plico readiness`, and `plico serve`.
- `@plico-ai/server` owns the thin native HTTP API over the runtime and event store.
- `create-plico` creates the internal-ops pilot scaffold.

Build only what the current epic covers. Do not add real provider calls, threads, approvals, cancel, artifact semantics, MCP, memory, AG-UI, or React UI unless the work belongs to that feature's epic.

## Product Direction

Plico should own the project model, linear v1 runtime, canonical event log, Studio, API adapters, AG-UI mapping, React kit, persistence, approvals, artifacts, evals, and readiness checks.

Treat these as direction, not implementation license beyond the current epic. Add public contracts slowly and version them explicitly.

## TDD Rule

Use small vertical slices:

`RED -> GREEN -> REFACTOR`

- Write one failing behavior test through a public surface.
- Implement only enough code to pass.
- Refactor only while green.
- Prefer observable outputs: files, diagnostics, exit codes, validation results.
- Avoid tests that assert private helpers, internal class names, or duplicated implementation logic.

## Design Rules

- Preserve noninteractive CLI paths for scripts; interactive prompts are a fallback or enhancement.
- Keep package boundaries clear: core has contracts, CLI has command behavior, create package writes scaffolds.
- Prefer simple public interfaces over broad framework abstractions.
- Keep source files focused: one responsibility per module, roughly under 250 lines. Add commands, routes, readiness checks, and views as new modules and register them; do not grow dispatchers or `App.tsx`.
- Shared wire types live in `@plico-ai/contracts`; never redefine them in a consumer.
- Wire changes follow `product/adrs/0006-wire-contract-versioning.md`. Update the snapshot in `packages/server/src/contract.test.ts` deliberately, never to silence a failure.
- Add dependencies only when they improve developer workflow or remove real maintenance cost.
- Keep generated projects valid through `validateProject`.
- For every implementation change, check `README.md` and the docs pages in `packages/docs/content/docs` for affected instructions, examples, and feature status. Update relevant pages in the same change so they match the implemented behavior.
- A change users of the published packages can see adds a changeset with `pnpm changeset`; see `docs/releasing.md`.

## Verification

Run the narrowest useful check first:

- `pnpm exec vitest run <test files>` for focused behavior.
- `pnpm --filter <package> build` for changed packages.
- `pnpm check` runs lint, build, typecheck, and test (the CI gate). Build before typecheck: packages resolve each other through `dist`.
- `pnpm test` or root build only when cross-package behavior changed.
- Before raising a PR, all relevant tests must pass.

## Epic completion docs review

After each epic completes, do a quick docs review before the completion summary:

- Compare the epic's merged behavior with `README.md` and affected pages in `packages/docs/content/docs`, including commands, examples, API contracts, Studio flows, and feature status. Fix any gaps found.
- Check the corresponding live docs pages after deployment to confirm the latest changes are visible. If deployment is pending or the site cannot be checked, report that explicitly.
- Include the reviewed docs links and any remaining gaps in the completion summary. Distinguish merged features from features available in the latest published release.

## Release marketing reminder

After completing an epic or milestone, remind the maintainer in the completion summary to write a LinkedIn post about the shipped work for Plico marketing. Include the user-facing outcome and the relevant release, demo, or documentation link, distinguishing merged work from a published release. The maintainer writes and publishes the post.

Offer the post image too: use the reusable kit in `product/brand/update-card/`, keeping post-specific cards, illustrations, copy, and renders under `artifacts/marketing/`. Its README has the workflow, rules, and post text structure.

## Agent skills

### Issue tracker

Issues live in GitHub Issues for ITZSHOAIB/plico, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one root `GLOSSARY.md`, with ADRs in `product/adrs/`. See `docs/agents/domain.md`.
