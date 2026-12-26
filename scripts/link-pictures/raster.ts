// The map's shader (packages/engine/src/webgl.ts), run on the CPU for one picture at rest: no
// fade between pictures and no hover. It reads the buffer buildItemGeometry fills for the GPU.

import {
  BAND_OFFSET,
  BARS,
  FLOATS_PER_ITEM,
  ITEM_OFFSETS,
  MAP_BACKGROUND,
  MULTICOLOR_GROWTH,
  NOISE,
  RINGS,
  SHAPE_FLAGS,
  SQUARE_GAP,
  STANDOUT_GLOW,
  STANDOUT_HALO,
  STANDOUT_MIN_PX,
  pointAlong,
  POINTER_HALF_WIDTH,
  viewOffset,
  type Camera,
  type Pointer,
} from '@torahmap/engine';

export interface Raster {
  width: number;
  height: number;
  /** RGB, 0 to 1, row by row from the top. */
  rgb: Float32Array;
}

const fract = (x: number) => x - Math.floor(x);
const hash = (x: number, y: number) => fract(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453);
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const unpack = (c: number): [number, number, number] => [
  ((c >> 16) & 255) / 255,
  ((c >> 8) & 255) / 255,
  (c & 255) / 255,
];

/** Draws `count` squares from `geometry` as the map would on a canvas of `css` size at `dpr`. */
export function rasterize(
  geometry: Float32Array,
  count: number,
  camera: Camera,
  css: { width: number; height: number },
  dpr: number,
): Raster {
  const width = Math.round(css.width * dpr);
  const height = Math.round(css.height * dpr);
  const rgb = new Float32Array(width * height * 3);
  for (let p = 0; p < width * height; p++) rgb.set(MAP_BACKGROUND, p * 3);

  const zoom = camera.zoom * dpr;
  const pan = viewOffset(camera, css);
  const ringOut = RINGS.RING_OUTSIDE_PX * dpr;
  const ringIn = RINGS.RING_INSIDE_PX * dpr;
  const ringMin = RINGS.RING_MIN_SQUARE_PX * dpr;
  const standoutSide = STANDOUT_MIN_PX * dpr;

  const drawPass = (standouts: boolean) => {
    for (let i = 0; i < count; i++) {
      const at = (name: keyof typeof ITEM_OFFSETS, k = 0) =>
        geometry[i * FLOATS_PER_ITEM + ITEM_OFFSETS[name] + k];
      const [fillCount, growth, ringCount, flags] = [0, 1, 2, 3].map((k) => at('a_shape', k));
      if (flags & (SHAPE_FLAGS.LARGE | SHAPE_FLAGS.FADING_RING)) {
        throw new Error(
          'Only the VIS map draws large standouts and fading rings; add them here first',
        );
      }
      if (((flags & SHAPE_FLAGS.STANDOUT) !== 0) !== standouts) continue;
      const fill = [0, 1, 2, 3].map((k) => at('a_fill', k));
      const ring = [0, 1, 2, 3].map((k) => at('a_ring', k));
      const [x0, y0, x1, y1] = [0, 1, 2, 3].map((k) => at('a_rect', k));
      const [jx, jy] = [at('a_jitter'), at('a_jitter', 1)];

      // The vertex shader.
      const side = Math.min(x1 - x0, y1 - y0) * zoom;
      const holes = side >= ringMin;
      let grow = growth * MULTICOLOR_GROWTH;
      if (ringCount > 0 && holes) grow = Math.max(grow, ringOut / zoom);
      const widen = Math.min(
        1,
        Math.max(0, (BARS.START_PX - side) / (BARS.START_PX - BARS.FULL_PX)),
      );
      const nx = jx * (1 - widen);
      const ny = jy;
      let r = [x0 + nx - grow, y0 + ny - grow, x1 + nx + grow, y1 + ny + grow];
      r[2] = Math.max(r[2], x1 + nx + SQUARE_GAP * widen);
      r[2] = Math.max(r[2], r[0] + 1 / zoom);
      r[3] = Math.max(r[3], r[1] + 1 / zoom);
      let glow = 0;
      if (side < standoutSide && standouts) {
        const cx = (x0 + x1) / 2 + nx;
        const cy = (y0 + y1) / 2 + ny;
        const core = Math.max(
          standoutSide * (STANDOUT_GLOW.CORE_PX / STANDOUT_MIN_PX),
          side + 2 * grow * zoom,
        );
        const half = (core * (STANDOUT_GLOW.SIDE_PX / STANDOUT_GLOW.CORE_PX / 2)) / zoom;
        r = [cx - half, cy - half, cx + half, cy + half];
        glow = 1;
      }
      let halo = 0;
      if (glow === 0 && flags & SHAPE_FLAGS.HALO) {
        halo = (STANDOUT_HALO.PX * dpr) / Math.max(side, 1);
      }
      const most = Math.max(fillCount, ringCount);
      const bandReach = most > 1 ? (most - 1) * 0.5 * BAND_OFFSET : 0;
      const pad = Math.max(bandReach, halo);
      const sideX = holes ? (r[2] - r[0]) * zoom : 0;
      const sideY = holes ? (r[3] - r[1]) * zoom : 0;
      const round = holes && flags & SHAPE_FLAGS.ROUND ? 1 : 0;
      const seedX = x0 + jx;
      const seedY = y0 + jy;

      // Where the quad lands on screen, in device pixels.
      const w = r[2] - r[0];
      const h = r[3] - r[1];
      const sx0 = (r[0] - pad * w + pan.x) * zoom;
      const sx1 = (r[0] + (1 + pad) * w + pan.x) * zoom;
      const sy0 = (r[1] - pad * h + pan.y) * zoom;
      const sy1 = (r[1] + (1 + pad) * h + pan.y) * zoom;
      if (sx1 < 0 || sy1 < 0 || sx0 > width || sy0 > height) continue;

      const inShape = (u: number, v: number) =>
        u >= 0 && v >= 0 && u < 1 && v < 1 && (!round || Math.hypot(u - 0.5, v - 0.5) < 0.5);
      const inset = ringOut + ringIn;
      const inHole = (u: number, v: number) => {
        const px = u * sideX;
        const py = v * sideY;
        if (round) return Math.hypot(px - sideX / 2, py - sideY / 2) < sideX / 2 - inset;
        return sideX > 0 && px >= inset && py >= inset && px < sideX - inset && py < sideY - inset;
      };
      const stripes = (colors: number[], n: number, u: number, v: number, hole: number) => {
        for (let k = 0; k < 4; k++) {
          if (k >= n && k > 0) break;
          const s = (k - (Math.max(n, 1) - 1) * 0.5) * BAND_OFFSET;
          const qu = u - s;
          const qv = v + s;
          if (!inShape(qu, qv)) continue;
          if (hole === 1 && inHole(qu, qv)) continue;
          if (hole === 2 && !inHole(qu, qv)) continue;
          if (n > 1 && Math.floor(Math.min((qu + qv) * 0.5, 0.999) * n) !== k) continue;
          return unpack(colors[k]);
        }
        return null;
      };

      // The fragment shader, at each device pixel whose centre the quad covers.
      for (
        let py = Math.max(0, Math.ceil(sy0 - 0.5));
        py < Math.min(height, Math.ceil(sy1 - 0.5));
        py++
      ) {
        for (
          let px = Math.max(0, Math.ceil(sx0 - 0.5));
          px < Math.min(width, Math.ceil(sx1 - 0.5));
          px++
        ) {
          const u = ((px + 0.5) / zoom - pan.x - r[0]) / w;
          const v = ((py + 0.5) / zoom - pan.y - r[1]) / h;
          let color: [number, number, number] | null;
          if (ringCount === 0) color = stripes(fill, fillCount, u, v, 0);
          else color = stripes(ring, ringCount, u, v, 1) ?? stripes(fill, fillCount, u, v, 2);
          let alpha = 1;
          if (!color) {
            if (halo <= 0) continue;
            const ox = Math.max(-u, u - 1, 0);
            const oy = Math.max(-v, v - 1, 0);
            const away = round
              ? Math.max(Math.hypot(u - 0.5, v - 0.5) - 0.5, 0)
              : Math.hypot(ox, oy);
            alpha = STANDOUT_HALO.ALPHA * (1 - smoothstep(0, halo, away));
            if (alpha <= 0) continue;
            color = unpack(fill[0]);
          } else {
            const noise =
              (hash(
                Math.floor(u * NOISE.CELLS) + seedX * 0.01,
                Math.floor(v * NOISE.CELLS) + seedY * 0.01,
              ) -
                0.5) *
              NOISE.SPREAD;
            color = [color[0] + noise, color[1] + noise, color[2] + noise];
            if (glow) {
              const d = Math.hypot(u - 0.5, v - 0.5) * 2;
              const core = STANDOUT_GLOW.CORE_PX / STANDOUT_GLOW.SIDE_PX;
              alpha = d < core ? 1 : STANDOUT_GLOW.ALPHA * (1 - smoothstep(core, 1, d));
              if (alpha <= 0) continue;
            }
          }
          const o = (py * width + px) * 3;
          // The squares under the standouts are drawn opaque; the standouts blend over them.
          const a = standouts ? alpha : 1;
          for (let c = 0; c < 3; c++) {
            const value = Math.min(1, Math.max(0, color[c]));
            rgb[o + c] = value * a + rgb[o + c] * (1 - a);
          }
        }
      }
    }
  };

  drawPass(false);
  drawPass(true);
  return { width, height, rgb };
}

/** How much of the span from a to b a pixel centered on p covers. */
const covered = (p: number, a: number, b: number) =>
  Math.max(0, Math.min(b, p + 0.5) - Math.max(a, p - 0.5));

/**
 * Draws pointers at rest over the squares: wedges narrowing to a tip (packages/engine/src/pointers.ts).
 * They are a few pixels long here, too short to show their bow, so each runs straight the way it starts.
 */
export function rasterizeStubs(
  { width, height, rgb }: Raster,
  pointers: readonly Pointer[],
  camera: Camera,
  css: { width: number; height: number },
  dpr: number,
): void {
  const zoom = camera.zoom * dpr;
  const pan = viewOffset(camera, css);
  const half = POINTER_HALF_WIDTH * dpr;
  for (const pointer of pointers) {
    const { from, to, length = 0, color } = pointer;
    const reach = Math.min(length, Math.hypot(to.x - from.x, to.y - from.y)) * zoom;
    if (reach === 0) continue;
    const next = pointAlong(pointer, 0.001);
    const [dx, dy] = [next.x - from.x, next.y - from.y];
    const step = Math.hypot(dx, dy);
    const [ux, uy] = [dx / step, dy / step];
    const [x0, y0] = [(from.x + pan.x) * zoom, (from.y + pan.y) * zoom];
    const [x1, y1] = [x0 + ux * reach, y0 + uy * reach];
    const pad = half + 1;
    for (let y = Math.floor(Math.min(y0, y1) - pad); y <= Math.max(y0, y1) + pad; y++) {
      for (let x = Math.floor(Math.min(x0, x1) - pad); x <= Math.max(x0, x1) + pad; x++) {
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const [px, py] = [x + 0.5 - x0, y + 0.5 - y0];
        const along = px * ux + py * uy;
        const wedge = half * Math.max(0, 1 - along / reach);
        const alpha = covered(py * ux - px * uy, -wedge, wedge) * covered(along, 0, reach);
        if (alpha <= 0) continue;
        const o = (y * width + x) * 3;
        for (let c = 0; c < 3; c++) rgb[o + c] += (color[c] - rgb[o + c]) * alpha;
      }
    }
  }
}

/** Averages each `factor`×`factor` block, as a screenshot at CSS scale does. */
export function downsample({ width, height, rgb }: Raster, factor: number): Raster {
  const w = Math.floor(width / factor);
  const h = Math.floor(height / factor);
  const out = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let dy = 0; dy < factor; dy++) {
          for (let dx = 0; dx < factor; dx++) {
            sum += rgb[((y * factor + dy) * width + x * factor + dx) * 3 + c];
          }
        }
        out[(y * w + x) * 3 + c] = sum / (factor * factor);
      }
    }
  }
  return { width: w, height: h, rgb: out };
}
