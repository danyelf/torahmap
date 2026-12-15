// Where the map's data comes from, and how that is shown under "Sources and
// credits" in the About & settings panel.
//
// Sources that belong to one feature are declared by the overlay that uses
// them, through the optional `credits` field on Overlay. Sources the whole map
// rests on are declared by its text's site. The panel shows the second first
// and then one block per overlay, so the reader sees what everything stands on
// before what each feature adds.
//
// This module imports nothing but a leaf utility. In particular it does not
// import Overlay, since contracts/overlay.ts imports Credit from here and that
// would close a loop; the renderer takes the smallest shape it actually needs
// instead.

import { escapeHtml } from '@torahmap/utils';

export interface Credit {
  /** How the source should be named. Some licenses require a specific wording. */
  source: string;
  url?: string;
  /** License as it should be shown, e.g. "CC BY-SA 4.0". Omit if there is none to state. */
  license?: string;
  /**
   * The license deed itself. Creative Commons 4.0 licenses require a link to
   * the license alongside the attribution, so this is an obligation rather
   * than a convenience.
   *
   * Set it only where the version is actually established. Sefaria's export
   * metadata and its API record "CC-BY-SA" and "CC-BY-NC" with no version, so
   * the version comes from the source itself: its page on Sefaria, the
   * upstream repository, or the project's own terms. Where none of those name
   * a version, the license shows as plain text rather than guessing one.
   */
  licenseUrl?: string;
  /**
   * When we last took the data, e.g. "September 2026": `collectedMonth` of a date in the map's
   * `collected.json`, which `scripts/stamp-collected.ts` writes. Not a git commit date: a commit
   * that moves or refactors a data file would claim it had been re-collected that month.
   * Undefined shows as "not recorded".
   */
  collected?: string;
  /** Reserved for license obligations and caveats, not for describing the source. */
  note?: string;
}

/** "2026-09-01" as "September 2026". */
export function collectedMonth(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * Text in `className`, linked when there is somewhere to link it. One helper so
 * that every outward link in the credits opens the same guarded way.
 */
function renderLinked(className: string, text: string, url?: string): string {
  const label = escapeHtml(text);
  if (!url) return `<span class="${className}">${label}</span>`;

  return (
    `<a class="${className}" href="${escapeHtml(url)}"` +
    ` target="_blank" rel="noopener noreferrer">${label}</a>`
  );
}

function renderRow(credit: Credit): string {
  const license = credit.license
    ? renderLinked('credit-license', credit.license, credit.licenseUrl)
    : '';

  const collected = credit.collected
    ? `Collected ${escapeHtml(credit.collected)}`
    : 'Collection date not recorded';
  const note = credit.note ? ` · ${escapeHtml(credit.note)}` : '';

  return (
    `<li class="credit-row">${renderLinked('credit-source', credit.source, credit.url)}${license}` +
    `<p class="credit-meta">${collected}${note}</p></li>`
  );
}

/**
 * One headed block of credits. Returns the empty string for an empty list, so
 * that a caller can hand over every overlay and let the ones with nothing to
 * declare disappear.
 */
export function renderCreditBlock(title: string, credits: readonly Credit[]): string {
  if (credits.length === 0) return '';

  return (
    `<section class="credit-block">` +
    `<h3 class="credit-block-title">${escapeHtml(title)}</h3>` +
    `<ul class="credit-rows">${credits.map(renderRow).join('')}</ul>` +
    `</section>`
  );
}

/**
 * All the credits: what the map rests on, then what each overlay adds.
 */
export function renderCreditsHtml(
  mapCredits: readonly Credit[],
  overlays: readonly { name: string; credits?: readonly Credit[] }[],
): string {
  const blocks = [
    renderCreditBlock('The map itself', mapCredits),
    ...overlays.map((o) => renderCreditBlock(o.name, o.credits ?? [])),
  ];

  return `<div class="credits-list">${blocks.join('')}</div>`;
}
