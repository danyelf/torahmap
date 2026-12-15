// The colors a story's squares, `{■ name}`, show: read from the summaries the map's legend
// draws, so the square and the legend cannot disagree.

import type { StoryStop } from '@torahmap/stories';
import type { Tools } from '@torahmap/kit/contracts/overlay.ts';
import type { Loaded } from '@torahmap/kit/data/files.ts';
import { shownTools } from '../tools.ts';
import type { StoryTools } from './overlayBlender.ts';

/** Each name the tools' summaries give a color: search terms, labeled steps, named colors, a strip's ends. */
export function swatchColors<T>(tools: Tools<T>): Map<string, string> {
  const colors = new Map<string, string>();
  for (const on of [tools.search, tools.overlay]) {
    const summary = on?.tool.summary?.(on.settings, on.data);
    if (!summary) continue;
    for (const { text, color } of summary.terms ?? []) colors.set(text, color);
    for (const { label, color } of summary.steps ?? []) colors.set(label, color);
    summary.colorNames?.forEach((name, i) => colors.set(name, summary.colors![i]));
    const { strip } = summary;
    strip?.ends.forEach((end, i) => colors.set(end, strip.colors[i]));
  }
  return colors;
}

/** The colors for a stop's squares; a tool still waiting for its files gives none. */
export function stopSwatchColors<T>(
  stop: StoryStop,
  tools: StoryTools<T>,
  loaded: Loaded,
): Map<string, string> {
  return swatchColors(shownTools(tools.toolsOf(stop), tools, loaded));
}
