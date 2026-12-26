/**
 * Any element can ask for light with `data-light`. Its box says where, and these say how:
 * data-on (0 to 1), data-hot, data-fast, data-fill (0 to 1), data-scroll, data-curve (or "side"), data-flip, data-bulge, data-orbit.
 * A wave has data-amps (its shape) and data-slow (its playhead travels instead of jumping).
 */
const KINDS = ["shell", "ring", "beam", "wave", "text", "burst"];
export const TEXT = 4;
export const BURST = 5;
export const DUST = 6;
const EASE = { on: 1.7, hot: 4, fast: 3.5 };

export interface Mark {
  el: HTMLElement;
  kind: number;
  /** centre and half size, in the page's own pixels */
  box: number[];
  /** the shape a wave has now, on its way to data-amps */
  amps: number[];
  now: { on: number; hot: number; fast: number; fill: number };
}

const number = (value: string | undefined, missing: number) =>
  value === undefined ? missing : value === "" || value === "true" ? 1 : Number(value) || 0;

export const findMarks = (root: HTMLElement, old: Mark[]) =>
  [...root.querySelectorAll<HTMLElement>("[data-light]")].map(
    (el): Mark =>
      old.find((m) => m.el === el) ?? {
        el,
        kind: KINDS.indexOf(el.dataset.light ?? ""),
        box: [0, 0, 0, 0],
        amps: [],
        now: { on: 0, hot: number(el.dataset.hot, 0), fast: 0, fill: 0 },
      },
  );

export function place(mark: Mark, left: number, top: number) {
  const r = mark.el.getBoundingClientRect();
  // the full size, even while the element is still growing into place
  const { offsetWidth: w, offsetHeight: h } = mark.el;
  mark.box = [r.left - left + r.width / 2, r.top - top + r.height / 2, w / 2, h / 2];
}

export function count({ kind, box: [, , w, h] }: Mark, narrow: boolean) {
  if (kind === 0) return Math.max(3000, (w + h) * 4 * 5.5);
  if (kind === 1) return w * 2 * Math.PI * 11;
  if (kind === BURST) return narrow ? 4000 : 9000;
  if (kind === 2) return Math.max(1100, Math.hypot(w, h) * 2 * 9);
  return narrow ? 9000 : 16_000;
}

/** Moves a mark towards what its element asks for. Returns true while it is still moving */
export function settle(mark: Mark, dt: number, still: boolean, reading: number) {
  const { el, now, box } = mark;
  const d = el.dataset;
  let moving = false;
  for (const key of ["on", "hot", "fast"] as const) {
    const to = number(d[key], key === "on" && mark.kind !== 2 ? 1 : 0);
    const gap = to - now[key];
    now[key] = still ? to : now[key] + gap * (1 - Math.exp(-dt * EASE[key]));
    if (Math.abs(gap) > 0.004) moving = true;
  }
  const scrolled = (reading - (box[1] - box[3])) / (box[3] * 2 || 1);
  const to = d.scroll === undefined ? number(d.fill, 0) : Math.min(1, Math.max(0, scrolled));
  const gap = to - now.fill;
  if (still) now.fill = to;
  else if (d.scroll !== undefined || mark.kind === 3)
    now.fill += gap * (1 - Math.exp(-dt * (d.slow === undefined ? 9 : 2.4)));
  // an emptied beam is simply gone; a filling one travels
  else now.fill = gap < 0 ? to : Math.min(to, now.fill + dt * (mark.kind === BURST ? 0.62 : 1.25));
  if (d.amps) {
    const shape = d.amps.split(",").map(Number);
    mark.amps = shape.map((amp, i) => {
      const from = still ? amp : (mark.amps[i] ?? amp);
      if (Math.abs(amp - from) > 0.004) moving = true;
      return from + (amp - from) * (1 - Math.exp(-dt * 3.2));
    });
  }
  return moving || Math.abs(gap) > 0.002;
}
