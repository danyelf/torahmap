// Keyboard behavior that more than one control shares.

/** Enter and Space click `el`, as they would a button; `tabIndex` 0 makes it a tab stop. */
export function actAsButton(el: HTMLElement, tabIndex: 0 | -1): void {
  el.setAttribute('role', 'button');
  el.tabIndex = tabIndex;
  el.addEventListener('keydown', (e) => {
    if (e.target !== el || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    el.click();
  });
}
