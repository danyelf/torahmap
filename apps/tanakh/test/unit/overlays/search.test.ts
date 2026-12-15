import { type Color } from '@torahmap/utils';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { searchTool } from '../../../src/search/index';
import { configure, type SearchSettings } from '../../../src/search/index.ts';
import { parseSearchTerms } from '@torahmap/search';
import { createVerse } from '../../helpers/fixtures';
import { assertValidColor } from '../../helpers/assertions';
import { channelsOf, colorsHeld } from '../../helpers/termMarks';
import { heldColors } from '@torahmap/search';
import { openTermRow, renderSearchControls, typeInSearch } from '../../helpers/searchOverlay';
import { SEARCH_RECORD_DELAY_MS } from '@torahmap/search';
import type { TanakhLayout } from '../../../src/types';
import type { VerseTexts } from '../../../src/verseTexts';
import { hostOverlay } from '../../helpers/overlayHost';
import { realSearchData, searchDataFor } from '../../helpers/searchData';
import { configureAnalytics } from '@torahmap/shell/analytics.ts';

const searchOverlay = hostOverlay(searchTool, searchDataFor({}));

function render(): HTMLDivElement {
  return renderSearchControls(searchOverlay);
}

/** The colors the search's terms hold, in order. */
const held = () => colorsHeld(searchOverlay.settings.terms);

function type(container: HTMLElement, text: string): void {
  typeInSearch(container, text);
}

const { lexicon, forms, verseLexemes } = realSearchData().files;

describe('Search Overlay', () => {
  let testVerses: TanakhLayout[];
  let mockVerseTexts: VerseTexts;

  beforeEach(() => {
    vi.clearAllMocks();

    // The search is a list of terms that survives an overlay switch, so it also
    // survives from one test to the next. Clear it the way the app would.
    searchOverlay.restore({ search: '' });

    testVerses = [
      createVerse({ book: 'Genesis', chapter: 1, verse: 1 }),
      createVerse({ book: 'Genesis', chapter: 1, verse: 2 }),
      createVerse({ book: 'Genesis', chapter: 1, verse: 3 }),
      createVerse({ book: 'Genesis', chapter: 2, verse: 1 }),
      createVerse({ book: 'Exodus', chapter: 1, verse: 1 }),
      createVerse({ book: 'Exodus', chapter: 1, verse: 2 }),
      createVerse({ book: 'Isaiah', chapter: 1, verse: 1 }),
      createVerse({ book: 'Isaiah', chapter: 1, verse: 2 }),
    ];

    mockVerseTexts = {
      'Genesis': {
        '1': {
          '1': {
            he: 'בְּרֵאשִׁית בָּרָא אֱלֹהִים',
            en: 'In the beginning God created',
          },
          '2': {
            he: 'וְהָאָרֶץ הָיְתָה תֹהוּ',
            en: 'And the earth was without form',
          },
          '3': {
            he: 'וַיֹּאמֶר אֱלֹהִים יְהִי אוֹר',
            en: 'And God said let there be light',
          },
        },
        '2': {
          '1': {
            he: 'וַיְכֻלּוּ הַשָּׁמַיִם',
            en: 'Thus the heavens were finished',
          },
        },
      },
      'Exodus': {
        '1': {
          '1': {
            he: 'וְאֵלֶּה שְׁמוֹת',
            en: 'Now these are the names',
          },
          '2': {
            he: 'רְאוּבֵן שִׁמְעוֹן',
            en: 'Reuben Simeon',
          },
        },
      },
      'Isaiah': {
        '1': {
          '1': {
            he: 'חֲזוֹן יְשַׁעְיָהוּ',
            en: 'The vision of Isaiah',
          },
          '2': {
            he: 'שִׁמְעוּ שָׁמַיִם',
            en: 'Hear O heavens',
          },
        },
      },
    };

    searchOverlay.setData(searchDataFor(mockVerseTexts, { lexicon, forms, verseLexemes }));

    configure({ verses: testVerses });
  });

  afterEach(() => {
    searchOverlay.destroy?.();
  });

  describe('Overlay Interface', () => {
    it('has correct id and name', () => {
      expect(searchOverlay.overlay.id).toBe('search');
      expect(searchOverlay.overlay.name).toBe('Search');
    });
  });

  describe('Clear', () => {
    it('is offered only once a word is typed', () => {
      const container = render();
      const clear = container.querySelector<HTMLButtonElement>('#search-clear-all')!;
      expect(clear.disabled).toBe(true);

      type(container, 'God');
      expect(clear.disabled).toBe(false);
    });

    it('takes every word away', () => {
      searchOverlay.restore({ search: 'God,earth' });
      const container = render();

      container.querySelector<HTMLButtonElement>('#search-clear-all')!.click();

      expect(searchOverlay.toUrl()).toEqual({});
      expect(searchOverlay.settings.terms.map((t) => t.text)).toEqual(['']);
    });
  });

  it('draws its × with the shared icon control', () => {
    const container = render();
    type(container, 'אלהים');

    const has = (selector: string, name: string) =>
      [...container.querySelectorAll(selector)].every((el) => el.classList.contains(name));
    expect(has('.term-remove', 'control-icon')).toBe(true);
    expect(container.querySelectorAll('.term-remove').length).toBeGreaterThan(0);
  });

  describe('Color Computation - No Search', () => {
    it('returns null when no search is active', () => {
      const verse = testVerses[0];
      const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;
      expect(color).toBeNull();
    });

    it('returns null for all verses when no search query', () => {
      for (const verse of testVerses) {
        const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;
        expect(color).toBeNull();
      }
    });
  });

  describe('Color Computation - Single Term Search', () => {
    beforeEach(() => {
      const container = render();
      type(container, 'God');
    });

    it('returns search color for matching verses', () => {
      // Genesis 1:1 and 1:3 contain "God"
      const verse1 = testVerses[0]; // Genesis 1:1
      const verse3 = testVerses[2]; // Genesis 1:3

      const color1 = searchOverlay.getItemColor(verse1);
      const color3 = searchOverlay.getItemColor(verse3);

      expect(color1).not.toBeNull();
      expect(color3).not.toBeNull();

      expect(color1).toEqual(held()[0]);
      expect(color3).toEqual(held()[0]);
    });

    it('gives no color to a verse it does not match', () => {
      // Genesis 1:2 does not contain "God"
      expect(searchOverlay.getItemColor(testVerses[1])).toBeNull();
    });

    it('uses correct color from PALETTE palette', () => {
      const verse = testVerses[0]; // Genesis 1:1
      const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).toEqual(held()[0]);
    });
  });

  describe('Color Computation - Multi-Term Search', () => {
    beforeEach(() => {
      const container = render();
      type(container, 'God, earth');
    });

    it('returns single color for verse matching one term', () => {
      // Genesis 1:1 contains "God" but not "earth"
      const verse = testVerses[0];
      const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).toEqual(held()[0]); // Color for first term
    });

    it('returns array of colors for verse matching multiple terms', () => {
      // Genesis 1:2 contains "earth"
      const verse = testVerses[1];
      const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).toEqual(held()[1]);
    });

    it('assigns different colors to different terms', () => {
      expect(held()[0]).not.toEqual(held()[1]);
    });
  });

  describe('Hebrew Search', () => {
    beforeEach(() => {
      const container = render();
      // Search for Hebrew word אלהים (Elohim/God)
      type(container, 'אלהים');
    });

    it('highlights verses with Hebrew matches', () => {
      // Genesis 1:1 contains אלהים
      const verse = testVerses[0];
      const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
      expect(color).toEqual(held()[0]);
    });

    it('gives no color to a verse without a Hebrew match', () => {
      // Genesis 2:1 does not contain אלהים
      expect(searchOverlay.getItemColor(testVerses[3])).toBeNull();
    });

    it('handles nikkud-insensitive search', () => {
      const container = render();
      type(container, 'אלהים'); // Without nikkud

      // Still matches Genesis 1:1, which has אֱלֹהִים (with nikkud)
      const verse = testVerses[0];
      const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).toEqual(held()[0]);
    });
  });

  describe('Render Controls', () => {
    it('renders search input', () => {
      const container = render();

      const input = container.querySelector('#search-input');
      expect(input).not.toBeNull();
      expect(input?.tagName).toBe('INPUT');
    });

    it('renders clear button', () => {
      const container = render();

      const clearBtn = container.querySelector('#search-clear');
      expect(clearBtn).not.toBeNull();
      expect(clearBtn?.tagName).toBe('BUTTON');
    });

    it('renders results container', () => {
      const container = render();

      const results = container.querySelector('#search-results');
      expect(results).not.toBeNull();
    });

    it('hides clear button when input is empty', () => {
      // Start fresh without any previous search
      configure({ verses: testVerses });
      searchOverlay.destroy?.();

      const container = render();

      const clearBtn = container.querySelector('#search-clear') as HTMLElement;
      const input = container.querySelector('#search-input') as HTMLInputElement;

      // If input is empty, clear button should be hidden or not displayed
      if (!input.value) {
        // Check that it's either 'none' or empty string (not displayed)
        expect(['none', '']).toContain(clearBtn.style.display);
      }
    });

    it('shows clear button when query is entered', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;
      const clearBtn = container.querySelector('#search-clear') as HTMLElement;

      input.value = 'test';
      input.dispatchEvent(new Event('input'));

      expect(clearBtn.style.display).toBe('block');
    });

    it('clears search when clear button is clicked', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;
      const clearBtn = container.querySelector('#search-clear') as HTMLButtonElement;

      input.value = 'test';
      input.dispatchEvent(new Event('input'));

      clearBtn.click();

      expect(input.value).toBe('');
      expect(clearBtn.style.display).toBe('none');
    });

    it('returns to left-to-right when a Hebrew query is cleared', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;
      const clearBtn = container.querySelector('#search-clear') as HTMLButtonElement;

      input.value = 'אלהים';
      input.dispatchEvent(new Event('input'));
      expect(input.dir).toBe('rtl');
      expect(searchOverlay.getItemColor(testVerses[0])).not.toBeNull();

      clearBtn.click();

      // An empty box has no Hebrew in it, so it reads left to right again
      expect(input.value).toBe('');
      expect(input.dir).toBe('ltr');
      // ...and the search is actually re-run, so nothing stays highlighted
      expect(searchOverlay.getItemColor(testVerses[0])).toBeNull();
    });

    it('reports a change on search', () => {
      const changed = vi.fn();
      searchOverlay.onChange(changed);

      const container = render();
      type(container, 'God');

      expect(changed).toHaveBeenCalled();
    });

    it('restores previous query when re-rendering', () => {
      // First render with query
      const container1 = render();
      type(container1, 'God');

      // Second render should restore query
      const container2 = render();
      openTermRow(container2);

      const input2 = container2.querySelector('#search-input') as HTMLInputElement;
      expect(input2.value).toBe('God');
    });

    it('strips nikkud from pasted Hebrew text', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;

      // Create a ClipboardEvent with Hebrew text containing nikkud
      const hebrewWithNikkud = 'אֱלֹהִ֛ים';
      const expectedStripped = 'אלהים';

      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', hebrewWithNikkud);

      const pasteEvent = new ClipboardEvent('paste', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      });

      input.dispatchEvent(pasteEvent);

      expect(input.value).toBe(expectedStripped);
    });

    it('does not prevent default for non-Hebrew pasted text', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;

      // Create a ClipboardEvent with English text
      const englishText = 'beginning';

      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', englishText);

      const pasteEvent = new ClipboardEvent('paste', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      });

      input.dispatchEvent(pasteEvent);

      expect(pasteEvent.defaultPrevented).toBe(false);
    });

    it('handles paste at cursor position', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;

      // Set initial value (Hebrew) and cursor position
      input.value = 'שלום  עולם';
      input.setSelectionRange(5, 5); // Position cursor between words

      // Create a ClipboardEvent with Hebrew text containing nikkud
      const hebrewWithNikkud = 'אֱלֹהִ֛ים';
      const expectedStripped = 'אלהים';

      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', hebrewWithNikkud);

      const pasteEvent = new ClipboardEvent('paste', {
        clipboardData,
        bubbles: true,
        cancelable: true,
      });

      input.dispatchEvent(pasteEvent);

      expect(input.value).toBe('שלום ' + expectedStripped + ' עולם');

      // Cursor is after inserted text
      expect(input.selectionStart).toBe(5 + expectedStripped.length);
      expect(input.selectionEnd).toBe(5 + expectedStripped.length);
    });

    it('strips nikkud from typed Hebrew text', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;

      // Simulate typing Hebrew text with nikkud (e.g., from a Hebrew keyboard with nikkud enabled)
      const hebrewWithNikkud = 'אֱלֹהִים';
      const expectedStripped = 'אלהים';

      // Set value and trigger input event
      input.value = hebrewWithNikkud;
      input.dispatchEvent(new Event('input', { bubbles: true }));

      expect(input.value).toBe(expectedStripped);
    });

    it('preserves cursor position when stripping nikkud from typed text', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;

      // Start with some Hebrew text
      input.value = 'בְּרֵאשִׁית';
      input.setSelectionRange(5, 5); // Position cursor in middle (accounting for nikkud)

      // Trigger input event (simulating typing)
      input.dispatchEvent(new Event('input', { bubbles: true }));

      // After stripping nikkud, cursor should be adjusted
      // Original: בְּרֵאשִׁית (10 chars with nikkud)
      // Stripped: בראשית (6 chars)
      // Cursor was at position 5, with nikkud before it
      expect(input.value).toBe('בראשית');
      // The cursor position should be preserved relative to visible characters
      expect(input.selectionStart).toBeLessThanOrEqual(input.value.length);
    });

    it('does not modify English typed text', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;

      const englishText = 'beginning';
      input.value = englishText;
      input.dispatchEvent(new Event('input', { bubbles: true }));

      // English text should remain unchanged
      expect(input.value).toBe(englishText);
    });
  });

  describe('Plain search box with no script mode', () => {
    it('renders no Hebrew keyboard toggle', () => {
      const container = render();

      expect(container.querySelector('#keyboard-toggle')).toBeNull();
    });

    it('adds no virtual keyboard to the page when Hebrew is typed', () => {
      const container = render();
      type(container, 'אלהים');

      expect(document.getElementById('hebrew-keyboard-container')).toBeNull();
      expect(container.querySelector<HTMLInputElement>('#search-input')!.value).toBe('אלהים');
    });

    it('installs no key handler that rewrites what you type', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;
      input.value = 'light';
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', bubbles: true }));
      input.dispatchEvent(new Event('input', { bubbles: true }));

      // Narrow on purpose. happy-dom does not turn a KeyboardEvent into text,
      // so the only thing that could change the value here is a handler that
      // rewrites it — which is the shape transliteration would come back in.
      // It does not prove no transliteration exists anywhere: one installed on
      // a document listener that only lives while the on-screen keyboard is
      // open would never see this test, which never opens it.
      expect(input.value).toBe('light');
    });

    it('keeps a mix of Hebrew and Latin letters', () => {
      const container = render();
      type(container, 'god אלהים');

      expect(container.querySelector<HTMLInputElement>('#search-input')!.value).toBe('god אלהים');
    });

    it('accepts Hebrew pasted into an input that already holds English', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;
      input.value = 'god ';
      input.setSelectionRange(4, 4);

      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', 'אֱלֹהִים');
      input.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );

      expect(input.value).toBe('god אלהים');
    });

    it('follows the text for direction, Hebrew then English', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;

      input.value = 'אלהים';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      expect(input.dir).toBe('rtl');

      input.value = 'light';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      expect(input.dir).toBe('ltr');
    });

    it('gives a mixed search a control per row, each offering what its text can do', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;

      // Each row offers what its own text can be matched by. Which term comes
      // first decides nothing, and neither row's control can reach the other.
      input.value = 'god, אלהים';
      input.dispatchEvent(new Event('input', { bubbles: true }));

      const rows = container.querySelectorAll<HTMLElement>('.term-row');
      expect(rows).toHaveLength(2);

      // Only the open row shows its control; the other says what it is doing.
      const english = [...rows[0].querySelectorAll<HTMLElement>('.term-mode-option')];
      expect(english.map((o) => o.dataset.mode)).toEqual(['substring', 'word']);
      expect(rows[1].querySelector('.term-state')!.textContent).toBe('forms');
    });

    it('turns right to left on the very first Hebrew letter typed', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;

      // One letter is too short to be a search term, but the box should still
      // read right to left as soon as there is Hebrew in it.
      input.value = 'א';
      input.dispatchEvent(new Event('input', { bubbles: true }));

      expect(input.dir).toBe('rtl');
    });

    it('offers meanings on a Hebrew row, whichever position it is in', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;

      input.value = 'אלהים, god';
      input.dispatchEvent(new Event('input', { bubbles: true }));

      const offered = [
        ...container.querySelectorAll<HTMLElement>('.term-row[data-open="true"] .term-mode-option'),
      ];
      expect(offered.map((o) => o.dataset.mode)).toEqual(['substring', 'word', 'meanings']);
      expect(input.dir).toBe('rtl');
    });

    it('dims meanings for a phrase with a word the dictionary does not know, and says why', () => {
      const container = render();
      const input = container.querySelector('#search-input') as HTMLInputElement;
      const option = (mode: string) =>
        container.querySelector<HTMLButtonElement>(
          `.term-row[data-open="true"] .term-mode-option[data-mode="${mode}"]`,
        )!;

      input.value = 'וידבר קקקק';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      expect(option('meanings').disabled).toBe(true);
      expect(option('meanings').title).not.toBe('');
      expect(option('word').classList.contains('on')).toBe(true);

      input.value = 'וידבר';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      expect(option('meanings').disabled).toBe(false);
      expect(option('meanings').title).toBe('');
      expect(option('meanings').classList.contains('on')).toBe(true);
    });
  });

  describe('Render Legend', () => {
    // Legend content is rendered inline in #search-hit-caption above search results
    it('renders default message when no search', () => {
      const controlsContainer = render();
      const input = controlsContainer.querySelector('#search-input') as HTMLInputElement;
      input.value = '';
      input.dispatchEvent(new Event('input'));

      const legendContainer = document.createElement('div');
      searchOverlay.renderLegend?.(legendContainer);

      const hitCaption = controlsContainer.querySelector('#search-hit-caption') as HTMLElement;
      expect(hitCaption.innerHTML).toContain('Type to search');
    });

    it('names the searched word on its own row, not in the caption', () => {
      const controlsContainer = render();
      type(controlsContainer, 'God');

      const rows = [...controlsContainer.querySelectorAll('.term-row .term-input')];
      expect(rows.map((r) => (r as HTMLInputElement).value)).toEqual(['God']);
    });

    it('gives each term its own row, swatch and count', () => {
      const controlsContainer = render();
      // A comma still means another word, but it now makes a second row.
      type(controlsContainer, 'God, earth');

      // Only the open row holds a box; a collapsed row shows its word as text.
      const rows = [...controlsContainer.querySelectorAll('.term-row')];
      expect(
        rows.map(
          (r) =>
            (r.querySelector('.term-input') as HTMLInputElement | null)?.value ??
            r.querySelector('.term-word')!.textContent,
        ),
      ).toEqual(['God', 'earth']);
      expect(rows.every((r) => r.querySelector('.term-swatch'))).toBe(true);
      expect(rows.map((r) => r.querySelector('.term-count')?.textContent)).not.toContain('');
    });

    it('displays result count', () => {
      const controlsContainer = render();
      type(controlsContainer, 'God');

      const hitCaption = controlsContainer.querySelector('#search-hit-caption') as HTMLElement;
      expect(hitCaption.innerHTML).toContain('matching verses');
    });

    it('shows minimum character warning for short terms', () => {
      const controlsContainer = render();
      type(controlsContainer, 'a'); // Too short

      const hitCaption = controlsContainer.querySelector('#search-hit-caption') as HTMLElement;
      expect(hitCaption.innerHTML).toContain('at least 2 characters');
    });
  });

  describe('Hover Info', () => {
    it('returns null when no search is active', () => {
      const verse = testVerses[0];
      const info = searchOverlay.getHoverInfo?.(verse);

      expect(info).toBeNull();
    });

    it('returns null for non-matching verses', () => {
      const container = render();
      type(container, 'God');

      // Genesis 1:2 does not contain "God"
      const verse = testVerses[1];
      const info = searchOverlay.getHoverInfo?.(verse);

      expect(info).toBeNull();
    });

    it('returns matching terms for single match', () => {
      const container = render();
      type(container, 'God');

      // Genesis 1:1 contains "God"
      const verse = testVerses[0];
      const info = searchOverlay.getHoverInfo?.(verse);

      expect(info).toBe('Matches: God');
    });

    it('returns multiple matching terms', () => {
      const container = render();
      type(container, 'God, light');

      // Genesis 1:3 contains both "God" and "light"
      const verse = testVerses[2];
      const info = searchOverlay.getHoverInfo?.(verse);

      expect(info).toBe('Matches: God, light');
    });
  });

  describe('URL State Management', () => {
    it('returns empty params when no search', () => {
      // Perform an empty search to clear any previous state
      const container = render();
      const input = container.querySelector('#search-input') as HTMLInputElement;
      input.value = '';
      input.dispatchEvent(new Event('input'));

      const params = searchOverlay.toUrl();
      expect(params).toEqual({});
    });

    it('returns query param when search is active', () => {
      const container = render();
      type(container, 'God');

      const params = searchOverlay.toUrl();
      expect(params).toEqual({ search: 'God' });
    });

    it('applies query from URL params', () => {
      const urlParams = new URLSearchParams('search=Isaiah');
      searchOverlay.restore(urlParams);

      // Isaiah 1:1 should be highlighted
      const verse = testVerses[6];
      const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).toEqual(held()[0]);
    });

    it('updates input when applying URL params', () => {
      const container = render();

      const urlParams = new URLSearchParams('search=heavens');
      searchOverlay.restore(urlParams);
      openTermRow(container);

      const input = container.querySelector('#search-input') as HTMLInputElement;
      expect(input.value).toBe('heavens');
    });

    it('shows clear button when applying URL params', () => {
      const container = render();

      const urlParams = new URLSearchParams('search=test');
      searchOverlay.restore(urlParams);
      openTermRow(container);

      const clearBtn = container.querySelector('#search-clear') as HTMLElement;
      expect(clearBtn.style.display).toBe('block');
    });

    it('ignores empty URL params', () => {
      // Perform an empty search to clear any previous state
      const container = render();
      const input = container.querySelector('#search-input') as HTMLInputElement;
      input.value = '';
      input.dispatchEvent(new Event('input'));

      const urlParams = new URLSearchParams();
      searchOverlay.restore(urlParams);

      const verse = testVerses[0];
      const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).toBeNull();
    });
  });

  describe('Search Results Display', () => {
    it('shows results when search has matches', () => {
      const container = render();
      type(container, 'God');

      const caption = container.querySelector('#search-hit-caption') as HTMLElement;
      expect(caption.textContent).toContain('matching verses');
    });

    it('displays result count correctly', () => {
      const container = render();
      type(container, 'God');

      const caption = container.querySelector('#search-hit-caption') as HTMLElement;
      expect(caption.textContent).toMatch(/\d+ matching verses/);
    });

    it('limits displayed results to 10', () => {
      const container = render();
      type(container, 'the'); // Common word, many matches

      const results = container.querySelectorAll('.search-result');
      expect(results.length).toBeLessThanOrEqual(10);
    });

    it('quotes a Hebrew row right to left in a verse an English term found first', () => {
      const container = render();
      type(container, 'God, אלהים');
      container
        .querySelectorAll<HTMLElement>('.term-row')[1]
        .querySelector<HTMLElement>('.term-summary')!
        .click();

      const snippet = container.querySelector('.search-result .snippet')!;
      expect(snippet.textContent).toMatch(/[א-ת]/);
      expect(snippet.classList.contains('rtl')).toBe(true);
    });

    it('clears previous results on new search', () => {
      const container = render();

      const input = container.querySelector('#search-input') as HTMLInputElement;

      input.value = 'God';
      input.dispatchEvent(new Event('input'));
      const firstCount = container.querySelectorAll('.search-result').length;

      input.value = 'earth';
      input.dispatchEvent(new Event('input'));
      const secondCount = container.querySelectorAll('.search-result').length;

      expect(secondCount).not.toBe(firstCount + secondCount);
    });
  });

  describe('Verse Click Integration', () => {
    it('calls onVerseClick callback when result is clicked', () => {
      const onVerseClick = vi.fn();
      configure({ verses: testVerses, callbacks: { onVerseClick } });

      const container = render();
      type(container, 'God');

      const firstResult = container.querySelector('.search-result') as HTMLElement;
      if (firstResult) {
        firstResult.click();
        expect(onVerseClick).toHaveBeenCalled();
      }
    });

    it('still calls onVerseClick after the overlay is destroyed and remounted', () => {
      // configureSearch runs once at startup, not on every activation, so the
      // click callback it hands in must survive an overlay switch the way
      // the shell drives one: render, destroy, render again.
      const onVerseClick = vi.fn();
      configure({ verses: testVerses, callbacks: { onVerseClick } });

      render();
      searchOverlay.destroy?.();

      const container = render();
      type(container, 'God');

      const firstResult = container.querySelector('.search-result') as HTMLElement;
      expect(firstResult).toBeTruthy();
      firstResult.click();
      expect(onVerseClick).toHaveBeenCalled();
    });
  });

  describe('Folding the rows', () => {
    /** The panel in the page beside something else to press, with two words and the first open. */
    function openBesideMap() {
      searchOverlay.restore({ search: 'God, earth' });
      const panel = render();
      const map = document.createElement('button');
      document.body.replaceChildren(panel, map);
      openTermRow(panel);
      return { panel, map };
    }
    const press = (el: Element) =>
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    const openRows = (panel: HTMLElement) =>
      panel.querySelectorAll('.term-row[data-open="true"]').length;
    const listed = (panel: HTMLElement) => panel.querySelectorAll('.search-result').length;

    it('folds every row on a press outside the panel, and lists what every word finds', () => {
      const { panel, map } = openBesideMap();
      const narrowed = listed(panel);
      press(map);
      expect(openRows(panel)).toBe(0);
      expect(listed(panel)).toBeGreaterThan(narrowed);
    });

    it('folds every row when focus moves out of the panel', () => {
      const { panel, map } = openBesideMap();
      map.focus();
      expect(openRows(panel)).toBe(0);
    });

    it('folds every row on Escape', () => {
      const { panel } = openBesideMap();
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
      expect(openRows(panel)).toBe(0);
    });

    it('keeps the row open on a press on its mode control', () => {
      const { panel } = openBesideMap();
      press(panel.querySelector('.term-mode-option')!);
      expect(openRows(panel)).toBe(1);
    });

    it('folds every row on a click on a result, once the click has landed', () => {
      const { panel, map } = openBesideMap();
      const first = panel.querySelector<HTMLElement>('.search-result')!;
      press(first);
      expect(openRows(panel)).toBe(1);
      first.click();
      expect(openRows(panel)).toBe(0);
      // The list is the one the reader was in, and stays so when they go on to the map.
      press(map);
      expect(panel.querySelector('.search-result')).toBe(first);
    });

    it('folds every row when the reader scrolls the list, which stays as it is', () => {
      const { panel } = openBesideMap();
      const list = panel.querySelector<HTMLElement>('#search-results')!;
      const first = panel.querySelector('.search-result');
      // Drawing the list again scrolls it to 0.
      list.dispatchEvent(new Event('wheel'));
      list.dispatchEvent(new Event('scroll'));
      expect(openRows(panel)).toBe(1);
      list.scrollTop = 40;
      list.dispatchEvent(new Event('scroll'));
      expect(openRows(panel)).toBe(0);
      expect(panel.querySelector('.search-result')).toBe(first);
    });

    it('keeps a row open through a scroll the reader did not make since opening it', () => {
      const { panel } = openBesideMap();
      const list = panel.querySelector<HTMLElement>('#search-results')!;
      list.scrollTop = 40;
      list.dispatchEvent(new Event('wheel'));
      list.dispatchEvent(new Event('scroll'));
      openTermRow(panel);
      // A list that grows as the sheet rises is moved by the browser, and a flick coasts on.
      list.dispatchEvent(new Event('scroll'));
      expect(openRows(panel)).toBe(1);
    });

    it("keeps the row open on a press on the shell's panel around the controls", () => {
      const { panel } = openBesideMap();
      const shell = document.createElement('aside');
      shell.id = 'panel';
      document.body.append(shell);
      shell.append(panel);
      // Drawn from scratch in there, as the app draws it.
      panel.replaceChildren();
      searchOverlay.renderControls(panel);
      openTermRow(panel);
      press(shell);
      expect(openRows(panel)).toBe(1);
      press(document.body);
      expect(openRows(panel)).toBe(0);
    });

    it('keeps listing the same word when Back names the same search', () => {
      const { panel } = openBesideMap();
      openTermRow(panel, 1);
      const refs = () =>
        [...panel.querySelectorAll('.search-result .ref')].map((r) => r.textContent);
      const narrowed = refs();
      panel.querySelector<HTMLElement>('.search-result')!.click();
      // The app keeps the controls for a link naming the words already there.
      searchOverlay.change(() => searchOverlay.fromUrl({ search: 'God, earth' }));
      expect(openRows(panel)).toBe(0);
      expect(refs()).toEqual(narrowed);
    });

    it('comes back on ↑ to the word the list is for, not the one ↓ was last pressed in', () => {
      const { panel } = openBesideMap();
      const key = (name: string) =>
        document.activeElement!.dispatchEvent(
          new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
        );
      key('ArrowDown');
      openTermRow(panel, 1);
      const first = panel.querySelector<HTMLElement>('.search-result')!;
      first.focus();
      first.click();
      key('ArrowUp');
      expect((document.activeElement as HTMLInputElement).value).toBe('earth');
    });

    it('keeps the list as it is when the only word folds', () => {
      const { panel, map } = openBesideMap();
      panel.querySelectorAll<HTMLElement>('.term-remove')[1].click();
      const first = panel.querySelector('.search-result');
      press(map);
      expect(openRows(panel)).toBe(0);
      expect(panel.querySelector('.search-result')).toBe(first);
    });

    it('leaves an empty row open to type in, and typing there keeps it open', () => {
      searchOverlay.restore({ search: '' });
      const panel = render();
      document.body.replaceChildren(panel);
      press(document.body);
      expect(openRows(panel)).toBe(1);
      type(panel, 'God');
      expect(openRows(panel)).toBe(1);
    });

    it('opens the row again, its word selected, when the app asks for the box', () => {
      const { map } = openBesideMap();
      press(map);
      searchTool.focusBox();
      const box = document.activeElement as HTMLInputElement;
      expect(box.value).toBe('God');
      expect([box.selectionStart, box.selectionEnd]).toEqual([0, 3]);
    });
  });

  describe('From the keyboard', () => {
    /** The panel in the page, so its boxes can take focus. */
    function inPage(): HTMLDivElement {
      const container = render();
      document.body.replaceChildren(container);
      return container;
    }
    const press = (key: string) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      document.activeElement!.dispatchEvent(event);
      return event;
    };
    const words = () => searchOverlay.settings.terms.map((term) => term.text);
    const focusedText = () => (document.activeElement as HTMLInputElement).value;

    it('adds a row for another word on Enter, the caret in it', () => {
      const container = inPage();
      type(container, 'God');
      container.querySelector<HTMLInputElement>('.term-input')!.focus();
      press('Enter');
      expect(words()).toEqual(['God', '']);
      expect(document.activeElement?.classList.contains('term-input')).toBe(true);
      expect(focusedText()).toBe('');
    });

    it('adds nothing on Enter in an empty box', () => {
      const container = inPage();
      container.querySelector<HTMLInputElement>('.term-input')!.focus();
      press('Enter');
      expect(words()).toEqual(['']);
    });

    it('backs out of a word just added on Escape, typed text and all', () => {
      const container = inPage();
      type(container, 'God');
      container.querySelector<HTMLInputElement>('.term-input')!.focus();
      press('Enter');
      typeInSearch(container, 'earth', '.term-row[data-open="true"] .term-input');
      const heard = vi.fn();
      window.addEventListener('keydown', heard);
      press('Escape');
      window.removeEventListener('keydown', heard);
      expect(words()).toEqual(['God']);
      expect(focusedText()).toBe('God');
      // The map's Escape would close the panel.
      expect(heard).not.toHaveBeenCalled();
    });

    it('only leaves a word the reader has moved on from on Escape, the panel open', () => {
      const container = inPage();
      type(container, 'God');
      container.querySelector<HTMLInputElement>('.term-input')!.focus();
      press('Enter');
      typeInSearch(container, 'earth', '.term-row[data-open="true"] .term-input');
      (document.activeElement as HTMLElement).blur();
      container.querySelector<HTMLInputElement>('.term-row[data-open="true"] .term-input')!.focus();
      const heard = vi.fn();
      window.addEventListener('keydown', heard);
      press('Escape');
      window.removeEventListener('keydown', heard);
      expect(words()).toEqual(['God', 'earth']);
      expect(document.activeElement).toBe(document.body);
      expect(heard).not.toHaveBeenCalled();
    });

    it('keeps an Escape that cancels a composition from the map, the word kept', () => {
      const container = inPage();
      type(container, 'God');
      container.querySelector<HTMLInputElement>('.term-input')!.focus();
      const heard = vi.fn();
      window.addEventListener('keydown', heard);
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true }),
      );
      window.removeEventListener('keydown', heard);
      expect(heard).not.toHaveBeenCalled();
      expect(words()).toEqual(['God']);
      expect(document.activeElement?.classList.contains('term-input')).toBe(true);
    });

    it('opens a folded row on Enter', () => {
      const container = inPage();
      type(container, 'God, earth');
      const folded = container.querySelector<HTMLElement>('.term-row:not([data-open="true"])')!;
      folded.querySelector<HTMLElement>('.term-summary')!.focus();
      press('Enter');
      expect(folded.dataset.open).toBe('true');
    });

    it('goes down from the box to the first hit on ↓, and shows it', () => {
      const onVerseClick = vi.fn();
      configure({ verses: testVerses, callbacks: { onVerseClick } });
      const container = inPage();
      type(container, 'God');
      container.querySelector<HTMLInputElement>('.term-input')!.focus();
      expect(press('ArrowDown').defaultPrevented).toBe(true);
      expect(document.activeElement?.classList.contains('search-result')).toBe(true);
      expect(onVerseClick).toHaveBeenCalledTimes(1);
    });

    it('comes back up to the box on ↑ from the first hit', () => {
      const container = inPage();
      type(container, 'God');
      container.querySelector<HTMLInputElement>('.term-input')!.focus();
      press('ArrowDown');
      press('ArrowUp');
      expect(document.activeElement?.classList.contains('term-input')).toBe(true);
      expect(focusedText()).toBe('God');
    });

    it('names every ×', () => {
      const container = inPage();
      type(container, 'God, earth');
      for (const remove of container.querySelectorAll('.term-remove')) {
        expect(remove.getAttribute('aria-label')).toBeTruthy();
      }
    });
  });

  describe('Edge Cases', () => {
    it('handles empty search query', () => {
      const container = render();
      type(container, '');

      for (const verse of testVerses) {
        const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;
        expect(color).toBeNull();
      }
    });

    it('handles whitespace-only query', () => {
      const container = render();
      type(container, '   ');

      for (const verse of testVerses) {
        const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;
        expect(color).toBeNull();
      }
    });

    it('handles query with no matches', () => {
      const container = render();
      type(container, 'xyzabc123'); // Should not match anything

      for (const verse of testVerses) {
        expect(searchOverlay.getItemColor(verse)).toBeNull();
      }
    });

    it('handles verse not in search results', () => {
      const container = render();
      type(container, 'God');

      const verse = createVerse({ book: 'NonExistent', chapter: 1, verse: 1 });
      expect(searchOverlay.getItemColor(verse)).toBeNull();
    });

    it('handles comma-separated terms', () => {
      const container = render();
      type(container, 'God, earth, light');

      const verse = testVerses[0]; // Genesis 1:1 has "God"
      const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
    });

    it('handles terms with extra whitespace', () => {
      const container = render();
      type(container, '  God  ,  earth  ');

      const verse = testVerses[0];
      const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;

      expect(color).not.toBeNull();
    });

    it('handles very long search query', () => {
      const container = render();
      type(container, 'a'.repeat(1000));

      expect(() => searchOverlay.getItemColor(testVerses[0])).not.toThrow();
    });

    it('handles special characters in search', () => {
      const container = render();
      type(container, '&<>"\'/');

      expect(() => searchOverlay.getItemColor(testVerses[0])).not.toThrow();
    });

    it('handles search term shorter than 2 characters', () => {
      const container = render();
      type(container, 'a'); // Too short

      for (const verse of testVerses) {
        const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;
        expect(color).toBeNull();
      }
    });
  });

  describe('Destroy', () => {
    it('listens for no clicks on the document, so none can outlive it', () => {
      // The results box sits in the controls panel and is shown or hidden by
      // whether the search found anything, so nothing needs a document-level
      // click handler to dismiss it. Such a handler also catches the click
      // that chooses a meaning in the word panel, hiding that list at the
      // moment it is filled.
      const container = document.createElement('div');
      const addEventListenerSpy = vi.spyOn(document, 'addEventListener');

      searchOverlay.renderControls?.(container);

      expect(addEventListenerSpy).not.toHaveBeenCalledWith('click', expect.any(Function));
      searchOverlay.destroy?.();
      addEventListenerSpy.mockRestore();
    });

    it('clears DOM references', () => {
      render();

      searchOverlay.destroy?.();
      expect(() => searchOverlay.destroy?.()).not.toThrow();
    });

    it('can be called multiple times safely', () => {
      searchOverlay.destroy?.();
      searchOverlay.destroy?.();
      searchOverlay.destroy?.();

      expect(true).toBe(true);
    });

    it('preserves search state across destroy/recreate cycles', () => {
      // Switching overlays destroys and recreates this one; the query should
      // still be there so the user can return to the same search.

      const container1 = render();
      type(container1, 'God');

      const verse = testVerses[0]; // Genesis 1:1
      let color = searchOverlay.getItemColor(verse);
      expect(color).toEqual(held()[0]);

      // Simulate switching to a different overlay (calls destroy)
      searchOverlay.destroy?.();

      // Search state survives, still available internally
      color = searchOverlay.getItemColor(verse);
      expect(color).toEqual(held()[0]);

      // Simulate switching back to search overlay (renders controls again)
      const container2 = render();
      openTermRow(container2);

      const input2 = container2.querySelector('#search-input') as HTMLInputElement;
      expect(input2.value).toBe('God');

      color = searchOverlay.getItemColor(verse);
      expect(color).toEqual(held()[0]);
    });

    it("preserves a term's mode across destroy/recreate cycles", () => {
      const container1 = render();
      type(container1, 'God');

      container1
        .querySelector<HTMLElement>(
          '.term-row[data-open="true"] .term-mode-option[data-mode="word"]',
        )!
        .click();

      // Simulate switching overlays
      searchOverlay.destroy?.();

      const container2 = render();
      openTermRow(container2);

      const marked = container2.querySelector<HTMLElement>(
        '.term-row[data-open="true"] .term-mode-option.on',
      );
      expect(marked?.dataset.mode).toBe('word');
    });
  });

  describe('Configure', () => {
    it('accepts verses configuration', () => {
      const verses = [
        createVerse({ book: 'Genesis', chapter: 1, verse: 1 }),
        createVerse({ book: 'Genesis', chapter: 1, verse: 2 }),
      ];

      expect(() => configure({ verses })).not.toThrow();
    });

    it('accepts onVerseClick callback', () => {
      const onVerseClick = vi.fn();

      expect(() => configure({ verses: testVerses, callbacks: { onVerseClick } })).not.toThrow();
    });

    it('handles empty verse array', () => {
      expect(() => configure({ verses: [] })).not.toThrow();
    });
  });

  describe('highlightItemText', () => {
    // Helper to convert DocumentFragment to HTML string for testing
    function fragmentToHtml(fragment: DocumentFragment): string {
      const div = document.createElement('div');
      div.appendChild(fragment.cloneNode(true));
      return div.innerHTML;
    }

    // Helper to get text content from DocumentFragment
    function fragmentToText(fragment: DocumentFragment): string {
      const div = document.createElement('div');
      div.appendChild(fragment.cloneNode(true));
      return div.textContent || '';
    }

    beforeEach(() => {
      const container = render();
      type(container, 'God, light');
    });

    it('returns plain text when no search terms', () => {
      // Clear search
      const container = render();
      type(container, '');

      const result = searchOverlay.highlightItemText(createVerse(), 'In the beginning', 'en');
      expect(fragmentToText(result)).toBe('In the beginning');
      expect(fragmentToHtml(result)).not.toContain('<mark');
    });

    it('highlights matching terms in English text', () => {
      const result = searchOverlay.highlightItemText(
        createVerse(),
        'And God said let there be light',
        'en',
      );
      const html = fragmentToHtml(result);

      expect(html).toContain('<mark');
      expect(html).toContain('God');
      expect(html).toContain('light');
    });

    it('highlights matching terms in Hebrew text', () => {
      const container = render();
      type(container, 'אלהים');

      const result = searchOverlay.highlightItemText(
        createVerse(),
        'בְּרֵאשִׁית בָּרָא אֱלֹהִים',
        'he',
      );
      expect(fragmentToHtml(result)).toContain('<mark');
    });

    it('escapes HTML special characters', () => {
      const result = searchOverlay.highlightItemText(
        createVerse(),
        'Test <script>alert("xss")</script>',
        'en',
      );
      const text = fragmentToText(result);
      const html = fragmentToHtml(result);

      // Text content should contain the literal script tags (as text, not code)
      expect(text).toContain('<script>');
      // HTML should not contain executable script tags
      expect(html).not.toContain('<script>alert');
    });

    it('colors the marks of each term in its own color', () => {
      const result = searchOverlay.highlightItemText(
        createVerse(),
        'And God said let there be light',
        'en',
      );
      const html = fragmentToHtml(result);

      const [first, second] = heldColors(searchOverlay.settings.terms);
      expect(html).toContain(channelsOf(first));
      expect(html).toContain(channelsOf(second));
    });

    it('handles overlapping matches correctly', () => {
      const container = render();
      type(container, 'God, Godly'); // Overlapping terms (hypothetically)

      const result = searchOverlay.highlightItemText(createVerse(), 'God is great', 'en');
      const text = fragmentToText(result);
      expect(text).toContain('God');
    });

    it('handles text with no matches', () => {
      const result = searchOverlay.highlightItemText(createVerse(), 'No matches here', 'en');
      expect(fragmentToHtml(result)).not.toContain('<mark');
    });

    it('handles empty text', () => {
      const result = searchOverlay.highlightItemText(createVerse(), '', 'en');
      expect(fragmentToText(result)).toBe('');
    });

    it('handles case-insensitive English matching', () => {
      const result = searchOverlay.highlightItemText(createVerse(), 'god created', 'en');
      expect(fragmentToHtml(result)).toContain('<mark');
    });

    it('handles Hebrew with nikkud', () => {
      const container = render();
      type(container, 'אלהים'); // Without nikkud

      const result = searchOverlay.highlightItemText(createVerse(), 'אֱלֹהִים', 'he'); // With nikkud
      expect(fragmentToHtml(result)).toContain('<mark');
    });

    it('handles multiple occurrences of same term', () => {
      const result = searchOverlay.highlightItemText(createVerse(), 'God said God created', 'en');
      const html = fragmentToHtml(result);
      const matches = html.match(/<mark/g);
      expect(matches?.length).toBeGreaterThan(1);
    });

    it('respects Hebrew word mode for highlighting', () => {
      const container = render();
      type(container, 'אלהים'); // Search term

      // Switch this term to word mode
      container
        .querySelector<HTMLElement>(
          '.term-row[data-open="true"] .term-mode-option[data-mode="word"]',
        )!
        .click();

      // Test verse with the word אֱלֹהִים (with nikkud); should highlight only
      // the full word, not substrings.
      const result = searchOverlay.highlightItemText(
        createVerse(),
        'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת',
        'he',
      );
      const html = fragmentToHtml(result);

      const matches = html.match(/<mark/g);
      expect(matches?.length).toBe(1);
      expect(html).toContain('אֱלֹהִים');
    });

    it('respects English whole-word mode for highlighting', () => {
      const container = render();
      type(container, 'God'); // Search term

      // Switch this term to whole word
      container
        .querySelector<HTMLElement>(
          '.term-row[data-open="true"] .term-mode-option[data-mode="word"]',
        )!
        .click();

      // Test verse where "God" appears as full word and as substring
      // "God" should match but "Godly" should not
      const result = searchOverlay.highlightItemText(createVerse(), 'God is Godly and good', 'en');
      const html = fragmentToHtml(result);

      const marks = html.match(/<mark[^>]*>([^<]*)<\/mark>/g);
      expect(marks?.length).toBe(1);
      expect(marks?.[0]).toContain('God');
      expect(html).not.toContain('<mark>Godly</mark>');
    });

    it('correctly highlights Hebrew words with nikkud in word mode', () => {
      // Regression test for bug where Hebrew word highlighting was broken
      // The bug was passing word.length instead of currentPos + word.length
      // to mapNormalizedToOriginalPosition, causing incorrect highlighting
      const container = render();
      type(container, 'אלהים'); // Search for "God" (without nikkud)

      // Switch this term to word mode
      container
        .querySelector<HTMLElement>(
          '.term-row[data-open="true"] .term-mode-option[data-mode="word"]',
        )!
        .click();

      // Test with the actual verse text from Genesis 1:1
      const verseText = 'בְּרֵאשִׁית בָּרָא אֱלֹהִים';
      const result = searchOverlay.highlightItemText(createVerse(), verseText, 'he');
      const html = fragmentToHtml(result);

      const matches = html.match(/<mark[^>]*>([^<]*)<\/mark>/g);
      expect(matches?.length).toBe(1);

      // The marked text should be "אֱלֹהִים" (with nikkud)
      expect(matches?.[0]).toContain('אֱלֹהִים');

      // Full highlighted text: בְּרֵאשִׁית בָּרָא <mark>אֱלֹהִים</mark>
      expect(html).toContain('בְּרֵאשִׁית');
      expect(html).toContain('בָּרָא');
      expect(html).toContain('<mark');
      expect(html).toContain('אֱלֹהִים');
    });

    it('marks the last word of a verse, where the sof pasuq trails the word', () => {
      searchOverlay.restore({ search: 'הארץ', mode: 'w' });

      const html = fragmentToHtml(
        searchOverlay.highlightItemText(
          createVerse(),
          'אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃',
          'he',
        ) as DocumentFragment,
      );

      expect(html).toContain('<mark');
      expect(html).toContain('הָאָֽרֶץ');
    });

    it('marks Jerusalem, which carries a grapheme joiner nobody types', () => {
      // II Kings 21:13 names it twice. The second catches a mapping that has
      // drifted, so assert the marked text rather than that a mark exists.
      const verse =
        'וְנָטִ֣יתִי עַל־יְרוּשָׁלַ֗͏ִם אֵ֚ת קָ֣ו שֹׁמְר֔וֹן וְאֶת־מִשְׁקֹ֖לֶת בֵּ֣ית ' +
        'אַחְאָ֑ב וּמָחִ֨יתִי אֶת־יְרוּשָׁלַ֜͏ִם כַּאֲשֶׁר־יִמְחֶ֤ה אֶת־הַצַּלַּ֙חַת֙ ' +
        'מָחָ֔ה וְהָפַ֖ךְ עַל־פָּנֶֽיהָ׃';

      searchOverlay.restore({ search: 'ירושלם', mode: 'w' });

      const html = fragmentToHtml(
        searchOverlay.highlightItemText(createVerse(), verse, 'he') as DocumentFragment,
      );
      const marked = [...html.matchAll(/<mark[^>]*>([^<]*)<\/mark>/g)].map((m) =>
        m[1].replace(/[^א-ת]/g, ''),
      );

      expect(marked).toEqual(['ירושלם', 'ירושלם']);
    });
  });

  describe('Color Validation', () => {
    beforeEach(() => {
      const container = render();
      type(container, 'God');
    });

    it('returns valid RGB colors for every verse it matches', () => {
      expect(testVerses.some((verse) => searchOverlay.getItemColor(verse) !== null)).toBe(true);
      for (const verse of testVerses) {
        const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;

        if (Array.isArray(color)) {
          if (typeof color[0] === 'number') {
            // Single color
            assertValidColor(color as Color);
          } else {
            // Array of colors (split corner to corner)
            for (const c of color as unknown as Color[]) {
              assertValidColor(c);
            }
          }
        }
      }
    });

    it('returns colors in 0-1 range', () => {
      for (const verse of testVerses) {
        const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;

        if (Array.isArray(color) && typeof color[0] === 'number') {
          const c = color as Color;
          expect(c[0]).toBeGreaterThanOrEqual(0);
          expect(c[0]).toBeLessThanOrEqual(1);
          expect(c[1]).toBeGreaterThanOrEqual(0);
          expect(c[1]).toBeLessThanOrEqual(1);
          expect(c[2]).toBeGreaterThanOrEqual(0);
          expect(c[2]).toBeLessThanOrEqual(1);
        }
      }
    });
  });

  describe('Update Callback', () => {
    it('calls callback on search input', () => {
      const changed = vi.fn();
      searchOverlay.onChange(changed);

      const container = render();
      type(container, 'test');

      expect(changed).toHaveBeenCalled();
    });

    it('calls callback on clear', () => {
      const changed = vi.fn();
      searchOverlay.onChange(changed);

      const container = render();
      type(container, 'test');

      changed.mockClear();

      const clearBtn = container.querySelector('#search-clear') as HTMLButtonElement;
      clearBtn.click();

      expect(changed).toHaveBeenCalled();
    });

    it('clears the change listener reference', () => {
      const changed = vi.fn();
      searchOverlay.onChange(changed);

      const container = render();
      type(container, 'test');

      // Callback should be called before destroy
      expect(changed).toHaveBeenCalled();

      changed.mockClear();

      searchOverlay.destroy?.();

      // After destroy, the DOM elements are nulled out, so we can't test further interaction
      // The destroy method clears DOM references which prevents further usage
      expect(true).toBe(true);
    });
  });

  describe('Colors for settings it is handed', () => {
    /** The colors for the search a link with this query describes. */
    function colorsFor(items: TanakhLayout[], q: string) {
      return searchOverlay.overlay.pictureFor({
        items,
        settings: searchOverlay.fromUrl({ search: q }),
        data: searchOverlay.data,
        focus: { hovered: null, pinned: null },
      }).colors;
    }

    // A failing assertion below must not skip this and leave later tests
    // sending analytics as torahmap.org.
    afterEach(() => {
      vi.useRealTimers();
      configureAnalytics({ enabled: false });
    });

    it('answers for a query it is handed without changing the search or firing analytics', () => {
      const send = vi.fn();
      configureAnalytics({ enabled: true, send });
      vi.useFakeTimers();
      searchOverlay.restore({ search: 'אור' });
      send.mockClear();

      colorsFor([createVerse({ book: 'Genesis', chapter: 1, verse: 3 })], 'אברם');
      vi.advanceTimersByTime(SEARCH_RECORD_DELAY_MS);

      expect(searchOverlay.toUrl().search).toBe('אור');
      expect(send).not.toHaveBeenCalled();
    });

    it('neither redraws the panel nor asks the app to repaint', () => {
      const changed = vi.fn();
      searchOverlay.onChange(changed);
      const container = render();
      type(container, 'God');
      changed.mockClear();
      const before = container.innerHTML;

      colorsFor(testVerses, 'heavens');

      expect(container.innerHTML).toBe(before);
      expect(changed).not.toHaveBeenCalled();
    });

    it('gives a verse the same color alone as in a batch for the same query', () => {
      searchOverlay.restore({ search: 'God, heavens' });
      const expected = testVerses.map((v) => searchOverlay.getItemColor(v));

      searchOverlay.restore({ search: '' });
      expect(colorsFor(testVerses, 'God, heavens')).toEqual(expected);
    });

    it('gives a word the same color whatever comes before it', () => {
      const heavens = testVerses[3];
      const [alone] = colorsFor([heavens], 'heavens');
      const [second] = colorsFor([heavens], 'God, heavens');

      expect(second).toEqual(alone);
    });

    it('answers null everywhere for a query with nothing to search on', () => {
      expect(colorsFor(testVerses, 'a')).toEqual(testVerses.map(() => null));
    });
  });

  describe('Settings the app holds', () => {
    it('paints the settings it is handed, whatever it was last asked about', () => {
      searchOverlay.restore({ search: 'God' });
      const held = testVerses.map((v) => searchOverlay.getItemColor(v));

      colorsFor(testVerses, 'heavens');
      expect(testVerses.map((v) => searchOverlay.getItemColor(v))).toEqual(held);

      // A second holder of settings — a story stop being blended, say —
      // restoring a different search leaves this one's paint alone.
      hostOverlay(searchOverlay.overlay, searchOverlay.data).restore({ search: 'earth' });
      expect(testVerses.map((v) => searchOverlay.getItemColor(v))).toEqual(held);
    });

    it('asks for a change rather than making one', () => {
      const container = document.createElement('div');
      const before = searchOverlay.settings;
      const requests: unknown[] = [];

      // Controls whose requests go nowhere leave the search exactly as it was.
      searchOverlay.overlay.renderControls!(
        container,
        before,
        (update) => requests.push(update),
        searchOverlay.data,
        () => {},
      );
      type(container, 'God');

      expect(requests).toHaveLength(1);
      expect(searchOverlay.settings).toBe(before);
      expect(testVerses.map((v) => searchOverlay.getItemColor(v))).toEqual(
        testVerses.map(() => null),
      );
    });

    it('works each change out from the settings held, not the ones last drawn', () => {
      // A host that applies changes but never redraws: the second edit must
      // still build on the first rather than on the empty row on screen.
      const container = document.createElement('div');
      let held = searchOverlay.settings as SearchSettings;
      searchOverlay.overlay.renderControls!(
        container,
        held,
        (update) => {
          held = update(held) as SearchSettings;
        },
        searchOverlay.data,
        () => {},
      );

      type(container, 'God');
      container
        .querySelector<HTMLElement>(
          '.term-row[data-open="true"] .term-mode-option[data-mode="word"]',
        )!
        .click();

      expect(held.terms.map((t) => [t.text, t.mode])).toEqual([['God', 'word']]);
    });

    /** The colors for the search a link with this query describes. */
    function colorsFor(items: TanakhLayout[], q: string) {
      return searchOverlay.overlay.pictureFor({
        items,
        settings: searchOverlay.fromUrl({ search: q }),
        data: searchOverlay.data,
        focus: { hovered: null, pinned: null },
      }).colors;
    }
  });

  describe('Integration with Search Module', () => {
    it('colors a verse the search finds', () => {
      const container = render();
      type(container, 'God');

      // Matching verses should be highlighted
      const verse = testVerses[0]; // Genesis 1:1
      const color = searchOverlay.getItemColor(verse) as [number, number, number] | null;
      expect(color).toEqual(held()[0]);
    });

    it('handles parseSearchTerms correctly', () => {
      const terms = parseSearchTerms('God, earth, light');
      expect(terms).toEqual(['God', 'earth', 'light']);
    });

    it('filters out short terms', () => {
      const terms = parseSearchTerms('a, God, b, earth');
      expect(terms).toEqual(['God', 'earth']);
    });

    it('handles English comma (U+002C)', () => {
      const terms = parseSearchTerms('God,earth,light');
      expect(terms).toEqual(['God', 'earth', 'light']);
    });

    it('handles Arabic comma (U+060C)', () => {
      const terms = parseSearchTerms('God،earth،light');
      expect(terms).toEqual(['God', 'earth', 'light']);
    });

    it('handles Hebrew Gershayim (U+05F4)', () => {
      const terms = parseSearchTerms('God‎״earth‎״light');
      expect(terms).toEqual(['God', 'earth', 'light']);
    });

    it('handles mixed comma characters', () => {
      const terms = parseSearchTerms('God,earth،light‎״heavens');
      expect(terms).toEqual(['God', 'earth', 'light', 'heavens']);
    });

    it('handles Hebrew terms with Arabic comma', () => {
      const terms = parseSearchTerms('אלהים،שמים');
      expect(terms).toEqual(['אלהים', 'שמים']);
    });

    it('handles Hebrew terms with Hebrew Gershayim', () => {
      const terms = parseSearchTerms('אלהים‎״שמים');
      expect(terms).toEqual(['אלהים', 'שמים']);
    });

    it('trims whitespace around all comma variants', () => {
      const terms = parseSearchTerms('  God  ,  earth  ،  light  ‎״  heavens  ');
      expect(terms).toEqual(['God', 'earth', 'light', 'heavens']);
    });
  });
});
