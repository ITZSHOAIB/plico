import events from "./replay-data.json";

export interface Moment {
  type: string;
  seq: number;
  last: number;
  ms: number;
  payload: Record<string, unknown>;
}
export const MOMENTS: Moment[] = events;

/** The wait takes most of the run, so it gets more room than one event */
const WAIT_SLOTS = 5;
const isWait = (m: Moment) => m.type === "run.waiting";

const slots = MOMENTS.flatMap((m) => {
  // louder where more was written to the log
  const loud = Math.min(1, 0.22 + Math.log10(JSON.stringify(m.payload).length) / 4);
  return isWait(m) ? Array<number>(WAIT_SLOTS).fill(0.07) : [loud];
});
const waitAt = MOMENTS.findIndex(isWait);
export const WAVE = slots.map((n) => n.toFixed(2)).join(",");
export const PAUSE = `${waitAt / slots.length},${(waitAt + WAIT_SLOTS) / slots.length}`;

/** How far along the wave a moment is, from 0 to 1 */
export const placeOf = (index: number) => {
  const passed = index > waitAt ? index + WAIT_SLOTS - 1 : index;
  return (passed + (index === waitAt ? WAIT_SLOTS / 2 : 0.5)) / slots.length;
};

/** What happened, for someone who has never seen the event names */
export function tell({ type, payload }: Moment): string {
  const tool = String(payload.toolName ?? "");
  const said = String(payload.content ?? payload.text ?? payload.output ?? "").trim();
  switch (type) {
    case "run.started":
      return "The run starts.";
    case "instructions.composed":
      return "It reads its instructions.";
    case "tools.discovered":
      return "It finds its tools.";
    case "input.received":
      return `You write: “${said}”`;
    case "model.request":
      return "It asks the model what to do.";
    case "model.delta":
    case "assistant.output":
      return `It says: “${said}”`;
    case "model.response":
      return "The model has answered.";
    case "tool.call":
      return `It wants to use ${tool}.`;
    case "tool.result":
      return `${tool} is done.`;
    case "approval.requested":
      return `${tool} needs your yes.`;
    case "run.waiting":
      return "It stops and waits for you.";
    case "approval.decided":
      return payload.approved ? "You approve it." : "You deny it.";
    case "run.completed":
      return "The run is complete.";
    default:
      return type;
  }
}
