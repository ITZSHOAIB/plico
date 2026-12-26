"use client";
import { useEffect, useRef } from "react";

/** The one canvas behind the page. Without WebGL the marks keep their plain CSS outlines */
export function Light() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const root = canvas?.parentElement;
    if (!canvas || !root) return;
    let gone = false;
    let stop: (() => void) | undefined;
    const end = () => {
      stop?.();
      stop = undefined;
      root.classList.remove("pl-lit");
    };
    const start = () =>
      import("./engine")
        .then(({ startLight }) => {
          if (gone || stop) return;
          stop = startLight(root, canvas);
          if (stop) root.classList.add("pl-lit");
        })
        .catch(end);
    // the browser may take the graphics card away, and later give it back
    const lost = (e: Event) => {
      e.preventDefault();
      end();
    };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", start);
    start();
    return () => {
      gone = true;
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", start);
      end();
    };
  }, []);
  // biome-ignore lint/a11y/noAriaHiddenOnFocusable: a canvas without tabindex takes no focus
  return <canvas ref={ref} className="pl-light" aria-hidden="true" />;
}

/**
 * The light that runs from one section to the next. `from` and `to` are percent of the width;
 * `deep` is how many pixels it runs on beside the next heading, to reach the figure under it.
 */
export function Flow({
  from,
  to,
  deep = 0,
  hot,
}: {
  from: number;
  to: number;
  deep?: number;
  hot?: boolean;
}) {
  const style = {
    "--left": `${Math.min(from, to)}%`,
    "--wide": `${Math.abs(from - to)}%`,
    "--deep": `${deep}px`,
  };
  return (
    <div className="pl-flow" aria-hidden="true">
      <i
        style={style as React.CSSProperties}
        data-light="beam"
        data-scroll=""
        data-hot={hot ? 1 : 0}
        data-curve=""
        data-flip={to < from ? "" : undefined}
      />
    </div>
  );
}
