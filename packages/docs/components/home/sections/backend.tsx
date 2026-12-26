"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useTurns } from "../lib/use-turns";
import { Panel } from "../ui/panel";
import { HOSTS } from "./hosts";

const PEOPLE = [
  {
    name: "Priya",
    runs: [
      ["Refund A-1001", "waiting"],
      ["Refund A-0987", "completed"],
    ],
  },
  { name: "Sam", runs: [["Refund A-1002", "completed"]] },
];

/** Two people go through the same login, and each one finds only their own runs */
export function Backend({ code }: { code: ReactNode[] }) {
  const people = useTurns(PEOPLE.length, 3000);
  const hosts = useTurns(HOSTS.length, 4500);
  const who = people.at;
  const { name, runs } = PEOPLE[who];
  return (
    <section ref={people.ref} className="pl-s pl-backend" aria-labelledby="backend">
      <div className="pl-text">
        <h2 id="backend">Import it into your own app.</h2>
        <p>
          Plico is a library your Node server imports. You keep the users and the login. Plico shows
          each person only their own runs. Read the user from your session. If there is none, throw,
          and Plico refuses the request. <Link href="/docs/backend">Use it from your backend</Link>
        </p>
      </div>
      <Panel tone={who ? "done" : "work"} from="[aria-pressed='true']" className="pl-doors">
        <fieldset {...people.timer}>
          <legend>Who is logged in?</legend>
          {PEOPLE.map((person, i) => (
            <button
              key={person.name}
              type="button"
              aria-pressed={i === who}
              onClick={() => people.pick(i)}
            >
              {person.name}
            </button>
          ))}
        </fieldset>
        <div className="pl-agent pl-runs" aria-live={people.live}>
          <h3>{name} sees</h3>
          <ul key={name}>
            {runs.map(([run, status]) => (
              <li key={run}>
                {run} <span data-status={status}>{status}</span>
              </li>
            ))}
          </ul>
        </div>
      </Panel>
      <div className="pl-host" ref={hosts.ref as React.RefObject<HTMLDivElement | null>}>
        <fieldset className="pl-tabs" {...hosts.timer}>
          <legend className="sr-only">Server framework</legend>
          {HOSTS.map(({ label }, i) => (
            <button
              key={label}
              type="button"
              aria-pressed={i === hosts.at}
              onClick={() => hosts.pick(i)}
            >
              {label}
            </button>
          ))}
        </fieldset>
        <div className="pl-stack">
          {code.map((panel, i) => (
            <div key={HOSTS[i].label} data-off={i !== hosts.at || undefined}>
              {panel}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
