"use client";
import Link from "next/link";
import { CREATE } from "../lib/links";
import { useTurns } from "../lib/use-turns";
import { Copy } from "../ui/copy";

const PROMPT =
  "Build a support agent with Plico (https://plico.sohab.dev/llms.txt). It needs a lookup_order tool and an issue_refund tool that waits for human approval. Add evals for the approved, denied and held cases. Run plico validate and plico eval until they pass. No API key is needed.";

const STEPS = PROMPT.split(/(?<=\.) /);

/** The prompt from /docs/agents, read out one step at a time */
export function CodingAgent() {
  const { ref, at } = useTurns(STEPS.length, 2300);
  return (
    <section ref={ref} className="pl-s pl-prompt" aria-labelledby="prompt">
      <h2 id="prompt" data-light="text">
        Or ask your coding agent to build it.
      </h2>
      <div data-light="shell" data-fast="0.4">
        <blockquote>
          {STEPS.map((step, i) => (
            <span key={step} data-now={i === at || undefined}>
              {step}{" "}
            </span>
          ))}
        </blockquote>
        <Copy text={PROMPT} action="Copy the prompt" className="pl-btn pl-btn-main" />
      </div>
      <p>
        Works with Claude Code, Cursor and others. They can check their own work with{" "}
        <code>validate</code> and <code>eval</code>.{" "}
        <Link href="/docs/agents">Set up your coding agent</Link>
      </p>
    </section>
  );
}

export function Start() {
  const { ref, at } = useTurns(2, 2100);
  return (
    <section ref={ref} className="pl-s pl-start" aria-labelledby="start">
      <div data-light="ring" data-on="1">
        <i className="pl-burst" data-light="burst" data-fill={at} />
        <h2 id="start" data-light="text">
          Your turn.
        </h2>
        <p>Your first run needs no API key, only Node 22.18 or later.</p>
        <Copy text={CREATE} className="pl-btn pl-btn-main">
          <code>{CREATE}</code>
        </Copy>
        <Link href="/docs/quickstart">Read the quickstart</Link>
      </div>
    </section>
  );
}
