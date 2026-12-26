import { describe, expect, it } from "vitest";
import { MOMENTS, PAUSE, placeOf, tell, WAVE } from "./recording";

describe("the recorded run", () => {
  it("tells every moment in words, not event names", () => {
    for (const moment of MOMENTS) expect(tell(moment)).not.toBe(moment.type);
  });

  it("moves forward along the wave", () => {
    const places = MOMENTS.map((_, i) => placeOf(i));
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(places[0]).toBeGreaterThan(0);
    expect(places[places.length - 1]).toBeLessThan(1);
  });

  it("puts the waiting moment inside the quiet part", () => {
    const [from, to] = PAUSE.split(",").map(Number);
    const at = placeOf(MOMENTS.findIndex((m) => m.type === "run.waiting"));
    expect(at).toBeGreaterThan(from);
    expect(at).toBeLessThan(to);
  });

  it("fits the wave the light can draw", () => {
    expect(WAVE.split(",").length).toBeLessThanOrEqual(32);
  });
});
