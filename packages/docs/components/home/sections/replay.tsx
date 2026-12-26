"use client";
import { usePlay } from "../lib/use-play";
import { MOMENTS, PAUSE, placeOf, tell, WAVE } from "./recording";

const BEATS = MOMENTS.map((moment) => ({
  ...moment,
  hold: moment.type === "run.waiting" ? 2600 : 850,
}));
const loop = () => BEATS;
const clock = (ms: number) => `${(ms / 1000).toFixed(2)} s`;

/** One recorded refund, played back as a wave. The quiet part is the wait for a person */
export function Replay() {
  const { ref, at, beat, last, paused, toggle, play } = usePlay(BEATS, loop);
  const said = tell(beat);
  return (
    <section ref={ref} className="pl-s pl-replay" aria-labelledby="replay">
      <div className="pl-text">
        <h2 id="replay" data-light="text">
          Go back to any moment.
        </h2>
        <p>
          Plico writes every step of a run to one log. This is a recorded refund. The quiet part is
          the ten seconds it waited for a person.
        </p>
      </div>
      <div className="pl-wave">
        <i
          data-light="wave"
          data-amps={WAVE}
          data-rest={PAUSE}
          data-fill={placeOf(at)}
          aria-hidden="true"
        />
        <input
          type="range"
          min={0}
          max={BEATS.length - 1}
          value={at}
          aria-label="Moment in the run"
          aria-valuetext={`${said} ${clock(beat.ms)}`}
          onChange={(e) => play(BEATS, Number(e.target.value), true)}
        />
      </div>
      <div className="pl-moment" data-wait={beat.type === "run.waiting" || undefined}>
        <p className="pl-told">{said}</p>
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
