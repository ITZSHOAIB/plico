"use client";
import { type Beat, usePlay } from "../lib/use-play";
import { Face } from "../ui/face";
import { Panel, type Tone } from "../ui/panel";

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

const DAYS = ["Friday", "Saturday", "Sunday", "Monday"];

/** The panel is the server. When it goes dark, the question is still on disk */
export function Wait() {
  const { ref, beat, last, play, live, take } = usePlay<Night>(NIGHT, rounds);
  const { up, when, say, done, press } = beat;
  const tone: Tone = done ? "done" : up ? "wait" : "off";
  return (
    <section ref={ref} className="pl-s pl-wait" aria-labelledby="wait">
      <div className="pl-text">
        <h2 id="wait">It can wait all weekend.</h2>
        <p>
          You write no code for this. A run that waits for you holds no process, and its steps are
          saved in SQLite, so you can restart, deploy or go home.
        </p>
      </div>
      <Panel tone={tone} from={done ? ".pl-ticket button" : ".pl-state"} className="pl-night">
        <p className="pl-state">
          <span>Your server</span>
          <span>{up ? "Running" : "Off"}</span>
        </p>
        <div className="pl-day" aria-live={live}>
          <p key={when}>{when}</p>
          <ol aria-hidden="true">
            {DAYS.map((day) => (
              <li key={day} data-now={day === when || undefined} />
            ))}
          </ol>
          <p key={say}>{say}</p>
        </div>
        <div className="pl-agent pl-ticket">
          <Face mood={done ? "done" : up ? "wait" : "asleep"} />
          <p>
            <small>{done ? "Completed" : "Saved on disk, waiting"}</small>
            <b>Refund order A-1001{done ? "" : "?"}</b>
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
      </Panel>
    </section>
  );
}
