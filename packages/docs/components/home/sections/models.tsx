"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useTurns } from "../lib/use-turns";
import { Face } from "../ui/face";
import { Sheet } from "../ui/sheet";
import { MODELS } from "./models-data";

/** The provider changes one file. The agent beside it stays who it is */
export function Models({ code }: { code: ReactNode[] }) {
  const { ref, at, pick, timer } = useTurns(MODELS.length, 2800);
  return (
    <section ref={ref} className="pl-s pl-models" aria-labelledby="models">
      <div className="pl-text">
        <h2 id="models">Change the model. Keep the agent.</h2>
        <p>
          The model is a setting in <code>plico.config.ts</code>. Your instructions, tools and tests
          stay as they are. <Link href="/docs/providers">See all providers</Link>
        </p>
      </div>
      <fieldset className="pl-names" {...timer}>
        <legend className="sr-only">Model provider</legend>
        {MODELS.map(({ id, label }, i) => (
          <button key={id} type="button" aria-pressed={i === at} onClick={() => pick(i)}>
            {label}
          </button>
        ))}
      </fieldset>
      <div className="pl-config">
        <Sheet name="plico.config.ts" lit>
          <div className="pl-stack">
            {code.map((panel, i) => (
              <div key={MODELS[i].id} data-off={i !== at || undefined}>
                {panel}
              </div>
            ))}
          </div>
        </Sheet>
        <div className="pl-agent">
          <header>
            <Face mood="calm" />
            <span>
              <b>Refund Agent</b>
              <small>
                <code>agent.md</code> and <code>tools/</code> did not change
              </small>
            </span>
          </header>
        </div>
      </div>
    </section>
  );
}
