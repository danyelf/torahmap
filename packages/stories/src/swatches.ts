// `{■ name}` in a stop's text: a square in the colour the stop's map gives `name`.

const SWATCH_RE = /\{■\s*([^}]*?)\s*\}/g;

/** `text` with each square's token replaced by what `square(name)` returns. */
export function replaceSwatches(text: string, square: (name: string) => string): string {
  return text.replace(SWATCH_RE, (_, name: string) => square(name));
}

/** The names a stop's squares look up, in order. */
export function swatchNames(text: string): string[] {
  return [...text.matchAll(SWATCH_RE)].map(([, name]) => name);
}
