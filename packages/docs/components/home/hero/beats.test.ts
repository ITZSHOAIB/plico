import { describe, expect, it } from "vitest";
import { buildBeats, decideBeats, runBeats, showcase, signal } from "./beats";
import { lineOf, SOURCES } from "./files";

const end = <T>(list: T[]) => list[list.length - 1];

describe("the opening simulation", () => {
  it("asks the visitor within six seconds", () => {
    const beats = showcase(0);
    expect(end(beats).gate).toBe("ask");
    expect(beats.reduce((sum, b) => sum + (b.hold ?? 0), 0)).toBeLessThan(6000);
  });

  it("writes two files, runs them, then stops at the visitor halfway", () => {
    const beats = buildBeats();
    expect(beats.slice(0, 2).map((b) => b.file)).toEqual(["agent", "tool"]);
    expect(end(beats)).toMatchObject({ at: 0.5, gate: "ask" });
    expect(end(beats).hold).toBeUndefined();
  });

  it("points at the approval line before it runs", () => {
    expect(runBeats(true)[0].line).toBe(lineOf("asks", "approval:"));
    expect(lineOf("asks", "approval:")).toBeGreaterThan(0);
  });

  it("reaches the refund after a yes, and never after a no", () => {
    expect(end(decideBeats(true)).at).toBe(1);
    for (const beat of decideBeats(false)) expect(beat.at).toBeLessThanOrEqual(0.5);
  });

  it("runs to the end without asking when approval is off", () => {
    const beats = runBeats(false);
    expect(beats.some((b) => b.gate === "ask")).toBe(false);
    expect(end(beats).at).toBe(1);
  });

  it("changes one line between asking and acting", () => {
    const acts = SOURCES.acts.split("\n");
    expect(SOURCES.asks.split("\n").filter((line, i) => line !== acts[i])).toHaveLength(1);
  });

  it("only waits for the visitor at the end of a play", () => {
    for (const beats of [buildBeats(), runBeats(true), runBeats(false), decideBeats(true)])
      expect(beats.slice(0, -1).every((b) => b.hold)).toBe(true);
  });

  it("shows a yes, a no and a run without approval, then starts over", () => {
    const ends = [1, 3, 4].map((round) => end(showcase(round)));
    expect(ends.map((b) => b.at)).toEqual([1, 0.5, 1]);
    expect(ends.map((b) => b.gate)).toEqual(["yes", "no", "none"]);
    expect(showcase(4).every((b) => b.free)).toBe(true);
    expect(showcase(5)).toEqual(showcase(0));
  });

  it("is a flat line ahead of the run", () => {
    const half = signal(0.5).split(",").map(Number);
    expect(Math.min(...half.slice(0, 16))).toBeGreaterThan(0.3);
    expect(Math.max(...half.slice(17))).toBeLessThan(0.1);
  });
});
