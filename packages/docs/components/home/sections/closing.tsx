"use client";
import Link from "next/link";
import { useState } from "react";
import { CREATE } from "../lib/links";
import { useTurns } from "../lib/use-turns";
import { Copy } from "../ui/copy";
import { Face } from "../ui/face";
import { Panel } from "../ui/panel";

const PROMPT =
  "Build a support agent with Plico (https://plico.sohab.dev/llms.txt). It needs a lookup_order tool and an issue_refund tool that waits for human approval. Add evals for the approved, denied and held cases. Run plico validate and plico eval until they pass. No API key is needed.";

const STEPS = PROMPT.split(/(?<=\.) /);

/** The prompt from /docs/agents, read out one step at a time */
export function CodingAgent() {
  const { ref, at } = useTurns(STEPS.length, 2300);
  return (
    <section ref={ref} className="pl-s pl-prompt" aria-labelledby="prompt">
      <h2 id="prompt">Or let your coding agent write the files.</h2>
      <div className="pl-agent">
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

/** Copying the command is the last thing to do here, so the page is pleased when you do */
export function Start() {
  const [copied, setCopied] = useState(false);
  return (
    <section className="pl-s pl-start" aria-labelledby="start">
      <Panel tone={copied ? "done" : "work"} from=".pl-btn">
        <Face mood={copied ? "done" : "calm"} />
        <h2 id="start">Your turn.</h2>
        <p>
          One command creates the files. Your first run needs no API key, only Node 22.18 or later.
        </p>
        <Copy text={CREATE} className="pl-btn pl-btn-main" onCopy={() => setCopied(true)}>
          <code>{CREATE}</code>
        </Copy>
        <Link href="/docs/quickstart">Read the quickstart</Link>
      </Panel>
    </section>
  );
}
