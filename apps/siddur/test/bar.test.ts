import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createBar } from '../src/bar.ts';
import { clockAt, play, seek } from '../src/clock.ts';
import { stopsOf } from '../src/hops.ts';
import { serviceOf } from './helpers/serviceFixture.ts';

const file = serviceOf(['Psalms.1.1', 'Psalms.1.2', 'Psalms.1.3'], ['Psalms.1.4', 'Psalms.1.5']);
file.lines[0].places[0] = {
  verses: ['Psalms.1.1'],
  words: ['a', 'b', 'c', 'd'],
  marked: [1, 3],
  cutBefore: true,
  cutAfter: true,
};
const LAST = 4;

describe('the bar', () => {
  let container: HTMLElement;
  let on: Record<'play' | 'pause' | 'seek', ReturnType<typeof vi.fn<(at?: number) => void>>>;
  let bar: ReturnType<typeof createBar>;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.body.appendChild(document.createElement('div'));
    on = { play: vi.fn(), pause: vi.fn(), seek: vi.fn() };
    bar = createBar(container, file, stopsOf(file), on);
    bar.show(clockAt(0));
  });

  const button = () => container.querySelector('button')!;
  const slider = () => container.querySelector('input')!;

  function press(target: EventTarget, key: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
  }

  function point(type: string, clientX: number): void {
    const track = slider().parentElement!;
    track.getBoundingClientRect = () => new DOMRect(100, 0, 200, 40);
    track.dispatchEvent(new PointerEvent(type, { clientX, pointerId: 1, button: 0 }));
  }

  it('plays on a click, and pauses on one while playing', () => {
    button().click();
    expect(on.play).toHaveBeenCalledOnce();
    bar.show(play(clockAt(0), LAST));
    button().click();
    expect(on.pause).toHaveBeenCalledOnce();
  });

  it('plays and pauses on Space, unless a button has the focus', () => {
    expect(press(document.body, ' ').defaultPrevented).toBe(true);
    expect(on.play).toHaveBeenCalledOnce();
    press(slider(), ' ');
    expect(on.play).toHaveBeenCalledTimes(2);
    expect(press(button(), ' ').defaultPrevented).toBe(false);
    expect(on.play).toHaveBeenCalledTimes(2);
  });

  it('seeks to the stop under a drag, and stays inside the service past its ends', () => {
    point('pointermove', 150);
    expect(on.seek).not.toHaveBeenCalled();
    point('pointerdown', 100);
    point('pointermove', 200);
    expect(on.seek).toHaveBeenLastCalledWith(2);
    point('pointermove', 900);
    expect(on.seek).toHaveBeenLastCalledWith(LAST);
    point('pointermove', 0);
    expect(on.seek).toHaveBeenLastCalledWith(0);
    point('pointerup', 0);
    on.seek.mockClear();
    point('pointermove', 200);
    expect(on.seek).not.toHaveBeenCalled();
  });

  it('seeks from the keyboard', () => {
    slider().value = '3';
    slider().dispatchEvent(new Event('input'));
    expect(on.seek).toHaveBeenCalledWith(3);
  });

  it('keeps the thumb where a seek is heading, and says that stop', () => {
    bar.show(clockAt(3));
    const there = slider().getAttribute('aria-valuetext');
    bar.show(seek(clockAt(0), 3));
    expect(slider().valueAsNumber).toBe(3);
    expect(there).toBeTruthy();
    expect(slider().getAttribute('aria-valuetext')).toBe(there);
  });

  it('marks the words a place takes from its verses', () => {
    const marked = [...container.querySelectorAll('b')].map((word) => word.textContent);
    expect(marked).toEqual(['b', 'd']);
    bar.show(clockAt(1));
    expect(container.querySelector('b')).toBeNull();
  });
});
