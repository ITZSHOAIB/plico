"use client";
import { type ReactNode, useState } from "react";

/** Copies `text`, and says so where the button's action was */
export function Copy({
  text,
  className,
  action = "Copy",
  children,
}: {
  text: string;
  className?: string;
  action?: string;
  children?: ReactNode;
}) {
  const [said, setSaid] = useState(action);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setSaid("Copied");
    } catch {
      setSaid("Can’t copy");
    }
    setTimeout(() => setSaid(action), 1600);
  };
  return (
    <button type="button" className={className} onClick={copy}>
      {children}
      <span aria-live="polite">{said}</span>
    </button>
  );
}
