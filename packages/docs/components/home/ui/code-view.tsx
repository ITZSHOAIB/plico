"use client";
import { type ReactNode, useEffect, useRef } from "react";

const TYPE_MS = 130;

/** A window onto highlighted code: it can type the code out, or point at one line */
export function CodeView({
  name,
  children,
  line,
  hot,
  typing,
  paused,
}: {
  name: string;
  children: ReactNode;
  line?: number;
  hot?: boolean;
  typing?: boolean;
  paused?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const lines = [...box.querySelectorAll<HTMLElement>(".line")];
    lines.forEach((el, i) => {
      el.classList.toggle("pl-at", i === line);
      el.style.setProperty("--i", String(i));
    });
    const at = line === undefined ? undefined : lines[line];
    if (!typing && !at) box.scrollTo({ top: 0 });
    if (at) box.scrollTo({ top: at.offsetTop - box.clientHeight / 2 + at.offsetHeight / 2 });
  }, [line, typing]);
  useEffect(() => {
    const box = ref.current;
    if (!box || !typing || paused) return;
    box.scrollTo({ top: 0 });
    const lines = [...box.querySelectorAll<HTMLElement>(".line")];
    let i = 0;
    // keep the line being written in view when the window is short
    const timer = setInterval(() => {
      const el = lines[++i];
      if (!el) return clearInterval(timer);
      box.scrollTo({ top: el.offsetTop + el.offsetHeight * 2 - box.clientHeight });
    }, TYPE_MS);
    return () => clearInterval(timer);
  }, [typing, paused]);
  return (
    <section
      ref={ref}
      className="pl-view"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region needs the keyboard
      tabIndex={0}
      aria-label={name}
      data-hot={hot || undefined}
      data-typing={typing || undefined}
      data-paused={paused || undefined}
    >
      {children}
    </section>
  );
}
