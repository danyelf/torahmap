// Pointers: thin wedges from a square toward another square, drawn over the squares. A pointer
// can grow from its resting length toward the other square, flaring in to a hairline as it goes.
// Let go, it is back at rest at once, while a copy of it as grown fades out over it. While any is
// grown, those at rest are dimmed. Or a page sets just what each draws, frame by frame.

import type { Color } from '@torahmap/utils';
import type { Box } from './geometry.ts';
import { easingFunctions } from './interpolation.ts';
import { compileProgram } from './webgl.ts';

/**
 * A tapered line from one map point toward another, `length` map units long at rest; with no
 * `length`, it shows only while grown or set. Grown, it reaches `reach` of the way, all of it if
 * unsaid. Going from its start to its end, it bows to the left by `bow` times a slight bow, to the
 * right when `bow` is negative, and runs straight when unsaid. With `leastBow`, it strays at least
 * that many CSS pixels from the straight line at its middle: one shorter than that loops out past
 * its end and back, and one whose ends are one point loops round it. Where it stops short of a box
 * is then found at zoom 1. With `fadesAtStart`, a grown one fades out over most of its length
 * toward its start; with `fadesIn`, it fades in over a fixed distance on screen from its start. With
 * `stopsShortOf`, it stops a fixed distance on screen before it last enters that box. With
 * `arrowAtEnd`, it ends in an arrowhead. With `cubics`, it runs along them instead of bowing, `t`
 * of the way along being that share of their length.
 */
export interface Pointer {
  from: Point;
  to: Point;
  length?: number;
  color: Color;
  reach?: number;
  bow?: number;
  leastBow?: number;
  fadesAtStart?: boolean;
  fadesIn?: boolean;
  stopsShortOf?: Box;
  arrowAtEnd?: boolean;
  cubics?: Cubics;
}

type Point = { x: number; y: number };

/** Two cubic Béziers end to end from a pointer's `from` to its `to`: the first's two control
 *  points, the point where they meet, and the second's two control points. */
export type Cubics = readonly [Point, Point, Point, Point, Point];

/** A pointer along cubics. */
type AlongCubics = Pick<Pointer, 'from' | 'to'> & { cubics: Cubics };

/** Where `pointer` is `t` of the way along at `zoom`: the curve the shader draws, in map units. */
export function pointAlong(pointer: Pointer, t: number, zoom = 1): Point {
  const { from, to, bow = 0, leastBow, cubics } = pointer;
  if (cubics) return alongCubics({ from, to, cubics }, t);
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  if (!leastBow) {
    const out = bow * BOW * 4 * t * (1 - t);
    return { x: from.x + dx * t + dy * out, y: from.y + dy * t - dx * out };
  }
  const d = Math.hypot(dx, dy);
  const [ax, ay] = d > 0 ? [dx / d, dy / d] : LOOP_ALONG;
  const bend = Math.sign(bow || 1) * Math.max(Math.abs(bow * BOW * d), leastBow / zoom);
  const loop = Math.max(0, Math.abs(bend) - d) * LOOP_WIDTH;
  const along = t * d + loop * Math.sin(2 * Math.PI * t);
  const left = bend * 4 * t * (1 - t);
  return { x: from.x + ax * along + ay * left, y: from.y + ay * along - ax * left };
}

/** Where `pointer`'s cubics are at `u`: 0 at its start, 1 where they meet, 2 at its end. The
 *  shader's `cubicsAt`. */
function onCubics({ from, to, cubics: [b, c, middle, e, f] }: AlongCubics, u: number): Point {
  const [p0, p1, p2, p3] = u < 1 ? [from, b, c, middle] : [middle, e, f, to];
  const w = u < 1 ? u : u - 1;
  const v = 1 - w;
  const [k0, k1, k2, k3] = [v * v * v, 3 * v * v * w, 3 * v * w * w, w * w * w];
  return {
    x: k0 * p0.x + k1 * p1.x + k2 * p2.x + k3 * p3.x,
    y: k0 * p0.y + k1 * p1.y + k2 * p2.y + k3 * p3.y,
  };
}

/** How far along `pointer`'s cubics each of CUBIC_STEPS even steps of `u` is, from 0 to their
 *  length. */
function cubicsMeasured(pointer: AlongCubics): number[] {
  const at = [0];
  let last = pointer.from;
  for (let i = 1; i <= CUBIC_STEPS; i++) {
    const next = onCubics(pointer, (2 * i) / CUBIC_STEPS);
    at.push(at[i - 1] + Math.hypot(next.x - last.x, next.y - last.y));
    last = next;
  }
  return at;
}

/** How long `pointer`'s cubics are, in map units, as the shader measures them. */
export const cubicsLength = (pointer: AlongCubics): number => cubicsMeasured(pointer)[CUBIC_STEPS];

/** The point `t` of `pointer`'s cubics' length along them. The shader's `cubicsAlong`. */
function alongCubics(pointer: AlongCubics, t: number): Point {
  const at = cubicsMeasured(pointer);
  const s = t * at[CUBIC_STEPS];
  let i = 1;
  while (i < CUBIC_STEPS && at[i] < s) i++;
  const step = at[i] - at[i - 1];
  const u = (2 * (i - 1 + (step > 0 ? (s - at[i - 1]) / step : 0))) / CUBIC_STEPS;
  return onCubics(pointer, u);
}

/** How far along `pointer`, from 0 to 1, it last enters `box`; 1 when it ends outside. */
export function entersBox(pointer: Pointer, box: Box): number {
  const inBox = (t: number) => {
    const { x, y } = pointAlong(pointer, t);
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  };
  if (!inBox(1)) return 1;
  let [outside, inside] = [0, 1];
  for (let step = ENTER_STEPS - 1; step >= 0; step--) {
    if (!inBox(step / ENTER_STEPS)) {
      [outside, inside] = [step / ENTER_STEPS, (step + 1) / ENTER_STEPS];
      break;
    }
  }
  for (let i = 0; i < 12; i++) {
    const mid = (outside + inside) / 2;
    if (inBox(mid)) inside = mid;
    else outside = mid;
  }
  return inside;
}

/** A pointer grown, by its place in the list of pointers, drawn at `opacity`. */
export interface GrownPointer {
  index: number;
  opacity: number;
}

/** A pointer drawn as given, by its place in the list of pointers. */
export interface SetPointer {
  index: number;
  opacity: number;
  /**
   * Where the line starts and ends, as shares of the way it reaches when grown. This cuts the line:
   * its fades, its bow and its arrowhead stay where they are on the whole of it.
   */
  start: number;
  end: number;
  /** The arrowhead's strength, 0 to 1. */
  arrow: number;
}

// Half widths in CSS pixels: a pointer where it leaves its square, at rest and grown, and the
// hairline a grown one narrows to, never to nothing.
const HALF_WIDTH = 0.9;
const HALF_WIDTH_GROWN = 1.4;
const HALF_WIDTH_HAIRLINE = 0.3;
// An arrowhead's length and half width, in CSS pixels.
const ARROW_LENGTH = 7;
const ARROW_HALF_WIDTH = 3;
// How far a bowed pointer strays from the straight line at its middle, as a share of the distance
// between its ends, and how many straight pieces draw the curve.
const BOW = 0.1;
const PIECES = 16;
// Even steps along a pointer's cubics, to measure them and go evenly along their length; and the
// straight pieces that draw them, more than a bow's since a hop through stops turns harder.
const CUBIC_STEPS = 64;
const CUBIC_PIECES = 32;
const VERTEX_PIECES = Math.max(PIECES, CUBIC_PIECES);
// A pointer bowed further than it is long also loops along the straight line, out past its end and
// back, by this share of the difference. Its length about 0.76 times its bow is where a loop turns
// into an arch: there the curve stops at its middle and turns back, a cusp. One whose ends are one
// point runs this way, so that bowed to the left its loop stands above its end.
const LOOP_WIDTH = 0.5;
const LOOP_ALONG = [1, 0] as const;
// A pointer that fades at its start is clear from this share of the distance on.
const FADE_TO = 0.7;
// How far, in CSS pixels, a pointer fades in from its start, and stops before entering its end's box;
// each at most half its length.
const FADE_IN = 100;
const STOP_SHORT = 25;
// Below this zoom the stop shrinks with the square root of the zoom, down to STOP_SHORT_MIN at
// zoom 0.08: zoomed out, a full stop would leave the arrowhead in a neighbouring box.
const STOP_SHORT_FULL_ZOOM = 2;
const STOP_SHORT_MIN = 5;
// Steps along a pointer to find where it enters a box, before narrowing down on it.
const ENTER_STEPS = 64;
// How far along a grown pointer reaches the hairline: a quarter of its length, at most so many
// CSS pixels.
const FLARE_MAX = 40;
// How long a pointer takes to grow all the way, and a grown one to fade.
const GROW_MS = 300;
const FADE_MS = 150;
// While some pointers are grown, those at rest draw at this opacity times the zoom, between these
// bounds: zoomed out they crowd together and would hide the grown ones.
const REST_OPACITY = 0.5;
const REST_OPACITY_MIN = 0.08;

// from, to, length, color, reach, bow, leastBow, whether it runs along cubics, fadesAtStart, fadesIn,
// stopsShort, where it enters the box, the cubics' control points
const FLOATS_PER_POINTER = 26;
// grown, opacity, start, arrow, then grown and opacity for the copy fading out
const FLOATS_PER_STATE = 6;

const VERTEX_SHADER = `#version 300 es
  uniform vec2 u_resolution;
  uniform vec2 u_pan;
  uniform float u_zoom;
  // Half widths in device pixels: at rest, grown, the hairline; then the longest flare.
  uniform vec4 u_widths;
  // An arrowhead's length and half width in device pixels.
  uniform vec2 u_arrow;
  // How far a pointer fades in, and how far one stops short, in device pixels.
  uniform vec2 u_near;
  // Which pass this is: 0 the pointers at rest, 1 the copies fading out over them, 2 the grown.
  uniform int u_pass;
  uniform float u_restOpacity;
  // Device pixels to a CSS pixel.
  uniform float u_dpr;

  in vec2 a_from;
  in vec2 a_to;
  in float a_length;
  in vec3 a_color;
  in float a_reach;
  // Packed, since a shader has 16 attributes at most. bow, leastBow, and 1 when it runs along
  // cubics instead.
  in vec3 a_shape;
  // fadesAtStart, fadesIn, stopsShort, and where it enters its end's box.
  in vec4 a_flags;
  // The cubics' control points between its ends.
  in vec4 a_cubic0;
  in vec4 a_cubic1;
  in vec2 a_cubic2;
  // How far it has grown, 0 at rest and 1 at its reach.
  in float a_grown;
  in float a_opacity;
  // Where the line starts, as a share of its reach, and its arrowhead's strength.
  in float a_start;
  in float a_arrow;
  in float a_fadeGrown;
  in float a_fadeOpacity;

  // A quad for each piece of the curve from the square to the tip, as wide as the widest the
  // pointer gets.
  const vec2 CORNERS[6] = vec2[6](
    vec2(0, -1), vec2(1, -1), vec2(0, 1),
    vec2(0, 1), vec2(1, -1), vec2(1, 1)
  );

  const float TAU = 6.2831853;

  // Where a looping pointer is t of the way along: along the straight line and to its left.
  vec2 curve(float t, float d, float bow, float loop) {
    return vec2(t * d + loop * sin(TAU * t), bow * 4.0 * t * (1.0 - t));
  }

  // A pointer along cubics: its start, the control points, its end, in device pixels.
  vec2 cubic[7];

  vec2 bezier(vec2 a, vec2 b, vec2 c, vec2 d, float u) {
    float v = 1.0 - u;
    return v * v * v * a + 3.0 * v * v * u * b + 3.0 * v * u * u * c + u * u * u * d;
  }

  vec2 bezierSlope(vec2 a, vec2 b, vec2 c, vec2 d, float u) {
    float v = 1.0 - u;
    return 3.0 * v * v * (b - a) + 6.0 * v * u * (c - b) + 3.0 * u * u * (d - c);
  }

  // Where the cubics are at u: 0 at the start, 1 where they meet, 2 at the end.
  vec2 cubicsAt(float u) {
    return u < 1.0 ? bezier(cubic[0], cubic[1], cubic[2], cubic[3], u)
      : bezier(cubic[3], cubic[4], cubic[5], cubic[6], u - 1.0);
  }

  vec2 cubicsSlope(float u) {
    return u < 1.0 ? bezierSlope(cubic[0], cubic[1], cubic[2], cubic[3], u)
      : bezierSlope(cubic[3], cubic[4], cubic[5], cubic[6], u - 1.0);
  }

  float cubicStep(int i) {
    return length(cubicsAt(2.0 * float(i) / ${CUBIC_STEPS}.0) -
      cubicsAt(2.0 * float(i - 1) / ${CUBIC_STEPS}.0));
  }

  float cubicsLength() {
    float len = 0.0;
    for (int i = 1; i <= ${CUBIC_STEPS}; i++) len += cubicStep(i);
    return len;
  }

  // The u at which the cubics have gone s, from 0 to their length.
  float cubicsAlong(float s) {
    float at = 0.0;
    for (int i = 1; i <= ${CUBIC_STEPS}; i++) {
      float step = cubicStep(i);
      if (at + step >= s) {
        return 2.0 * (float(i - 1) + (step > 0.0 ? (s - at) / step : 0.0)) / ${CUBIC_STEPS}.0;
      }
      at += step;
    }
    return 2.0;
  }

  // Along the pointer and across it, in device pixels.
  out vec2 v_place;
  flat out float v_start;
  flat out float v_reach;
  flat out float v_grown;
  flat out vec4 v_color;
  flat out float v_distance;
  flat out float v_fadesAtStart;
  flat out float v_arrow;
  // How far it fades in from its start, 0 when it does not.
  flat out float v_fadeIn;
  // Where it ends: its end, or short of its end's box.
  flat out float v_tip;

  void main() {
    vec2 from = (a_from + u_pan) * u_zoom;
    vec2 to = (a_to + u_pan) * u_zoom;
    float d = length(to - from);
    bool fading = u_pass == 1;
    float grown = fading ? a_fadeGrown : a_grown;
    float opacity = fading ? a_fadeOpacity : u_pass == 0 ? u_restOpacity : a_opacity;
    bool drawn = fading ? a_fadeOpacity > 0.0 : (a_grown > 0.0) == (u_pass == 2);
    float leastBow = a_shape.y;
    bool loops = leastBow > 0.0;
    bool alongCubics = a_shape.z > 0.0;
    // Ends at one point can land a rounding error apart on screen, which would aim a loop anywhere.
    if (loops) d = length(a_to - a_from) * u_zoom;
    // Every pointer is given the vertices of the most pieces; one that is not along cubics uses
    // fewer.
    bool spare = !alongCubics && gl_VertexID >= 6 * ${PIECES};
    if ((d == 0.0 && !loops && !alongCubics) || !drawn || spare) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec2 along = !loops ? (to - from) / d
      : d > 0.0 ? (a_to - a_from) * u_zoom / d
      : vec2(${LOOP_ALONG.join(', ')});
    vec2 left = vec2(along.y, -along.x);
    // How far the curve strays to the left at its middle: a parabola over the straight line.
    float bow = a_shape.x * ${BOW} * d;
    // How far it loops along the straight line, out and back: a sine over it.
    float loop = 0.0;
    // How long it is, in device pixels.
    float len = d;
    if (loops) {
      bow = (a_shape.x < 0.0 ? -1.0 : 1.0) * max(abs(bow), leastBow * u_dpr);
      loop = max(0.0, abs(bow) - d) * ${LOOP_WIDTH};
      len = 0.0;
      for (int i = 1; i <= ${PIECES}; i++) {
        len += length(curve(float(i) / ${PIECES}.0, d, bow, loop) -
          curve(float(i - 1) / ${PIECES}.0, d, bow, loop));
      }
    }
    if (alongCubics) {
      cubic = vec2[7](
        from,
        (a_cubic0.xy + u_pan) * u_zoom,
        (a_cubic0.zw + u_pan) * u_zoom,
        (a_cubic1.xy + u_pan) * u_zoom,
        (a_cubic1.zw + u_pan) * u_zoom,
        (a_cubic2 + u_pan) * u_zoom,
        to
      );
      len = cubicsLength();
    }
    float rest = min(a_length * u_zoom, len);
    float reach = max(len * a_reach, rest);
    v_start = a_start * reach;
    v_reach = mix(rest, reach, grown);
    v_grown = grown;
    v_color = vec4(a_color, opacity);
    v_distance = len;
    v_fadesAtStart = a_flags.x;
    v_arrow = a_arrow;
    v_fadeIn = a_flags.y * min(u_near.x, len * 0.5);
    float enters = a_flags.w * len;
    v_tip = a_flags.z > 0.0 ? enters - min(u_near.y, enters * 0.5) : len;
    // A pixel past each end and each side, to hold the antialiasing.
    vec2 corner = CORNERS[gl_VertexID % 6];
    float piece = float(gl_VertexID / 6) + corner.x;
    float halfWidth = max(max(u_widths.x, u_widths.y), a_arrow > 0.0 ? u_arrow.y : 0.0) + 1.0;
    float pieces = alongCubics ? ${CUBIC_PIECES}.0 : ${PIECES}.0;
    v_place = vec2(mix(v_start - 1.0, v_reach + 1.0, piece / pieces), corner.y * halfWidth);
    if (alongCubics) {
      // Past either end, on along the way it goes there.
      float s = clamp(v_place.x, 0.0, len);
      float u = cubicsAlong(s);
      vec2 slope = cubicsSlope(u);
      // Where the cubics stand still, the way they go is that of the curve around it.
      if (dot(slope, slope) < 1e-6) slope = cubicsAt(min(2.0, u + 0.01)) - cubicsAt(max(0.0, u - 0.01));
      if (dot(slope, slope) < 1e-12) slope = vec2(${LOOP_ALONG.join(', ')});
      vec2 tangent = normalize(slope);
      vec2 pos = cubicsAt(u) + tangent * (v_place.x - s) + vec2(-tangent.y, tangent.x) * v_place.y;
      gl_Position = vec4(((pos / u_resolution) * 2.0 - 1.0) * vec2(1, -1), 0, 1);
      return;
    }
    float t = v_place.x / len;
    vec2 slope = along * d + left * bow * 4.0 * (1.0 - 2.0 * t);
    if (loops) slope += along * loop * TAU * cos(TAU * t);
    // At a cusp the curve stands still: no way to point the ribbon but along the straight line.
    if (loops && dot(slope, slope) < 1e-6) slope = along;
    vec2 tangent = normalize(slope);
    vec2 across = vec2(-tangent.y, tangent.x);
    vec2 pos = from + along * v_place.x + left * bow * 4.0 * t * (1.0 - t) + across * v_place.y;
    // A looping pointer's place along it is a share of its length, not of the straight line.
    if (loops) pos += along * (curve(t, d, bow, loop).x - v_place.x);
    vec2 clipSpace = (pos / u_resolution) * 2.0 - 1.0;
    gl_Position = vec4(clipSpace * vec2(1, -1), 0, 1);
  }
`;

const FRAGMENT_SHADER = `#version 300 es
  precision highp float;
  uniform vec4 u_widths;
  uniform vec2 u_arrow;
  in vec2 v_place;
  flat in float v_start;
  flat in float v_reach;
  flat in float v_grown;
  flat in vec4 v_color;
  flat in float v_distance;
  flat in float v_fadesAtStart;
  flat in float v_arrow;
  flat in float v_fadeIn;
  flat in float v_tip;
  out vec4 fragColor;

  // How much of the span from a to b a pixel centered on p covers.
  float covered(float p, float a, float b) {
    return max(0.0, min(b, p + 0.5) - max(a, p - 0.5));
  }

  void main() {
    float s = v_place.x;
    // At rest, a wedge narrowing to its tip.
    float wedge = u_widths.x * max(0.0, 1.0 - s / v_reach);
    // Grown, it curves in to the hairline a short way out and runs on as one: the quadratic from
    // (0, full) through (0.3 flare, hairline) to (flare, hairline).
    float hair = u_widths.z;
    float flare = min(v_reach * 0.25, u_widths.w);
    float x = clamp(s / flare, 0.0, 1.0);
    float t = (-0.6 + sqrt(0.36 + 1.6 * x)) / 0.8;
    float grown = hair + (1.0 - t) * (1.0 - t) * (u_widths.y - hair);
    float flared = smoothstep(0.0, 0.3, v_grown);
    float halfWidth = mix(wedge, grown, flared);
    float across = covered(v_place.y, -halfWidth, halfWidth);
    if (s > v_tip - u_arrow.x) {
      // A fading arrowhead leaves the line under it.
      float head = u_arrow.y * (v_tip - s) / u_arrow.x * flared;
      across = mix(across, covered(v_place.y, -head, head), v_arrow);
    }
    float alpha = across * covered(s, v_start, min(v_reach, v_tip));
    if (v_fadesAtStart > 0.0) alpha *= clamp(s / (v_distance * ${FADE_TO}), 0.0, 1.0);
    if (v_fadeIn > 0.0) alpha *= clamp(s / v_fadeIn, 0.0, 1.0);
    if (alpha <= 0.0) discard;
    fragColor = vec4(v_color.rgb, v_color.a * alpha);
  }
`;

const ATTRIBUTES = {
  a_from: { size: 2, offset: 0 },
  a_to: { size: 2, offset: 2 },
  a_length: { size: 1, offset: 4 },
  a_color: { size: 3, offset: 5 },
  a_reach: { size: 1, offset: 8 },
  a_shape: { size: 3, offset: 9 },
  a_flags: { size: 4, offset: 12 },
  a_cubic0: { size: 4, offset: 16 },
  a_cubic1: { size: 4, offset: 20 },
  a_cubic2: { size: 2, offset: 24 },
} as const;

/**
 * Draws pointers with `gl`. The pointers are given once, at rest; `grow` says which of them grow,
 * and `draw` moves each a step toward that and says whether any is still moving. `set` instead says
 * outright what each draws.
 */
export function createPointerRenderer(gl: WebGL2RenderingContext) {
  const program = compileProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = {
    resolution: uniform('u_resolution'),
    pan: uniform('u_pan'),
    zoom: uniform('u_zoom'),
    widths: uniform('u_widths'),
    pass: uniform('u_pass'),
    restOpacity: uniform('u_restOpacity'),
    arrow: uniform('u_arrow'),
    near: uniform('u_near'),
    dpr: uniform('u_dpr'),
  };
  const pointerBuffer = gl.createBuffer();
  const stateBuffer = gl.createBuffer();
  const vertexArray = gl.createVertexArray();
  if (!pointerBuffer || !stateBuffer || !vertexArray) throw new Error('Failed to create buffers');

  gl.bindVertexArray(vertexArray);
  const attribute = (name: string, size: number, stride: number, offset: number) => {
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride * 4, offset * 4);
    gl.vertexAttribDivisor(location, 1);
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, pointerBuffer);
  for (const [name, { size, offset }] of Object.entries(ATTRIBUTES)) {
    attribute(name, size, FLOATS_PER_POINTER, offset);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, stateBuffer);
  attribute('a_grown', 1, FLOATS_PER_STATE, 0);
  attribute('a_opacity', 1, FLOATS_PER_STATE, 1);
  attribute('a_start', 1, FLOATS_PER_STATE, 2);
  attribute('a_arrow', 1, FLOATS_PER_STATE, 3);
  attribute('a_fadeGrown', 1, FLOATS_PER_STATE, 4);
  attribute('a_fadeOpacity', 1, FLOATS_PER_STATE, 5);
  gl.bindVertexArray(null);

  let count = 0;
  // The pointers shown at rest come first in the buffers, so the pass at rest draws only those:
  // each pointer's place there, and how many are shown at rest.
  let slot = new Uint32Array(0);
  let shownAtRest = 0;
  // Each pointer's own arrowhead, 0 or 1.
  let ownArrow = new Float32Array(0);
  // What the state buffer holds, kept to be filled again.
  let state = new Float32Array(0);
  // Each pointer's progress toward grown before easing, whether it is growing, and its opacity
  // grown: fully opaque at rest, it reaches that opacity as it reaches halfway.
  let progress = new Float32Array(0);
  let growing = new Uint8Array(0);
  let grownOpacity = new Float32Array(0);
  // The copy fading out: how far it had grown when let go, its opacity then, and how much is left.
  let fadeGrown = new Float32Array(0);
  let fadeOpacity = new Float32Array(0);
  let fadeLeft = new Float32Array(0);
  // How far the pointers at rest have dimmed, 0 to 1, and where that is heading.
  let dimmed = 0;
  let dimming = 0;
  const ease = easingFunctions['ease-out'];
  const opacityAt = (i: number) => 1 + (grownOpacity[i] - 1) * progress[i];
  const uploadState = () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, stateBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, state, gl.DYNAMIC_DRAW);
  };
  const upload = () => {
    for (let i = 0; i < count; i++) {
      const at = slot[i] * FLOATS_PER_STATE;
      state[at] = ease(progress[i]);
      state[at + 1] = opacityAt(i);
      state[at + 2] = 0;
      state[at + 3] = ownArrow[i];
      state[at + 4] = fadeGrown[i];
      state[at + 5] = fadeOpacity[i] * fadeLeft[i];
    }
    uploadState();
  };
  let moving = false;
  let lastStep = 0;

  return {
    /** Replaces the pointers, every one at rest. */
    setPointers(pointers: readonly Pointer[]): void {
      count = pointers.length;
      const data = new Float32Array(count * FLOATS_PER_POINTER);
      slot = new Uint32Array(count);
      shownAtRest = pointers.filter(({ length }) => length).length;
      const next = [0, shownAtRest];
      pointers.forEach((pointer, i) => {
        const { from, to, length = 0, color, reach = 1, bow = 0, leastBow = 0, cubics } = pointer;
        slot[i] = next[length ? 0 : 1]++;
        const { stopsShortOf } = pointer;
        const flags = [
          pointer.fadesAtStart ? 1 : 0,
          pointer.fadesIn ? 1 : 0,
          stopsShortOf ? 1 : 0,
          stopsShortOf ? entersBox(pointer, stopsShortOf) : 1,
        ];
        const shape = [bow, leastBow, cubics ? 1 : 0];
        const values = [from.x, from.y, to.x, to.y, length, ...color, reach, ...shape, ...flags];
        const controls = cubics?.flatMap(({ x, y }) => [x, y]) ?? [];
        data.set([...values, ...controls], slot[i] * FLOATS_PER_POINTER);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, pointerBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      ownArrow = Float32Array.from(pointers, ({ arrowAtEnd }) => (arrowAtEnd ? 1 : 0));
      state = new Float32Array(count * FLOATS_PER_STATE);
      progress = new Float32Array(count);
      growing = new Uint8Array(count);
      grownOpacity = new Float32Array(count).fill(1);
      fadeGrown = new Float32Array(count);
      fadeOpacity = new Float32Array(count);
      fadeLeft = new Float32Array(count);
      dimmed = dimming = 0;
      upload();
      moving = false;
    },

    /**
     * Grows `grown` and puts every other pointer back at rest, fading; at once when `snap`. While
     * any is grown, those at rest are dimmed.
     */
    grow(grown: readonly GrownPointer[], snap: boolean): void {
      const was = growing;
      growing = new Uint8Array(count);
      for (const { index, opacity } of grown) {
        growing[index] = 1;
        grownOpacity[index] = opacity;
      }
      for (let i = 0; i < count; i++) {
        if (!was[i] || growing[i]) continue;
        fadeGrown[i] = ease(progress[i]);
        fadeOpacity[i] = opacityAt(i);
        fadeLeft[i] = 1;
        progress[i] = 0;
      }
      dimming = grown.length > 0 ? 1 : 0;
      if (snap) {
        progress.set(growing);
        fadeLeft.fill(0);
        dimmed = dimming;
        upload();
        moving = false;
        return;
      }
      if (!moving) lastStep = performance.now();
      moving = true;
    },

    /** Draws exactly `shown`, at once, and every other pointer at rest, undimmed. */
    set(shown: readonly SetPointer[]): void {
      progress.fill(0);
      growing.fill(0);
      fadeLeft.fill(0);
      dimmed = dimming = 0;
      moving = false;
      state.fill(0);
      for (let i = 0; i < count; i++) state[slot[i] * FLOATS_PER_STATE + 3] = ownArrow[i];
      for (const { index, opacity, start, end, arrow } of shown) {
        if (index in slot) state.set([end, opacity, start, arrow], slot[index] * FLOATS_PER_STATE);
      }
      uploadState();
    },

    /** Draws the pointers at the map's offset and zoom; true while some are still growing or shrinking. */
    draw(offset: { x: number; y: number }, zoom: number, dpr: number): boolean {
      if (count === 0) return false;
      if (moving) {
        const now = performance.now();
        const elapsed = now - lastStep;
        lastStep = now;
        moving = false;
        for (let i = 0; i < count; i++) {
          if (growing[i] && progress[i] < 1) {
            progress[i] = Math.min(1, progress[i] + elapsed / GROW_MS);
            if (progress[i] < 1) moving = true;
          }
          if (fadeLeft[i] > 0) {
            fadeLeft[i] = Math.max(0, fadeLeft[i] - elapsed / FADE_MS);
            if (fadeLeft[i] > 0) moving = true;
          }
        }
        const step = elapsed / FADE_MS;
        dimmed =
          dimming > dimmed ? Math.min(dimming, dimmed + step) : Math.max(dimming, dimmed - step);
        if (dimmed !== dimming) moving = true;
        upload();
      }
      const dimTo = Math.min(REST_OPACITY, Math.max(REST_OPACITY_MIN, REST_OPACITY * zoom));

      const canvas = gl.canvas as HTMLCanvasElement;
      gl.useProgram(program);
      gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
      gl.uniform2f(uniforms.pan, offset.x, offset.y);
      gl.uniform1f(uniforms.zoom, zoom * dpr);
      gl.uniform1f(uniforms.dpr, dpr);
      gl.uniform1f(uniforms.restOpacity, 1 + (dimTo - 1) * dimmed);
      gl.uniform4f(
        uniforms.widths,
        HALF_WIDTH * dpr,
        HALF_WIDTH_GROWN * dpr,
        HALF_WIDTH_HAIRLINE * dpr,
        FLARE_MAX * dpr,
      );
      gl.uniform2f(uniforms.arrow, ARROW_LENGTH * dpr, ARROW_HALF_WIDTH * dpr);
      gl.uniform2f(uniforms.near, FADE_IN * dpr, stopShortAt(zoom) * dpr);
      gl.bindVertexArray(vertexArray);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      for (const pass of [0, 1, 2]) {
        gl.uniform1i(uniforms.pass, pass);
        gl.drawArraysInstanced(
          gl.TRIANGLES,
          0,
          6 * VERTEX_PIECES,
          pass === 0 ? shownAtRest : count,
        );
      }
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
      return moving;
    },
  };
}

/** How far, in CSS pixels, a pointer that stops short stops before its end's box at `zoom`. */
export const stopShortAt = (zoom: number): number =>
  Math.max(STOP_SHORT_MIN, STOP_SHORT * Math.sqrt(Math.min(1, zoom / STOP_SHORT_FULL_ZOOM)));
