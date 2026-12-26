"use client";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { usePlay } from "../lib/use-play";
import { CodeView } from "../ui/code-view";
import { Copy } from "../ui/copy";
import { CREATE } from "../ui/header";
import { decideBeats, type Gate, type HeroBeat, runBeats, showcase, signal } from "./beats";

const GATE: Record<Gate, string> = {
  none: "",
  ask: "Refund order A-1001?",
  yes: "You approved it",
  no: "You denied it",
};

/** One line of a file, and what it does: the agent runs until it needs you */
export function Hero({ code }: { code: Record<"agent" | "asks" | "acts", ReactNode> }) {
  const [first] = useState(() => runBeats(true));
  const { ref, beat, last, paused, toggle, play, mine, live, take } = usePlay(first, showcase);
  const approve = useRef<HTMLButtonElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const { gate, file, typing, line, at, alert, say, note, press } = beat;
  const asks = !beat.free;
  const waiting = gate === "ask";

  // once the visitor has taken part, the keyboard follows the play
  useEffect(() => {
    if (mine && last) (waiting ? approve : again).current?.focus({ preventScroll: true });
  }, [mine, last, waiting]);

  const paper = (id: "agent" | "tool", name: string, shown: ReactNode) => (
    <div className="pl-sheet" data-open={file === id || undefined} inert={file !== id}>
      <CodeView
        name={name}
        line={file === id ? line : undefined}
        hot
        typing={file === id && typing}
        paused={paused}
      >
        {shown}
      </CodeView>
    </div>
  );

  return (
    <>
      <div className="pl-top">
        <h1 data-light="text">
          Build an agent from files. <span>It asks before it acts.</span>
        </h1>
        <p>
          Plico is a TypeScript framework for AI agents. Mark any tool as needing approval, and the
          agent stops there until you say yes.
        </p>
        <div className="pl-cta">
          <Copy text={CREATE} className="pl-btn pl-btn-main">
            <code>{CREATE}</code>
          </Copy>
          <Link href="/docs/quickstart" className="pl-btn">
            Quickstart
          </Link>
        </div>
        <p className="pl-facts">
          <b>Developer preview, 0.x on npm.</b> Works with Anthropic, OpenAI, Google and any
          OpenAI-compatible model.
        </p>
      </div>
      <section ref={ref} className="pl-sim" aria-label="A Plico agent handling a refund">
        <div className="pl-stage">
          <i
            className="pl-signal"
            data-light="wave"
            data-slow=""
            data-amps={signal(at)}
            data-on={file ? 0.55 : 1}
            data-hot={waiting ? 1 : 0}
            data-fill={at || -0.3}
          />
          <i className="pl-burst" data-light="burst" data-fill={gate === "yes" ? 1 : 0} />
          <div
            className="pl-paper"
            data-shut={!file || undefined}
            data-light="shell"
            data-on={file ? 1 : 0}
            data-fast={typing && !paused ? 0.6 : 0}
          >
            {paper("agent", "agent.md", code.agent)}
            {paper("tool", "issue-refund.tool.ts", asks ? code.asks : code.acts)}
          </div>
          <div
            className="pl-ring"
            data-gate={gate}
            data-orbit="1"
            data-light="ring"
            data-on={gate === "none" ? 0 : 1}
            data-hot={gate === "yes" ? 0 : 1}
            data-fast={waiting ? 1 : 0}
          >
            <p>{GATE[gate]}</p>
            {waiting && (
              <div>
                <button
                  ref={approve}
                  type="button"
                  className="pl-btn pl-btn-hot"
                  onPointerEnter={take}
                  onFocus={take}
                  data-press={press === "approve" || undefined}
                  onClick={() => play(decideBeats(true))}
                >
                  Approve
                </button>
                <button
                  type="button"
                  className="pl-btn"
                  onPointerEnter={take}
                  onFocus={take}
                  data-press={press === "deny" || undefined}
                  onClick={() => play(decideBeats(false))}
                >
                  Deny
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="pl-told-hero" aria-live={live} data-hot={alert || undefined}>
          <p key={say}>{say}</p>
          <code>{note}</code>
        </div>
        <div className="pl-foot">
          <button
            type="button"
            className="pl-switch"
            role="switch"
            aria-checked={asks}
            onClick={() => play(runBeats(!asks))}
          >
            <i />
            Ask me first
          </button>
          {!waiting && (
            <button
              ref={again}
              type="button"
              className="pl-quiet"
              onClick={last ? () => play(runBeats(asks)) : toggle}
            >
              {last ? "Run it again" : paused ? "Play" : "Pause"}
            </button>
          )}
        </div>
      </section>
    </>
  );
}
