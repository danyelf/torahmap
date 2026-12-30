import { escapeHtml } from '@torahmap/utils';
import { PANEL_TITLES, type Panel } from './frame.ts';
import { PANEL_SHORTCUTS, shortcutLabel } from './shortcuts.ts';
import type { Site } from '@torahmap/kit/contracts/text.ts';

/** Where the story is: its stop, counted from one, and how many it has. */
export interface StoryPlace {
  number: number;
  total: number;
}

/** The menu item that returns to the story being read. */
export const CONTINUE_STORY = 'story';

/** The menu item that goes to the page introducing every map. */
export const HOME = 'home';

/** The menu item that shares the current view or story stop. */
export const SHARE = 'share';

// The menu offers a choice of overlays, where the open panel shows one; the
// rest match PANEL_TITLES.
const MENU_LABELS: Record<Panel, string> = { ...PANEL_TITLES, overlay: 'Overlays' };

const item = (action: string, label: string, detail = '', shortcut = ''): string =>
  `<button type="button" class="menu-item" data-action="${action}">${label}` +
  (detail ? ` <span class="menu-detail">${detail}</span>` : '') +
  (shortcut ? `<span class="menu-shortcut">${shortcut}</span>` : '') +
  `</button>`;

/** The menu: the site's name, then its items. Each item carries the action it takes; the click handler reads it. */
export function menuHtml(
  site: Site,
  place: StoryPlace & { title: string },
  panels: readonly Panel[],
  mac: boolean,
): string {
  return [
    `<h2 class="menu-title">${escapeHtml(site.page.name)}</h2>`,
    item(
      CONTINUE_STORY,
      `Continue story: ${escapeHtml(place.title)}`,
      `${place.number}/${place.total}`,
    ),
    item(SHARE, 'Share'),
    '<div class="menu-divider" role="separator"></div>',
    ...panels.map((panel) => {
      const letter = PANEL_SHORTCUTS[panel];
      return item(
        panel,
        escapeHtml(MENU_LABELS[panel]),
        '',
        letter ? shortcutLabel(letter, mac) : '',
      );
    }),
    ...(site.home
      ? [
          '<div class="menu-divider" role="separator"></div>',
          `<a class="menu-item" data-action="${HOME}" href="${escapeHtml(site.home)}">Torahmap home</a>`,
        ]
      : []),
  ].join('');
}
