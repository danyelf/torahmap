/** Shows why the map cannot draw, in place of everything else on the page. */
export function showCannotDraw(): void {
  document.body.classList.add('no-webgl');
  document.getElementById('no-webgl')!.hidden = false;
}
