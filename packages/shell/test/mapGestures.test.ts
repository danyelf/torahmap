// The reader's hands on the map, turned into intents. The map is a grid of
// 10-pixel squares, each named by its column and row; the cursor points only
// while something is pinned.
import type { MapItem } from '@torahmap/engine';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  arrowStep,
  hasMainModifier,
  createMapGestures,
  escapeDoes,
  tapDoes,
  type MapGestures,
} from '../src/mapGestures.ts';
import { DRAG_PX } from '../src/frame.ts';
import { ZOOM_IN_FACTOR, ZOOM_OUT_FACTOR } from '../src/constants.ts';

type Square = MapItem & { id: string };

const CELL = 10;
const squareAt = (x: number, y: number): Square | null =>
  x < 0 || y < 0 ? null : ({ id: `${Math.floor(x / CELL)},${Math.floor(y / CELL)}` } as Square);

let canvas: HTMLCanvasElement;
let zoomIn: HTMLButtonElement;
let zoomOut: HTMLButtonElement;
let heard: string[];
let pinned: Square | null;
let hitsExist: boolean;
let searchExists = true;
let gestures: MapGestures<Square>;

const id = (square: Square | null): string => square?.id ?? 'none';

function pointer(type: string, x: number, y: number, init: PointerEventInit = {}): void {
  canvas.dispatchEvent(
    new PointerEvent(type, {
      clientX: x,
      clientY: y,
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      ...init,
    }),
  );
}

function touch(type: string, touches: { id: number; x: number; y: number }[]): void {
  const changedTouches = touches.map((t) => ({ identifier: t.id, clientX: t.x, clientY: t.y }));
  canvas.dispatchEvent(new TouchEvent(type, { changedTouches } as unknown as TouchEventInit));
}

beforeEach(() => {
  vi.useFakeTimers();
  canvas = document.createElement('canvas');
  Object.defineProperty(canvas, 'clientWidth', { value: 200 });
  Object.defineProperty(canvas, 'clientHeight', { value: 100 });
  canvas.setPointerCapture = () => {};
  zoomIn = document.createElement('button');
  zoomOut = document.createElement('button');
  document.body.append(canvas, zoomIn, zoomOut);
  // Each test's gestures write to their own list: the key listeners of earlier ones are still on the window.
  const log: string[] = [];
  heard = log;
  pinned = null;
  hitsExist = true;
  searchExists = true;
  gestures = createMapGestures<Square>({
    mac: false,
    canvas,
    zoomIn,
    zoomOut,
    onMap: (e) => ({ x: e.clientX, y: e.clientY }),
    squareUnder: (p) => squareAt(p.x, p.y),
    clickable: (square) => pinned !== null && square !== null,
    direction: 'rtl',
    intents: {
      grab: () => log.push('grab'),
      pan: (dx, dy) => log.push(`pan ${dx} ${dy}`),
      zoom: (factor, at) => log.push(`zoom ${factor.toFixed(2)} at ${at.x},${at.y}`),
      moveEnded: () => log.push('moveEnded'),
      hover: (square) => log.push(`hover ${id(square)}`),
      leave: () => log.push('leave'),
      tap: (square) => log.push(`tap ${id(square)}`),
      step: (by) => log.push(`step ${by}`),
      escape: (inField) => log.push(inField ? 'escape from a field' : 'escape'),
      find: () => (log.push('find'), searchExists),
      stepHit: (by) => (log.push(`hit ${by}`), hitsExist),
      goTo: () => (log.push('goTo'), true),
    },
  });
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('a tap', () => {
  it('is a press and release in place, on the square under it', () => {
    pointer('pointerdown', 15, 25);
    pointer('pointerup', 16, 25);
    expect(heard).toEqual(['grab', 'moveEnded', 'tap 1,2']);
  });

  it('on empty map is a tap on nothing', () => {
    pointer('pointerdown', -5, 5);
    pointer('pointerup', -5, 5);
    expect(heard).toContain('tap none');
  });

  it('is not a press that moves as far as a drag', () => {
    pointer('pointerdown', 15, 25);
    pointer('pointerup', 15 + DRAG_PX, 25);
    expect(heard.some((h) => h.startsWith('tap'))).toBe(false);
  });

  it('is not a press held too long', () => {
    pointer('pointerdown', 15, 25);
    vi.advanceTimersByTime(400);
    pointer('pointerup', 15, 25);
    expect(heard.some((h) => h.startsWith('tap'))).toBe(false);
  });

  it('is not a right-click, though that still grabs the map', () => {
    pointer('pointerdown', 15, 25, { button: 2 });
    pointer('pointermove', 40, 25, { button: 2 });
    pointer('pointerup', 15, 25, { button: 2 });
    expect(heard).toEqual(['grab', 'hover 4,2']);
  });

  it('is not a press the browser canceled', () => {
    pointer('pointerdown', 15, 25);
    pointer('pointercancel', 15, 25);
    pointer('pointerup', 15, 25);
    expect(heard).toEqual(['grab', 'moveEnded']);
  });
});

describe('a drag', () => {
  it('pans by the pixels moved, and ends when released', () => {
    pointer('pointerdown', 50, 50);
    pointer('pointermove', 60, 45);
    pointer('pointermove', 60, 45);
    pointer('pointermove', 70, 45);
    pointer('pointerup', 70, 45);
    expect(heard).toEqual(['grab', 'pan 10 -5', 'pan 10 0', 'moveEnded']);
  });

  it('stops panning when the browser cancels it', () => {
    pointer('pointerdown', 50, 50);
    pointer('pointercancel', 50, 50);
    pointer('pointermove', 60, 50, { pointerType: 'touch' });
    expect(heard).toEqual(['grab', 'moveEnded']);
  });

  it('leaves a pointing cursor over a square while something is pinned', () => {
    pinned = squareAt(0, 0);
    pointer('pointerdown', 50, 50);
    expect(canvas.style.cursor).toBe('grabbing');
    pointer('pointerup', 80, 50);
    expect(canvas.style.cursor).toBe('pointer');
  });

  it('leaves the arrow over empty map', () => {
    pinned = squareAt(0, 0);
    pointer('pointerdown', 50, 50);
    pointer('pointerup', -5, 50);
    expect(canvas.style.cursor).toBe('default');
  });

  it('leaves the arrow when the browser cancels it', () => {
    pointer('pointerdown', 50, 50);
    pointer('pointercancel', 50, 50);
    expect(canvas.style.cursor).toBe('default');
  });

  it('is over once the pointer leaves the map', () => {
    pointer('pointerdown', 50, 50);
    canvas.dispatchEvent(new PointerEvent('pointerleave'));
    pointer('pointermove', 60, 50, { pointerType: 'touch' });
    pointer('pointerup', 50, 50);
    expect(heard).toEqual(['grab', 'leave']);
    expect(canvas.style.cursor).toBe('default');
  });
});

describe('a pinch', () => {
  it('zooms by the change in distance around the fingers’ midpoint, without panning', () => {
    touch('touchstart', [
      { id: 1, x: 40, y: 50 },
      { id: 2, x: 60, y: 50 },
    ]);
    pointer('pointerdown', 40, 50, { pointerType: 'touch' });
    touch('touchmove', [{ id: 2, x: 80, y: 50 }]);
    pointer('pointermove', 30, 50, { pointerType: 'touch' });
    expect(heard).toEqual(['grab', 'zoom 2.00 at 60,50']);
  });

  it('has ended when a finger lifts', () => {
    touch('touchstart', [
      { id: 1, x: 40, y: 50 },
      { id: 2, x: 60, y: 50 },
    ]);
    pointer('pointerdown', 40, 50, { pointerType: 'touch' });
    touch('touchmove', [{ id: 2, x: 80, y: 50 }]);
    touch('touchend', [{ id: 1, x: 40, y: 50 }]);
    pointer('pointerup', 40, 50, { pointerType: 'touch' });
    touch('touchend', [{ id: 2, x: 80, y: 50 }]);
    expect(heard.filter((h) => h === 'moveEnded')).toHaveLength(1);
  });

  it('forgets its fingers when the browser cancels the touch', () => {
    touch('touchstart', [
      { id: 1, x: 40, y: 50 },
      { id: 2, x: 60, y: 50 },
    ]);
    touch('touchcancel', []);
    touch('touchstart', [{ id: 3, x: 10, y: 10 }]);
    touch('touchmove', [{ id: 3, x: 20, y: 10 }]);
    expect(heard.some((h) => h.startsWith('zoom'))).toBe(false);
  });
});

describe('zooming', () => {
  it('turns the wheel one step at the cursor, keeping the page from scrolling', () => {
    const wheel = new WheelEvent('wheel', { deltaY: -3, cancelable: true });
    // happy-dom's WheelEvent drops the pointer's position from its init.
    Object.assign(wheel, { clientX: 30, clientY: 40 });
    canvas.dispatchEvent(wheel);
    expect(wheel.defaultPrevented).toBe(true);
    expect(heard).toEqual([`zoom ${ZOOM_IN_FACTOR.toFixed(2)} at 30,40`, 'moveEnded']);
  });

  it('zooms from the buttons around the middle of the map', () => {
    zoomIn.click();
    zoomOut.click();
    expect(heard).toEqual([
      `zoom ${ZOOM_IN_FACTOR.toFixed(2)} at 100,50`,
      'moveEnded',
      `zoom ${ZOOM_OUT_FACTOR.toFixed(2)} at 100,50`,
      'moveEnded',
    ]);
  });
});

describe('the mouse over the map', () => {
  it('says which square it is over each time it moves', () => {
    pointer('pointermove', 1, 1);
    pointer('pointermove', 2, 2);
    pointer('pointermove', 12, 2);
    pointer('pointermove', -1, 2);
    expect(heard).toEqual(['hover 0,0', 'hover 0,0', 'hover 1,0', 'hover none']);
  });

  it('hovers nothing with a finger', () => {
    pointer('pointermove', 1, 1, { pointerType: 'touch' });
    expect(heard).toEqual([]);
  });

  it('says it left, and is over nothing afterwards', () => {
    pointer('pointermove', 1, 1);
    expect(id(gestures.squareUnderMouse())).toBe('0,0');
    canvas.dispatchEvent(new PointerEvent('pointerleave'));
    expect(heard).toEqual(['hover 0,0', 'leave']);
    expect(gestures.squareUnderMouse()).toBeNull();
  });
});

describe('the keys', () => {
  const key = (k: string, target: EventTarget = document.body): void => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
  };

  it('leave the browser an arrow with a modifier, such as its Back', () => {
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey'])
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', [modifier]: true }));
    expect(heard).toEqual([]);
  });

  it('step and escape', () => {
    key('ArrowLeft');
    key('ArrowRight');
    key('Escape');
    expect(heard).toEqual(['step 1', 'step -1', 'escape']);
  });

  describe('with the main modifier', () => {
    const press = (init: KeyboardEventInit, target: EventTarget = document.body): boolean =>
      target.dispatchEvent(
        new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }),
      );

    it("F, G and K are the map's, and kept from the browser", () => {
      expect(press({ key: 'f', ctrlKey: true })).toBe(false);
      expect(press({ key: 'g', ctrlKey: true })).toBe(false);
      expect(press({ key: 'G', shiftKey: true, ctrlKey: true })).toBe(false);
      expect(press({ key: 'k', ctrlKey: true })).toBe(false);
      expect(heard).toEqual(['find', 'hit 1', 'hit -1', 'goTo']);
    });

    it('leave the browser the keys with Alt, Command or no modifier', () => {
      for (const init of [{ metaKey: true }, { altKey: true, ctrlKey: true }, {}]) {
        for (const key of ['f', 'g', 'k']) expect(press({ key, ...init })).toBe(true);
      }
      expect(heard).toEqual([]);
    });

    it('leave Shift with F and K to the browser', () => {
      expect(press({ key: 'F', shiftKey: true, ctrlKey: true })).toBe(true);
      expect(press({ key: 'K', shiftKey: true, ctrlKey: true })).toBe(true);
      expect(heard).toEqual([]);
    });

    it('read the letter from its place on a Hebrew keyboard', () => {
      expect(press({ key: 'כ', code: 'KeyF', ctrlKey: true })).toBe(false);
      expect(heard).toEqual(['find']);
    });

    it('leave find-next to the browser when there is no hit to go to', () => {
      hitsExist = false;
      expect(press({ key: 'g', ctrlKey: true })).toBe(true);
    });

    it('leave find to the browser on a map with no search', () => {
      searchExists = false;
      expect(press({ key: 'f', ctrlKey: true })).toBe(true);
    });

    it('work from a field too', () => {
      document.body.insertAdjacentHTML('beforeend', '<input>');
      press({ key: 'k', ctrlKey: true }, document.body.lastElementChild!);
      expect(heard).toEqual(['goTo']);
    });
  });

  it.each(['<input>', '<textarea></textarea>', '<select></select>', '<div contenteditable></div>'])(
    'leave the arrows to %s, and say Escape came from a field',
    (html) => {
      document.body.insertAdjacentHTML('beforeend', html);
      const field = document.body.lastElementChild!;
      key('ArrowLeft', field);
      key('Escape', field);
      expect(heard).toEqual(['escape from a field']);
    },
  );

  it("are the map's in text that cannot be edited", () => {
    document.body.insertAdjacentHTML('beforeend', '<div contenteditable="false"></div>');
    key('ArrowLeft', document.body.lastElementChild!);
    expect(heard).toEqual(['step 1']);
  });
});

describe('the main modifier', () => {
  it('is Command on a Mac and Control elsewhere, and never both', () => {
    const key = (init: KeyboardEventInit) => new KeyboardEvent('keydown', init);
    expect(hasMainModifier(key({ metaKey: true }), true)).toBe(true);
    expect(hasMainModifier(key({ ctrlKey: true }), true)).toBe(false);
    expect(hasMainModifier(key({ ctrlKey: true }), false)).toBe(true);
    expect(hasMainModifier(key({ metaKey: true }), false)).toBe(false);
    expect(hasMainModifier(key({ metaKey: true, ctrlKey: true }), true)).toBe(false);
    expect(hasMainModifier(key({ metaKey: true, altKey: true }), true)).toBe(false);
  });
});

describe('the arrow keys', () => {
  it('step opposite ways in a right-to-left text and a left-to-right one', () => {
    for (const key of ['ArrowLeft', 'ArrowRight']) {
      expect(arrowStep(key, 'rtl')).toBe(-arrowStep(key, 'ltr')!);
    }
  });

  it('step forward the way the text reads', () => {
    expect(arrowStep('ArrowLeft', 'rtl')).toBe(1);
    expect(arrowStep('ArrowRight', 'ltr')).toBe(1);
  });

  it('leave Up and Down alone', () => {
    expect(arrowStep('ArrowUp', 'rtl')).toBeNull();
    expect(arrowStep('ArrowDown', 'ltr')).toBeNull();
  });
});

describe('Escape', () => {
  it('closes the menu first', () => {
    expect(escapeDoes({ menu: true, pinned: true, inField: false })).toBe('menu');
  });

  it('then unpins the square', () => {
    expect(escapeDoes({ menu: false, pinned: true, inField: false })).toBe('unpin');
  });

  it('stops comparing before it unpins', () => {
    expect(escapeDoes({ menu: false, pinned: true, inField: false, comparing: true })).toBe(
      'release',
    );
  });

  it('never unpins from a field', () => {
    expect(escapeDoes({ menu: false, pinned: true, inField: true })).toBe('close');
  });

  it('closes the panel or story when nothing is pinned', () => {
    expect(escapeDoes({ menu: false, pinned: false, inField: false })).toBe('close');
  });
});

describe('what a tap does', () => {
  const a = squareAt(0, 0);
  const b = squareAt(10, 0);

  it('pins a square', () => {
    expect(tapDoes(a, null)).toBe('pin');
    expect(tapDoes(b, a)).toBe('pin');
  });

  it('unpins the pinned square, or on empty map', () => {
    expect(tapDoes(squareAt(0, 0), a)).toBe('unpin');
    expect(tapDoes(null, a)).toBe('unpin');
  });

  it('does nothing on empty map with nothing pinned', () => {
    expect(tapDoes(null, null)).toBeNull();
  });

  it('holds a square the pinned one compares with, and pins it on the second tap', () => {
    expect(tapDoes(b, a, null, true)).toBe('hold');
    expect(tapDoes(b, a, b, true)).toBe('pin');
  });

  it('lets go of the held square on empty map, keeping the pin', () => {
    expect(tapDoes(null, a, b)).toBe('release');
  });
});
