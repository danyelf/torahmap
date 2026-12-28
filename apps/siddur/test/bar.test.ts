import type { Camera } from '@torahmap/engine';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createBar } from '../src/bar.ts';
import { clockAt, seek } from '../src/clock.ts';
import { stopsOf } from '@torahmap/liturgy/animated/service.ts';
import { serviceOf } from './helpers/serviceFixture.ts';

const file = serviceOf(['Psalms.1.1', 'Psalms.1.2', 'Psalms.1.3'], ['Psalms.1.4', 'Psalms.1.5']);
file.text[0].words = Array.from({ length: 40 }, (_, i) => `w${i}`);
file.lines[0].places[0] = { verses: ['Psalms.1.1'], at: 10, marked: [10, 12, 39] };
file.text[1].words = ['e', 'f'];
const LAST = 4;

describe('the bar', () => {
  let container: HTMLElement;
  let on: Record<'toggle' | 'seek' | 'hold', ReturnType<typeof vi.fn<(at?: number) => void>>>;
  let bar: ReturnType<typeof createBar>;
  let camera: Camera;

  beforeEach(() => {
    document.body.innerHTML = '';
    container = document.body.appendChild(document.createElement('div'));
    on = { toggle: vi.fn(), seek: vi.fn(), hold: vi.fn() };
    camera = { x: 10, y: 20, zoom: 0.5 };
    bar = createBar(container, file, stopsOf(file), on, () => camera);
    bar.show(clockAt(0));
  });

  const button = () => container.querySelector('button')!;
  const slider = () => container.querySelector('input')!;

  function press(target: EventTarget, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  }

  function point(type: string, clientX: number): void {
    const track = slider().parentElement!;
    track.getBoundingClientRect = () => new DOMRect(100, 0, 200, 40);
    track.dispatchEvent(new PointerEvent(type, { clientX, pointerId: 1, button: 0 }));
  }

  it('plays or pauses on a click', () => {
    button().click();
    expect(on.toggle).toHaveBeenCalledOnce();
  });

  it('plays and pauses on Space, unless a button has the focus', () => {
    expect(press(document.body, ' ').defaultPrevented).toBe(true);
    expect(on.toggle).toHaveBeenCalledOnce();
    press(slider(), ' ');
    expect(on.toggle).toHaveBeenCalledTimes(2);
    expect(press(button(), ' ').defaultPrevented).toBe(false);
    expect(on.toggle).toHaveBeenCalledTimes(2);
  });

  it('steps on the arrow keys from anywhere, → on through the service and ← back', () => {
    bar.show(clockAt(2));
    press(document.body, 'ArrowRight');
    expect(on.seek).toHaveBeenLastCalledWith(3);
    // Before the next frame, as a held key may.
    press(button(), 'ArrowRight');
    expect(on.seek).toHaveBeenLastCalledWith(4);
    press(document.body, 'ArrowLeft');
    expect(on.seek).toHaveBeenLastCalledWith(3);
  });

  it('steps from where a seek is heading, and nowhere past the ends', () => {
    bar.show(seek(clockAt(0), 2));
    press(document.body, 'ArrowRight');
    expect(on.seek).toHaveBeenLastCalledWith(3);
    on.seek.mockClear();
    for (const [stop, key] of [
      [0, 'ArrowLeft'],
      [LAST, 'ArrowRight'],
    ] as const) {
      bar.show(clockAt(stop));
      press(document.body, key);
    }
    expect(on.seek).not.toHaveBeenCalled();
  });

  it('leaves the arrow keys to the slider, to a field, and to the browser’s shortcuts', () => {
    bar.show(clockAt(2));
    const field = document.body.appendChild(document.createElement('input'));
    const left = [
      press(slider(), 'ArrowRight'),
      press(field, 'ArrowRight'),
      ...(['altKey', 'metaKey', 'ctrlKey'] as const).map((modifier) =>
        press(document.body, 'ArrowLeft', { [modifier]: true }),
      ),
    ];
    expect(left.some((e) => e.defaultPrevented)).toBe(false);
    expect(on.seek).not.toHaveBeenCalled();
  });

  it('cycles the speed on each click, and names the button with it', () => {
    const button = container.querySelector<HTMLButtonElement>('.player-speed')!;
    const speeds = [bar.speed];
    const names = new Set([button.getAttribute('aria-label')]);
    for (let i = 0; i < 4; i++) {
      button.click();
      speeds.push(bar.speed);
      names.add(button.getAttribute('aria-label'));
    }
    expect(speeds).toEqual([1, 2, 4, 0.5, 1]);
    expect(names.size).toBe(4);
    expect(on.toggle).not.toHaveBeenCalled();
  });

  it('leaves the focus where it was when the speed button is pressed', () => {
    const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    container.querySelector('.player-speed')!.dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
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

  const link = () => container.querySelector('a')!;

  it('links the verse it names to that verse on the Tanakh map, with its Liturgy overlay', () => {
    const { verses } = file.lines[0].places[0];
    for (const [stop, verse] of [
      [0, verses[0]],
      [3, 'Psalms.1.4'],
    ] as const) {
      bar.show(clockAt(stop));
      const url = new URL(link().getAttribute('href')!, 'https://preview.example.dev/siddur/');
      expect(url.pathname).toBe('/');
      expect(url.searchParams.get('verse')).toBe(verse);
      expect(url.searchParams.get('overlay')).toBe('liturgy');
      expect(link().textContent).toContain(verse.replace('.', ' ').replace('.', ':'));
    }
  });

  it('links to the map where this one stands when it is pressed', () => {
    camera = { x: 300.5, y: -40, zoom: 0.2345 };
    link().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    const { searchParams } = new URL(link().getAttribute('href')!, 'https://preview.example.dev/');
    expect(['x', 'y', 'zoom'].map((key) => Number(searchParams.get(key)))).toEqual([
      300.5, -40, 0.2345,
    ]);
  });

  it('holds the service at the verse named, from the press and from the keyboard', () => {
    bar.show({ ...clockAt(2.7), playing: true, target: 2.7 });
    link().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(on.hold).toHaveBeenLastCalledWith(2);
    bar.show(clockAt(3));
    // Else the test's window follows the link.
    container.addEventListener('click', (e) => e.preventDefault());
    link().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(on.hold).toHaveBeenLastCalledWith(3);
  });

  describe('the link to the liturgy map', () => {
    const sentence = () => container.querySelectorAll<HTMLAnchorElement>('a')[1];
    const find = (verse: string) => (verse === 'Psalms.1.1' ? null : `/liturgy/?at=${verse}`);

    it('stands only by a verse that has a sentence there, once they are known', () => {
      bar.show(clockAt(1));
      expect(sentence().hidden).toBe(true);
      bar.linkSentences(find);
      expect(sentence().hidden).toBe(false);
      expect(sentence().getAttribute('href')).toBe('/liturgy/?at=Psalms.1.2');
      bar.show(clockAt(0));
      expect(sentence().hidden).toBe(true);
      bar.show(clockAt(3));
      expect(sentence().getAttribute('href')).toBe('/liturgy/?at=Psalms.1.4');
    });

    it('holds the service at the verse named', () => {
      bar.linkSentences(find);
      bar.show({ ...clockAt(2.7), playing: true, target: 2.7 });
      sentence().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      expect(on.hold).toHaveBeenLastCalledWith(2);
    });
  });

  it('plays on Space when the link has the focus', () => {
    press(link(), ' ');
    expect(on.toggle).toHaveBeenCalledOnce();
  });

  it('marks the words a place takes from its verses', () => {
    const marked = [...container.querySelectorAll('b')].map((word) => word.textContent);
    expect(marked).toEqual(['w10', 'w12']);
    bar.show(clockAt(3));
    expect(container.querySelector('b')).toBeNull();
    const words = container.querySelector('[lang=he]')!.textContent;
    expect(words.trim().split(/\s+/)).toEqual(['e', 'f']);
  });
});
