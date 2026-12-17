// A legend row: the overlay's name and what its own `summary` says it is
// showing.
import { escapeHtml } from '@torahmap/utils';
import type { OverlaySummary, Swatch } from '@torahmap/kit/contracts/overlay.ts';

function swatch(color: string, shape = ''): string {
  return `<i class="summary-swatch${shape}" style="background: ${escapeHtml(color)}"></i>`;
}

function square({ color, name, showName, glows }: Swatch): string {
  const drawn = swatch(color, glows ? ' glows' : '');
  return showName && name ? `<span class="summary-step">${drawn}${escapeHtml(name)}</span>` : drawn;
}

/** A gradient gets a strip: squeezed into a square it reads as one color. */
function strip({ gradient, ends }: NonNullable<OverlaySummary['strip']>): string {
  const [low, high] = ends.map((end) => `<span class="summary-end">${escapeHtml(end)}</span>`);
  return low + swatch(gradient, ' strip') + high;
}

export function summaryHtml(overlayName: string, summary: OverlaySummary): string {
  let detail = (summary.terms ?? [])
    .map(
      ({ text, color, shown }) =>
        `<span class="summary-term">${swatch(color)}${escapeHtml(shown ?? text)}</span>`,
    )
    .join('');
  if (summary.detail) {
    detail += `<span class="summary-detail">${escapeHtml(summary.detail)}</span>`;
  }
  const runs = (summary.swatches ?? []).map(
    (run) => `<span class="summary-group">${run.map(square).join('')}</span>`,
  );
  const swatches = (summary.strip ? strip(summary.strip) : '') + runs.join('');
  if (swatches) detail += `<span class="summary-swatches">${swatches}</span>`;

  return (
    `<span class="summary-name">${escapeHtml(overlayName)}</span>` +
    (detail ? `<span class="summary-sep">·</span>${detail}` : '')
  );
}
