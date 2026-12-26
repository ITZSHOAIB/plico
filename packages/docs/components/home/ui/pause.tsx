"use client";
import { Pause, Play } from "lucide-react";
import { togglePause, usePaused } from "../lib/motion";

export function PauseAll() {
  const paused = usePaused();
  return (
    <button type="button" className="pl-pause" onClick={togglePause}>
      {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
      <span className="sr-only">{paused ? "Play the page" : "Pause the page"}</span>
    </button>
  );
}
