"use client";
import { useEffect, useRef, useState } from "react";
import { usePaused } from "./motion";

export interface Beat {
  /** milliseconds until the next beat; the last one rests for `REST` before the next round */
  hold?: number;
}
const REST = 4600;

/**
 * Plays beats while the section is in view, then asks `again` for the next round. A visitor who
 * takes part keeps the section to themselves until they scroll away from it.
 */
export function usePlay<T extends Beat>(
  first: readonly T[],
  again?: (round: number) => readonly T[],
) {
  const ref = useRef<HTMLElement>(null);
  const [{ beats, at, round }, set] = useState({ beats: first, at: 0, round: 0 });
  const [held, setHeld] = useState(false);
  const [mine, setMine] = useState(false);
  const [seen, setSeen] = useState(false);
  const off = usePaused();
  const paused = held || off;
  const last = at === beats.length - 1;

  useEffect(() => {
    if (!ref.current) return;
    const watch = new IntersectionObserver(
      ([e]) => {
        setSeen(e.isIntersecting);
        if (!e.isIntersecting) {
          setMine(false);
          setHeld(false);
        }
      },
      { rootMargin: "-12% 0px -12% 0px" },
    );
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const { hold } = beats[at];
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!seen || paused || (last && (mine || still || !again))) return;
    const next = () =>
      last && again
        ? set({ beats: again(round + 1), at: 0, round: round + 1 })
        : set({ beats, at: at + 1, round });
    const timer = setTimeout(next, still ? 0 : (hold ?? REST));
    return () => clearTimeout(timer);
  }, [beats, at, round, seen, paused, last, mine, again]);

  return {
    ref,
    at,
    beat: beats[at],
    last,
    paused,
    mine,
    /** screen readers hear what the visitor does, not a page playing to itself */
    live: mine ? ("polite" as const) : ("off" as const),
    take: () => setMine(true),
    toggle: () => setHeld(!held),
    play(next: readonly T[], from = 0, still = false) {
      setMine(true);
      setHeld(still);
      set({ beats: next, at: from, round });
    },
  };
}
