<div align="center">

<img src=".github/assets/banner.svg" alt="Plico: bring prompts and tools. Plico handles the harness." />

**A TypeScript-first agent app kit.** Write instructions in Markdown and tools in TypeScript,
and get an agent you can run, inspect, approve and replay.

[![npm](https://img.shields.io/npm/v/@plico-ai/cli?color=0f6e5c&label=npm)](https://www.npmjs.com/package/@plico-ai/cli)
[![CI](https://img.shields.io/github/actions/workflow/status/ITZSHOAIB/plico/ci.yml?branch=main&color=0f6e5c)](https://github.com/ITZSHOAIB/plico/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-0f6e5c)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A522.18-0f6e5c)](https://nodejs.org)

[Documentation](https://plico.sohab.dev/docs) ·
[Quickstart](https://plico.sohab.dev/docs/quickstart) ·
[Issues](https://github.com/ITZSHOAIB/plico/issues)

</div>

---

```sh
npm create plico@latest my-agent -- --provider anthropic
cd my-agent && npm install
npx plico run --dry .      # no API key needed
```

Add a key to `.env`, run `npm run dev`, and chat with your agent in Studio.

<p align="center">
  <img src=".github/assets/studio.png" alt="Plico Studio showing the event timeline of a run: instructions composed, a tool call, its result, and the artifact it wrote." width="900" />
</p>

Studio ships inside `@plico-ai/cli`. Every row above is one event from the run's log.

## How it works

<p align="center">
  <img src=".github/assets/how-it-works.svg" alt="Your project files run through Plico, which writes one event log that Studio, the HTTP API, evals and OpenTelemetry all read." />
</p>

## What a project looks like

```text
my-agent/
├── agent.md            instructions, in Markdown
├── plico.config.ts     model, provider, settings
├── skills/             Markdown the agent loads when it needs it
├── tools/              TypeScript tools, with approvals
├── evals/              cases that run in CI with no model, or live against it
├── artifacts/          files the agent produces
└── memory/
```

Everything is a file you can read, review in a pull request, and commit next to your app code.

**Instructions** are plain Markdown:

```md
# Internal Ops Agent

You help the internal ops team triage requests.

- Use `create_ticket` to open a ticket.
- Use `close_ticket` only when the person asks. A person approves each call.
```

**Tools** are typed TypeScript. The handler's `input` is inferred from `inputSchema`:

```ts
import { defineTool } from "@plico-ai/sdk";

export default defineTool({
  name: "close_ticket",
  description: "Close a support ticket. This cannot be undone.",
  inputSchema: {
    type: "object",
    properties: { ticketId: { type: "string" } },
    required: ["ticketId"],
    additionalProperties: false,
  },
  capabilities: ["ticket:write"],
  approval: { required: true, reason: "Closing a ticket cannot be undone." },
  handler: async ({ ticketId }) => ({ ticketId, status: "closed" }),
});
```

When the model calls `close_ticket`, the run pauses and Studio asks a person to approve it.

Declare an `output` schema in `agent.md` frontmatter or `plico.config.ts` to require a validated
structured result. The final `run.completed` event and run result include `structuredOutput`;
`output` stays text. `GET /v1/schemas` lets clients discover the declared shapes. See [Structured output](https://plico.sohab.dev/docs/structured-output).

**Subagents and workflows** are optional. One `agent.md` is a complete agent. When it outgrows
one set of instructions, add `agents/researcher.md` and list it under `agents:` in `agent.md`
frontmatter: the agent gets a `delegate_researcher` tool that runs the researcher as a child run.
A `workflows/reply.ts` file calls agents in a fixed order, such as draft, review and revise, with
plain `await` and `for`. Child runs share the root's approvals, cancellation and token totals.
See [Multi-agent: subagents and workflows](https://plico.sohab.dev/docs/multi-agent).

## Why Plico

- **File-first.** The project is a directory tree. No hidden state, no code generation, no build step.
- **One event log.** Every run is a durable, replayable trace. Studio, evals, streaming and the HTTP API all read from it.
- **Human approval.** Mark a tool as needing approval and the run waits until someone decides.
- **Studio included.** Chat, inspect run events, review approvals, and diff the artifacts your agent writes.
- **Evals without a model.** Scripted cases replay in CI, so a change to a prompt or tool is checked in seconds.
- **Any provider.** Anthropic, OpenAI, Google, or any OpenAI-compatible endpoint (Ollama, OpenRouter, LiteLLM).
- **Embeds in your backend.** `createPlico` mounts the API in Express, Hono or Next.js, tags runs with your own metadata, and leaves authentication to your app.
- **OpenTelemetry tracing.** Export spans to the collector you already run.

## Packages

| Package | Purpose |
| --- | --- |
| [`create-plico`](packages/create-plico) | `npm create plico`: scaffold a project |
| [`@plico-ai/cli`](packages/cli) | The `plico` command: validate, run, serve, eval, readiness |
| [`@plico-ai/sdk`](packages/sdk) | `defineTool`, `defineConfig` and `defineWorkflow` for your project |
| [`@plico-ai/server`](packages/server) | The HTTP API and `createPlico` for embedding |
| [`@plico-ai/runtime`](packages/runtime) | The run loop and event store |
| [`@plico-ai/core`](packages/core) | Project loading and validation |
| [`@plico-ai/contracts`](packages/contracts) | Wire types |

## Status

Plico is a **developer preview (`0.1`)**. The HTTP API under `/v1` takes additive changes only; the TypeScript exports can change in any `0.x` minor release. It needs Node 22.18 or later. Follow the [milestones](https://github.com/ITZSHOAIB/plico/milestones) for what is planned.

MCP support ships for stdio and Streamable HTTP: `mcpServers` accepts typed
configuration with explicit tool allowlists and environment variable references.
`plico validate` checks it offline. The runtime's `discoverMcpTools(project)` connects
and returns allowlisted tool metadata, then closes its connections. Runs execute
allowlisted MCP tools through approval policy, cancellation and durable recovery.
Unknown outcomes after a crash fail by default; exact tools can opt into replay.
`plico readiness` probes each configured server and reports its allowlist, and Studio's
Tools view shows each tool's source and effective approval policy. Interactive
remote auth (OAuth) remains out of scope. See
[MCP configuration](https://plico.sohab.dev/docs/tools#mcp-configuration).

## Learn more

- [Quickstart](https://plico.sohab.dev/docs/quickstart): scaffold, run, and approve a tool call
- [Project layout](https://plico.sohab.dev/docs/project-layout), [Tools](https://plico.sohab.dev/docs/tools), [Providers](https://plico.sohab.dev/docs/providers)
- [Skills](https://plico.sohab.dev/docs/skills), [Structured output](https://plico.sohab.dev/docs/structured-output) and the [configuration reference](https://plico.sohab.dev/docs/configuration)
- [Human-in-the-loop approvals](https://plico.sohab.dev/docs/approvals), [Evals and testing](https://plico.sohab.dev/docs/evals), [Event log](https://plico.sohab.dev/docs/events), [Upgrading](https://plico.sohab.dev/docs/upgrading), and [how Plico compares](https://plico.sohab.dev/docs/compare)
- [Durable execution](https://plico.sohab.dev/docs/durable-execution), [Context compaction and budgets](https://plico.sohab.dev/docs/compaction), [Streaming](https://plico.sohab.dev/docs/streaming), [Cancel runs](https://plico.sohab.dev/docs/cancel) and [Readiness checks](https://plico.sohab.dev/docs/readiness)
- [Embed in a backend](https://plico.sohab.dev/docs/backend), [Scope and metadata](https://plico.sohab.dev/docs/access) and the [HTTP API](https://plico.sohab.dev/docs/http-api)
- [Example: a refund agent](https://plico.sohab.dev/docs/refund-agent) and [`examples/internal-ops-agent`](examples/internal-ops-agent), complete projects
- [Build with an AI coding agent](https://plico.sohab.dev/docs/agents): `llms.txt`, a scaffolded `AGENTS.md` and a Claude skill
- From the author, [Sohab Sk](https://sohab.dev): [Your subagent is a tool call](https://sohab.dev/blog/your-subagent-is-a-tool-call) and [Eval-driven development, tried on a small model](https://sohab.dev/blog/eval-driven-development-tried-on-a-small-model)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) to set up the repository and run the checks.

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

Eval runs save version 2 reports, including scores and trial transcripts, under
`.plico/evals/<id>.json`. Use `plico eval --save-baseline` to write `evals/baseline.json`
and commit it, then `plico eval --baseline evals/baseline.json --tolerance 0.05`
to fail on regressions. See the [eval guide](packages/docs/content/docs/evals.mdx).

Use `plico eval compare <a> <b>` to compare saved reports and `plico eval rescore <report> [project]`
to score a saved report again. `--format md` and `--format junit` export reports; `--json` emits
machine-readable output.

Report comparisons include newly added cases. Incomplete live cases retain completed trial transcripts, and report listings ignore unsupported schema versions.

Studio?s Evals view lets you browse saved reports, inspect trial transcripts with scores and judge reasons, and compare two reports side by side.
