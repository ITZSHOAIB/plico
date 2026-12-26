import type { createPainter } from "./gl";
import { inkOf } from "./letters";
import { type Mark, TEXT } from "./marks";

type Painter = NonNullable<ReturnType<typeof createPainter>>;
const SECONDS = 1.7;
/** later than this the opening line is already on the page, so it is left alone */
const TOO_LATE = 2100;

/** Headings gather out of particles, once, the first time the reader reaches them */
export function createHeadings(paint: Painter) {
  const ink = new Map<Mark, { count: number; use: () => void; drop: () => void }>();
  const done = new WeakSet<HTMLElement>();
  const finish = (mark: Mark) => {
    done.add(mark.el);
    delete mark.el.dataset.forming;
    mark.el.dataset.formed = "";
    ink.get(mark)?.drop();
    ink.delete(mark);
  };
  return {
    prepare(marks: Mark[], still: boolean) {
      for (const mark of marks) {
        if (mark.kind !== TEXT || done.has(mark.el) || mark.el.dataset.forming !== undefined)
          continue;
        if (mark.el.dataset.formed !== undefined) {
          done.add(mark.el);
          continue;
        }
        const opening = mark.el.tagName === "H1";
        if (still || (opening && performance.now() > TOO_LATE)) finish(mark);
        else if (!opening) mark.el.dataset.forming = "";
        else mark.el.dataset.forming = "dim";
      }
    },
    /** How many particles to draw for this heading now, and whether it still moves */
    form(mark: Mark, dt: number, reading: number) {
      if (done.has(mark.el) || mark.box[1] - mark.box[3] > reading) return 0;
      let mine = ink.get(mark);
      if (!mine) {
        const found = inkOf(mark.el);
        if (!found) {
          finish(mark);
          return 0;
        }
        mine = { count: found.count, ...paint.keep(found.dots) };
        ink.set(mark, mine);
      }
      mark.now.fill = Math.min(1, mark.now.fill + dt / SECONDS);
      // the real text takes over while the particles are still bright
      if (mark.now.fill > 0.8) mark.el.dataset.forming = "over";
      if (mark.now.fill >= 1) {
        finish(mark);
        return 0;
      }
      mine.use();
      return mine.count;
    },
    stop(marks: Mark[]) {
      for (const mark of marks) if (mark.kind === TEXT) finish(mark);
    },
  };
}
