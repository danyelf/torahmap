import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createPointerRenderer,
  entersBox,
  pointAlong,
  stopShortAt,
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
