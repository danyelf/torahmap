import { describe, expect, it, vi } from 'vitest';
import { createPointerRenderer, type Pointer } from '../src/pointers.ts';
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
    const at = [onlyGrown, atRest].map(({ from }) => ends.indexOf(from.x) / 11);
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
});
