/** Particles for one mark: a shell around a box, a ring, a beam along a path, a wave, a heading, a burst or dust */
export const VERTEX = `#version 300 es
precision highp float;
in vec4 s;
uniform int kind;
uniform float t, on, hot, fast, fill, px, pad, wide, curve, flip, n, top, bulge, orbit, glow, scroll, rush;
uniform highp sampler2D dots;
uniform vec2 size, mouse, rest;
uniform vec4 box;
uniform vec3 calm, warm, core, shade;
uniform float amps[32];
out vec4 tone;

vec2 edge(float k, vec2 h, float r) {
  float w = h.x - r, y = h.y - r, q = 1.5708 * r, d = fract(k) * (4. * (w + y) + 4. * q), g;
  if (d < 2. * w) return vec2(-w + d, -h.y);
  d -= 2. * w; g = d / r;
  if (d < q) return vec2(w + sin(g) * r, -y - cos(g) * r);
  d -= q;
  if (d < 2. * y) return vec2(h.x, -y + d);
  d -= 2. * y; g = d / r;
  if (d < q) return vec2(w + cos(g) * r, y + sin(g) * r);
  d -= q;
  if (d < 2. * w) return vec2(w - d, h.y);
  d -= 2. * w; g = d / r;
  if (d < q) return vec2(-w - sin(g) * r, y + cos(g) * r);
  d -= q;
  if (d < 2. * y) return vec2(-h.x, y - d);
  g = (d - 2. * y) / r;
  return vec2(-w - cos(g) * r, -y - sin(g) * r);
}

float chance(float a) { return fract(sin(a * 127.1) * 43758.5453); }

vec2 along(float k) {
  float side = flip > .5 ? -1. : 1.;
  if (curve > 1.5) return box.xy + vec2(box.z * (k * 2. - 1.), box.w * side * (smoothstep(0., 1., k) * 2. - 1.));
  if (curve > .5) return box.xy + vec2(box.z * side * (smoothstep(0., 1., k) * 2. - 1.), box.w * (k * 2. - 1.));
  return box.z > box.w ? box.xy + vec2(box.z * (k * 2. - 1.), 0.) : box.xy + vec2(0., box.w * (k * 2. - 1.));
}

void main() {
  vec2 p; float v, z; // between calm and warm it flashes bright, instead of turning to mud
  vec3 c = hot < .5 ? mix(calm, core, hot * 2.) : mix(core, warm, hot * 2. - 1.);
  if (kind == 0) {
    float lane = floor(s.y * 7.), k = s.x + t * (.012 + .004 * lane) * (1. + fast * 3.);
    vec2 h = box.zw + pad + lane * 4.2 * wide + sin(s.x * 18.85 + lane * 1.3 + t * .7) * 4. * wide + (s.z - .5) * (5. + fast * 9.);
    float e = smoothstep(s.w * .6, s.w * .6 + .4, on);
    vec2 far = vec2((s.x - .5) * box.z * 1.8, (s.z - .5) * box.w * 1.6 + 90. * s.w);
    vec2 q = edge(k, h, min(34., min(h.x, h.y) * .9));
    q.y *= 1. - bulge * (1. - cos(1.5708 * q.x / h.x));
    p = box.xy + mix(far, q, e);
    float run = pow(.5 + .5 * sin((s.x + t * .05 * (1. + fast * 2.)) * 12.566 + lane * .5), 3.);
    v = (.2 + .65 * run + fast * .3) * (.25 + .75 * on) * smoothstep(0., .25, on) * (1. - lane * .09);
    z = .8 + s.w * .8;
  } else if (kind == 1) {
    float lane = floor(s.y * 9.), g = s.x * 6.2832 + t * (.12 + .05 * lane) * (1. + fast * 1.6);
    float open = 1. - hot, R = box.z + 3. + lane * 3.4 * wide + sin(s.x * 31.4 + lane + t * 1.3) * (3. + fast * 2.) + (s.z - .5) * (7. + open * 30.) + (1. - on) * (s.w - .3) * 120.;
    p = box.xy + vec2(cos(g), sin(g) * box.w / box.z) * R;
    v = on * (.28 + .5 * pow(.5 + .5 * sin(g * 2. - t * 1.6), 2.) + fast * .35) * (1. - lane * .07);
    z = .8 + s.w * .9;
    if (orbit > .5 && s.y > .72) {
      // three tilted orbits, seen from the side: bright in front, dim behind
      float o = floor((s.y - .72) / .0934), a = s.x * 6.2832 + t * (.9 + .25 * o), far = sin(a);
      float turn = (o - 1.) * .42 + sin(t * .4 + o) * .1, wide2 = box.z * (1.5 + .16 * o) + (s.z - .5) * 7.;
      vec2 e = vec2(cos(a) * wide2, far * wide2 * .2);
      p = box.xy + vec2(e.x * cos(turn) - e.y * sin(turn), e.x * sin(turn) + e.y * cos(turn));
      float tail = pow(fract(s.x * 2. + .5), 2.);
      v = on * (.12 + .8 * tail) * (.6 + .4 * far);
      z = .8 + s.w + far * .5;
    }
  } else if (kind == 2) {
    float k = fract(s.x + t * (.04 + .08 * s.z)), off = (s.y - .5) * 2.;
    vec2 a = along(k), d = normalize(along(min(k + .01, 1.)) - along(max(k - .01, 0.))), nor = vec2(-d.y, d.x);
    float L = max(box.z, box.w) * 2., x = k * L, near = smoothstep(fill - .45, fill, k);
    off *= abs(off);
    p = a + nor * (off * 14. * wide + sin(x * .035 + s.w * 6.28 + t * 1.7) * 6. * s.z * wide + hot * near * (s.w - .5) * 46.);
    v = (1. - smoothstep(fill * 1.06 - .06, fill * 1.06, k)) * (1. - .65 * abs(off)) * step(.002, fill);
    v *= curve > .5 ? .8 : 1.;
    c = mix(mix(calm, core, s.w * .7), warm, hot * near);
    z = .9 + s.w * 1.2;
  } else if (kind == 4) {
    vec4 d = texelFetch(dots, ivec2(gl_VertexID % 128, gl_VertexID / 128), 0);
    float late = d.x / (box.z * 2.) * .34 + s.w * .22, e = smoothstep(late, late + .4, fill), out1 = 1. - e;
    float a = s.x * 6.2832 + out1 * 4.;
    p = box.xy - box.zw + d.xy + vec2(cos(a) * 1.7, sin(a)) * out1 * out1 * (90. + 420. * s.z) * wide;
    v = smoothstep(0., .1, fill) * (.2 + .8 * e) * (1. - smoothstep(.84, 1., fill));
    c = mix(mix(calm, core, e * .9), warm, d.z);
    z = 1. + s.w * 1.1 + out1;
  } else if (kind == 5) {
    float a = s.x * 6.2832, e = 1. - pow(1. - fill, 3.), front = .5 + .5 * pow(s.w, .35);
    p = box.xy + vec2(cos(a), sin(a)) * (box.zw + vec2(1., .62) * e * front * size.x * .62) + (s.z - .5) * 10.;
    v = step(.002, fill) * pow(1. - fill, 1.4) * (.3 + .7 * s.z);
    c = mix(mix(calm, core, s.w * .6), warm, hot);
    z = 1. + s.w * 1.6;
  } else if (kind == 6) {
    // each mote is six points, pulled into a streak when the reader scrolls fast
    float id = floor(float(gl_VertexID) / 6.), part = mod(float(gl_VertexID), 6.) / 5.;
    float near = chance(id + 3.7), H = size.y;
    p.x = chance(id) * size.x + sin(t * .2 + id) * 8.;
    p.y = mod(chance(id + 9.1) * H + scroll * (.55 - .5 * near) - t * 5. * near - top, H) + part * rush * (.6 + 2.4 * near);
    v = (.05 + .09 * near) * (.6 + .4 * sin(t * 1.3 + id));
    c = mix(calm, shade, chance(id + 5.));
    z = .7 + near * 1.5;
  } else {
    float x = s.x * n, i = floor(x), f = smoothstep(0., 1., fract(x));
    float amp = mix(amps[int(i)], amps[int(min(i + 1., n - 1.))], f), off = (s.y - .5) * 2.;
    float lines = floor(off * 9.) / 9., near = exp(-pow((s.x - fill) * 26., 2.));
    amp *= .8 + .2 * sin(s.x * 90. + t * 5.);
    p = box.xy + vec2((s.x * 2. - 1.) * box.z, box.w * amp * (lines + (s.z - .5) * .12) * (1. + near * .25) + sin(s.x * 24. + t + lines * 3.) * 3.);
    float past = 1. - smoothstep(fill - .002, fill + .002, s.x), pause = step(rest.x, s.x) * step(s.x, rest.y);
    v = (.3 + past * .5 + near * .5) * (1. - .45 * abs(lines)) * on;
    c = mix(mix(calm, core, near * .8 + past * s.w * .4), warm, max(pause, hot * smoothstep(.24, .06, abs(s.x - fill))));
    z = .8 + s.w * .9 + near * .7;
  }
  // the calm light drifts between two hues, like oil on water
  float drift = .5 + .5 * sin(p.x * .0075 + (p.y + top) * .006 + t * .35 + s.w * .9);
  if (kind != 4) c = mix(c, shade, drift * .75 * step(c.r, .45) * (1. - hot));
  vec2 away = p - mouse;
  p += normalize(away + .001) * 26. * exp(-dot(away, away) / 4200.);
  vec2 q = p / size * 2. - 1.;
  gl_Position = v < .01 ? vec4(2., 2., 2., 1.) : vec4(q.x, -q.y, 0., 1.);
  // a few particles are out of focus, and those make the glow
  if (glow > .5 && kind < 6 && fract(s.w * 53.) > .95) { z *= 8.; v *= .11; }
  gl_PointSize = z * px;
  tone = vec4(c, min(1., v));
}`;

export const FRAGMENT = `#version 300 es
precision mediump float;
in vec4 tone;
out vec4 color;
void main() {
  float d = length(gl_PointCoord - .5);
  if (d > .5) discard;
  color = vec4(tone.rgb, tone.a * smoothstep(.5, .2, d));
}`;
