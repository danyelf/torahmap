// A day in the Liturgy overlay's popup that has animated services: its link opens a menu of the
// liturgy map and each animation.

import { anchor } from '@torahmap/kit/text/links.ts';
import type { NamedLink } from '@torahmap/liturgy/animated/animationLinks.ts';
import { LITURGY_MAP_NAME, siddurIcon } from '@torahmap/liturgy/icons.ts';
import { closePopover, openPopover, POPOVER_CHOICE } from '../popover.ts';
import './dayMenu.css';

function choice({ name, href }: NamedLink, animated: boolean): HTMLAnchorElement {
  const link = anchor(href, name);
  link.className = POPOVER_CHOICE;
  link.prepend(siddurIcon(animated));
  link.addEventListener('click', closePopover);
  return link;
}

/** `holdPopup` keeps the popup from being redrawn while the menu is open; it returns the release. */
export function dayMenu(
  day: string,
  map: string,
  animations: readonly NamedLink[],
  holdPopup: () => () => void,
): HTMLAnchorElement {
  // Still a link to the map, for a click that asks for a new tab or window itself.
  const link = anchor(map, `${day}\u00a0▾`);
  link.append(siddurIcon(true));
  link.className = 'day-menu';
  link.setAttribute('aria-label', `${day}, animated`);
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    // A mouse click focuses the link too; let go, so the arrows stay the map's.
    if (e.detail > 0) link.blur();
    const menu = document.createElement('div');
    menu.setAttribute('aria-label', day);
    menu.append(
      choice({ name: LITURGY_MAP_NAME, href: map }, false),
      ...animations.map((animation) => choice(animation, true)),
    );
    openPopover(menu, { anchor: link, onClose: holdPopup() });
  });
  return link;
}
