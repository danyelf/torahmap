// THROWAWAY: tries, on a real phone, whether a swipe hides the browser's bar. Not for main.
//   ?bar=layer  a layer over the map takes the swipe while the bar shows
//   ?bar=player only the player's caption takes it, with nothing drawn over the map

const PHONE_SIDEWAYS = '(orientation: landscape) and (max-height: 500px) and (pointer: coarse)';
/** Less than this between the window and its largest is not a bar. */
const LEAST_BAR = 8;

const CSS = `
@media ${PHONE_SIDEWAYS} {
  html[data-bar] body { overflow: visible; height: calc(100lvh + 200px); }
  html[data-bar] .player-caption { touch-action: pan-y; }
}
.bar-layer { position: fixed; inset: 0 0 var(--player-height); z-index: 9; touch-action: pan-y;
  display: grid; place-items: center; background: rgba(0,0,0,.45); color: #fff; font-size: 16px; }
.bar-layer[hidden] { display: none; }
.bar-numbers { position: fixed; top: 4px; left: max(8px, env(safe-area-inset-left)); z-index: 11;
  font: 11px/1.4 ui-monospace, monospace; color: #8ec5f7; white-space: pre; pointer-events: none; }
.bar-large { position: fixed; top: 0; width: 0; height: 100lvh; visibility: hidden; }`;

export function showBarPrototype(): void {
  const way = new URLSearchParams(window.location.search).get('bar');
  if (way !== 'layer' && way !== 'player') return;
  document.documentElement.dataset.bar = way;
  const add = (tag: string, className = ''): HTMLElement => {
    const element = document.createElement(tag);
    element.className = className;
    return document.body.appendChild(element);
  };
  add('style').textContent = CSS;
  const large = add('div', 'bar-large');
  const numbers = add('div', 'bar-numbers');
  const layer = add('div', 'bar-layer');
  layer.textContent = '↑ Swipe up to hide the browser’s bar';
  const sideways = window.matchMedia(PHONE_SIDEWAYS);
  let dismissed = false;

  function show(): void {
    const bar = large.offsetHeight - window.innerHeight;
    if (!sideways.matches) dismissed = false;
    layer.hidden = way !== 'layer' || dismissed || !sideways.matches || bar < LEAST_BAR;
    numbers.textContent = `${way}  window ${window.innerHeight}  largest ${large.offsetHeight}  bar ${bar}  scrolled ${Math.round(window.scrollY)}`;
  }
  layer.addEventListener('click', () => {
    dismissed = true;
    show();
  });
  window.addEventListener('resize', show);
  window.addEventListener('scroll', show, { passive: true });
  sideways.addEventListener('change', show);
  show();
}
