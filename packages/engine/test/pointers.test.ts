import { describe, expect, it, vi } from 'vitest';
import {
  createPointerRenderer,
  entersBox,
  pointAlong,
  stopShortAt,
  type Pointer,
} from '../src/pointers.ts';
import { createMockWebGL2Context } from './mocks.ts';

const color = [0.5, 0.5, 0.5] as Pointer['color'];
const onlyGrown: Pointer = { from: { x: 11, y: 0 }, to: { x: 9, y: 0 }, color };
const atRest: Pointer = { from: { x: 22, y: 0 }, to: { x: 9, y: 0 }, length: 3, color };

function setUp() {
  const gl = createMockWebGL2Context();
  const renderer = createPointerRenderer(gl);
  renderer.setPointers([onlyGrown, atRest]);
  const uploads = () => vi.mocked(gl.bufferData).mock.calls.map(([, data]) => data as Float32Array);
  return { gl, renderer, uploads };
}

describe('pointer renderer', () => {
  it('draws only the pointers with a length at rest, and every one after', () => {
    const { gl, renderer } = setUp();
    renderer.draw({ x: 0, y: 0 }, 1, 1);
    const counts = vi.mocked(gl.drawArraysInstanced).mock.calls.map(([, , , count]) => count);
    expect(counts).toEqual([1, 2, 2]);
  });

  it('keeps each pointer’s state beside its own ends', () => {
    const { renderer, uploads } = setUp();
    const [ends] = uploads();
    const at = [onlyGrown, atRest].map(({ from }) => ends.indexOf(from.x) / (ends.length / 2));
    renderer.grow([{ index: 0, opacity: 1 }], true);
    const state = uploads().at(-1)!;
    expect(state[at[0] * 5]).toBe(1);
    expect(state[at[1] * 5]).toBe(0);
  });

  it('keeps the pointers named bright undimmed at rest', () => {
    const { renderer, uploads } = setUp();
    const [ends] = uploads();
    const at = ends.indexOf(atRest.from.x) / 11;
    renderer.grow([{ index: 0, opacity: 1 }], true, [1]);
    expect(uploads().at(-1)![at * 5 + 4]).toBe(1);
    renderer.grow([{ index: 0, opacity: 1 }], true);
    expect(uploads().at(-1)![at * 5 + 4]).toBe(0);
  });

  it('keeps the pointers named bright when let go, while the rest brighten back to them', () => {
    const { renderer, uploads } = setUp();
    const [ends] = uploads();
    const at = ends.indexOf(atRest.from.x) / 11;
    renderer.grow([{ index: 0, opacity: 1 }], true, [1]);
    renderer.grow([], false);
    renderer.draw({ x: 0, y: 0 }, 1, 1);
    expect(uploads().at(-1)![at * 5 + 4]).toBe(1);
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
