"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useTurns } from "../lib/use-turns";
import { CodeView } from "../ui/code-view";
import { Face } from "../ui/face";
import { Panel } from "../ui/panel";
import { Sheet } from "../ui/sheet";
import { FILES, STEPS } from "./grow-files";

/** Whatever you add to the agent is one more file, or one more line, and it answers differently */
export function Grow({ code }: { code: ReactNode[] }) {
  const { ref, at, ready, pick, timer, live } = useTurns(STEPS.length, 3400, 1100);
  const count = FILES.filter(({ step }) => step <= at).length;
  const { asked, answer, says } = STEPS[at];
  const asks = at === 1;
  const tone = !ready ? "work" : asks ? "wait" : "done";
  return (
    <section ref={ref} className="pl-s pl-grow" aria-labelledby="grow">
      <div className="pl-text">
        <h2 id="grow">Need more? Add a file.</h2>
        <p>
          The files are the whole agent. You read them, review them and keep them in git, like the
          rest of your code. <Link href="/docs/project-layout">See the project layout</Link>
        </p>
      </div>
      <fieldset className="pl-list" {...timer}>
        <legend className="sr-only">Add to the agent</legend>
        {STEPS.map(({ label, cost }, i) => (
          <button key={label} type="button" aria-pressed={i === at} onClick={() => pick(i)}>
            {label} <small>{cost}</small>
          </button>
        ))}
      </fieldset>
      <Panel tone={tone} from=".pl-sheet:not([data-off] *) header" className="pl-growing">
        <p className="pl-state">
          <span>my-agent</span>
          <span key={count}>{count} files</span>
        </p>
        <div className="pl-stack">
          {STEPS.map(({ label, file, line, lang }, i) => (
            <div key={label} data-lang={lang} data-off={i !== at || undefined}>
              <Sheet name={file}>
                <CodeView name={file} line={line}>
                  {code[i]}
                </CodeView>
              </Sheet>
            </div>
          ))}
        </div>
        <div className="pl-agent pl-reply" aria-live={live}>
          <Face mood={!ready ? "think" : asks ? "wait" : "done"} />
          <div key={at}>
            <p className="pl-asked">{asked}</p>
            <p className="pl-big" data-in={ready || undefined}>
              {answer}
            </p>
          </div>
        </div>
      </Panel>
      <p className="pl-says">{says}</p>
    </section>
  );
}
