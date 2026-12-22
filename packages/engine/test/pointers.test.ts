import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createPointerRenderer,
  cubicsLength,
  entersBox,
  pointAlong,
  stopShortAt,
  type Cubics,
  type Pointer,
} from '../src/pointers.ts';
import { createMockWebGL2Context } from './mocks.ts';

const color = [0.5, 0.5, 0.5] as Pointer['color'];
const onlyGrown: Pointer = {
  from: { x: 11, y: 0 },
  to: { x: 9, y: 0 },
  color,
  arrowAtEnd: true,
};
const atRest: Pointer = { from: { x: 22, y: 0 }, to: { x: 9, y: 0 }, length: 3, color };

function setUp() {
  const gl = createMockWebGL2Context();
  const uploads: Float32Array[] = [];
  vi.mocked(gl.bufferData).mockImplementation((_target: number, data: unknown) => {
    uploads.push((data as Float32Array).slice());
  });
  const renderer = createPointerRenderer(gl);
  renderer.setPointers([onlyGrown, atRest]);
  const ends = uploads[0];
  const draw = () => renderer.draw({ x: 0, y: 0 }, 1, 1);
  /** The state last uploaded for one of the two pointers, found by where its ends are. */
  const stateOf = ({ from }: Pointer) => {
    const state = uploads.at(-1)!;
    const stride = state.length / 2;
    const at = Math.floor(ends.indexOf(from.x) / (ends.length / 2)) * stride;
    const [grown, opacity, start, arrow, , fadeOpacity] = state.slice(at, at + stride);
    return { grown, opacity, start, arrow, fadeOpacity };
  };
  return { gl, renderer, draw, uploads, stateOf };
}

afterEach(() => vi.restoreAllMocks());

describe('pointer renderer', () => {
  it('draws only the pointers with a length at rest, and every one after', () => {
    const { gl, draw } = setUp();
    draw();
    const counts = vi.mocked(gl.drawArraysInstanced).mock.calls.map(([, , , count]) => count);
    expect(counts).toEqual([1, 2, 2]);
  });

  it('keeps each pointer’s state beside its own ends', () => {
    const { renderer, stateOf } = setUp();
    renderer.grow([{ index: 0, opacity: 1 }], true);
    expect(stateOf(onlyGrown).grown).toBe(1);
    expect(stateOf(atRest).grown).toBe(0);
  });

  it('grows a pointer from its start, with its own arrowhead', () => {
    const { renderer, stateOf } = setUp();
    renderer.grow(
      [
        { index: 0, opacity: 1 },
        { index: 1, opacity: 1 },
      ],
      true,
    );
    expect(stateOf(onlyGrown)).toMatchObject({ start: 0, arrow: 1 });
    expect(stateOf(atRest)).toMatchObject({ start: 0, arrow: 0 });
  });
});

describe('pointers set as given', () => {
  const partway = { index: 0, opacity: 0.5, start: 0.3, end: 0.4, arrow: 0.2 };

  it('are drawn so at once, and stay so', () => {
    const { renderer, draw, uploads, stateOf } = setUp();
    renderer.set([partway]);
    const uploaded = uploads.length;
    expect(draw()).toBe(false);
    expect(uploads.length).toBe(uploaded);
    const { grown, opacity, start, arrow } = stateOf(onlyGrown);
    expect(grown).toBeCloseTo(0.4);
    expect(opacity).toBeCloseTo(0.5);
    expect(start).toBeCloseTo(0.3);
    expect(arrow).toBeCloseTo(0.2);
  });

  it('are gone at once when no longer given', () => {
    const { renderer, draw, stateOf } = setUp();
    renderer.set([partway]);
    renderer.set([{ ...partway, index: 1 }]);
    expect(draw()).toBe(false);
    expect(stateOf(onlyGrown)).toMatchObject({ grown: 0, opacity: 0, fadeOpacity: 0 });
  });

  it('leave the others at rest with their own arrowheads', () => {
    const { renderer, stateOf } = setUp();
    renderer.set([{ ...partway, index: 1 }]);
    expect(stateOf(onlyGrown)).toMatchObject({ grown: 0, start: 0, arrow: 1 });
  });

  it('draw nothing for an index no pointer has', () => {
    const { renderer, stateOf } = setUp();
    renderer.set([{ ...partway, index: 2 }]);
    for (const pointer of [onlyGrown, atRest]) {
      expect(stateOf(pointer)).toMatchObject({ grown: 0, opacity: 0, start: 0 });
    }
  });

  it('stop whatever was growing, fading or dimmed', () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(0);
    const { gl, renderer, draw, stateOf } = setUp();
    renderer.grow([{ index: 0, opacity: 1 }], true);
    renderer.grow([{ index: 1, opacity: 1 }], false);
    now.mockReturnValue(50);
    expect(draw()).toBe(true);
    expect(stateOf(onlyGrown).fadeOpacity).toBeGreaterThan(0);
    const restOpacity = () => vi.mocked(gl.uniform1f).mock.calls.at(-1)![1];
    expect(restOpacity()).toBeLessThan(1);

    renderer.set([]);
    now.mockReturnValue(60);
    expect(draw()).toBe(false);
    expect(restOpacity()).toBe(1);
    for (const pointer of [onlyGrown, atRest]) {
      expect(stateOf(pointer)).toMatchObject({ grown: 0, fadeOpacity: 0 });
    }
  });

  it('leave nothing behind for a pointer grown after', () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(0);
    const { renderer, draw, stateOf } = setUp();
    renderer.set([partway]);
    renderer.grow([{ index: 1, opacity: 1 }], false);
    now.mockReturnValue(50);
    expect(draw()).toBe(true);
    expect(stateOf(onlyGrown)).toMatchObject({ grown: 0, start: 0, arrow: 1, fadeOpacity: 0 });
    expect(stateOf(atRest).grown).toBeGreaterThan(0);
  });
});

describe('where a pointer enters a box', () => {
  const box = { left: 8, top: -5, right: 12, bottom: 5 };

  it('is where its curve crosses the box’s edge', () => {
    for (const bow of [0, 1, -1]) {
      const pointer = { from: { x: 0, y: 0 }, to: { x: 10, y: 0 }, color, bow };
      expect(pointAlong(pointer, entersBox(pointer, box)).x).toBeCloseTo(8, 2);
    }
  });

  it('is its end when it ends outside', () => {
    expect(entersBox({ from: { x: 0, y: 0 }, to: { x: 6, y: 0 }, color }, box)).toBe(1);
  });
});

describe('how far a pointer stops short of its end', () => {
  it('stops nearer as the map zooms out, by the square root of the zoom, and never closer than at its least', () => {
    const [far, mid, near] = [8, 1, 0.25].map(stopShortAt);
    expect(far).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(near);
    expect(stopShortAt(1) / stopShortAt(0.25)).toBeCloseTo(Math.sqrt(1 / 0.25));
    expect(stopShortAt(0.01)).toBe(stopShortAt(0.001));
    expect(stopShortAt(100)).toBe(stopShortAt(8));
  });
});

describe('a pointer with a least bow', () => {
  const from = { x: 0, y: 0 };
  const middle = (pointer: Pointer, zoom: number) => pointAlong(pointer, 0.5, zoom);
  const strays = (pointer: Pointer, zoom: number) => {
    const { x, y } = middle(pointer, zoom);
    const [dx, dy] = [pointer.to.x - from.x, pointer.to.y - from.y];
    const d = Math.hypot(dx, dy);
    return d ? Math.abs(x * dy - y * dx) / d : Math.hypot(x, y);
  };

  it('strays that far on screen at its middle, whatever the zoom', () => {
    const short = { from, to: { x: 1, y: 0 }, color, bow: 1, leastBow: 16 };
    for (const zoom of [0.2, 1, 4]) expect(strays(short, zoom) * zoom).toBeCloseTo(16);
  });

  it('bows as without it once its own bow is further', () => {
    const long = { from, to: { x: 1000, y: 0 }, color, bow: 1 };
    for (const t of [0.25, 0.5, 0.75]) {
      const [least, without] = [pointAlong({ ...long, leastBow: 16 }, t), pointAlong(long, t)];
      expect(least.x).toBeCloseTo(without.x);
      expect(least.y).toBeCloseTo(without.y);
    }
  });

  it('bows to the side its bow says', () => {
    const short = { from, to: { x: 1, y: 0 }, color, leastBow: 16 };
    expect(middle({ ...short, bow: 1 }, 1).y).toBeLessThan(0);
    expect(middle({ ...short, bow: -1 }, 1).y).toBeGreaterThan(0);
  });

  it('loops out past its end and back when shorter than its bow', () => {
    const short = { from, to: { x: 1, y: 0 }, color, bow: 1, leastBow: 16 };
    const xs = [0.1, 0.2, 0.3, 0.7, 0.8, 0.9].map((t) => pointAlong(short, t).x);
    expect(Math.max(...xs)).toBeGreaterThan(short.to.x + 1);
    expect(Math.min(...xs)).toBeLessThan(from.x - 1);
  });

  it('with its ends at one point, leaves it and comes back to it round a loop', () => {
    const still = { from, to: from, color, bow: 1, leastBow: 16 };
    expect(pointAlong(still, 0)).toEqual(from);
    const end = pointAlong(still, 1);
    expect(end.x).toBeCloseTo(from.x);
    expect(end.y).toBeCloseTo(from.y);
    const [out, back] = [pointAlong(still, 0.25), pointAlong(still, 0.75)];
    expect(Math.abs(out.x - back.x)).toBeGreaterThan(1);
    expect(strays(still, 1)).toBeCloseTo(16);
  });
});

describe('a pointer along two cubics', () => {
  // Up from the origin and over to (20, 0), its first cubic far shorter than its second.
  const cubics: Cubics = [
    { x: 0, y: -2 },
    { x: 1, y: -4 },
    { x: 3, y: -4 },
    { x: 8, y: -4 },
    { x: 20, y: -9 },
  ];
  const spline = { from: { x: 0, y: 0 }, to: { x: 20, y: 0 }, color, cubics } satisfies Pointer;
  const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  it('runs from its start through where its cubics meet to its end', () => {
    expect(pointAlong(spline, 0)).toEqual(spline.from);
    const end = pointAlong(spline, 1);
    expect(distance(end, spline.to)).toBeCloseTo(0);
    const nearest = Math.min(
      ...Array.from({ length: 201 }, (_, i) => distance(pointAlong(spline, i / 200), cubics[2])),
    );
    expect(nearest).toBeLessThan(0.05);
  });

  it('goes evenly along its length', () => {
    const points = Array.from({ length: 11 }, (_, i) => pointAlong(spline, i / 10));
    const steps = points.slice(1).map((p, i) => distance(p, points[i]));
    const length = cubicsLength(spline);
    for (const step of steps) expect(step / (length / 10)).toBeCloseTo(1, 1);
  });

  it('is as long as the straight line when its cubics lie along it', () => {
    const along = (x: number) => ({ x, y: 0 });
    const cubics: Cubics = [along(1), along(4), along(10), along(15), along(18)];
    expect(cubicsLength({ ...spline, cubics })).toBeCloseTo(20);
  });

  it('takes no bow, whatever its bow says', () => {
    const bowed = { ...spline, bow: 3, leastBow: 16 };
    for (const t of [0.25, 0.5, 0.75])
      expect(pointAlong(bowed, t, 4)).toEqual(pointAlong(spline, t));
  });

  it('enters a box where its curve crosses the box’s edge', () => {
    const box = { left: 15, top: -20, right: 25, bottom: 5 };
    expect(pointAlong(spline, entersBox(spline, box)).x).toBeCloseTo(15, 2);
  });

  it('with its ends at one point, leaves it and comes back to it', () => {
    const still = { ...spline, to: spline.from };
    const points = Array.from({ length: 11 }, (_, i) => pointAlong(still, i / 10));
    for (const { x, y } of points) expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
    expect(distance(points[10], still.from)).toBeCloseTo(0);
    expect(distance(points[5], still.from)).toBeGreaterThan(1);
  });
});

describe('what the shader is given for each pointer', () => {
  /** The values of each attribute, by name, for each pointer, as set up and uploaded. */
  function attributesFor(pointers: Pointer[]) {
    const gl = createMockWebGL2Context();
    const names: string[] = [];
    vi.mocked(gl.getAttribLocation).mockImplementation((_program, name) => {
      if (!names.includes(name)) names.push(name);
      return names.indexOf(name);
    });
    const uploads: Float32Array[] = [];
    vi.mocked(gl.bufferData).mockImplementation((_target: number, data: unknown) => {
      uploads.push((data as Float32Array).slice());
    });
    createPointerRenderer(gl).setPointers(pointers);
    const layout = vi
      .mocked(gl.vertexAttribPointer)
      .mock.calls.map(([at, size, , , stride, offset]) => ({
        name: names[at],
        size,
        stride: stride / 4,
        offset: offset / 4,
      }));
    const [data] = uploads;
    const perPointer = layout.filter(({ stride }) => data.length === stride * pointers.length);
    return {
      attributes: layout.length,
      of: (i: number) =>
        Object.fromEntries(
          perPointer.map(({ name, size, stride, offset }) => [
            name,
            [...data.slice(i * stride + offset, i * stride + offset + size)],
          ]),
        ),
    };
  }
  const point = (x: number) => ({ x, y: -x });
  const cubics: Cubics = [point(1), point(2), point(3), point(4), point(5)];
  const bowed: Pointer = {
    from: { x: 1, y: 2 },
    to: { x: 30, y: 4 },
    length: 5,
    color,
    reach: 0.5,
    bow: -1,
    leastBow: 16,
    fadesAtStart: true,
    fadesIn: true,
  };
  const spline: Pointer = { from: { x: 0, y: 0 }, to: { x: 6, y: 0 }, length: 5, color, cubics };

  it('uses no more attributes than WebGL 2 promises', () => {
    expect(attributesFor([bowed]).attributes).toBeLessThanOrEqual(16);
  });

  it('gives a pointer without cubics its own values, and marks it as not along cubics', () => {
    const { a_from, a_to, a_length, a_color, a_reach, a_shape, a_flags } = attributesFor([
      bowed,
      spline,
    ]).of(0);
    expect({ a_from, a_to, a_length, a_color, a_reach, a_shape, a_flags }).toEqual({
      a_from: [1, 2],
      a_to: [30, 4],
      a_length: [5],
      a_color: color,
      a_reach: [0.5],
      a_shape: [-1, 16, 0],
      a_flags: [1, 1, 0, 1],
    });
  });

  it('gives a pointer with cubics their control points, and marks it as along them', () => {
    const { a_shape, a_cubic0, a_cubic1, a_cubic2 } = attributesFor([bowed, spline]).of(1);
    expect(a_shape[2]).toBe(1);
    expect([...a_cubic0, ...a_cubic1, ...a_cubic2]).toEqual(cubics.flatMap(({ x, y }) => [x, y]));
  });
});
