export const SIDE = 128;
const MOST = 13_000;

/**
 * Where the ink of a heading is: x, y from its corner, and 1 where the ink is orange. Letters are
 * drawn one by one at the places the browser gave them, so spacing and line breaks are the page's.
 */
export function inkOf(el: HTMLElement): { dots: Float32Array; count: number } | undefined {
  const box = el.getBoundingClientRect();
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(box.width);
  canvas.height = Math.ceil(box.height) + 12;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen || !box.width) return;
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const base = getComputedStyle(el).color;
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const style = getComputedStyle(node.parentElement ?? el);
    pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    pen.fillStyle = style.color === base ? "#00f" : "#f00";
    const text = node.textContent ?? "";
    for (let i = 0; i < text.length; i++) {
      if (text[i].trim() === "") continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = pen.measureText(text[i]);
      pen.fillText(text[i], r.left - box.left, r.top - box.top + (r.height - up - down) / 2 + up);
    }
  }
  const { data, width } = pen.getImageData(0, 0, canvas.width, canvas.height);
  const ink: number[] = [];
  for (let i = 3; i < data.length; i += 4) if (data[i] > 120) ink.push((i - 3) / 4);
  if (!ink.length) return;
  const count = Math.min(MOST, ink.length);
  const dots = new Float32Array(SIDE * SIDE * 4);
  for (let i = 0; i < count; i++) {
    // an even step through the ink, in an order that mixes the letters
    const at = ink[Math.floor((((i * 7919) % count) / count) * ink.length)];
    dots.set([at % width, Math.floor(at / width), data[at * 4] > 120 ? 1 : 0, 0], i * 4);
  }
  return { dots, count };
}
