"use client";
import { type CSSProperties, useState } from "react";
import { usePlay } from "./use-play";

/** Shows a few choices in turn, until the visitor picks one */
export function useTurns(count: number, hold: number) {
  const [turns] = useState(() => Array.from({ length: count }, (_, i) => [{ i, hold }]));
  // every turn is a round of its own, so with reduced motion the first choice stays
  const [again] = useState(() => (round: number) => turns[round % count]);
  const { ref, beat, mine, paused, live, play } = usePlay(turns[0], again);
  return {
    ref,
    at: beat.i,
    live,
    pick: (i: number) => play(turns[i], 0, true),
    /** for the choices: the picked one fills up while its turn lasts */
    timer: {
      "data-auto": mine ? undefined : paused ? "held" : "",
      style: { "--turn": `${hold}ms` } as CSSProperties,
    },
  };
}
