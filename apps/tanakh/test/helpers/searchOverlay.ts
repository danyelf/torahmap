// Driving the search overlay's controls the way a reader would.
import type { OverlayHost } from './overlayHost';

export function renderSearchControls(host: OverlayHost<unknown, unknown>): HTMLDivElement {
  return host.renderControls(document.createElement('div')) as HTMLDivElement;
}

export function typeIntoInput(input: HTMLInputElement, text: string): void {
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

// Types into a term row's input; by default the open one, or the first once opened.
export function typeInSearch(
  container: HTMLElement,
  text: string,
  selector: string = '.term-input',
): void {
  if (!container.querySelector(selector)) openTermRow(container);
  typeIntoInput(container.querySelector<HTMLInputElement>(selector)!, text);
}

/** Opens the row at `index` if it is folded, as a click on it does, and returns it. */
export function openTermRow(container: HTMLElement, index = 0): HTMLElement {
  const row = container.querySelectorAll<HTMLElement>('.term-row')[index];
  row.querySelector<HTMLElement>('.term-summary')?.click();
  return row;
}
