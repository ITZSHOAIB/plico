"use client";
import { useSyncExternalStore } from "react";

/** One switch for everything that moves by itself. The page starts moving on every visit */
let paused = false;
const readers = new Set<() => void>();

const listen = (reader: () => void) => {
  readers.add(reader);
  return () => {
    readers.delete(reader);
  };
};
export const isPaused = () => paused;
export const onPause = listen;
export function togglePause() {
  paused = !paused;
  for (const reader of readers) reader();
}
export const usePaused = () => useSyncExternalStore(listen, isPaused, () => false);
