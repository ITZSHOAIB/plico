import { vi } from "vitest";

// vi.waitFor gives up after 1s by default and ignores testTimeout. Loaded CI runners need longer
// for SQLite, filesystem and HTTP work. A passing wait still returns as soon as it succeeds.
const DEFAULT_WAIT_MS = 10_000;
const waitFor = vi.waitFor;

vi.waitFor = (callback, options) =>
  waitFor(
    callback,
    typeof options === "number" ? options : { timeout: DEFAULT_WAIT_MS, ...options },
  );
