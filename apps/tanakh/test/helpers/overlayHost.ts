// Playing the app's part for one overlay: holding its settings, handing them
// and its data to every member, and drawing the controls again after each
// change, into the container they were last drawn in.
import type { Overlay, OverlaySummary, SettingsUpdate } from '@torahmap/kit/contracts/overlay.ts';
import type { TanakhIdentity, TanakhLayout } from '../../src/types';
import type { TextLanguage } from '@torahmap/kit/controls/language.ts';
import {
  settingsToLink,
  settingsFromLink,
  type LinkParams,
} from '@torahmap/shell/overlays/settings.ts';
import type { TanakhOverlay } from '../../src/overlays/index';

export interface OverlayHost<S, D> {
  readonly overlay: Overlay<TanakhIdentity, S, D>;
  /** The squares each request to bring squares into view named, in order. */
  readonly fits: (readonly string[])[];
  /** The settings the app holds for this overlay. */
  readonly settings: S;
  /** The data the overlay is handed. */
  readonly data: D;
  /** Hand the overlay different data, and redraw the controls with it. */
  setData(next: D): void;
  /** Draw the controls from scratch, into `container` or a new element, as switching to the overlay does. */
  renderControls(container?: HTMLElement): HTMLElement;
  /** Replace the settings with a link's, as restoring a link does, and redraw the controls. */
  restore(raw: LinkParams): void;
  /** The settings a link describes, without holding them. */
  fromUrl(raw: LinkParams): S;
  /** Apply a change to the settings held, and redraw, as main.ts does for a control's onChange. */
  change(update: SettingsUpdate<S>): void;
  /** Pin `verse` as the app does: the overlay brings its settings in step, and the controls are redrawn. */
  pin(verse: TanakhLayout): void;
  /** Called after every change the controls or `change` make. Restoring is not a change. */
  onChange(listener: () => void): void;
  toUrl(): Record<string, string>;
  /** The color of one verse, as `pictureFor` gives it with nothing hovered. */
  getItemColor(verse: TanakhLayout): ReturnType<TanakhOverlay['pictureFor']>['colors'][number];
  /** Returns false when the overlay declares no hoverChangesPicture of its own. */
  hoverChangesPicture(before: TanakhLayout | null, after: TanakhLayout | null): boolean;
  getHoverInfo(verse: TanakhLayout): string | null;
  highlightItemText(verse: TanakhLayout, text: string, language: TextLanguage): DocumentFragment;
  renderLegend(container: HTMLElement): void;
  summary(): OverlaySummary;
  renderSidebarInfo(verse: TanakhLayout, isPinned: boolean): HTMLElement | null;
  destroy(): void;
}

export function hostOverlay<S, D>(
  overlay: Overlay<TanakhIdentity, S, D>,
  data: D,
): OverlayHost<S, D> {
  let held = data;
  let settings = settingsFromLink(overlay, {});
  let container: HTMLElement | null = null;
  const listeners: (() => void)[] = [];
  const fits: (readonly string[])[] = [];
  const fitTo = (ids: readonly string[]) => void fits.push(ids);

  function draw(): void {
    if (!container) return;
    overlay.renderControls?.(container, settings, host.change, held, () => {}, fitTo);
  }

  const host: OverlayHost<S, D> = {
    overlay,
    fits,
    get settings() {
      return settings;
    },
    get data() {
      return held;
    },
    setData(next) {
      held = next;
      draw();
    },
    renderControls(into = document.createElement('div')) {
      container = into;
      container.innerHTML = '';
      draw();
      return into;
    },
    restore(raw) {
      settings = settingsFromLink(overlay, raw);
      if (container) host.renderControls(container);
    },
    fromUrl(raw) {
      return settingsFromLink(overlay, raw);
    },
    change(update) {
      settings = update(settings);
      draw();
      listeners.forEach((listener) => listener());
    },
    pin(verse) {
      if (overlay.settingsOnPin) host.change(() => overlay.settingsOnPin!(verse, settings, held));
    },
    onChange(listener) {
      listeners.push(listener);
    },
    toUrl() {
      return settingsToLink(overlay, settings);
    },
    getItemColor(verse) {
      return overlay.pictureFor({
        items: [verse],
        settings,
        data: held,
        focus: { hovered: null, pinned: null },
      }).colors[0];
    },
    hoverChangesPicture(before, after) {
      return overlay.hoverChangesPicture?.(before, after, settings, held) ?? false;
    },
    getHoverInfo(verse) {
      return overlay.getHoverInfo?.(verse, settings, held) ?? null;
    },
    highlightItemText(verse, text, language) {
      if (!overlay.highlightItemText) throw new Error(`${overlay.id} does not mark verse text`);
      return overlay.highlightItemText(verse, text, language, settings, held);
    },
    renderLegend(into) {
      overlay.renderLegend?.(into, settings, held);
    },
    summary() {
      return overlay.summary?.(settings, held) ?? {};
    },
    renderSidebarInfo(verse, isPinned) {
      return (
        overlay.renderSidebarInfo?.(verse, isPinned, settings, held, {
          fitTo,
          change: host.change,
          holdPopup: () => () => {},
        }) ?? null
      );
    },
    destroy() {
      overlay.destroy?.();
      container = null;
    },
  };
  return host;
}
