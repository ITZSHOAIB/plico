import type { Beat } from "../lib/use-play";
import { type Choice, FILE_OF, type Setup, written } from "./setup";

export interface HeroBeat extends Beat {
  setup: Setup;
  /** how many files the agent has woken up with, 0 to 3 */
  awake: number;
  step: "idle" | "ask" | "think" | "wait" | "done";
  /** the file that decides what happens now */
  lit?: number;
  /** a value that is being rewritten, letter by letter */
  typing?: { choice: Choice; text: string };
  /** the button is pressed for the visitor */
  press?: boolean;
}

export const START: Setup = { job: 0, model: 0, asks: true };

/** Someone asks, and the agent works until it is done or has to stop */
export function talk(setup: Setup): HeroBeat[] {
  const base = { setup, awake: 3 };
  return [
    { ...base, step: "idle", hold: 350 },
    { ...base, step: "ask", hold: 850 },
    { ...base, step: "think", lit: 0, hold: 1000 },
    setup.asks
      ? { ...base, step: "wait", lit: 2, hold: 2200 }
      : { ...base, step: "done", lit: 2, hold: 2600 },
  ];
}

export const approve = (setup: Setup): HeroBeat[] => [
  { setup, awake: 3, step: "done", hold: 2600 },
];

/** The agent wakes up a file at a time, and then gets its first request */
export const wake = (): HeroBeat[] => [
  { setup: START, awake: 0, step: "idle", hold: 700 },
  ...[1, 2, 3].map(
    (awake): HeroBeat => ({ setup: START, awake, step: "idle", lit: awake - 1, hold: 800 }),
  ),
  ...talk(START),
];

/** One value is deleted and written again, and nothing else in the file changes */
export function rewrite(setup: Setup, next: Partial<Setup>): HeroBeat[] {
  const choice = Object.keys(next)[0] as Choice;
  const to = { ...setup, ...next };
  const old = written(setup, choice);
  const fresh = written(to, choice);
  const base = { awake: 3, step: "done", lit: FILE_OF[choice] } as const;
  const type = (from: Setup, text: string, hold: number): HeroBeat => ({
    ...base,
    setup: from,
    typing: { choice, text },
    hold,
  });
  return [
    type(setup, old, 500),
    ...Array.from(old, (_, i) => type(setup, old.slice(0, old.length - i - 1), 28)),
    ...Array.from(fresh, (_, i) => type(setup, fresh.slice(0, i + 1), 44)),
    type(to, fresh, 700),
  ];
}

const CHANGES: Partial<Setup>[] = [
  { asks: false },
  { model: 1 },
  { asks: true },
  { job: 1 },
  { model: 2 },
  { job: 2 },
  { model: 0 },
  { job: 0 },
];

/** What the page plays by itself: a yes, then one edit after another and what it changes */
const ROUNDS = (() => {
  const rounds: HeroBeat[][] = [];
  const yes = (setup: Setup) => {
    const pressed: HeroBeat = { setup, awake: 3, step: "wait", lit: 2, press: true, hold: 420 };
    rounds.push([pressed, ...approve(setup)]);
  };
  let setup = START;
  yes(setup);
  for (const change of CHANGES) {
    const edit = rewrite(setup, change);
    setup = { ...setup, ...change };
    rounds.push([...edit, ...talk(setup)]);
    if (setup.asks) yes(setup);
  }
  return rounds;
})();
export const showcase = (round: number) => (round ? ROUNDS[(round - 1) % ROUNDS.length] : wake());
