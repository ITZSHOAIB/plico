"use client";
import { useTurns } from "../lib/use-turns";

/** What `plico eval` prints for this agent, with approval on and then off */
const CASES = [
  {
    id: "refund-held",
    says: "With no answer, it waits.",
    fail: 'Expected status "waiting" but got "completed"',
  },
  {
    id: "refund-approved",
    says: "With a yes, it refunds.",
    fail: 'Expected status "completed" but got "failed"',
  },
];

/** Break the one line that matters, and the tests say so */
export function Tests() {
  const { ref, at, pick, live } = useTurns(2, 3400);
  const asks = at === 0;
  return (
    <section ref={ref} className="pl-s pl-tests" aria-labelledby="tests">
      <div className="pl-text">
        <h2 id="tests" data-light="text">
          Know when you break it.
        </h2>
        <p>
          Someone turns approval off by mistake. Two small tests catch it before it ships. They need
          no model and no API key, so they can run on every pull request.
        </p>
        <button
          type="button"
          className="pl-switch"
          role="switch"
          aria-checked={asks}
          onClick={() => pick(asks ? 1 : 0)}
        >
          <i />
          Ask me first
        </button>
      </div>
      <div className="pl-lab">
        <p className="pl-line" data-light="shell" data-hot={asks ? 0 : 1}>
          <code>
            approval: {"{"} required: <b>{String(asks)}</b> {"}"}
          </code>
        </p>
        <ul aria-live={live}>
          {CASES.map(({ id, says, fail }, i) => (
            <li key={id}>
              <i
                key={String(asks)}
                className="pl-wire"
                data-light="beam"
                data-curve=""
                data-flip={i ? undefined : ""}
                data-fill="1"
                data-hot={asks ? 0 : 1}
              />
              <div className="pl-ring" data-light="ring" data-on="1" data-hot={asks ? 0 : 1}>
                <p>
                  <b data-fail={!asks || undefined}>{asks ? "Pass" : "Fail"}</b>
                  <code>{id}</code>
                </p>
              </div>
              <p>{asks ? says : fail}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
