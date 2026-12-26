import { isPaused, onPause } from "../lib/motion";
import { createPainter } from "./gl";
import { createHeadings } from "./headings";
import { BURST, count, DUST, findMarks, type Mark, place, settle, TEXT } from "./marks";

const hex = (color: string) =>
  [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16) / 255);
const DARK = {
  calm: hex("#3fe9d0"),
  warm: hex("#ff6a28"),
  core: hex("#effffb"),
  shade: hex("#6d7dff"),
};
const LIGHT = {
  calm: hex("#005e4d"),
  warm: hex("#e8420a"),
  core: hex("#02251f"),
  shade: hex("#2b35b0"),
};
const REST_AFTER = 8;
/** seconds per frame that a struggling device takes: it gets fewer particles */
const SLOW = 0.025;

/**
 * Draws every `[data-light]` inside `root` on one canvas. The canvas is a tall window that sits in
 * the page, so it scrolls with the content and is only moved when the reader nears its edge.
 */
export function startLight(root: HTMLElement, canvas: HTMLCanvasElement) {
  const paint = createPainter(canvas);
  if (!paint) return;
  const html = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let marks: Mark[] = [];
  let frame = 0;
  let last = 0;
  let time = 4;
  let quiet = 0;
  let view = { width: 0, height: 0, top: 0, scale: 1, rootTop: 0 };
  let mouse = [-9999, -9999];
  let pace = 1 / 60;
  let share = 1;
  let rush = 0;
  let was = scrollY;
  const headings = createHeadings(paint);

  const draw = (ms: number) => {
    frame = 0;
    const dt = Math.min(0.05, (ms - last) / 1000 || 0.016);
    last = ms;
    quiet += dt;
    pace += (dt - pace) * 0.03;
    if (pace > SLOW && share > 0.3) {
      share *= 0.75;
      pace = 1 / 60;
    }
    rush += (Math.max(-70, Math.min(70, scrollY - was)) - rush) * 0.2;
    was = scrollY;
    const slow = Math.min(1, Math.max(0, (REST_AFTER - quiet) / 1.5));
    if (!still.matches && !isPaused()) time += dt * slow;
    const seen = scrollY - view.rootTop;
    const spare = (view.height - innerHeight) / 2;
    const limit = Math.max(0, root.clientHeight - view.height);
    const top = Math.min(limit, Math.max(0, seen - spare));
    if (Math.abs(top - view.top) > spare * 0.5 || (top !== view.top && (!top || top === limit))) {
      view.top = top;
      canvas.style.transform = `translateY(${top}px)`;
    }
    const dark = html.classList.contains("dark");
    const narrow = view.width < 700;
    paint.clear(dark);
    let moving = (quiet < REST_AFTER && !isPaused()) || Math.abs(rush) > 0.2;
    const page = {
      ...(dark ? DARK : LIGHT),
      t: time,
      glow: dark ? 1 : 0,
      top: view.top,
      px: 1.75 * view.scale,
      wide: narrow ? 0.62 : 1,
      size: [view.width, view.height],
      mouse: [mouse[0], mouse[1] - view.top],
    };
    paint.draw(DUST, (narrow ? 1500 : 4200) * share, { ...page, hot: 0, scroll: seen, rush });
    for (const mark of marks) {
      const [x, y, w, h] = mark.box;
      if (y + h + 60 < view.top || y - h - 60 > view.top + view.height || !(w || h)) continue;
      let many = 0;
      if (mark.kind === TEXT) {
        many = headings.form(mark, dt, seen + innerHeight * 0.86);
        if (many) moving = true;
      } else {
        if (settle(mark, dt, still.matches, seen + innerHeight * 0.72)) moving = true;
        many = count(mark, narrow) * share;
        if (mark.kind === BURST && (!mark.now.fill || mark.now.fill >= 1)) many = 0;
      }
      if (!many) continue;
      const { rest, curve, flip, bulge, orbit } = mark.el.dataset;
      paint.draw(mark.kind, many, {
        ...mark.now,
        ...page,
        bulge: Number(bulge ?? 0),
        orbit: Number(orbit ?? 0),
        pad: narrow ? 4 : 13,
        curve: curve === undefined ? 0 : curve === "side" ? 2 : 1,
        flip: flip === undefined ? 0 : 1,
        rest: rest?.split(",").map(Number) ?? [2, 2],
        box: [x, y - view.top, w, h],
        n: mark.amps.length || 1,
        amps: mark.amps.length ? mark.amps : [0],
      });
    }
    if (moving && !still.matches && !document.hidden) frame = requestAnimationFrame(draw);
  };
  const wake = () => {
    quiet = 0;
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  };
  const measure = () => {
    const box = root.getBoundingClientRect();
    const width = root.clientWidth;
    const height = Math.min(root.clientHeight, Math.round(innerHeight * 1.5));
    const scale = Math.min(devicePixelRatio, 2);
    if (width !== view.width || height !== view.height || scale !== view.scale) {
      canvas.style.height = `${height}px`;
      paint.size(Math.round(width * scale), Math.round(height * scale));
    }
    view = { width, height, scale, top: view.top, rootTop: box.top + scrollY };
    for (const mark of marks) place(mark, box.left, box.top);
    wake();
  };

  const sizes = new ResizeObserver(measure);
  const find = () => {
    marks = findMarks(root, marks);
    headings.prepare(marks, still.matches);
    sizes.disconnect();
    sizes.observe(root);
    for (const { el } of marks) sizes.observe(el);
  };
  const changes = new MutationObserver((list) => {
    if (list.some((m) => m.type === "childList" && m.target !== canvas)) find();
    wake();
  });
  const attributeFilter = ["on", "hot", "fast", "fill", "amps"].map((name) => `data-${name}`);
  changes.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter });
  const theme = new MutationObserver(wake);
  theme.observe(html, { attributes: true, attributeFilter: ["class"] });

  const over = new AbortController();
  const options = { passive: true, signal: over.signal };
  addEventListener("scroll", wake, options);
  addEventListener("resize", measure, options);
  document.addEventListener("visibilitychange", wake, options);
  if (matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches)
    addEventListener(
      "pointermove",
      (e) => {
        mouse = [e.clientX, e.clientY + scrollY - view.rootTop];
        wake();
      },
      options,
    );
  const quieten = onPause(wake);
  // letters can only be traced once their font is here
  document.fonts.ready.then(() => !over.signal.aborted && find());
  return () => {
    quieten();
    headings.stop(marks);
    over.abort();
    cancelAnimationFrame(frame);
    sizes.disconnect();
    changes.disconnect();
    theme.disconnect();
  };
}
