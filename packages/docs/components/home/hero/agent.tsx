"use client";
import { Check } from "lucide-react";
import { useEffect, useRef } from "react";
import { Face } from "../ui/face";
import type { HeroBeat } from "./beats";
import { JOBS, MODELS } from "./setup";

const MOOD = { idle: "calm", ask: "listen", think: "think", wait: "wait", done: "done" } as const;

/** The agent that the three files are. `lit` says which file the visitor is looking at */
export function Agent({
  beat,
  lit,
  mine,
  live,
  onApprove,
  onLook,
  onTake,
}: {
  beat: HeroBeat;
  lit?: number;
  mine: boolean;
  live: "polite" | "off";
  onApprove: () => void;
  onLook: (file?: number) => void;
  onTake: () => void;
}) {
  const { setup, awake, step, press } = beat;
  const job = JOBS[setup.job];
  const said = useRef<HTMLParagraphElement>(null);
  const pressed = useRef(false);

  // the button disappears when it is used, so the keyboard moves to the answer
  useEffect(() => {
    if (step === "done" && pressed.current) said.current?.focus({ preventScroll: true });
    pressed.current = false;
  }, [step]);

  const look = (file: number) => ({
    "data-lit": lit === file || undefined,
    onPointerEnter: () => onLook(file),
    onPointerLeave: () => onLook(),
  });
  return (
    <div className="pl-agent" data-step={step} data-awake={awake === 3 || undefined}>
      <header {...look(0)}>
        <Face mood={awake < 3 ? "asleep" : MOOD[step]} />
        <span>
          <small>Your agent</small>
          <b key={job.name}>{job.name}</b>
        </span>
      </header>
      <p className="pl-thinks" data-in={awake > 1 || undefined} {...look(1)}>
        Thinks with <b key={setup.model}>{MODELS[setup.model].label}</b>
      </p>
      <div className="pl-chat" aria-live={live}>
        <p className="pl-asked">{job.request}</p>
        <p className="pl-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </p>
        <div className="pl-gate" inert={step !== "wait"} {...look(2)}>
          <p className="pl-big">{job.asks}</p>
          <button
            type="button"
            className="pl-btn pl-btn-hot"
            data-press={press || undefined}
            onPointerEnter={onTake}
            onFocus={onTake}
            onClick={() => {
              pressed.current = true;
              onApprove();
            }}
          >
            Approve
          </button>
        </div>
        <p ref={said} className="pl-big pl-done" tabIndex={mine ? -1 : undefined}>
          <Check aria-hidden="true" />
          {job.done}
        </p>
      </div>
    </div>
  );
}
