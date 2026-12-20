import { describe, it, expect, beforeEach } from 'vitest';
import { echoesOverlay, type EchoesData } from '../../../src/overlays/echoes';
import { brighten, type Color } from '@torahmap/utils';
import { getDefaultColor } from '../../../src/baseColor';
import { DISTANCE_STEPS } from '../../../src/overlays/echoes/distance';
import { createVerse } from '../../helpers/fixtures';
import { initBookData } from '../../../src/books';
import type { TanakhLayout } from '../../../src/types';
import { hostOverlay } from '../../helpers/overlayHost';
import { ENGLISH, HEBREW } from '@torahmap/kit/controls/language.ts';
import type { LexiconFile } from '../../../src/search/search';

const data: EchoesData = {
  // Verses 1 and 4 share a run of five words.
  echoes: { 0: [3, 5] },
  texts: {
    Genesis: {
      '1': Object.fromEntries(
        [1, 2, 3, 4].map((v) => [v, { he: 'אבג־דהו (זחט) [יכל] מנס־עפצ קרש תאב שין', en: '' }]),
      ),
    },
  },
  parse: null,
  lexicon: null,
  alignment: null,
};

const verse = (n: number) => createVerse({ book: 'Genesis', chapter: 1, verse: n });

function host() {
  return hostOverlay(echoesOverlay, data);
}

const echoSettings = { words: 5 };

describe('Echoes overlay', () => {
  beforeEach(() =>
    initBookData({
      books: [
        { name: 'Genesis', hebrewName: '', section: 'torah', chapters: [4], countedAs: 'Genesis' },
      ],
      layout: { minorProphetStacks: [], ketuvimStacks: [], multiColumnBooks: {} },
    }),
  );

  it("lists the focused verse's echoes in words, and nothing for a verse without any", () => {
    const say = (v: number) => {
      const panel = document.createElement('div');
      echoesOverlay.renderFocus!(panel, verse(v), null, echoSettings, data, () => {});
      return panel.textContent;
    };
    expect(say(1)).toContain('Genesis 1:4');
    expect(say(2)).toBe('');
  });

  it('makes the focused verse and its echoes stand out, and nothing else', () => {
    const items = [1, 2, 3, 4].map(verse);
    const settings = echoSettings;
    expect(
      echoesOverlay.pictureFor({
        items,
        settings,
        data,
        focus: { hovered: verse(1), pinned: null },
      }).standout!,
    ).toEqual([true, false, false, true]);
    expect(
      echoesOverlay.pictureFor({
        items,
        settings,
        data,
        focus: { hovered: verse(2), pinned: null },
      }).standout!,
    ).toEqual([false, false, false, false]);
  });

  it('travels to a parallel verse from its link in the panel', () => {
    const panel = document.createElement('div');
    const traveled: string[] = [];
    echoesOverlay.renderFocus!(panel, verse(1), null, echoSettings, data, (id) =>
      traveled.push(id),
    );
    [...panel.querySelectorAll('button')]
      .find((b) => b.textContent!.includes('Genesis 1:4'))!
      .click();
    expect(traveled).toEqual([verse(4).id]);
  });

  it('lists the focused verse among its parallels, in canonical order', () => {
    const refs = (focus: number) => {
      const panel = document.createElement('div');
      echoesOverlay.renderFocus!(panel, verse(focus), null, echoSettings, data, () => {});
      return [...panel.querySelectorAll('.place-ref')].map((ref) => ref.textContent);
    };
    expect(refs(1)).toEqual(['Genesis 1:1', 'Genesis 1:4']);
    expect(refs(4)).toEqual(['Genesis 1:1', 'Genesis 1:4']);
  });

  it('colors the map as usual when neither the hovered nor the pinned verse has echoes', () => {
    const items = [1, 2, 3, 4].map(verse);
    const paint = (focus: { hovered: TanakhLayout | null; pinned: TanakhLayout | null }) =>
      echoesOverlay.pictureFor({ items, settings: echoSettings, data, focus }).colors;
    expect(paint({ hovered: verse(2), pinned: verse(3) })).toEqual(
      paint({ hovered: null, pinned: null }),
    );
  });

  it('keeps a pinned verse in focus under the pointer, and compares it with its echo alone', () => {
    const panel = document.createElement('div');
    echoesOverlay.renderFocus!(panel, verse(4), verse(1), echoSettings, data, () => {});
    expect(panel.querySelector('.parallel-source .place-ref')!.textContent).toBe('Genesis 1:1');
    const { comparesWith } = echoesOverlay;
    expect(comparesWith!(verse(1), verse(4), echoSettings, data)).toBe(true);
    expect(comparesWith!(verse(1), verse(2), echoSettings, data)).toBe(false);
    expect(comparesWith!(verse(1), verse(1), echoSettings, data)).toBe(false);
  });

  it("shows a pinned verse's echoes while the pointer is on a verse with none", () => {
    const items = [1, 2, 3, 4].map(verse);
    const settings = echoSettings;
    const plain = items.map((item) => host().getItemColor(item));
    const pinOnly = echoesOverlay.pictureFor({
      items,
      settings,
      data,
      focus: { hovered: null, pinned: verse(1) },
    }).colors;
    expect(pinOnly[3]).not.toEqual(plain[3]);
    // A hover on a verse with none leaves the pin's showing.
    expect(
      echoesOverlay.pictureFor({
        items,
        settings,
        data,
        focus: { hovered: verse(2), pinned: verse(1) },
      }).colors,
    ).toEqual(pinOnly);
    expect(
      echoesOverlay.pictureFor({
        items,
        settings,
        data,
        focus: { hovered: null, pinned: verse(1) },
      }).standout!,
    ).toEqual([true, false, false, true]);
  });

  it('repaints on a pin only when it starts or ends on a verse with echoes', () => {
    const { pinChangesPicture } = echoesOverlay;
    const settings = echoSettings;
    expect(pinChangesPicture!(null, verse(1), settings, data)).toBe(true);
    expect(pinChangesPicture!(verse(2), verse(3), settings, data)).toBe(false);
  });

  it('repaints on a hover only when it starts or ends on a verse with echoes', () => {
    const h = host();
    expect(h.hoverChangesPicture(null, verse(1))).toBe(true);
    expect(h.hoverChangesPicture(verse(1), verse(4))).toBe(true);
    expect(h.hoverChangesPicture(verse(2), verse(3))).toBe(false);
    expect(h.hoverChangesPicture(verse(2), null)).toBe(false);
  });

  it('gives no hover for a verse without echoes', () => {
    const h = host();
    expect(h.getHoverInfo(verse(1))).not.toBeNull();
    expect(h.getHoverInfo(verse(2))).toBeNull();
  });

  const items = [1, 2, 3, 4].map(verse);
  const colors = (
    echoes: EchoesData['echoes'],
    hovered: ReturnType<typeof verse> | null,
    words = 5,
  ) =>
    echoesOverlay.pictureFor({
      items,
      settings: { words },
      data: {
        ...data,
        echoes,
      },
      focus: { hovered, pinned: null },
    }).colors;

  it('shows a verse without echoes in a darker map gray', () => {
    const [first, second] = colors({ 0: [3, 5] }, null);
    expect(first).not.toEqual(brighten(getDefaultColor(0), 0.6));
    expect(second).toEqual(brighten(getDefaultColor(1), 0.6));
    expect(colors({}, null)[0]).toEqual(brighten(getDefaultColor(0), 0.6));
  });

  it('counts only the echoes sharing at least the chosen words in a row', () => {
    const echoes = { 0: [3, 5], 1: [2, 7] };
    expect(colors(echoes, null, 6)[0]).toEqual(colors({}, null)[0]);
    expect(colors(echoes, null, 6)[1]).not.toEqual(colors({}, null)[1]);
    expect(colors(echoes, null, 8)[1]).toEqual(colors({}, null)[1]);
    const say = (words: number) => {
      const panel = document.createElement('div');
      echoesOverlay.renderFocus!(panel, verse(1), null, { words }, data, () => {});
      return panel.textContent;
    };
    expect(say(5)).toContain('Genesis 1:4');
    expect(say(6)).toBe('');
  });

  describe('by distance', () => {
    // In reading order: Genesis 1:1, Genesis 1:2, Genesis 2:1, Exodus 1:1, Isaiah 1:1, Psalms 1:1.
    beforeEach(() =>
      initBookData({
        books: ['Genesis', 'Exodus', 'Isaiah', 'Psalms'].map((name, i) => ({
          name,
          hebrewName: '',
          section: (['torah', 'torah', 'neviim', 'ketuvim'] as const)[i],
          chapters: name === 'Genesis' ? [2, 1] : [1],
          countedAs: name,
        })),
        layout: { minorProphetStacks: [], ketuvimStacks: [], multiColumnBooks: {} },
      }),
    );
    const places = [
      createVerse({ book: 'Genesis', chapter: 1, verse: 1 }),
      createVerse({ book: 'Genesis', chapter: 1, verse: 2 }),
      createVerse({ book: 'Genesis', chapter: 2, verse: 1 }),
      createVerse({ book: 'Exodus', chapter: 1, verse: 1 }),
      createVerse({ book: 'Isaiah', chapter: 1, verse: 1 }),
      createVerse({ book: 'Psalms', chapter: 1, verse: 1 }),
    ];
    const paint = (
      echoes: EchoesData['echoes'],
      hovered: (typeof places)[number] | null = null,
      pinned: (typeof places)[number] | null = null,
    ) =>
      echoesOverlay.pictureFor({
        items: places,
        settings: echoSettings,
        data: { ...data, echoes },
        focus: { hovered, pinned },
      }).colors;
    const [chapter, book, section, other] = DISTANCE_STEPS.map((step) => step.color);
    const light = (color: Color) => color[0] + color[1] + color[2];

    it('colors a verse by the distance of its farthest echo', () => {
      expect(paint({ 0: [1, 5] })[0]).toEqual(chapter);
      expect(paint({ 0: [1, 5, 2, 5] })[0]).toEqual(book);
      expect(paint({ 0: [1, 5, 2, 5, 3, 5] })[0]).toEqual(section);
      expect(paint({ 0: [1, 5, 2, 5, 3, 5, 4, 5, 5, 5] })[0]).toEqual(other);
    });

    it("lights a focused verse's echoes, and sets the verse apart", () => {
      const echoes = { 0: [1, 5, 2, 5, 3, 5, 4, 5, 5, 5], 1: [5, 5] };
      const resting = paint(echoes);
      const colors = paint(echoes, places[0]);
      expect(colors[0]).not.toEqual(resting[0]);
      colors.slice(1).forEach((color, i) => {
        expect(light(color as Color)).toBeGreaterThan(light(resting[i + 1] as Color));
      });
    });

    it('darkens every verse but the focused one and its echoes', () => {
      const echoes = { 0: [1, 5], 2: [3, 5] };
      const resting = paint(echoes);
      const faded = paint(echoes, null, places[0]);
      // An echo of another verse, and a verse with none.
      for (const i of [2, 4]) {
        expect(light(faded[i] as Color)).toBeLessThan(light(resting[i] as Color));
      }
      expect(light(faded[1] as Color)).toBeGreaterThanOrEqual(light(resting[1] as Color));
    });

    it('fades them the same whether the focused verse is pinned or hovered', () => {
      const echoes = { 0: [1, 5], 2: [3, 5] };
      expect(paint(echoes, places[0])).toEqual(paint(echoes, null, places[0]));
    });

    it('shows the pinned verse again when the pointer is on a verse without echoes', () => {
      const echoes = { 0: [1, 5], 2: [3, 5] };
      expect(paint(echoes, places[5], places[0])).toEqual(paint(echoes, null, places[0]));
    });

    it('keeps a pinned verse in focus when the pointer is on another verse with echoes', () => {
      const echoes = { 0: [1, 5], 2: [3, 5] };
      expect(paint(echoes, places[2], places[0])).toEqual(paint(echoes, null, places[0]));
    });

    it('compares a pinned verse with its echoes, and with no other verse', () => {
      const compares = (other: (typeof places)[number]) =>
        echoesOverlay.comparesWith!(places[0], other, echoSettings, {
          ...data,
          echoes: { 0: [1, 5], 2: [3, 5] },
        });
      expect(compares(places[1])).toBe(true);
      expect(compares(places[2])).toBe(false);
      expect(compares(places[0])).toBe(false);
    });

    const comparing = { hovered: null, pinned: places[0], compared: places[2] };

    it('lights only the echo a pinned verse is compared with', () => {
      const echoes = { 0: [2, 5, 3, 5] };
      const colors = echoesOverlay.pictureFor({
        items: places,
        settings: echoSettings,
        data: { ...data, echoes },
        focus: comparing,
      }).colors;
      expect(colors[2]).toEqual(paint(echoes, null, places[0])[2]);
      expect(colors[3]).toEqual(paint(echoes)[3]);
    });

    it('grows the pointers between a pinned verse and the echo it is compared with brightest', () => {
      const echoes = { 0: [2, 5, 3, 5] };
      const grown = echoesOverlay.grownPointersFor!({
        items: places,
        settings: echoSettings,
        data: { ...data, echoes },
        focus: comparing,
      });
      // The pointers come verse by verse: the first verse's two first.
      const opacity = (index: number) => grown.find((g) => g.index === index)!.opacity;
      expect(opacity(0)).toBeGreaterThan(opacity(1));
    });

    const grownFrom = (echoes: EchoesData['echoes'], focused: number) => {
      // Apart, so each line's start says which verse it grows from.
      const apart = places.map((place, i) => ({ ...place, x: i * 50 }));
      const drawn = pointers(apart, echoes);
      return echoesOverlay.grownPointersFor!({
        items: apart,
        settings: echoSettings,
        data: { ...data, echoes },
        focus: { hovered: apart[focused], pinned: null },
      }).map(({ index }) => drawn[index].from.x);
    };

    it('grows each line out of the focused verse, and not back toward it', () => {
      const from = grownFrom({ 0: [2, 5, 3, 5] }, 0);
      expect(from).toHaveLength(2);
      expect(new Set(from).size).toBe(1);
    });

    it('grows a parallel next to the focused verse out of it too', () => {
      // Verse 2 echoes verse 0, and verse 3 just after it echoes verse 2 itself.
      const from = grownFrom({ 0: [2, 9], 2: [3, 9] }, 2);
      expect(from.length).toBeGreaterThan(2);
      expect(new Set(from).size).toBe(1);
    });

    const pointers = (items: typeof places, echoes: EchoesData['echoes']) =>
      echoesOverlay.pointersFor!({
        items,
        settings: echoSettings,
        data: { ...data, echoes },
      });

    it('grows the pointers toward echoes in other chapters and within the chapter', () => {
      const echoes = { 0: [1, 5, 2, 5] };
      const drawn = pointers(places, echoes);
      const grown = echoesOverlay.grownPointersFor!({
        items: places,
        settings: echoSettings,
        data: { ...data, echoes },
        focus: { hovered: places[0], pinned: null },
      });
      expect(drawn.map((p) => p.color)).toContainEqual(chapter);
      expect(grown.map(({ index }) => drawn[index].color)).toContainEqual(chapter);
    });

    it('draws the pointers of a verse with many echoes shorter', () => {
      const chapters = 15;
      initBookData({
        books: [
          {
            name: 'Genesis',
            hebrewName: '',
            section: 'torah',
            chapters: new Array(chapters).fill(1),
            countedAs: 'Genesis',
          },
        ],
        layout: { minorProphetStacks: [], ketuvimStacks: [], multiColumnBooks: {} },
      });
      const verses = Array.from({ length: chapters }, (_, c) =>
        createVerse({ book: 'Genesis', chapter: c + 1, verse: 1 }),
      );
      const toEveryOther = verses.slice(1).flatMap((_, i) => [i + 1, 5]);
      const [fromTheMany, ...rest] = pointers(verses, { 0: toEveryOther });
      expect(fromTheMany.length).toBeLessThan(rest.at(-1)!.length!);
    });
  });

  describe('marking the shared phrase', () => {
    const he = (words: string[]) => ({ he: words.join(' '), en: '' });
    const marking: EchoesData = {
      ...data,
      echoes: { 0: [3, 5] },
      texts: {
        Genesis: {
          '1': {
            1: he(['אבג', 'דהו', 'זחט', 'יכל', 'מנס', 'עפצ', 'קרש']),
            4: he(['תאב', 'זחט', 'יכל', 'מנס', 'עפצ', 'קרש', 'שין']),
          },
        },
      },
    };
    const marked = (fragment: DocumentFragment) =>
      [...fragment.querySelectorAll('mark')].map((mark) => mark.textContent);

    it('marks the words of a verse that sit in a run it shares with another verse', () => {
      const text = marking.texts!.Genesis['1'][1].he;
      expect(
        marked(echoesOverlay.highlightItemText!(verse(1), text, HEBREW, echoSettings, marking)),
      ).toEqual(['זחט יכל מנס עפצ קרש']);
      expect(
        marked(echoesOverlay.highlightItemText!(verse(1), text, ENGLISH, echoSettings, marking)),
      ).toEqual([]);
      expect(
        marked(echoesOverlay.highlightItemText!(verse(1), text, HEBREW, { words: 6 }, marking)),
      ).toEqual([]);
    });

    it('marks the English that translates the shared run, across the spaces and commas in it', () => {
      const en = 'So one two, three; and four five.';
      const { he: hebrew } = marking.texts!.Genesis['1'][1];
      const translated: EchoesData = {
        ...marking,
        texts: {
          Genesis: { '1': { ...marking.texts!.Genesis['1'], 1: { he: hebrew, en } } },
        },
        alignment: { [verse(1).id]: [[0], [], [1], [2], [3], [5], [6]] },
      };
      const shown = echoesOverlay.highlightItemText!(
        verse(1),
        en,
        ENGLISH,
        echoSettings,
        translated,
      );
      expect(marked(shown)).toEqual(['one two, three', 'four five']);
      expect(shown.querySelectorAll('mark:not(.translation)')).toHaveLength(0);
    });

    it('marks the run each parallel in the list shares with the focused verse', () => {
      const panel = document.createElement('div');
      echoesOverlay.renderFocus!(panel, verse(1), null, echoSettings, marking, () => {});
      // Once in the focused verse, once in its parallel.
      expect([...panel.querySelectorAll('mark')].map((mark) => mark.textContent)).toEqual([
        'זחט יכל מנס עפצ קרש',
        'זחט יכל מנס עפצ קרש',
      ]);
    });

    it('marks what a pinned verse and a compared echo share, and what its other echoes share more faintly', () => {
      const first = ['אבג', 'דהו', 'זחט', 'יכל', 'מנס'];
      const second = ['עפצ', 'קרש', 'שין', 'תאב', 'גדה'];
      const three: EchoesData = {
        ...data,
        echoes: { 0: [1, 5, 3, 5] },
        texts: {
          Genesis: {
            '1': { 1: he([...first, 'וזח', ...second]), 2: he(first), 4: he(['טיכ', ...second]) },
          },
        },
      };
      const [ours, theirs] = echoesOverlay.compareTexts!(
        verse(1),
        verse(4),
        [three.texts!.Genesis['1'][1].he, three.texts!.Genesis['1'][4].he],
        echoSettings,
        three,
      );
      const fainter = [...ours.querySelectorAll('mark.fainter')].map((m) => m.textContent);
      expect(fainter).toEqual([first.join(' ')]);
      expect(marked(ours).filter((text) => !fainter.includes(text))).toEqual([second.join(' ')]);
      expect(marked(theirs)).toEqual([second.join(' ')]);
    });

    it('marks a word the two verses spell or inflect differently, once the parse is in', () => {
      const lexeme = (id: string, pos: string): LexiconFile['lexemes'][number] => [
        id,
        '',
        id,
        pos,
        'heb',
        '',
        '',
      ];
      const parsed: EchoesData = {
        ...data,
        echoes: { 0: [3, 5] },
        texts: {
          Genesis: {
            '1': {
              1: he(['ויאמר', 'דוד', 'אבג', 'דהו', 'זחט']),
              4: he(['יאמר', 'דויד', 'אבג', 'דהו', 'זחט']),
            },
          },
        },
        lexicon: {
          source: 'test',
          lexemes: [
            lexeme('and', 'conj'),
            ...['say', 'David', 'a', 'b', 'c'].map((id) => lexeme(id, 'subs')),
          ],
        },
        parse: {
          realigned: {},
          verses: {
            'Genesis.1.1': [[0, 1, 2, 3, 4, 5].map((id) => [id, 0]), [2, 1, 1, 1, 1], []],
            'Genesis.1.4': [[1, 2, 3, 4, 5].map((id) => [id, 0]), [1, 1, 1, 1, 1], []],
          },
        },
      };
      const [ours, theirs] = echoesOverlay.compareTexts!(
        verse(1),
        verse(4),
        [parsed.texts!.Genesis['1'][1].he, parsed.texts!.Genesis['1'][4].he],
        echoSettings,
        parsed,
      );
      expect(marked(ours)).toEqual(['ויאמר דוד אבג דהו זחט']);
      expect(marked(theirs)).toEqual(['יאמר דויד אבג דהו זחט']);
    });

    describe('the list beside a pinned verse', () => {
      const did: string[] = [];
      const travel = (id: string) => void did.push(`travel ${id}`);
      const hover = (id: string | null) => void did.push(`hover ${id}`);
      const hold = (id: string) => void did.push(`hold ${id}`);
      const draw = (panel: HTMLElement, held: ReturnType<typeof verse> | null) =>
        echoesOverlay.renderFocus!(panel, null, verse(1), echoSettings, marking, travel, {
          compared: held,
          held,
          hover,
          hold,
        });
      const parallel = (panel: HTMLElement) =>
        [...panel.querySelectorAll('button')].find((b) => b.textContent!.includes('Genesis 1:4'))!;

      beforeEach(() => {
        did.length = 0;
      });

      it('holds a parallel for comparison on its first click, and travels to it on the second', () => {
        const panel = document.createElement('div');
        draw(panel, null);
        parallel(panel).click();
        draw(panel, verse(4));
        parallel(panel).click();
        expect(did.filter((d) => !d.startsWith('hover'))).toEqual([
          `hold ${verse(4).id}`,
          `travel ${verse(4).id}`,
        ]);
      });

      it('takes the pointer off a row it travels from, which is redrawn under it', () => {
        const panel = document.createElement('div');
        draw(panel, verse(4));
        parallel(panel).dispatchEvent(new MouseEvent('mouseenter'));
        parallel(panel).click();
        expect(did).toEqual([`hover ${verse(4).id}`, 'hover null', `travel ${verse(4).id}`]);
      });

      it('draws its rows again in a panel emptied since', () => {
        const panel = document.createElement('div');
        draw(panel, null);
        panel.replaceChildren();
        draw(panel, null);
        expect(parallel(panel)).toBeDefined();
      });

      it('says when the pointer is on a parallel, and when it leaves', () => {
        const panel = document.createElement('div');
        draw(panel, null);
        parallel(panel).dispatchEvent(new MouseEvent('mouseenter'));
        parallel(panel).dispatchEvent(new MouseEvent('mouseleave'));
        expect(did).toEqual([`hover ${verse(4).id}`, 'hover null']);
      });

      it('says when focus is on a parallel, as the pointer does', () => {
        const panel = document.createElement('div');
        draw(panel, null);
        parallel(panel).dispatchEvent(new FocusEvent('focus'));
        parallel(panel).dispatchEvent(new FocusEvent('blur'));
        expect(did).toEqual([`hover ${verse(4).id}`, 'hover null']);
      });

      it('walks its rows with ↓ and ↑', () => {
        const panel = document.createElement('div');
        document.body.replaceChildren(panel);
        draw(panel, null);
        const rows = [...panel.querySelectorAll('button')];
        rows[0].focus();
        const press = (key: string) =>
          document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
          );
        press('ArrowDown');
        expect(document.activeElement).toBe(rows[1]);
        press('ArrowUp');
        expect(document.activeElement).toBe(rows[0]);
      });

      it('keeps focus in the list when it is drawn for another verse', () => {
        const panel = document.createElement('div');
        document.body.replaceChildren(panel);
        draw(panel, null);
        // Verse 1's row, which verse 4's list holds too, but not at its head.
        panel.querySelector<HTMLElement>(`[data-place="${verse(1).id}"]`)!.focus();
        echoesOverlay.renderFocus!(panel, null, verse(4), echoSettings, marking, travel, {
          compared: null,
          held: null,
          hover,
          hold,
        });
        expect((document.activeElement as HTMLElement).dataset.place).toBe(verse(1).id);
      });

      it('keeps its rows when only the comparison changes, so a scrolled list stays put', () => {
        const panel = document.createElement('div');
        draw(panel, null);
        const row = parallel(panel);
        draw(panel, verse(4));
        expect(parallel(panel)).toBe(row);
      });

      it('empties when the focus goes', () => {
        const panel = document.createElement('div');
        draw(panel, null);
        echoesOverlay.renderFocus!(panel, null, null, echoSettings, marking, travel);
        expect(panel.childNodes).toHaveLength(0);
      });
    });
  });

  it('names the words in a row in the link', () => {
    expect(host().fromUrl({ words: '7' })).toEqual({ words: 7 });
    expect(echoesOverlay.settingsToUrl!({ words: 7 })).toEqual({ words: '7' });
  });

  it('reports a move of the words slider', () => {
    const h = host();
    const slider = h.renderControls().querySelector('input')!;
    slider.value = '8';
    slider.dispatchEvent(new Event('input'));
    expect(h.settings).toEqual({ words: 8 });
  });
});
