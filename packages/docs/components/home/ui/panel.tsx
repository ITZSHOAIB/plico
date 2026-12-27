"use client";
import { type ReactNode, useEffect, useRef, useState } from "react";

/** What the agent is doing, told in colour. Orange only ever means that it waits for a person */
export type Tone = "work" | "wait" | "done" | "off" | "fail";

/** A panel whose colour spreads from the element that caused it: `from` is a selector inside it */
export function Panel({
  tone,
  from,
  className = "",
  children,
}: {
  tone: Tone;
  from?: string;
  className?: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const waves = useRef<HTMLDivElement>(null);
  const [first] = useState(tone);
  const now = useRef(tone);

  useEffect(() => {
    const panel = box.current;
    const layer = waves.current;
    if (!panel || !layer || now.current === tone) return;
    now.current = tone;
    const color = `var(--${tone})`;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      layer.replaceChildren();
      panel.style.background = color;
      return;
    }
    const all = panel.getBoundingClientRect();
    const spot = ((from && panel.querySelector(from)) || panel).getBoundingClientRect();
    const x = spot.left + spot.width / 2 - all.left;
    const y = spot.top + spot.height / 2 - all.top;
    const wave = document.createElement("i");
    // a circle that just reaches the farthest corner; scaling it needs no repaint
    const reach = Math.hypot(Math.max(x, all.width - x), Math.max(y, all.height - y));
    wave.style.cssText = `background:${color};left:${x - reach}px;top:${y - reach}px;width:${2 * reach}px`;
    layer.append(wave);
    wave.animate(
      { transform: ["scale(0)", "scale(1)"] },
      { duration: 700, easing: "cubic-bezier(0.45, 0, 0.15, 1)" },
    ).onfinish = () => {
      if (!wave.isConnected) return;
      panel.style.background = color;
      while (layer.firstChild !== wave) layer.firstChild?.remove();
      wave.remove();
    };
  }, [tone, from]);

  return (
    <div
      ref={box}
      className={`pl-panel ${className}`}
      data-tone={tone}
      style={{ background: `var(--${first})` }}
    >
      <div ref={waves} className="pl-waves" aria-hidden="true" />
      {children}
    </div>
  );
}
