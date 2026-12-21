// Pointers: thin wedges from a square toward another square, drawn over the squares. A pointer
// can grow from its resting length toward the other square, flaring in to a hairline as it goes.
// Let go, it is back at rest at once, while a copy of it as grown fades out over it. While any is
// grown, those at rest are dimmed, all but those named bright.

import type { Color } from '@torahmap/utils';
import type { Box } from './geometry.ts';
import { easingFunctions } from './interpolation.ts';
import { compileProgram } from './webgl.ts';

/**
 * A tapered line from one map point toward another, `length` map units long at rest; with no
 * `length`, it shows only while grown. Grown, it reaches `reach` of the way, all of it if unsaid.
 * Going from its start to its end, it bows to the left by `bow` times a slight bow, to the right
 * when `bow` is negative, and runs straight when unsaid. With `fadesAtStart`, a grown one fades out
 * over most of its length toward its start; with `fadesIn`, it fades in over a fixed distance on
 * screen from its start. With `stopsShortOf`, it stops a fixed distance on screen before it last
 * enters that box. With `arrowAtEnd`, it ends in an arrowhead.
 */
export interface Pointer {
  from: { x: number; y: number };
  to: { x: number; y: number };
  length?: number;
  color: Color;
  reach?: number;
  bow?: number;
  fadesAtStart?: boolean;
  fadesIn?: boolean;
  stopsShortOf?: Box;
  arrowAtEnd?: boolean;
}

/** Where `pointer` is `t` of the way along: the curve the shader draws, in map units. */
export function pointAlong({ from, to, bow = 0 }: Pointer, t: number): { x: number; y: number } {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const out = bow * BOW * 4 * t * (1 - t);
  return { x: from.x + dx * t + dy * out, y: from.y + dy * t - dx * out };
}

/** A slight bow, or as deep a one as makes a line between these ends stray `least` map units. */
export function bowStraying({ from, to }: Pick<Pointer, 'from' | 'to'>, least: number): number {
  return Math.max(1, least / (BOW * Math.hypot(to.x - from.x, to.y - from.y)));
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
// Beside pointers named bright, the rest draw at most at this: at 0.5, fans of overlapping stubs
// still read as bright as the bright ones.
const REST_OPACITY_BESIDE_BRIGHT = 0.15;

// from, to, length, color, reach, bow, fadesAtStart, fadesIn, stopsShort, where it enters the box,
// arrowAtEnd
const FLOATS_PER_POINTER = 15;
const FLOATS_PER_STATE = 5; // grown and opacity, the same for the copy fading out, then bright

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

  in vec2 a_from;
  in vec2 a_to;
  in float a_length;
  in vec3 a_color;
  in float a_reach;
  in float a_bow;
  in float a_fadesAtStart;
  in float a_fadesIn;
  in float a_stopsShort;
  in float a_entersEndAt;
  in float a_arrowAtEnd;
  // How far it has grown, 0 at rest and 1 at its reach, and its opacity; then the same for the copy
  // fading out. One attribute for four, since WebGL allows only 16.
  in vec4 a_state;
  // 1 for a pointer at rest that stays undimmed while others grow.
  in float a_bright;

  // A quad for each piece of the curve from the square to the tip, as wide as the widest the
  // pointer gets.
  const vec2 CORNERS[6] = vec2[6](
    vec2(0, -1), vec2(1, -1), vec2(0, 1),
    vec2(0, 1), vec2(1, -1), vec2(1, 1)
  );

  // Along the pointer and across it, in device pixels.
  out vec2 v_place;
  flat out float v_reach;
  flat out float v_grown;
  flat out vec4 v_color;
  flat out float v_distance;
  flat out float v_fadesAtStart;
  // How much of the straight line its arrowhead takes, 0 with none.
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
    float grown = fading ? a_state.z : a_state.x;
    float opacity = fading ? a_state.w : u_pass == 0 ? mix(u_restOpacity, 1.0, a_bright) : a_state.y;
    bool drawn = fading ? a_state.w > 0.0 : (a_state.x > 0.0) == (u_pass == 2);
    if (d == 0.0 || !drawn) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float rest = min(a_length * u_zoom, d);
    v_reach = mix(rest, max(d * a_reach, rest), grown);
    vec2 along = (to - from) / d;
    vec2 left = vec2(along.y, -along.x);
    // How far the curve strays to the left at its middle: a parabola over the straight line.
    float bow = a_bow * ${BOW} * d;
    v_grown = grown;
    v_color = vec4(a_color, opacity);
    v_distance = d;
    v_fadesAtStart = a_fadesAtStart;
    // Along the straight line, a head on a curve that comes in steeply takes less.
    v_arrow = a_arrowAtEnd * u_arrow.x / length(vec2(1.0, 4.0 * ${BOW} * a_bow));
    v_fadeIn = a_fadesIn * min(u_near.x, d * 0.5);
    float enters = a_entersEndAt * d;
    v_tip = a_stopsShort > 0.0 ? enters - min(u_near.y, enters * 0.5) : d;
    // A pixel past each end and each side, to hold the antialiasing.
    vec2 corner = CORNERS[gl_VertexID % 6];
    float piece = float(gl_VertexID / 6) + corner.x;
    float halfWidth = max(max(u_widths.x, u_widths.y), a_arrowAtEnd * u_arrow.y) + 1.0;
    v_place = vec2(mix(-1.0, v_reach + 1.0, piece / ${PIECES}.0), corner.y * halfWidth);
    float t = v_place.x / d;
    vec2 tangent = normalize(along * d + left * bow * 4.0 * (1.0 - 2.0 * t));
    vec2 across = vec2(-tangent.y, tangent.x);
    vec2 pos = from + along * v_place.x + left * bow * 4.0 * t * (1.0 - t) + across * v_place.y;
    vec2 clipSpace = (pos / u_resolution) * 2.0 - 1.0;
    gl_Position = vec4(clipSpace * vec2(1, -1), 0, 1);
  }
`;

const FRAGMENT_SHADER = `#version 300 es
  precision highp float;
  uniform vec4 u_widths;
  uniform vec2 u_arrow;
  in vec2 v_place;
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
    bool inArrow = v_arrow > 0.0 && s > v_tip - v_arrow;
    // At rest, a wedge narrowing to its tip.
    float wedge = u_widths.x * max(0.0, 1.0 - s / v_reach);
    // Grown, it curves in to the hairline a short way out and runs on as one: the quadratic from
    // (0, full) through (0.3 flare, hairline) to (flare, hairline).
    float hair = u_widths.z;
    float flare = min(v_reach * 0.25, u_widths.w);
    float x = clamp(s / flare, 0.0, 1.0);
    float t = (-0.6 + sqrt(0.36 + 1.6 * x)) / 0.8;
    float grown = hair + (1.0 - t) * (1.0 - t) * (u_widths.y - hair);
    float halfWidth = mix(wedge, grown, smoothstep(0.0, 0.3, v_grown));
    if (inArrow) halfWidth = u_arrow.y * (v_tip - s) / v_arrow * smoothstep(0.0, 0.3, v_grown);
    float alpha = covered(v_place.y, -halfWidth, halfWidth) * covered(s, 0.0, min(v_reach, v_tip));
    float fadeAtStart = clamp(s / (v_distance * ${FADE_TO}), 0.0, 1.0);
    if (v_fadesAtStart > 0.0) alpha *= mix(1.0, fadeAtStart, smoothstep(0.0, 0.3, v_grown));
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
  a_bow: { size: 1, offset: 9 },
  a_fadesAtStart: { size: 1, offset: 10 },
  a_fadesIn: { size: 1, offset: 11 },
  a_stopsShort: { size: 1, offset: 12 },
  a_entersEndAt: { size: 1, offset: 13 },
  a_arrowAtEnd: { size: 1, offset: 14 },
} as const;

/**
 * Draws pointers with `gl`. The pointers are given once, at rest; `grow` says which of them grow,
 * and `draw` moves each a step toward that and says whether any is still moving.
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
  attribute('a_state', 4, FLOATS_PER_STATE, 0);
  attribute('a_bright', 1, FLOATS_PER_STATE, 4);
  gl.bindVertexArray(null);

  let count = 0;
  // The pointers shown at rest come first in the buffers, so the pass at rest draws only those:
  // each pointer's place there, and how many are shown at rest.
  let slot = new Uint32Array(0);
  let shownAtRest = 0;
  // Each pointer's progress toward grown before easing, whether it is growing, and its opacity
  // grown: fully opaque at rest, it reaches that opacity as it reaches halfway.
  let progress = new Float32Array(0);
  let growing = new Uint8Array(0);
  let grownOpacity = new Float32Array(0);
  // The copy fading out: how far it had grown when let go, its opacity then, and how much is left.
  let fadeGrown = new Float32Array(0);
  let fadeOpacity = new Float32Array(0);
  let fadeLeft = new Float32Array(0);
  let bright = new Uint8Array(0);
  let anyBright = false;
  // How far the pointers at rest have dimmed, 0 to 1, and where that is heading.
  let dimmed = 0;
  let dimming = 0;
  const ease = easingFunctions['ease-out'];
  const opacityAt = (i: number) => 1 + (grownOpacity[i] - 1) * progress[i];
  const upload = () => {
    const out = new Float32Array(count * FLOATS_PER_STATE);
    for (let i = 0; i < count; i++) {
      const at = slot[i] * FLOATS_PER_STATE;
      out[at] = ease(progress[i]);
      out[at + 1] = opacityAt(i);
      out[at + 2] = fadeGrown[i];
      out[at + 3] = fadeOpacity[i] * fadeLeft[i];
      out[at + 4] = bright[i];
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, stateBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, out, gl.DYNAMIC_DRAW);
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
        const { from, to, length = 0, color, reach = 1, bow = 0 } = pointer;
        slot[i] = next[length ? 0 : 1]++;
        const { stopsShortOf } = pointer;
        const flags = [
          pointer.fadesAtStart ? 1 : 0,
          pointer.fadesIn ? 1 : 0,
          stopsShortOf ? 1 : 0,
          stopsShortOf ? entersBox(pointer, stopsShortOf) : 1,
          pointer.arrowAtEnd ? 1 : 0,
        ];
        const values = [from.x, from.y, to.x, to.y, length, ...color, reach, bow, ...flags];
        data.set(values, slot[i] * FLOATS_PER_POINTER);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, pointerBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      progress = new Float32Array(count);
      growing = new Uint8Array(count);
      grownOpacity = new Float32Array(count).fill(1);
      fadeGrown = new Float32Array(count);
      fadeOpacity = new Float32Array(count);
      fadeLeft = new Float32Array(count);
      bright = new Uint8Array(count);
      dimmed = dimming = 0;
      upload();
      moving = false;
    },

    /**
     * Grows `grown` and puts every other pointer back at rest, fading; at once when `snap`. While
     * any is grown, those at rest are dimmed, all but `brightened`, which change at once. When none
     * is, the last `brightened` stay bright while the rest brighten back to them.
     */
    grow(grown: readonly GrownPointer[], snap: boolean, brightened: readonly number[] = []): void {
      const was = growing;
      if (grown.length > 0) {
        bright = new Uint8Array(count);
        for (const index of brightened) bright[index] = 1;
        anyBright = brightened.length > 0;
      }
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
      const most = anyBright ? REST_OPACITY_BESIDE_BRIGHT : REST_OPACITY;
      const dimTo = Math.min(most, Math.max(REST_OPACITY_MIN, REST_OPACITY * zoom));

      const canvas = gl.canvas as HTMLCanvasElement;
      gl.useProgram(program);
      gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
      gl.uniform2f(uniforms.pan, offset.x, offset.y);
      gl.uniform1f(uniforms.zoom, zoom * dpr);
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
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6 * PIECES, pass === 0 ? shownAtRest : count);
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
