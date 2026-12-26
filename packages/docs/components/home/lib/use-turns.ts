"use client";
import { type CSSProperties, useState } from "react";
import { usePlay } from "./use-play";

/**
 * Shows a few choices in turn, until the visitor picks one. With a `lead`, each choice has a moment
 * before its answer, and `ready` says when the answer is there.
 */
export function useTurns(count: number, hold: number, lead = 0) {
  const [turns] = useState(() =>
    Array.from({ length: count }, (_, i) => [
      ...(lead ? [{ i, hold: lead, ready: false }] : []),
      { i, hold, ready: true },
    ]),
  );
  // every turn is a round of its own, so with reduced motion the first choice stays
  const [again] = useState(() => (round: number) => turns[round % count]);
  const { ref, beat, mine, paused, live, play } = usePlay(turns[0], again);
  return {
    ref,
    at: beat.i,
    ready: beat.ready,
    live,
    pick: (i: number) => play(turns[i]),
    /** for the choices: the picked one fills up while its turn lasts */
    timer: {
      "data-auto": mine ? undefined : paused ? "held" : "",
      style: { "--turn": `${hold + lead}ms` } as CSSProperties,
    },
  };
}
