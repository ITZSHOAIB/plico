"use client";
import { Check, X } from "lucide-react";
import { useTurns } from "../lib/use-turns";
import { Panel } from "../ui/panel";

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
        <h2 id="tests">Its tests are files too.</h2>
        <p>
          Someone turns approval off by mistake. Two small tests in <code>evals/</code> catch it
          before it ships. They need no model and no API key, so they can run on every pull request.
        </p>
      </div>
      <Panel tone={asks ? "done" : "fail"} from=".pl-switch" className="pl-lab">
        <button
          type="button"
          className="pl-switch"
          role="switch"
          aria-checked={asks}
          aria-label="Approval required"
          onClick={() => pick(asks ? 1 : 0)}
        >
          <code>
            approval: {"{"} required: <b key={String(asks)}>{String(asks)}</b> {"}"}
          </code>
          <i />
        </button>
        <ul key={String(asks)} aria-live={live}>
          {CASES.map(({ id, says, fail }) => (
            <li key={id}>
              {asks ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}
              <b>{asks ? "Pass" : "Fail"}</b>
              <code>{id}</code>
              <p>{asks ? says : fail}</p>
            </li>
          ))}
        </ul>
      </Panel>
    </section>
  );
}
