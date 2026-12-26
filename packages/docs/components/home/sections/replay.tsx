"use client";
import { usePlay } from "../lib/use-play";
import { Panel } from "../ui/panel";
import { MOMENTS, PAUSE, placeOf, tell, WAVE } from "./recording";

const BEATS = MOMENTS.map((moment) => ({
  ...moment,
  hold: moment.type === "run.waiting" ? 2600 : 850,
}));
const loop = () => BEATS;
const BARS = WAVE.split(",").map(Number);
const QUIET = PAUSE.split(",").map(Number);
const clock = (ms: number) => `${(ms / 1000).toFixed(2)} s`;

/** One recorded refund, played back as bars. The quiet part is the wait for a person */
export function Replay() {
  const { ref, at, beat, last, paused, toggle, play } = usePlay(BEATS, loop);
  const said = tell(beat);
  return (
    <section ref={ref} className="pl-s pl-replay" aria-labelledby="replay">
      <div className="pl-text">
        <h2 id="replay">Go back to any moment.</h2>
        <p>
          There is no logging to add. Every step of a run is saved in one log. This is a recorded
          refund. The quiet part is the ten seconds it waited for a person.
        </p>
      </div>
      <Panel
        tone={beat.type === "run.waiting" ? "wait" : last ? "done" : "work"}
        from=".pl-bars [data-now]"
        className="pl-recording"
      >
        <p className="pl-told">{said}</p>
        <div className="pl-bars" aria-hidden="true">
          {BARS.map((loud, i) => {
            const from = i / BARS.length;
            const here = placeOf(at);
            return (
              <i
                key={from}
                style={{ height: `${loud * 100}%` }}
                data-on={from <= here || undefined}
                data-now={(from <= here && here < from + 1 / BARS.length) || undefined}
                data-quiet={(from >= QUIET[0] && from < QUIET[1]) || undefined}
              />
            );
          })}
        </div>
        <input
          type="range"
          min={0}
          max={BEATS.length - 1}
          value={at}
          aria-label="Moment in the run"
          aria-valuetext={`${said} ${clock(beat.ms)}`}
          onChange={(e) => play(BEATS, Number(e.target.value), true)}
        />
      </Panel>
      <div className="pl-moment">
        <dl>
          <div>
            <dt>In the log</dt>
            <dd>
              <code>{beat.type}</code>
            </dd>
          </div>
          <div>
            <dt>Time</dt>
            <dd>{clock(beat.ms)}</dd>
          </div>
          <div>
            <dt>Event</dt>
            <dd>
              {beat.seq} of {BEATS[BEATS.length - 1].last}
            </dd>
          </div>
        </dl>
        <button type="button" className="pl-btn" onClick={last ? () => play(BEATS) : toggle}>
          {last ? "Play again" : paused ? "Play" : "Pause"}
        </button>
      </div>
      <p className="pl-note">
        Studio, the command line, the HTTP API, evals and OpenTelemetry all read this same log.
      </p>
    </section>
  );
}
