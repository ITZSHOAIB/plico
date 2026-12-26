"use client";
import { type Beat, usePlay } from "../lib/use-play";

interface Night extends Beat {
  up: boolean;
  when: string;
  say: string;
  done?: boolean;
  press?: boolean;
}
const NIGHT: Night[] = [
  { up: true, when: "Friday", say: "The refund is waiting for your yes.", hold: 2600 },
  { up: false, when: "Friday", say: "You stop the server and go home.", hold: 2600 },
  { up: false, when: "Saturday", say: "Nothing is running.", hold: 1700 },
  { up: false, when: "Sunday", say: "Nothing is running.", hold: 1700 },
  { up: true, when: "Monday", say: "You start it again. The question is still there." },
];
const MORNING: Night[] = [
  { up: true, when: "Monday", say: "It carries on from the step where it stopped.", done: true },
];

const ASKED = NIGHT.slice(-1).map((n) => ({ ...n, press: true, hold: 800 }));
const rounds = (round: number) => (round % 2 ? [...ASKED, ...MORNING] : NIGHT);

/** The outer ring is the server. The inner one is on disk, so it outlives the server */
export function Wait() {
  const { ref, beat, last, play, live, take } = usePlay<Night>(NIGHT, rounds);
  const { up, when, say, done, press } = beat;
  return (
    <section ref={ref} className="pl-s pl-wait" aria-labelledby="wait">
      <div className="pl-text">
        <h2 id="wait" data-light="text">
          It can wait all weekend.
        </h2>
        <p>
          A run that waits for you holds no process. Its steps are saved in SQLite, so you can
          restart, deploy or go home.
        </p>
        <div className="pl-day" aria-live={live}>
          <b>{when}</b>
          <p>{say}</p>
        </div>
      </div>
      <div className="pl-server" data-light="ring" data-on={up ? 1 : 0} data-fast={up ? 0.5 : 0}>
        <h3>
          Your server <span data-up={up || undefined}>{up ? "is running" : "is off"}</span>
        </h3>
        <i className="pl-burst" data-light="burst" data-fill={done ? 1 : 0} />
        <div className="pl-ring" data-light="ring" data-on="1" data-hot={done ? 0 : 1}>
          <p>
            Refund A-1001
            <b data-done={done || undefined}>{done ? "completed" : "waiting"}</b>
          </p>
          <button
            type="button"
            className={done ? "pl-btn" : "pl-btn pl-btn-hot"}
            data-press={press || undefined}
            onPointerEnter={last ? take : undefined}
            onFocus={last ? take : undefined}
            onClick={() => play(done ? NIGHT : MORNING)}
            disabled={!last && !press}
          >
            {done ? "Play it again" : "Approve"}
          </button>
        </div>
      </div>
    </section>
  );
}
