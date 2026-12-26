import { SIDE } from "./letters";
import { FRAGMENT, VERTEX } from "./shader";

const PARTICLES = 16_000;
const NUMBERS =
  "t on hot fast fill px pad wide curve flip n top bulge orbit glow scroll rush".split(" ");
const PAIRS = ["size", "mouse", "rest"];
const COLORS = ["calm", "warm", "core", "shade"];

export interface Look {
  [name: string]: number | number[];
}

function program(gl: WebGL2RenderingContext) {
  const made = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("No shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(shader) ?? "Shader failed");
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error("Program failed");
  return made;
}

/** One program and one buffer of random seeds draw every mark on the page */
export function createPainter(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false });
  if (!gl) return;
  const used = program(gl);
  // biome-ignore lint/correctness/useHookAtTopLevel: a WebGL call, not a React hook
  gl.useProgram(used);
  const seeds = new Float32Array(PARTICLES * 4);
  let last = 7;
  for (let i = 0; i < seeds.length; i++) {
    last = (last * 16_807) % 2_147_483_647;
    seeds[i] = last / 2_147_483_647;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
  const slot = gl.getAttribLocation(used, "s");
  gl.enableVertexAttribArray(slot);
  gl.vertexAttribPointer(slot, 4, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  const at = new Map<string, WebGLUniformLocation | null>();
  for (const name of ["kind", "box", "amps", ...NUMBERS, ...PAIRS, ...COLORS])
    at.set(name, gl.getUniformLocation(used, name));
  const where = (name: string) => at.get(name) ?? null;

  return {
    size(width: number, height: number) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    },
    /** Keeps the places of a heading's dots, for the particles that will form it */
    keep(dots: Float32Array) {
      const kept = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, kept);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, SIDE, SIDE, 0, gl.RGBA, gl.FLOAT, dots);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      return {
        use: () => gl.bindTexture(gl.TEXTURE_2D, kept),
        drop: () => gl.deleteTexture(kept),
      };
    },
    /** Light adds up on dark; on paper it is ink */
    clear(dark: boolean) {
      const to = dark ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA;
      gl.blendFuncSeparate(gl.SRC_ALPHA, to, gl.ONE, to);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    draw(kind: number, count: number, look: Look) {
      gl.uniform1i(where("kind"), kind);
      for (const [name, value] of Object.entries(look)) {
        if (typeof value === "number") gl.uniform1f(where(name), value);
        else if (name === "amps") gl.uniform1fv(where(name), value);
        else if (value.length === 2) gl.uniform2fv(where(name), value);
        else if (value.length === 3) gl.uniform3fv(where(name), value);
        else gl.uniform4fv(where(name), value);
      }
      gl.drawArrays(gl.POINTS, 0, Math.min(PARTICLES, Math.round(count)));
    },
  };
}
