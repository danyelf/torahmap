import {
  centerForFocus,
  type Camera,
  type ItemBox,
  type ScreenPoint,
  type Viewport,
} from '@torahmap/engine';
import { linkKind, type OverlayParams, type UrlParamValues, type UrlState } from '@torahmap/link';
import type { Frame, FrontTool } from './frame.ts';
import { NO_OVERLAY } from '@torahmap/kit/contracts/overlay.ts';

/**
 * Everything a link decides, with nothing left out. A field the link does not
 * mention holds its default, so applying a view replaces the one on screen
 * rather than layering over it.
 */
export interface ViewState {
  /** Whether the link opens with the story showing, or with it folded and the controls open. */
  mode: Frame['mode'];
  story: string | null;
  stop: string | null;
  overlay: string;
  overlayParams: OverlayParams;
  searchParams: UrlParamValues;
  square: string | null;
  camera: Camera;
  /** The link names a square and a position too, as one from another page showing this map does:
   *  the map opens there with no panel beside it, so its squares land where that page had them. */
  inPlace: boolean;
}

const namesAPlace = (url: UrlState) =>
  url.square !== undefined || url.x !== undefined || url.y !== undefined;

/**
 * A stop link, or one that names nothing at all, is the story. Any other link
 * is Explore, including one that carries only a camera. A stop link is read
 * as writeLink writes it, by its story and stop alone.
 *
 * A link that names no zoom opens at `linkZoom`, the zoom a written link leaves out, when it names
 * a place; one that names neither a zoom nor a place opens on the map's start camera.
 */
export function resolveViewState(
  link: UrlState,
  startCamera: Camera,
  linkZoom: number,
  isOverlay: (id: string) => boolean,
): ViewState {
  const kind = linkKind(link);
  const url: UrlState =
    kind === 'stop' ? { story: link.story, stop: link.stop, overlayParams: {} } : link;
  const overlay = url.overlay !== undefined && isOverlay(url.overlay) ? url.overlay : NO_OVERLAY;

  return {
    inPlace: url.square !== undefined && url.x !== undefined && url.y !== undefined,
    mode: kind === 'view' ? 'explore' : 'story',
    story: url.story ?? null,
    stop: url.stop ?? null,
    overlay,
    overlayParams: overlay === NO_OVERLAY ? {} : url.overlayParams,
    searchParams: url.searchParams ?? {},
    square: url.square ?? null,
    camera: {
      zoom: url.zoom ?? (namesAPlace(url) ? linkZoom : startCamera.zoom),
      x: url.x ?? startCamera.x,
      y: url.y ?? startCamera.y,
    },
  };
}

/** Whether the story starts folded: for a returning reader, or on a map that opens without it, unless
 *  the link names a stop. */
export function opensFolded(link: UrlState, hasVisited: boolean, opensStory = true): boolean {
  return (hasVisited || !opensStory) && linkKind(link) !== 'stop';
}

/**
 * The camera a view lands on: its zoom, then its position, then its item at
 * `focus`. The item is placed last so that it is placed at the zoom the link
 * asked for; placing it first and zooming after moves it off screen.
 */
export function cameraForView(
  camera: Camera,
  item: ItemBox | null,
  focus: ScreenPoint,
  viewport: Viewport,
): Camera {
  if (!item) return { ...camera };
  return { ...centerForFocus(item, camera.zoom, focus, viewport), zoom: camera.zoom };
}

/** What restoring a view does to the page, supplied by the app that holds it. */
export interface RestoreSteps<I> {
  /** Fold the story and hand the map to the reader. `blank`: no overlay to show in its panel;
   *  `mapOnly`: open no panel. */
  foldStory(open: FrontTool, blank: boolean, mapOnly: boolean): void;
  find(id: string): I | null;
  pin(item: I | null): void;
  /** To `camera`, with `item`, if any, centered. */
  moveCamera(camera: Camera, item: I | null): void;
  setTools(view: ViewState): void;
  /** Show the popup for nothing pinned. */
  showPin(): void;
  openStory(story: string | null, stop: string | null): void;
}

/**
 * Replace the whole view with `next`. Setting the tools paints the map only
 * once the reader holds it, and redraws the popup from the pin at the camera's
 * final place. A story opens last, so the link's tools do not overwrite its stop's.
 */
export function applyViewState<I>(next: ViewState, steps: RestoreSteps<I>): void {
  if (next.mode === 'explore') {
    const open = next.searchParams.search ? 'search' : 'overlay';
    steps.foldStory(open, open === 'overlay' && next.overlay === NO_OVERLAY, next.inPlace);
  }

  const item = next.square ? steps.find(next.square) : null;
  steps.pin(item);
  steps.moveCamera(next.camera, next.inPlace ? null : item);

  steps.setTools(next);
  if (!item) steps.showPin();

  if (next.mode === 'story') steps.openStory(next.story, next.stop);
}
