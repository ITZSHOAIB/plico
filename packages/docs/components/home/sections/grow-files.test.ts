import { describe, expect, it } from "vitest";
import { FILES, STEPS } from "./grow-files";

describe("the folder that grows", () => {
  it("costs what each step says", () => {
    for (const { adds, cost } of STEPS)
      expect(Number(/(\d+) files?/.exec(cost)?.[1] ?? 0)).toBe(adds.length);
  });

  it("shows a file that is already in the folder", () => {
    STEPS.forEach(({ file }, at) => {
      expect(FILES.filter(({ step }) => step <= at).map(({ path }) => path)).toContain(file);
    });
  });
});
