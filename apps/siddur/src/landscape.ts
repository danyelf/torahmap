// The page is made for a phone held sideways; siddur.css shows this hint only on one held upright.

const SYMBOL = '<span class="landscape-symbol" aria-hidden="true">⛶</span>';

/** On a phone held upright, the ⛶ over the map: a button that goes full screen and locks to
 *  landscape where the browser allows both, else the words to turn the phone. */
export function showLandscapeHint(
  container: HTMLElement,
  env: { fullscreen?: () => Promise<void>; lock?: (o: 'landscape') => Promise<void> },
): void {
  const hint = document.createElement('div');
  hint.className = 'landscape-hint';
  const { fullscreen, lock } = env;
  if (fullscreen && lock) {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = `${SYMBOL}Full screen`;
    // A browser may refuse either; the page still works upright.
    button.addEventListener('click', () => {
      fullscreen()
        .then(() => lock('landscape'))
        .catch(() => {});
    });
    hint.append(button);
  } else {
    hint.innerHTML = `${SYMBOL}<span class="landscape-turn">Turn your phone sideways</span>`;
  }
  container.append(hint);
}
