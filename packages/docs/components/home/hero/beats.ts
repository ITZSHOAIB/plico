import type { Beat } from "../lib/use-play";
import { lineOf } from "./files";

export type Gate = "none" | "ask" | "yes" | "no";
export interface HeroBeat extends Beat {
  /** the big sentence under the light */
  say: string;
  /** the real thing behind the sentence: a file, a call, a line of code */
  note: string;
  alert?: boolean;
  /** the file on show. Without one, the agent is running */
  file?: "agent" | "tool";
  typing?: boolean;
  line?: number;
  /** how far the run has come along the wave, 0 to 1 */
  at: number;
  gate: Gate;
  /** the button that is being pressed for the visitor */
  press?: "approve" | "deny";
  /** approval was turned off for this run */
  free?: boolean;
}

export const REQUEST = "Order A-1001 arrived broken. Please refund it.";
const CALL = "issue_refund A-1001";
const BASE = { at: 0, gate: "none" } as const;

/** From the approval line, through a request, to the moment it stops. Without approval, to the end */
export function runBeats(asks: boolean): HeroBeat[] {
  const file = asks ? "asks" : "acts";
  const line = lineOf(file, "approval:");
  const start: HeroBeat[] = [
    {
      ...BASE,
      file: "tool",
      line,
      alert: true,
      say: asks ? "This line makes it ask you first." : "Now it does not have to ask.",
      note: `approval: { required: ${asks} }`,
      hold: 1800,
    },
    { ...BASE, at: 0.2, say: `“${REQUEST}”`, note: "A customer writes", hold: 1800 },
    { ...BASE, at: 0.38, say: "It picks the tool you gave it.", note: CALL, hold: 900 },
  ];
  if (asks)
    return [
      ...start,
      { at: 0.5, gate: "ask", alert: true, say: "It stops until you decide.", note: CALL },
    ];
  const end: HeroBeat[] = [
    { ...BASE, at: 0.7, say: "Nothing stops it.", note: CALL, hold: 1500 },
    { ...BASE, at: 1, say: "Refunded, and nobody checked.", note: "Order A-1001: refunded" },
  ];
  return [...start, ...end].map((beat) => ({ ...beat, free: true }));
}

export function decideBeats(approved: boolean): HeroBeat[] {
  if (!approved) return [{ at: 0.5, gate: "no", say: "You said no, so it never ran.", note: CALL }];
  return [
    { at: 0.72, gate: "yes", say: "The tool runs.", note: CALL, hold: 1600 },
    { at: 1, gate: "yes", say: "You said yes. It is refunded.", note: "Order A-1001: refunded" },
  ];
}

/** Two files are written, and then they run */
export function buildBeats(): HeroBeat[] {
  const write = { ...BASE, typing: true } as const;
  return [
    { ...write, file: "agent", say: "Write its job in Markdown.", note: "agent.md", hold: 3000 },
    {
      ...write,
      file: "tool",
      say: "Give it a tool in TypeScript.",
      note: "tools/issue-refund.tool.ts",
      hold: 3000,
    },
    { ...BASE, say: "Plico runs your files as an agent.", note: "plico run", hold: 1900 },
    ...runBeats(true).slice(1),
  ];
}

/** What the page plays by itself: a yes, how it is built, a no, then a run that asks nobody */
export function showcase(round: number): HeroBeat[] {
  const press = (button: "approve" | "deny"): HeroBeat[] => {
    const yes = button === "approve";
    const say = yes ? "Say yes, and it goes on." : "Say no, and it ends here.";
    const asked = runBeats(true).slice(-1);
    return [...asked.map((b) => ({ ...b, say, press: button, hold: 900 })), ...decideBeats(yes)];
  };
  const rounds = [
    () => runBeats(true),
    () => press("approve"),
    buildBeats,
    () => press("deny"),
    () => runBeats(false),
  ];
  return rounds[round % rounds.length]();
}

const SLOTS = 32;

/** The shape of the light: loud where the agent has been, a flat line where it has not */
export const signal = (at: number) =>
  Array.from({ length: SLOTS }, (_, i) => {
    const been = (i + 0.5) / SLOTS <= at + 0.01;
    return (been ? 0.34 + 0.62 * Math.abs(Math.sin(i * 1.9 + 0.6)) : 0.035).toFixed(2);
  }).join(",");
