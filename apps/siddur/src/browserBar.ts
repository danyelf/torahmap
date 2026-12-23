// Safari hides its bar when a finger scrolls the page, and an iPhone allows a page no full screen.
// siddur.css makes the page taller than the window on a phone held sideways, so that it scrolls;
// the map takes its own drags, so the swipe needs this layer over it.

/** Fewer pixels than this between the window and its largest are not a bar. */
const LEAST_BAR = 8;

/** On a phone held sideways, while the browser's bar shows, a layer over the map that takes the
 *  swipe that hides it. A tap puts the layer away until the phone is next turned. */
export function showBrowserBarHint(container: HTMLElement): void {
  const add = (className: string) => {
    const element = document.createElement('div');
    element.className = className;
    return container.appendChild(element);
  };
  const largest = add('largest-window');
  const hint = add('browser-bar-hint');
  hint.textContent = '↑ Swipe up to hide the browser’s bar';
  hint.hidden = true;
  let dismissed = false;

  function update(): void {
    // siddur.css gives the measure a height only on a phone held sideways.
    const sideways = largest.offsetHeight > 0;
    if (!sideways) dismissed = false;
    const bar = largest.offsetHeight - window.innerHeight;
    const show = sideways && !dismissed && bar >= LEAST_BAR;
    // Back to the top, so that the next swipe has somewhere to scroll.
    if (show && hint.hidden) window.scrollTo(0, 0);
    hint.hidden = !show;
  }

  hint.addEventListener('click', () => {
    dismissed = true;
    update();
  });
  window.addEventListener('resize', update);
  window.addEventListener('scroll', update, { passive: true });
  update();
}
