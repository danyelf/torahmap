import { describe, expect, it } from 'vitest';
import { HOP_MS, clockAt, isMoving, pause, play, seek, tick, type Clock } from '../src/clock.ts';

const LAST = 390;
const FRAME = 16;

/** Ticks until the clock rests or `limitMs` passes; returns the clock, the time taken and each frame's step. */
function run(start: Clock, limitMs: number, last = LAST) {
  let clock = start;
  let elapsed = 0;
  const steps: number[] = [];
  while (isMoving(clock) && elapsed < limitMs) {
    const next = tick(clock, FRAME, last);
    steps.push(Math.abs(next.position - clock.position));
    clock = next;
    elapsed += FRAME;
  }
  return { clock, elapsed, steps };
}

describe('clock', () => {
  it('starts at rest', () => {
    expect(isMoving(clockAt(5))).toBe(false);
    expect(tick(clockAt(5), 1000, LAST).position).toBe(5);
  });

  it('plays one stop per hop', () => {
    let clock = play(clockAt(10), LAST);
    for (let ms = 0; ms < HOP_MS; ms += FRAME) clock = tick(clock, FRAME, LAST);
    expect(clock.position).toBeCloseTo(11);
    expect(clock.playing).toBe(true);
  });

  it('changes nothing for no time', () => {
    const clock = seek(clockAt(3), 50);
    expect(tick(clock, 0, LAST)).toEqual(clock);
  });

  it('stops exactly at the last stop, even after a long frame', () => {
    const clock = tick(play(clockAt(LAST - 1), LAST), 100000, LAST);
    expect(clock.position).toBe(LAST);
    expect(isMoving(clock)).toBe(false);
  });

  it('starts from 0 when played at the last stop', () => {
    const clock = play(clockAt(LAST), LAST);
    expect(clock.position).toBe(0);
    expect(clock.playing).toBe(true);
  });

  it.each([
    [0, 390],
    [390, 0],
  ])('seeks %i to %i exactly, within 1.6 s', (from, to) => {
    const { clock, elapsed } = run(seek(clockAt(from), to), 5000);
    expect(clock.position).toBe(to);
    expect(isMoving(clock)).toBe(false);
    expect(elapsed).toBeLessThanOrEqual(1600);
  });

  it('slows to under a stop a frame near the target', () => {
    const { steps } = run(seek(clockAt(0), LAST), 5000);
    expect(steps.slice(-10).every((step) => step < 1)).toBe(true);
    expect(Math.max(...steps)).toBeGreaterThan(1);
  });

  it('carries on from where it is when seeking again, in either direction', () => {
    let clock = seek(clockAt(0), 300);
    for (let i = 0; i < 20; i++) clock = tick(clock, FRAME, LAST);
    const before = clock.position;
    for (const target of [100, 350, 0]) {
      clock = seek(clock, target);
      expect(clock.position).toBe(before);
    }
    const next = tick(clock, FRAME, LAST);
    expect(Math.abs(next.position - before)).toBeLessThan(5);
  });

  it('rounds the target to a whole stop', () => {
    expect(seek(clockAt(0), 12.6).target).toBe(13);
  });

  it('never passes its target, however long the frame', () => {
    for (const ms of [1, 500, 5000, 1e7]) {
      expect(tick(seek(clockAt(10), 20), ms, LAST).position).toBeLessThanOrEqual(20);
      expect(tick(seek(clockAt(20), 10), ms, LAST).position).toBeGreaterThanOrEqual(10);
    }
    expect(tick(seek(clockAt(10), 20), 1e7, LAST).position).toBe(20);
  });

  it('seeking stops playing', () => {
    expect(seek(play(clockAt(0), LAST), 50).playing).toBe(false);
  });

  it('pause mid-hop finishes that hop', () => {
    let clock = play(clockAt(10), LAST);
    for (let i = 0; i < 20; i++) clock = tick(clock, FRAME, LAST);
    const paused = pause(clock);
    expect(paused.playing).toBe(false);
    expect(paused.position).toBe(clock.position);
    const { clock: end } = run(paused, 2000);
    expect(end.position).toBe(11);
    expect(isMoving(end)).toBe(false);
  });

  it('pause while seeking back finishes backwards', () => {
    let clock = seek(clockAt(100), 0);
    for (let i = 0; i < 3; i++) clock = tick(clock, FRAME, LAST);
    expect(clock.position % 1).not.toBe(0);
    const { clock: end } = run(pause(clock), 2000);
    expect(end.position).toBe(Math.floor(clock.position));
  });

  it('pause on a stop, or at rest, changes nothing', () => {
    const playing = play(clockAt(7), LAST);
    expect(pause(playing).position).toBe(7);
    expect(isMoving(pause(playing))).toBe(false);
    expect(pause(clockAt(7))).toEqual(clockAt(7));
  });
});
