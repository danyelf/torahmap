import { describe, expect, it } from 'vitest';
import { worldToScreen, type Camera } from '@torahmap/engine';
import { approach, cameraFor, placesAhead } from '../src/follow.ts';
import { stopsOf } from '@torahmap/liturgy/animated/service.ts';
import { LEAST_BOW } from '../src/spline.ts';
import { serviceOf } from './helpers/serviceFixture.ts';

const view = { width: 1000, height: 600 };
const bottom = 100;
const range = { min: 0.1, max: 10, start: 1 };
const from: Camera = { x: 0, y: 0, zoom: 1 };
const verse = (x: number, y: number) => ({ x, y, size: 1 });

/** Whether every point is inside the view above the bottom under `camera`. */
function shows(camera: Camera, points: { x: number; y: number }[]): boolean {
  return points.every((p) => {
    const s = worldToScreen(p, camera, view);
    return s.x >= 0 && s.x <= view.width && s.y >= 0 && s.y <= view.height - bottom;
  });
}

describe('cameraFor', () => {
  it('stays where the places are already on screen', () => {
    expect(cameraFor(from, view, bottom, [verse(0, 0), verse(-300, 100)], range)).toBeNull();
  });

  it('widens to show a place off screen and all it showed before, never closer', () => {
    const place = verse(900, -50);
    const aim = cameraFor(from, view, bottom, [verse(0, 0), place], range)!;
    expect(aim.zoom).toBeLessThan(from.zoom);
    const before = [
      { x: -500, y: -300 },
      { x: 500, y: 200 },
    ];
    expect(shows(aim, [...before, place, { x: 901, y: -49 }])).toBe(true);
  });

  it('counts a place under the bar as off screen', () => {
    expect(cameraFor(from, view, bottom, [verse(0, 250)], range)).not.toBeNull();
  });

  it('leaves room around a place for the loops and the large current verse', () => {
    const nearEdge = [verse(view.width / 2 - LEAST_BOW + 1, 0)];
    const aim = cameraFor(from, view, bottom, nearEdge, range)!;
    expect(shows(aim, [{ x: nearEdge[0].x + 1 + LEAST_BOW, y: 0 }])).toBe(true);
  });

  it('is content with its own answer', () => {
    const aim = cameraFor(from, view, bottom, [verse(900, -50), verse(-40, 700)], range)!;
    expect(cameraFor(aim, view, bottom, [verse(900, -50), verse(-40, 700)], range)).toBeNull();
  });

  it('goes no further out than the range allows', () => {
    const aim = cameraFor(from, view, bottom, [verse(100_000, 0)], range)!;
    expect(aim.zoom).toBe(range.min);
  });
});

describe('approach', () => {
  it('gets nearer an aim that moves on every frame', () => {
    let camera = from;
    for (let k = 1; k <= 30; k++) {
      const aim = { x: 40 * k, y: -10 * k, zoom: 1 / (1 + 0.1 * k) };
      const next = approach(camera, aim, view, 16);
      expect(Math.abs(next.x - aim.x)).toBeLessThan(Math.abs(camera.x - aim.x));
      expect(Math.abs(Math.log(next.zoom / aim.zoom))).toBeLessThan(
        Math.abs(Math.log(camera.zoom / aim.zoom)),
      );
      camera = next;
    }
  });

  it('arrives at a fixed aim exactly', () => {
    const aim = { x: 800, y: 300, zoom: 0.3 };
    let camera = from;
    for (let frame = 0; frame < 200 && camera !== aim; frame++)
      camera = approach(camera, aim, view, 16);
    expect(camera).toBe(aim);
  });

  it('does not move in no time', () => {
    expect(approach(from, { x: 800, y: 0, zoom: 1 }, view, 0)).toEqual(from);
  });
});

describe('placesAhead', () => {
  const stops = stopsOf(serviceOf(['A', 'B'], ['C', 'D', 'E'], ['F']));

  it('at a stop: its line and the next stop', () => {
    expect(placesAhead(stops, 1).sort()).toEqual(['A', 'B', 'C']);
  });

  it('on the way to a stop: where the hop starts, the line it reaches and the stop after', () => {
    expect(placesAhead(stops, 1.5).sort()).toEqual(['B', 'C', 'D', 'E']);
    expect(placesAhead(stops, 4.5).sort()).toEqual(['E', 'F']);
  });

  it('at the last stop: its line', () => {
    expect(placesAhead(stops, 5)).toEqual(['F']);
  });
});
