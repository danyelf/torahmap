// The icons that lead links to the liturgy map and to the animated services.

/** What a link beside the samech calls the liturgy map. */
export const LITURGY_MAP_NAME = 'Siddur';

const PLAY =
  '<circle cx="23" cy="23" r="8" fill="#1c1c1e" /><path d="M19.5 17.5v11l9-5.5z" fill="#ffd166" />';

/** A samech, for siddur; with a play mark for an animated one. */
export function siddurIcon(animated: boolean): Element {
  const template = document.createElement('template');
  const [x, y, size] = animated ? [14, 23.5, 25] : [16, 24.1, 27];
  template.innerHTML = `<svg class="siddur-icon" viewBox="0 0 32 32" width="18" height="18" aria-hidden="true"><rect x="0.5" y="0.5" width="31" height="31" rx="6" fill="#1c1c1e" stroke="#444" /><text x="${x}" y="${y}" font-size="${size}" font-weight="700" font-style="normal" text-anchor="middle" fill="#6cb2f7" font-family="Times New Roman, serif">ס</text>${animated ? PLAY : ''}</svg>`;
  return template.content.firstElementChild!;
}
