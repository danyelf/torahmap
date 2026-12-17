import { describe, it, expect } from 'vitest';
import { summaryHtml } from '../src/panelSummary.ts';
import { apart } from '@torahmap/kit/contracts/overlay.ts';

function parse(html: string): HTMLDivElement {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div;
}

const text = (html: string): string => parse(html).textContent ?? '';

const swatches = (html: string): HTMLElement[] => [
  ...parse(html).querySelectorAll<HTMLElement>('.summary-swatch'),
];

describe('summaryHtml', () => {
  it('shows each term in its own color', () => {
    const html = summaryHtml('Text Search', {
      terms: [
        { text: 'אברם', color: 'rgb(0, 170, 200)' },
        { text: 'אברהם', color: 'rgb(240, 130, 40)' },
      ],
    });
    expect(text(html)).toBe('Text Search·אברםאברהם');
    expect(swatches(html).map((el) => el.style.background)).toEqual([
      'rgb(0, 170, 200)',
      'rgb(240, 130, 40)',
    ]);
  });

  it('shows a detail and colors after the name', () => {
    const html = summaryHtml('Commentary', {
      detail: 'midrash',
      swatches: apart(['red', 'blue']),
    });
    expect(text(html)).toBe('Commentary·midrash');
    expect(swatches(html).map((el) => el.style.background)).toEqual(['red', 'blue']);
  });

  it('shows each run of squares apart', () => {
    const html = summaryHtml('Dating', {
      swatches: [['red'], ['orange', 'yellow'], ['blue']].map((run) =>
        run.map((color) => ({ color })),
      ),
    });
    const groups = [...parse(html).querySelectorAll('.summary-group')];
    expect(groups.map((g) => g.querySelectorAll('.summary-swatch').length)).toEqual([1, 2, 1]);
  });

  it('writes a square’s name only when it is to be shown, and lights a square that glows', () => {
    const html = summaryHtml('Trop', {
      swatches: [
        [{ color: 'red', name: 'near' }],
        [{ color: 'blue', name: '4+', showName: true, glows: true }],
      ],
    });
    expect(text(html)).toBe('Trop·4+');
    expect(swatches(html).map((el) => el.classList.contains('glows'))).toEqual([false, true]);
  });

  it('shows the name alone when the overlay has nothing to add', () => {
    expect(text(summaryHtml('Haftarah', {}))).toBe('Haftarah');
  });

  it('draws a strip between its low and high ends', () => {
    const html = summaryHtml('Verse Length', {
      strip: {
        gradient: 'linear-gradient(red, blue)',
        ends: ['low', 'high'],
        colors: ['red', 'blue'],
      },
    });
    const order = [...parse(html).querySelectorAll('.summary-end, .summary-swatch')].map((el) =>
      el.classList.contains('strip') ? 'strip' : el.textContent,
    );
    expect(order).toEqual(['low', 'strip', 'high']);
  });

  it('draws colors as squares, with no ends', () => {
    const html = summaryHtml('Trop', { swatches: apart(['red', 'blue']) });
    expect(swatches(html).some((el) => el.classList.contains('strip'))).toBe(false);
    expect(parse(html).querySelector('.summary-end')).toBeNull();
  });

  it('shows a term as its summary says to, in place of its text', () => {
    const html = summaryHtml('Text Search', {
      terms: [{ text: 'typed', color: 'red', shown: 'narrowed' }],
    });
    expect(text(html)).toBe('Text Search·narrowed');
  });

  it('escapes what it shows', () => {
    const html = summaryHtml('<b>', {
      terms: [{ text: '<i>', color: 'red' }],
      detail: '<u>',
      strip: { gradient: 'red', ends: ['<s>', '<q>'], colors: ['red', 'red'] },
    });
    expect(html).not.toContain('<s>');
    expect(html).not.toContain('<q>');
    expect(html).not.toContain('<b>');
    expect(html).not.toContain('<i>');
    expect(html).not.toContain('<u>');
  });
});
