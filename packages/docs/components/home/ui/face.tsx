"use client";
import { useEffect, useRef } from "react";

export type Mood = "asleep" | "calm" | "listen" | "think" | "wait" | "done";

/** The agent's face. Its eyes follow the pointer */
export function Face({ mood }: { mood: Mood }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const face = ref.current;
    if (!face || !matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches)
      return;
    const look = (e: PointerEvent) => {
      const { left, top, width, height } = face.getBoundingClientRect();
      const x = e.clientX - left - width / 2;
      const y = e.clientY - top - height / 2;
      const far = Math.hypot(x, y) || 1;
      const reach = Math.min(1, far / 260) * width * 0.085;
      face.style.setProperty("--x", `${(x / far) * reach}px`);
      face.style.setProperty("--y", `${(y / far) * reach}px`);
    };
    addEventListener("pointermove", look, { passive: true });
    return () => removeEventListener("pointermove", look);
  }, []);
  return (
    <span ref={ref} className="pl-face" data-mood={mood} aria-hidden="true">
      <i />
      <i />
    </span>
  );
}
