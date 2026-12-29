/** The button that takes the map back to the whole Tanakh. */
export function createResetZoom(reset: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.id = 'zoom-reset';
  button.type = 'button';
  button.hidden = true;
  button.title = 'Reset zoom';
  button.setAttribute('aria-label', button.title);
  button.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v5h5M4.6 9a8 8 0 1 1-.4 5" /></svg>';
  button.addEventListener('click', reset);
  return button;
}
