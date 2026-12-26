import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (file: string) =>
  readFileSync(new URL(`../../../${file}`, import.meta.url), "utf8").replaceAll("%23", "#");
const shapes = [...read("product/brand/logo.svg").matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);

describe("the logo", () => {
  it.each([
    ".github/assets/banner.svg",
    "packages/docs/app/icon.svg",
    "packages/docs/lib/logo.tsx",
    "packages/studio/index.html",
    "packages/studio/src/ui/Logo.tsx",
    "product/brand/update-card/template.html",
  ])("is the original drawing in %s", (file) => {
    const copy = read(file);
    expect(shapes).toHaveLength(2);
    for (const part of [...shapes, "#0f6e5c", "#62bfa8"]) expect(copy).toContain(part);
  });
});
