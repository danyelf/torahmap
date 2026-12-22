// The services', sections' and prayers' names, painted on the map where the layout put them: they
// grow and move exactly as the squares do.

import { hebrewSpan } from '@torahmap/kit/labels/mapLabels.ts';
import { NAME_LINE_EM, type MapName } from './layout.ts';

// Smaller than this a name is noise; it fades out.
const MIN_PX = 3.5;

function nameElement(name: MapName): HTMLDivElement {
  const el = document.createElement('div');
  el.className = `map-name ${name.kind}-name`;
  el.append(hebrewSpan(name.he, 'map-name-he'), ' ');
  const en = document.createElement('span');
  en.textContent = name.en;
  en.style.fontFamily = 'var(--heading-font)';
  el.append(en);
  return el;
}

/** Draws `names` into `container`; the function returned moves them with the map. */
export function createMapNames(
  names: readonly MapName[],
  container: HTMLElement,
): (offset: { x: number; y: number }, zoom: number) => void {
  const drawn = names.map((name) => {
    const el = nameElement(name);
    // The labels layer stretches its children to its edges; a name is as big as its text.
    el.style.right = el.style.bottom = 'auto';
    // A length, not a factor: the larger Hebrew inherits it as is, so a line stays one row tall.
    el.style.lineHeight = `${NAME_LINE_EM}em`;
    container.append(el);
    return { el, name };
  });

  return (offset, zoom) => {
    for (const { el, name } of drawn) {
      const fontSize = name.size * zoom;
      el.style.fontSize = `${fontSize}px`;
      el.style.left = `${(name.x + offset.x) * zoom}px`;
      const top = name.kind === 'service' ? name.y : name.y + name.height;
      el.style.top = `${(top + offset.y) * zoom}px`;
      el.style.width = `${name.width * zoom}px`;
      el.style.opacity = fontSize < MIN_PX ? '0' : '';
    }
  };
}
