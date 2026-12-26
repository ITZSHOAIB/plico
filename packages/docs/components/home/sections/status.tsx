import Link from "next/link";
import { REPO } from "../ui/header";

/** Checked against the npm release and the GitHub milestones. Update it with each release */
const GROUPS: { title: string; state: "on" | "next" | "later"; items: [string, string?][] }[] = [
  {
    title: "Works today",
    state: "on",
    items: [
      ["Tools with approval", "/docs/approvals"],
      ["Runs that survive a restart", "/docs/durable-execution"],
      ["Studio", "/docs/studio"],
      ["Tests without a model", "/docs/evals"],
      ["Use from your own backend", "/docs/backend"],
      ["Subagents and workflows", "/docs/multi-agent"],
      ["Skills", "/docs/skills"],
      ["Files with versions and diffs", "/docs/artifacts"],
      ["OpenTelemetry tracing", "/docs/tracing"],
    ],
  },
  {
    title: "Up next",
    state: "next",
    items: [["Shorter context for long chats"], ["Agent memory"], ["A React kit and AG-UI"]],
  },
  {
    title: "Planned",
    state: "later",
    items: [["Postgres"], ["More than one server"]],
  },
];

export function Status() {
  return (
    <section className="pl-s pl-status" aria-labelledby="status">
      <div className="pl-text">
        <h2 id="status" data-light="text">
          Where Plico is today.
        </h2>
        <p>
          Plico is a developer preview, 0.x on npm, so its TypeScript API can still change. Runs are
          stored in SQLite on one machine. <a href={`${REPO}/milestones`}>Follow the milestones</a>
        </p>
      </div>
      <div className="pl-board">
        {GROUPS.map(({ title, state, items }) => (
          <div key={title} data-state={state}>
            <h3>{title}</h3>
            <ul>
              {items.map(([what, href]) => (
                <li key={what}>{href ? <Link href={href}>{what}</Link> : what}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p>
        If you need graph workflows today, look at Mastra or LangGraph. If you only need model
        calls, the AI SDK is enough. <Link href="/docs/compare">Read the full comparison</Link>
      </p>
    </section>
  );
}
