import { describe, expect, it, vi } from 'vitest';
import type { Reference } from '@torahmap/kit/contracts/text.ts';
import { nameTable, referenceTokens } from '@torahmap/kit/text/references.ts';
import { drawSearchPlaces } from '../src/searchPlaces.ts';

const names = ['Exodus', 'I Samuel', 'II Samuel', 'Gate 1', 'Gate 2', 'Gate 3', 'Gate 4'];
const table = nameTable(names.map((name) => ({ key: name, names: [name] })));
const goTo = {
  read(typed: string): Reference | null {
    const found = table.read(referenceTokens(typed));
    return found && { ref: found.key, ids: [found.key] };
  },
  complete: table.complete,
};

function draw(...words: string[]) {
  const container = document.createElement('div');
  const take = vi.fn();
  const redraw = (...next: string[]) => drawSearchPlaces(container, goTo, next, take);
  redraw(...words);
  const buttons = () => [...container.querySelectorAll('button')];
  const offered = () =>
    names.filter((n) => buttons().some((b) => b.textContent!.endsWith(`: ${n}`)));
  return { take, redraw, buttons, offered };
}

describe('the places search offers', () => {
  it('offers the place a word names, and goes there on a click', () => {
    const { take, buttons, offered } = draw('exodus');
    expect(offered()).toEqual(['Exodus']);
    buttons()[0].click();
    expect(take).toHaveBeenCalledWith({ ref: 'Exodus', ids: ['Exodus'] }, 'exodus');
  });

  it('offers each place whose name holds the word, when they are few', () => {
    expect(draw('samuel').offered()).toEqual(['I Samuel', 'II Samuel']);
    expect(draw('gate').offered()).toEqual([]);
  });

  it('offers nothing for a word that names no place', () => {
    expect(draw('light').offered()).toEqual([]);
  });

  it('offers a place once, and takes it away with its word', () => {
    const { redraw, buttons } = draw('exodus', 'exod');
    expect(buttons()).toHaveLength(1);
    redraw('light');
    expect(buttons()).toHaveLength(0);
  });

  it('hands over the word as it now stands when the place has not changed', () => {
    const { take, redraw, buttons } = draw('ex');
    redraw('exodus');
    buttons()[0].click();
    expect(take).toHaveBeenCalledWith({ ref: 'Exodus', ids: ['Exodus'] }, 'exodus');
  });

  it('leaves an offer in place when a redraw changes nothing', () => {
    const { redraw, buttons } = draw('exodus');
    const before = buttons()[0];
    redraw('exodus');
    expect(buttons()[0]).toBe(before);
  });
});
