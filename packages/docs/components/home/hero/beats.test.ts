import { describe, expect, it } from "vitest";
import { approve, type HeroBeat, rewrite, START, showcase, talk, wake } from "./beats";
import { JOBS, MODELS, turn, written } from "./setup";

const end = <T>(list: T[]) => list[list.length - 1];
const time = (list: HeroBeat[]) => list.reduce((sum, { hold = 0 }) => sum + hold, 0);

describe("the opening", () => {
  it("has an awake agent within three seconds and stops to ask within six", () => {
    const beats = wake();
    expect(
      time(
        beats.slice(
          0,
          beats.findIndex((b) => b.awake === 3),
        ),
      ),
    ).toBeLessThan(3000);
    expect(end(beats).step).toBe("wait");
    expect(time(beats.slice(0, -1))).toBeLessThan(6000);
  });

  it("asks when approval is on, and never when it is off", () => {
    expect(end(talk(START)).step).toBe("wait");
    const free = talk({ ...START, asks: false });
    expect(free.some((b) => b.step === "wait")).toBe(false);
    expect(end(free).step).toBe("done");
  });

  it("is only done after a yes", () => {
    expect(talk(START).some((b) => b.step === "done")).toBe(false);
    expect(end(approve(START)).step).toBe("done");
  });

  it("rewrites one value, and the agent changes when the word is finished", () => {
    const beats = rewrite(START, { asks: false });
    expect(beats.map((b) => b.typing?.text)).toEqual(
      expect.arrayContaining(["true", "t", "", "f", "false"]),
    );
    expect(beats.filter((b) => !b.setup.asks)).toEqual([end(beats)]);
    expect(beats.every((b) => b.lit === 2)).toBe(true);
  });

  it("shows a run that asks nobody straight after the first yes", () => {
    expect(end(showcase(1)).step).toBe("done");
    expect(end(showcase(2))).toMatchObject({ step: "done", setup: { asks: false } });
  });

  it("shows every job and model, then ends where it began", () => {
    const setups = Array.from({ length: 15 }, (_, i) => end(showcase(i)).setup);
    expect(new Set(setups.map((s) => s.job)).size).toBe(JOBS.length);
    expect(new Set(setups.map((s) => s.model)).size).toBe(MODELS.length);
    for (let i = 1; i < 40; i++) {
      const before = end(showcase(i - 1)).setup;
      expect(showcase(i)[0].setup).toEqual(before);
    }
  });

  it("gives a visitor every option in turn", () => {
    let setup = START;
    const seen = JOBS.map(() => {
      setup = turn(setup, "job");
      return written(setup, "job");
    });
    expect(new Set(seen).size).toBe(JOBS.length);
    expect(setup).toEqual(START);
  });
});
