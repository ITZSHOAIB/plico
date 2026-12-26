"use client";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { CREATE } from "../lib/links";
import { usePlay } from "../lib/use-play";
import { Copy } from "../ui/copy";
import { Film } from "../ui/film";
import { Panel } from "../ui/panel";
import { Sheet } from "../ui/sheet";
import { Agent } from "./agent";
import { approve, type HeroBeat, showcase, talk, wake } from "./beats";
import { type Choice, FILE_OF, JOBS, turn, written } from "./setup";

const TONE = { idle: "work", ask: "work", think: "work", wait: "wait", done: "done" } as const;
const STATE = { work: "Working", wait: "Waiting for you", done: "Done" };
const FROM = { work: ".pl-asked", wait: "[data-file='2']", done: ".pl-gate button" };
const HINT: Record<Choice, string> = {
  job: "Change its job",
  model: "Change its model",
  asks: "Turn approval on or off",
};

/** Three files, and the agent they are. Change a word in a file and the agent changes */
export function Hero() {
  const [first] = useState<HeroBeat[]>(wake);
  const { ref, beat, play, mine, live, take } = usePlay(first, showcase);
  const [looking, look] = useState<number>();
  const { setup, step, typing } = beat;
  const tone = TONE[step];
  const lit = looking ?? beat.lit;
  const job = JOBS[setup.job];

  const value = (choice: Choice) => {
    const text = typing?.choice === choice ? typing.text : written(setup, choice);
    return (
      <button
        type="button"
        className="pl-value"
        data-typing={typing?.choice === choice || undefined}
        aria-label={`${HINT[choice]}. Now ${written(setup, choice)}`}
        onPointerEnter={take}
        onFocus={take}
        onClick={() => play(talk(turn(setup, choice)))}
      >
        {text || "\u200b"}
      </button>
    );
  };
  const sheet = (i: number, name: string, what: string, body: ReactNode) => (
    <Sheet
      name={name}
      what={what}
      file={i}
      lit={lit === i}
      onPointerEnter={() => look(i)}
      onPointerLeave={() => look(undefined)}
    >
      <pre>{body}</pre>
    </Sheet>
  );

  return (
    <section ref={ref} className="pl-hero">
      <div className="pl-offer">
        <h1>
          Build AI agents. <span>It’s as simple as a few files.</span>
        </h1>
        <p>
          Plico is a TypeScript library. You write a few files, and they are your agent.{" "}
          <span className="pl-more">Approvals, saved history and tests are built in.</span>
        </p>
        <div className="pl-cta">
          <Copy text={CREATE} className="pl-btn pl-btn-main">
            <code>{CREATE}</code>
          </Copy>
          <Link href="/docs/quickstart">Quickstart</Link>
        </div>
        <Film />
      </div>
      <Panel tone={tone} from={FROM[tone]} className="pl-sim">
        <p className="pl-state">
          <span>Your files</span>
          <span>{STATE[tone]}</span>
        </p>
        <div className="pl-pile">
          {sheet(
            0,
            "agent.md",
            "What it does",
            <>
              # {value("job")}
              <span className="pl-more">
                {"\n"}
                {job.you}
              </span>
            </>,
          )}
          {sheet(
            FILE_OF.model,
            "plico.config.ts",
            "Which model it uses",
            <>
              model: {"{"} name: {value("model")} {"}"}
            </>,
          )}
          {sheet(
            FILE_OF.asks,
            `${job.tool.replace("_", "-")}.tool.ts`,
            "What it can do",
            <>
              approval: {"{"} required: {value("asks")} {"}"}
              {"\n"}name: "{job.tool}"
            </>,
          )}
          <Agent
            beat={beat}
            lit={lit}
            mine={mine}
            live={live}
            onLook={look}
            onTake={take}
            onApprove={() => play(approve(setup))}
          />
        </div>
      </Panel>
    </section>
  );
}
