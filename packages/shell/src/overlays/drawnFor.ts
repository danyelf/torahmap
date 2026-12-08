const drawnFor = new WeakMap<Element, readonly unknown[]>();

/**
 * Whether `container` needs drawing for `parts`: not when it was last drawn for the same parts and
 * still holds that drawing, since the app empties it when another overlay takes the panel. When it
 * does, remembers the parts.
 */
export function needsDrawing(container: Element, parts: readonly unknown[]): boolean {
  const before = drawnFor.get(container);
  const same = before?.length === parts.length && before.every((part, i) => part === parts[i]);
  if (container.firstChild && same) return false;
  drawnFor.set(container, parts);
  return true;
}
