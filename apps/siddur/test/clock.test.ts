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

  it.each([0.5, 1, 2, 4])('plays one stop per HOP_MS / %d at that speed', (speed) => {
    let clock = play(clockAt(10), LAST);
    for (let i = 0; i < 10; i++) clock = tick(clock, HOP_MS / speed / 10, LAST, speed);
    expect(clock.position).toBeCloseTo(11);
    expect(clock.playing).toBe(true);
  });

  it('goes on from where it is when the speed changes mid-hop', () => {
    const mid = tick(play(clockAt(10), LAST), 300, LAST, 1);
    const next = tick(mid, FRAME, LAST, 4);
    expect(next.position - mid.position).toBeCloseTo((4 * FRAME) / HOP_MS);
  });

  it.each([0.5, 1, 2, 4])('finishes a paused hop at the pace it plays at %d', (speed) => {
    const hop = HOP_MS / speed;
    let clock = pause(tick(play(clockAt(10), LAST), hop / 4, LAST, speed));
    clock = tick(clock, hop / 2, LAST, speed);
    expect(clock.position).toBeCloseTo(10.75);
    clock = tick(clock, hop / 4, LAST, speed);
    expect(clock).toEqual(clockAt(11));
  });

  it('a seek during a pause’s hop to where that hop is heading goes on at the hop’s pace', () => {
    const hop = HOP_MS / 4;
    const paused = pause(tick(play(clockAt(10), LAST), hop / 4, LAST, 4));
    let [alone, sought] = [paused, seek(paused, 11)];
    for (let i = 0; i < 6; i++) {
      [alone, sought] = [tick(alone, FRAME, LAST, 4), tick(sought, FRAME, LAST, 4)];
      expect(sought.position).toBeGreaterThanOrEqual(alone.position);
    }
    expect(sought).toEqual(alone);
  });

  it.each([0.5, 4])('seeks along the same path at %d as at 1', (speed) => {
    const path = (at: number) => {
      let clock = seek(clockAt(20), 200);
      const positions = [];
      for (let i = 0; i < 100; i++) positions.push((clock = tick(clock, FRAME, LAST, at)).position);
      return positions;
    };
    expect(path(speed)).toEqual(path(1));
  });

  it('play during a seek at 4 arrives at the seek’s pace, then plays at 4', () => {
    const sought = tick(seek(clockAt(0), 100), 200, LAST);
    let alone = sought;
    let clock = play(sought, LAST);
    for (;;) {
      [alone, clock] = [tick(alone, FRAME, LAST, 4), tick(clock, FRAME, LAST, 4)];
      if (alone.position === alone.target) break;
      expect(clock.position).toBe(alone.position);
    }
    // The frame it arrives in, it plays on for what is left of the frame.
    const from = clock.position;
    for (let i = 0; i < 10; i++) clock = tick(clock, HOP_MS / 4 / 10, LAST, 4);
    expect(clock.position).toBeCloseTo(from + 1);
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
  it('a drag that repeats its target each frame still arrives in time', () => {
    let clock = clockAt(0);
    let elapsed = 0;
    while (isMoving(clock) || elapsed === 0) {
      clock = tick(seek(clock, LAST), FRAME, LAST);
      elapsed += FRAME;
      if (elapsed > 5000) break;
    }
    expect(clock.position).toBe(LAST);
    expect(elapsed).toBeLessThanOrEqual(1600);
  });

  it('a target that creeps one stop a frame arrives in time once it holds', () => {
    let clock = clockAt(0);
    for (let i = 1; i <= 20; i++) clock = tick(seek(clock, 200 + i), FRAME, LAST);
    const { clock: end, elapsed } = run(seek(clock, 220), 5000);
    expect(end.position).toBe(220);
    expect(elapsed).toBeLessThanOrEqual(1600);
  });

  it('a short seek after arriving is no faster than from a fresh clock', () => {
    const arrived = run(seek(clockAt(0), LAST), 5000).clock;
    const back = seek(arrived, LAST - 1);
    expect(back.rate).toBe(seek(clockAt(LAST), LAST - 1).rate);
  });

  it('pause after a full 800 ms of play settles on the next stop', () => {
    let clock = play(clockAt(10), LAST);
    for (let ms = 0; ms < HOP_MS; ms += 20) clock = tick(clock, 20, LAST);
    const { clock: end } = run(pause(clock), 2000);
    expect(end.position).toBe(11);
  });

  it('play after a mid-hop pause carries on from the same position', () => {
    const mid = tick(play(clockAt(10), LAST), 300, LAST);
    const resumed = play(pause(mid), LAST);
    expect(resumed.position).toBe(mid.position);
    expect(resumed.playing).toBe(true);
  });

  it('goes on from a mid-hop pause at the same pace, through the stop', () => {
    let clock = play(pause(tick(play(clockAt(10), LAST), 300, LAST)), LAST);
    for (let ms = 300; ms < 2 * HOP_MS; ms += 20) clock = tick(clock, 20, LAST);
    expect(clock.position).toBeCloseTo(12);
    expect(clock.playing).toBe(true);
  });

  it.each([
    [0, 300],
    [300, 100],
  ])('play during a seek from %i to %i arrives there first, then goes on', (from, to) => {
    let clock = play(tick(seek(clockAt(from), to), 200, LAST), LAST);
    const ahead = to > from;
    while (clock.position !== clock.target) {
      expect(ahead ? clock.position < to : clock.position > to).toBe(true);
      expect(clock.target).toBe(to);
      clock = tick(clock, FRAME, LAST);
    }
    expect(clock.position).toBeGreaterThanOrEqual(to);
    expect(clock.position).toBeLessThan(to + 1);
    for (let ms = 0; ms < HOP_MS; ms += FRAME) clock = tick(clock, FRAME, LAST);
    expect(clock.playing).toBe(true);
    expect(clock.position).toBeGreaterThan(to);
    expect(clock.target).toBe(clock.position);
  });

  it('play during a seek arrives as soon as the seek alone would', () => {
    const mid = tick(seek(clockAt(0), 300), 200, LAST);
    const { elapsed } = run(mid, 5000);
    let clock = play(mid, LAST);
    for (let ms = 0; ms < elapsed; ms += FRAME) clock = tick(clock, FRAME, LAST);
    expect(clock.position).toBeGreaterThanOrEqual(300);
  });

  it('play then pause during a seek stops at the next stop on its way', () => {
    for (const [from, to] of [
      [0, 300],
      [300, 0],
    ]) {
      const mid = tick(play(tick(seek(clockAt(from), to), 203, LAST), LAST), FRAME, LAST);
      expect(mid.position % 1).not.toBe(0);
      const { clock: end } = run(pause(mid), 2000);
      const next = to > from ? Math.ceil(mid.position) : Math.floor(mid.position);
      expect(end).toMatchObject({ position: next, playing: false });
    }
  });

  it('play during a seek to the last stop starts from 0', () => {
    const clock = play(tick(seek(clockAt(0), LAST), 200, LAST), LAST);
    expect(clock).toEqual({ ...clockAt(0), playing: true });
  });

  it('play after a pause in the last hop finishes it', () => {
    const paused = pause(tick(play(clockAt(LAST - 1), LAST), HOP_MS / 2, LAST));
    const clock = play(paused, LAST);
    expect(clock.position).toBe(paused.position);
    expect(clock.playing).toBe(true);
  });

  it('play during a seek away from the last stop does not start over', () => {
    const { clock } = run(play(seek(clockAt(LAST), 380), LAST), 1000);
    expect(clock.position).toBeGreaterThanOrEqual(380);
  });

  it('a seek stops playing that is on its way to an earlier one', () => {
    const { clock: end } = run(seek(play(seek(clockAt(0), 300), LAST), 40), 5000);
    expect(end).toMatchObject({ position: 40, playing: false });
  });

  it('pausing twice changes nothing more', () => {
    const mid = tick(play(clockAt(10), LAST), 300, LAST);
    expect(pause(pause(mid))).toEqual(pause(mid));
  });

  it('pausing during a long seek up stops at the next stop', () => {
    const mid = tick(seek(clockAt(0), 300), 203, LAST);
    expect(mid.position % 1).not.toBe(0);
    const { clock: end } = run(pause(mid), 2000);
    expect(end.position).toBe(Math.ceil(mid.position));
  });
});
