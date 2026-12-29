// WebGL utilities for drawing the squares

import {
  BAND_OFFSET,
  MULTICOLOR_GROWTH,
  SQUARE_GAP,
  ITEM_ATTRIBUTES,
  SHAPE_FLAGS,
  type ItemAttributeName,
} from './geometry.ts';
import {
  BARS,
  HIGHLIGHT_CONSTANTS,
  NOISE,
  STANDOUT_GLOW,
  STANDOUT_HALO,
  STANDOUT_LARGE,
  STANDOUT_MIN_PX,
  SLANT_MIN_PX,
} from './constants.ts';
import { SLANT } from './shapes.ts';

/** The draws of the squares, in order: each lies over the one before. */
export const SQUARE_PASSES = { REST: 0, STANDOUTS: 1, LARGE: 2 } as const;

export interface ShaderProgram {
  program: WebGLProgram;
  attribs: Record<ItemAttributeName, number>;
  uniforms: {
    resolution: WebGLUniformLocation | null;
    pan: WebGLUniformLocation | null;
    zoom: WebGLUniformLocation | null;
    fade: WebGLUniformLocation | null;
    ring: WebGLUniformLocation | null;
    hovered: WebGLUniformLocation | null;
    standoutSide: WebGLUniformLocation | null;
    pass: WebGLUniformLocation | null;
  };
}

const GLSL_TYPES = { 1: 'float', 2: 'vec2', 3: 'vec3', 4: 'vec4' } as const;

const glslVec3 = (c: readonly number[]): string => `vec3(${c.map((x) => x.toFixed(4)).join(', ')})`;

const ITEM_INPUTS = ITEM_ATTRIBUTES.map((a) => `in ${GLSL_TYPES[a.size]} ${a.name};`).join('\n  ');

const VERTEX_SHADER = `#version 300 es
  uniform vec2 u_resolution;
  uniform vec2 u_pan;
  uniform float u_zoom;
  // How far each square has gone from its first picture to its second.
  // Shared with the fragment shader, so its precision is stated in both.
  uniform highp float u_fade;
  // A ring's width outside the square and inside it, and the smallest square
  // that keeps a hole, in device pixels. Shared, like u_fade.
  uniform highp vec3 u_ring;
  // The hovered square's place in the list, or -1 for none.
  uniform int u_hovered;
  // The smallest side a standout square is drawn at, in device pixels.
  uniform float u_standoutSide;
  // Which of SQUARE_PASSES this is. A square is drawn in the last that holds
  // it in either picture.
  uniform int u_pass;

  ${ITEM_INPUTS}

  // The two triangles of a square, as fractions of the way across it. Every
  // square is drawn from these six corners, picked by gl_VertexID.
  const vec2 CORNERS[6] = vec2[6](
    vec2(0, 0), vec2(1, 0), vec2(0, 1),
    vec2(0, 1), vec2(1, 0), vec2(1, 1)
  );

  flat out highp vec4 v_fill;
  flat out highp vec4 v_ring;
  flat out highp vec4 v_nextFill;
  flat out highp vec4 v_nextRing;
  // Stripe counts: this picture's fill and ring, then the next's. A ring of
  // no stripes is no ring.
  flat out ivec4 v_counts;
  // How the hover changes each picture's fill (see lit).
  flat out ivec2 v_hover;
  // The drawn square's width and height in device pixels, growth included.
  flat out vec2 v_side;
  // Each picture's ring: the share of its full width and color it has, or 0 for no hole.
  flat out vec2 v_ringShare;
  flat out float v_glow;
  // How far the halo reaches past the square, as a share of its side; 0 for none.
  flat out float v_halo;
  // 1 for a square drawn as a circle: only where it has room for a ring's hole, since trimming
  // tiny squares would add moiré.
  flat out float v_round;
  // How far a slant leans, 0 for any other square and below SLANT_MIN_PX. It straightens as the
  // square fades into a glowing dot.
  flat out float v_lean;
  out vec2 v_uv;
  out vec2 v_seed;

  // Bands slide apart along the cut; the quad reaches past the square to hold them.
  float bandReach(vec4 shape) {
    return shape.x > 1.0 || shape.z > 1.0 ? (max(shape.x, shape.z) - 1.0) * 0.5 * ${BAND_OFFSET.toFixed(4)} : 0.0;
  }

  // How far a picture grows a square past its own size, in world units.
  float reach(vec4 shape, float ringShare) {
    float grow = shape.y * ${MULTICOLOR_GROWTH.toFixed(4)};
    return shape.z > 0.0 ? max(grow, u_ring.x * ringShare / u_zoom) : grow;
  }

  float ringShare(vec4 shape, float side) {
    if (side >= u_ring.z) return 1.0;
    return (int(shape.w) & ${SHAPE_FLAGS.FADING_RING}) != 0 ? side / u_ring.z : 0.0;
  }

  float standout(vec4 shape) {
    return float((int(shape.w) & ${SHAPE_FLAGS.STANDOUT}) != 0);
  }

  float halo(vec4 shape) {
    return float((int(shape.w) & ${SHAPE_FLAGS.HALO}) != 0);
  }

  float large(vec4 shape) {
    return float((int(shape.w) & ${SHAPE_FLAGS.LARGE}) != 0) * standout(shape);
  }

  int passOf() {
    if (large(a_shape) + large(a_nextShape) > 0.0) return ${SQUARE_PASSES.LARGE};
    if (standout(a_shape) + standout(a_nextShape) > 0.0) return ${SQUARE_PASSES.STANDOUTS};
    return ${SQUARE_PASSES.REST};
  }

  void main() {
    float standsOut = mix(standout(a_shape), standout(a_nextShape), u_fade);
    if (passOf() != u_pass) {
      // Outside the clip box, so the square is not drawn
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec2 uv = CORNERS[gl_VertexID];
    // Its shorter side, which is what has room for a hole or not.
    float side = min(a_rect.z - a_rect.x, a_rect.w - a_rect.y) * u_zoom;
    bool holes = side >= u_ring.z;
    v_ringShare = vec2(ringShare(a_shape, side), ringShare(a_nextShape, side));
    float grow = mix(reach(a_shape, v_ringShare.x), reach(a_nextShape, v_ringShare.y), u_fade);
    // A square too small to draw cleanly reaches across the gap to its right, so
    // a row of them reads as one bar, and loses its sideways jitter, so the bar
    // has no notches. It keeps its vertical jitter: bars on an exact grid band
    // against the pixel rows (moiré). Never under one device pixel, so it is
    // always drawn. Where rows are under a pixel apart, that makes them overlap,
    // and each row covers part of the one above it.
    float widen = clamp((${BARS.START_PX.toFixed(4)} - side) / ${(BARS.START_PX - BARS.FULL_PX).toFixed(4)}, 0.0, 1.0);
    vec2 nudge = a_jitter * vec2(1.0 - widen, 1.0);
    vec4 rect = a_rect + vec4(nudge - grow, nudge + grow);
    rect.z = max(rect.z, a_rect.z + nudge.x + ${SQUARE_GAP.toFixed(4)} * widen);
    rect.zw = max(rect.zw, rect.xy + 1.0 / u_zoom);
    // A standout smaller than u_standoutSide is a glowing dot around its own center.
    v_glow = 0.0;
    if (side < u_standoutSide) {
      vec2 center = (a_rect.xy + a_rect.zw) * 0.5 + nudge;
      // Its core is never smaller than the square itself, growth included.
      float core = max(u_standoutSide * ${(STANDOUT_GLOW.CORE_PX / STANDOUT_MIN_PX).toFixed(4)}, side + 2.0 * grow * u_zoom);
      float halfSide = core * ${(STANDOUT_GLOW.SIDE_PX / STANDOUT_GLOW.CORE_PX / 2).toFixed(4)} / u_zoom;
      rect = mix(rect, vec4(center - halfSide, center + halfSide), standsOut);
      v_glow = standsOut;
    }
    float scale = 1.0 + ${(STANDOUT_LARGE - 1).toFixed(4)} * mix(large(a_shape), large(a_nextShape), u_fade);
    vec2 middle = (rect.xy + rect.zw) * 0.5;
    rect += (rect - middle.xyxy) * (scale - 1.0);
    // A standout with a halo, once it is big enough to be drawn as itself, is
    // surrounded by a soft glow: the quad reaches past it to hold the glow.
    v_halo = 0.0;
    if (v_glow == 0.0 && mix(halo(a_shape), halo(a_nextShape), u_fade) > 0.0) {
      float cssPx = u_standoutSide / ${STANDOUT_MIN_PX.toFixed(4)};
      v_halo = ${STANDOUT_HALO.PX.toFixed(4)} * cssPx / max(side * scale, 1.0);
    }
    float pad = max(max(bandReach(a_shape), bandReach(a_nextShape)), v_halo);
    v_round = float(holes && (int(a_shape.w) & ${SHAPE_FLAGS.ROUND}) != 0);
    bool slants = side >= ${SLANT_MIN_PX.toFixed(4)} && (int(a_shape.w) & ${SHAPE_FLAGS.SLANT}) != 0;
    v_lean = slants ? ${SLANT.toFixed(4)} * (1.0 - v_glow) : 0.0;
    pad = (0.5 + pad) * (1.0 + v_lean) - 0.5;
    uv = mix(vec2(-pad), vec2(1.0 + pad), uv);
    vec2 world = mix(rect.xy, rect.zw, uv);
    vec2 pos = (world + u_pan) * u_zoom;
    vec2 clipSpace = (pos / u_resolution) * 2.0 - 1.0;
    gl_Position = vec4(clipSpace * vec2(1, -1), 0, 1);
    v_fill = a_fill;
    v_ring = a_ring;
    v_nextFill = a_nextFill;
    v_nextRing = a_nextRing;
    v_counts = ivec4(a_shape.x, a_shape.z, a_nextShape.x, a_nextShape.z);
    v_hover = gl_InstanceID == u_hovered
      ? 1 + (ivec2(a_shape.w, a_nextShape.w) & ${SHAPE_FLAGS.UNCOLORED})
      : ivec2(0);
    v_side = (rect.zw - rect.xy) * u_zoom;
    v_uv = uv;
    // The square's own corner, which zooming does not move, seeds its dithering noise
    v_seed = a_rect.xy + a_jitter;
  }
`;

const FRAGMENT_SHADER = `#version 300 es
  precision mediump float;
  uniform highp float u_fade;
  uniform highp vec3 u_ring;
  flat in highp vec4 v_fill;
  flat in highp vec4 v_ring;
  flat in highp vec4 v_nextFill;
  flat in highp vec4 v_nextRing;
  flat in ivec4 v_counts;
  flat in ivec2 v_hover;
  flat in vec2 v_side;
  flat in vec2 v_ringShare;
  flat in float v_glow;
  flat in float v_halo;
  flat in float v_round;
  flat in float v_lean;
  in vec2 v_uv;
  in vec2 v_seed;
  out vec4 fragColor;

  // Simple hash for dithering noise
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  // Not "packed": GLSL ES 1.00 reserves it, and some browsers apply that to 3.00 shaders.
  vec3 unpack(highp float rgb) {
    highp int c = int(rgb);
    return vec3(float(c >> 16), float((c >> 8) & 255), float(c & 255)) / 255.0;
  }

  bool inSquare(vec2 p) {
    return all(greaterThanEqual(p, vec2(0))) && all(lessThan(p, vec2(1)));
  }

  // The square, or the circle in it.
  bool inShape(vec2 p) {
    return inSquare(p) && (v_round == 0.0 || length(p - 0.5) < 0.5);
  }

  // The ring is measured in from the drawn edge, so a grown square's ring is
  // as thick as any other's.
  bool inHole(vec2 p, float ringShare) {
    float inset = (u_ring.x + u_ring.y) * ringShare;
    vec2 px = p * v_side;
    if (v_round > 0.0) return length(px - v_side * 0.5) < v_side.x * 0.5 - inset;
    return ringShare > 0.0 &&
      all(greaterThanEqual(px, vec2(inset))) &&
      all(lessThan(px, v_side - inset));
  }

  // Several colors split the square into bands running corner to corner, one
  // per color. A diagonal cut keeps a two-color square from reading as two
  // neighboring squares, as a vertical split does. Each band slides a little
  // along the cut, centered on the square, so the bands read as separate
  // pieces. hole: 0 anywhere, 1 outside the hole, 2 inside it. Alpha 0 where
  // no band covers p.
  vec4 stripes(highp vec4 colors, int count, vec2 p, int hole, float ringShare) {
    for (int k = 0; k < 4; k++) {
      if (k >= count && k > 0) break;
      float s = (float(k) - float(max(count, 1) - 1) * 0.5) * ${BAND_OFFSET.toFixed(4)};
      vec2 q = p - s * vec2(1.0, -1.0);
      if (!inShape(q)) continue;
      if (hole == 1 && inHole(q, ringShare)) continue;
      if (hole == 2 && !inHole(q, ringShare)) continue;
      if (count > 1 && int(floor(min((q.x + q.y) * 0.5, 0.999) * float(count))) != k) continue;
      highp float c = k == 0 ? colors.x : k == 1 ? colors.y : k == 2 ? colors.z : colors.w;
      return vec4(unpack(c), 1.0);
    }
    return vec4(0.0);
  }

  // A fill under the hover: 1 brightens it, 2 (an uncolored square) paints it
  // the highlight color, 0 leaves it.
  vec4 lit(vec4 fill, int hover) {
    if (hover == 0 || fill.a == 0.0) return fill;
    if (hover == 2) return vec4(${glslVec3(HIGHLIGHT_CONSTANTS.HIGHLIGHT_COLOR)}, 1.0);
    return vec4(min(fill.rgb * ${HIGHLIGHT_CONSTANTS.BRIGHTNESS_FACTOR.toFixed(4)}, 1.0), 1.0);
  }

  // Where this is in the square before it was slanted.
  vec2 inSquareFrame() {
    return vec2(v_uv.x + v_lean * (v_uv.y - 0.5), v_uv.y);
  }

  // One picture at p: its ring, if it has one, and its fill inside the hole.
  vec4 picture(vec2 p, highp vec4 fill, highp vec4 ring, int fillCount, int ringCount, int hover, float ringShare) {
    if (ringCount == 0) return lit(stripes(fill, fillCount, p, 0, ringShare), hover);
    vec4 r = stripes(ring, ringCount, p, 1, ringShare);
    if (r.a == 0.0) return lit(stripes(fill, fillCount, p, 2, ringShare), hover);
    // A fading ring dims toward the fill in its hole.
    if (ringShare > 0.0) r.rgb = mix(unpack(fill.x), r.rgb, ringShare);
    return r;
  }

  void main() {
    // Each picture is drawn whole and the two are faded, so neither's stripes
    // have to move to meet the other's. A band that has slid past the square
    // shows in one picture only, and the map does not blend, so it shows whole.
    vec2 p = inSquareFrame();
    vec4 a = picture(p, v_fill, v_ring, v_counts.x, v_counts.y, v_hover.x, v_ringShare.x);
    vec4 b = picture(p, v_nextFill, v_nextRing, v_counts.z, v_counts.w, v_hover.y, v_ringShare.y);
    if (a.a == 0.0 && b.a == 0.0) {
      if (v_halo <= 0.0) discard;
      // Outside the square of a standout with a halo: its fill, fading out.
      vec2 outside = max(max(-p, p - 1.0), 0.0);
      float away = v_round > 0.0 ? max(length(p - 0.5) - 0.5, 0.0) : length(outside);
      float alpha = ${STANDOUT_HALO.ALPHA.toFixed(4)} * (1.0 - smoothstep(0.0, v_halo, away));
      if (alpha <= 0.0) discard;
      fragColor = vec4(mix(unpack(v_fill.x), unpack(v_nextFill.x), u_fade), alpha);
      return;
    }
    vec3 color = a.a == 0.0 ? b.rgb : b.a == 0.0 ? a.rgb : mix(a.rgb, b.rgb, u_fade);

    // Add subtle dithering noise to break up moiré patterns (UV-based for zoom stability)
    vec2 noiseCoord = floor(v_uv * ${NOISE.CELLS.toFixed(1)});
    float noise = (hash(noiseCoord + v_seed * 0.01) - 0.5) * ${NOISE.SPREAD.toFixed(4)};
    color = color + noise;

    float d = length(v_uv - 0.5) * 2.0;
    float core = ${(STANDOUT_GLOW.CORE_PX / STANDOUT_GLOW.SIDE_PX).toFixed(4)};
    float glow = d < core ? 1.0 : ${STANDOUT_GLOW.ALPHA.toFixed(4)} * (1.0 - smoothstep(core, 1.0, d));
    float alpha = mix(1.0, glow, v_glow);
    if (alpha <= 0.0) discard;
    fragColor = vec4(color, alpha);
  }
`;

const OUTLINE_VERTEX_SHADER = `#version 300 es
  uniform vec2 u_resolution;
  uniform vec2 u_pan;
  uniform float u_zoom;

  in vec2 a_position;
  out vec2 v_world;

  void main() {
    v_world = a_position;
    vec2 pos = (a_position + u_pan) * u_zoom;
    vec2 clipSpace = (pos / u_resolution) * 2.0 - 1.0;
    gl_Position = vec4(clipSpace * vec2(1, -1), 0, 1);
  }
`;

const OUTLINE_FRAGMENT_SHADER = `#version 300 es
  precision mediump float;
  uniform vec3 u_color;
  // A round square's center and its band's inner and outer radius; an outer radius of 0 for a square.
  uniform vec4 u_disc;
  in vec2 v_world;
  out vec4 fragColor;

  void main() {
    float d = length(v_world - u_disc.xy);
    if (u_disc.w > 0.0 && (d < u_disc.z || d > u_disc.w)) discard;
    fragColor = vec4(u_color, 1.0);
  }
`;

/** The canvas's WebGL 2 context, or null in a browser without one. Asking again returns the same context. */
export function getWebGL2(canvas: HTMLCanvasElement): WebGL2RenderingContext | null {
  return canvas.getContext('webgl2', { antialias: true });
}

export function initWebGL(canvas: HTMLCanvasElement): WebGL2RenderingContext {
  const gl = getWebGL2(canvas);
  if (!gl) throw new Error('WebGL2 not supported');
  return gl;
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Failed to create shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) || 'Shader compilation failed');
  }
  return shader;
}

/** Compiles and links a program from its two shaders' source. */
export function compileProgram(
  gl: WebGL2RenderingContext,
  vertex: string,
  fragment: string,
): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertex);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragment);
  const program = gl.createProgram();
  if (!program) throw new Error('Failed to create program');
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) || 'Program linking failed');
  }
  return program;
}

export function createProgram(gl: WebGL2RenderingContext): ShaderProgram {
  const program = compileProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);

  return {
    program,
    attribs: Object.fromEntries(
      ITEM_ATTRIBUTES.map((a) => a.name).map((name) => [name, gl.getAttribLocation(program, name)]),
    ) as ShaderProgram['attribs'],
    uniforms: {
      resolution: gl.getUniformLocation(program, 'u_resolution'),
      pan: gl.getUniformLocation(program, 'u_pan'),
      zoom: gl.getUniformLocation(program, 'u_zoom'),
      fade: gl.getUniformLocation(program, 'u_fade'),
      ring: gl.getUniformLocation(program, 'u_ring'),
      hovered: gl.getUniformLocation(program, 'u_hovered'),
      standoutSide: gl.getUniformLocation(program, 'u_standoutSide'),
      pass: gl.getUniformLocation(program, 'u_pass'),
    },
  };
}

export interface OutlineProgram {
  program: WebGLProgram;
  attribs: {
    position: number;
  };
  uniforms: {
    resolution: WebGLUniformLocation | null;
    pan: WebGLUniformLocation | null;
    zoom: WebGLUniformLocation | null;
    color: WebGLUniformLocation | null;
    disc: WebGLUniformLocation | null;
  };
}

export function createOutlineProgram(gl: WebGL2RenderingContext): OutlineProgram {
  const program = compileProgram(gl, OUTLINE_VERTEX_SHADER, OUTLINE_FRAGMENT_SHADER);

  return {
    program,
    attribs: {
      position: gl.getAttribLocation(program, 'a_position'),
    },
    uniforms: {
      resolution: gl.getUniformLocation(program, 'u_resolution'),
      pan: gl.getUniformLocation(program, 'u_pan'),
      zoom: gl.getUniformLocation(program, 'u_zoom'),
      color: gl.getUniformLocation(program, 'u_color'),
      disc: gl.getUniformLocation(program, 'u_disc'),
    },
  };
}
