"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useTurns } from "../lib/use-turns";
import { MODELS } from "./models-data";

/** The light from the picked provider runs into the same agent */
export function Models({ code }: { code: ReactNode[] }) {
  const { ref, at, pick, timer } = useTurns(MODELS.length, 2800);
  const from = at - (MODELS.length - 1) / 2;
  return (
    <section ref={ref} className="pl-s pl-models" aria-labelledby="models">
      <div className="pl-text">
        <h2 id="models" data-light="text">
          Change the model. Keep the agent.
        </h2>
        <p>
          The model is a setting in <code>plico.config.ts</code>. Your instructions, tools and tests
          stay as they are. <Link href="/docs/providers">See all providers</Link>
        </p>
      </div>
      <fieldset
        {...timer}
        style={{ ...timer.style, "--at": at, "--off": Math.abs(from) } as React.CSSProperties}
      >
        <legend className="sr-only">Model provider</legend>
        {MODELS.map(({ id, label }, i) => (
          <button key={id} type="button" aria-pressed={i === at} onClick={() => pick(i)}>
            {label}
          </button>
        ))}
        <i
          key={at}
          className="pl-wire"
          data-up={from > 0 || undefined}
          data-light="beam"
          data-curve="side"
          data-flip={from > 0 ? "" : undefined}
          data-fill="1"
        />
      </fieldset>
      <div className="pl-config" data-light="shell">
        <h3>plico.config.ts</h3>
        <div className="pl-stack">
          {code.map((panel, i) => (
            <div key={MODELS[i].id} data-off={i !== at || undefined}>
              {panel}
            </div>
          ))}
        </div>
        <p>
          <code>agent.md</code> and <code>tools/</code> did not change
        </p>
      </div>
    </section>
  );
}
