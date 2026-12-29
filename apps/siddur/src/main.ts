// The siddur's page: the Tanakh's map, drawn straight on the engine.
import {
  FIT_MARGIN,
  boxAround,
  cameraToFit,
  clampZoom,
  createPointerRenderer,
  createRenderContext,
  createRenderState,
  cubicsLength,
  fitCanvas,
  getWebGL2,
  mapPoint,
  rebuildGeometry,
  render,
  worldToScreen,
  zoomAtPoint,
  type Camera,
  type ItemColor,
  type Picture,
  type RenderContext,
  type Viewport,
} from '@torahmap/engine';
import { loadFiles } from '@torahmap/kit/data/files.ts';
import { reportError } from '@torahmap/kit/data/report.ts';
import { sectionLabelReach } from '@torahmap/kit/labels/mapLabels.ts';
import { ANIMATIONS } from '@torahmap/liturgy/animated/animations.ts';
import { readLink, writeLink } from '@torahmap/liturgy/animated/link.ts';
import { firstSentences } from '@torahmap/liturgy/animated/sentences.ts';
import { SERVICE_FILE, stopsOf, type ServiceFile } from '@torahmap/liturgy/animated/service.ts';
import { structureFile, structureFrom } from '@torahmap/liturgy/data.ts';
import { quoteLink } from '@torahmap/liturgy/dayLink.ts';
import { LINK_KEYS } from '@torahmap/overlay-catalog';
import { reportUncaughtErrors } from '@torahmap/shell/analytics.ts';
import { showCannotDraw } from '@torahmap/shell/cannotDraw.ts';
import { createMapGestures } from '@torahmap/shell/mapGestures.ts';
import { tanakhFiles } from '@torahmap/tanakh/files.ts';
import { SECTION_SIZE } from '@torahmap/tanakh/labels.ts';
import { tanakhMap } from '@torahmap/tanakh/map.ts';
import { createBar } from './bar.ts';
import { showBrowserBarHint } from './browserBar.ts';
import { clockAt, isMoving, pause, play, seek, shownStop, tick } from './clock.ts';
import { createColumn } from './column.ts';
import { drawingOf } from './drawing.ts';
import { approach, cameraFor, placesAhead } from './follow.ts';
import { stepOf } from './hops.ts';
import { showLandscapeHint } from './landscape.ts';
import { smoothPace } from './pace.ts';
import { passageOf, passedBefore } from './passage.ts';
import { fadeAt } from './picture.ts';
import { createResetZoom } from './resetZoom.ts';
import { alongLegs, hopTimes, legsOf, lineAt, rollAt, type Leg } from './roll.ts';
import { smoothHops } from './spline.ts';
import { trailAt } from './trail.ts';
import '@torahmap/shell/styles/zoom-buttons.css';
import '@torahmap/shell/styles/map.css';
import './siddur.css';

/** The most one frame moves the clock: a page back from a hidden tab carries on from where it was. */
const MAX_FRAME_MS = 100;

async function start(): Promise<void> {
  const canvas = document.getElementById('canvas') as HTMLCanvasElement;
  // Before any download: without WebGL 2 the map cannot draw at all.
  if (!getWebGL2(canvas)) return showCannotDraw();
  const { service, at } = readLink(window.location.search);
  const files = loadFiles([...tanakhFiles.first, SERVICE_FILE(service)]);
  // Some browsers with WebGL 2 still fail to compile the shaders.
  let context: RenderContext;
  try {
    context = createRenderContext(canvas);
  } catch (error) {
    showCannotDraw();
    reportError('main', error, 'compiling the shaders');
    return;
  }

  showLandscapeHint(document.body, {
    fullscreen: document.fullscreenEnabled
      ? () => document.documentElement.requestFullscreen()
      : undefined,
    lock: screen.orientation?.lock ? (o) => screen.orientation.lock(o) : undefined,
  });

  showBrowserBarHint(document.body);

  const loaded = await files;
  const { map, bounds } = tanakhMap(loaded);
  const zoomRange = LINK_KEYS.zoom;

  const file = loaded.get(SERVICE_FILE(service)) as ServiceFile;
  const stops = stopsOf(file);
  const last = stops.length - 1;
  const { hops, pictureOf } = drawingOf(file, stops, map);
  const ownMs: number[] = hops.map((hop) => stepOf(hop).ms);
  // MOCKUP #889
  const query = new URLSearchParams(window.location.search);
  const form = (query.get('psalm') as 'a' | 'b' | 'c' | 'd' | null) ?? undefined;
  const passage = passageOf(file, form);
  const itemOf = new Map(map.items.map((item) => [item.id, item]));

  const labelLayer = document.createElement('div');
  labelLayer.id = 'map-labels';
  document.body.appendChild(labelLayer);
  const moveLabels = map.labels(labelLayer);

  const dpr = window.devicePixelRatio || 1;
  let origin = fitCanvas(canvas, dpr);
  const viewport = (): Viewport => ({ width: canvas.clientWidth, height: canvas.clientHeight });

  const renderState = createRenderState(context, map.items, dpr);
  const pointers = createPointerRenderer(context.gl);
  const smooth = smoothHops(hops);
  pointers.setPointers(smooth);
  const lengths = smooth.map((hop) => cubicsLength(hop));
  const timingOf = (legs: Leg[]) => ({
    legs,
    hopMs: hopTimes(legs, hops.length),
    pace: smoothPace(
      legs.map(({ stop, hops }) => (hops ? lengths[stop] : 0)),
      legs.map(({ ms }) => ms),
    ),
  });
  const plain = timingOf(
    legsOf(
      stops.map((_, stop) => ({ stop, row: stop })),
      stops.map(() => 0),
      ownMs,
    ),
  );
  // Where the column shows, the line waits for its words.
  const withWords = timingOf(legsOf(passage.halts, passedBefore(passage), ownMs));
  let timing = plain;

  // MOCKUP #889: ?pos= opens part way through a stop, and __mock says when the column is where.
  let clock = clockAt(Number(query.get('pos') ?? Math.min(at, last)));
  Object.assign(window, {
    __mock: (stop: number) => {
      const own = withWords.legs.filter((leg) => leg.stop === stop);
      const total = own.reduce((sum, { ms }) => sum + ms, 0);
      const { ms, ownMs } = own[0];
      return {
        total,
        rows: passage.halts.filter((halt) => halt.stop === stop).map((halt) => halt.row),
        legs: own.map((leg) => ({ ms: leg.ms, ownMs: leg.ownMs, hops: leg.hops })),
        // The column standing on the first line, half way to the last, and on the last.
        first: stop,
        half: stop + (ownMs / 2 + (ms - ownMs / 2) / 2) / total,
        end: own.length > 1 ? stop + ms / total : stop,
      };
    },
  });
  // The position the map was last drawn at, which the trail reaches back to; a jump moves it along.
  let drawn = clock.position;
  // The stops whose pictures the square buffer holds, and the pictures.
  let built = { from: -1, to: -1, pictures: new Map<number, Picture<ItemColor>>() };

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const player = document.getElementById('player')!;
  const bar = createBar(
    player,
    file,
    stops,
    {
      toggle() {
        if (clock.playing) return pausePlaying();
        const from = clock.position;
        clock = play(clock, last);
        if (clock.position !== from) drawn = clock.position;
        aim ??= camera;
        requestFrame();
      },
      seek: scrubTo,
      // Leaves the aim alone, so that a map the reader has moved stays put.
      hold(stop) {
        if (isMoving(clock)) headFor(stop);
      },
    },
    () => camera,
  );

  const column = createColumn(document.body, file, stops, passage, form);

  function scrubTo(stop: number): void {
    aim ??= camera;
    headFor(stop);
  }

  function headFor(stop: number): void {
    if (reducedMotion.matches) {
      clock = clockAt(stop);
      drawn = stop;
    } else {
      clock = seek(clock, stop);
    }
    requestFrame();
  }

  function pausePlaying(): void {
    if (!clock.playing) return;
    clock = pause(clock);
    requestFrame();
  }

  // The sections' names stand right of the squares.
  const maxX = bounds.width + sectionLabelReach(SECTION_SIZE);
  const wholeMap = { minX: 0, minY: 0, maxX, maxY: bounds.height };
  const fitWhole = (): Camera => {
    const { width, height } = viewport();
    const bottom = player.offsetHeight + FIT_MARGIN;
    return cameraToFit(wholeMap, width, height, zoomRange, { bottom });
  };
  // The camera is this very one while the reader and the following have left it as it is: each pan,
  // zoom and glide makes a new one.
  let whole = fitWhole();
  let camera = whole;

  /** Stands the column under Samuel, over Song of Songs, where the map is empty. */
  function placeColumn(): void {
    timing = column.shown ? withWords : plain;
    if (!column.shown) return;
    const book = (name: string) =>
      boxAround(map.items.filter(({ id }) => id.startsWith(`${name}.`)));
    const [samuel, song] = [book('II.Samuel'), book('Song.of.Songs')];
    const onScreen = (x: number, y: number) => worldToScreen({ x, y }, whole, viewport());
    const above = onScreen((samuel.minX + samuel.maxX) / 2, samuel.maxY);
    // Clear of the name over Song of Songs.
    const name = 20;
    column.place(
      {
        middle: above.x,
        top: above.y + 6,
        bottom: onScreen(song.minX, song.minY).y - name,
      },
      whole,
    );
  }
  placeColumn();

  // Where the camera is heading while it follows the service; null while the reader has the map.
  let aim: Camera | null = null;

  /** The position the map shows, the lines and the colors alike: under reduced motion, stop by
   *  stop. */
  const shownPosition = () =>
    reducedMotion.matches
      ? Math.floor(clock.position)
      : lineAt(timing.legs, timing.pace(alongLegs(timing.legs, clock.position)));

  /** Turns the aim out to the places ahead, and moves the camera `ms` toward it. */
  function follow(ms: number): void {
    if (aim === null) return;
    const places = placesAhead(stops, shownPosition()).map((verse) => itemOf.get(verse)!);
    aim = cameraFor(aim, viewport(), player.offsetHeight, places, zoomRange) ?? aim;
    camera = reducedMotion.matches ? aim : approach(camera, aim, viewport(), ms);
  }

  const resetZoom = createResetZoom(() => {
    aim = whole;
    requestFrame();
  });
  document.getElementById('zoom-controls')!.prepend(resetZoom);

  function letGo(): void {
    aim = null;
    pausePlaying();
  }

  /** Puts the pictures and the fade for `position` in place, both before the same draw. */
  function showPictures(position: number): void {
    const { from, to, fade } = fadeAt(position, drawn, last);
    renderState.fade = fade;
    if (from === built.from && to === built.to) return;
    const first = built.pictures.get(from) ?? pictureOf(from);
    const second = to === from ? first : (built.pictures.get(to) ?? pictureOf(to));
    rebuildGeometry(context.gl, renderState, first, second);
    built = {
      from,
      to,
      pictures: new Map([
        [from, first],
        [to, second],
      ]),
    };
  }

  function draw(): void {
    const position = shownPosition();
    showPictures(position);
    pointers.set(trailAt(position, drawn, last));
    const offset = render(context, renderState, camera, null, null, (over) =>
      pointers.draw(over, camera.zoom, dpr),
    );
    moveLabels(offset, camera.zoom);
    bar.show(clock);
    // Not `column.shown`: a window just grown may draw before the column is placed.
    if (timing === withWords) {
      const along = alongLegs(timing.legs, clock.position);
      const at = reducedMotion.matches ? Math.floor(along) : rollAt(timing.legs, along);
      column.show(at, camera, viewport());
    }
    resetZoom.hidden = camera.zoom <= whole.zoom;
    drawn = position;
  }

  let request: number | null = null;
  // When the last frame was drawn, while the clock or the camera is moving.
  let frameAt: number | null = null;

  function requestFrame(): void {
    request ??= requestAnimationFrame(frame);
  }

  function frame(now: number): void {
    request = null;
    const ms = frameAt === null ? 0 : Math.min(now - frameAt, MAX_FRAME_MS);
    // The speed is the bar's, not the clock's, so the clocks clockAt and seek make need not carry it.
    clock = tick(clock, ms, timing.hopMs, bar.speed);
    follow(ms);
    const before = drawn;
    draw();
    const moving = isMoving(clock) || camera !== (aim ?? camera);
    frameAt = moving ? now : null;
    // One frame more once it stops, for a trail a fast scrub has stretched.
    if (moving || drawn !== before) requestFrame();
    else rememberPlace();
  }

  function rememberPlace(): void {
    const { search, pathname, hash } = window.location;
    const query = writeLink({ service, at: clock.position }, search);
    if (query !== search) history.replaceState(null, '', pathname + query + hash);
  }

  new ResizeObserver(() => {
    origin = fitCanvas(canvas, dpr);
    const untouched = camera === whole;
    whole = fitWhole();
    if (untouched) {
      camera = whole;
      if (aim !== null) aim = camera;
    }
    placeColumn();
    follow(0);
    // At once, since sizing the canvas blanks it.
    draw();
    if (aim !== null) requestFrame();
  }).observe(canvas);

  createMapGestures({
    canvas,
    zoomIn: document.getElementById('zoom-in'),
    zoomOut: document.getElementById('zoom-out'),
    onMap: (e) => mapPoint(e.clientX, e.clientY, origin),
    squareUnder: () => null,
    clickable: () => false,
    // As the scrubber: → is on through the service, though the map reads leftward.
    direction: 'ltr',
    intents: {
      pan(dx, dy) {
        letGo();
        camera = { ...camera, x: camera.x - dx / camera.zoom, y: camera.y - dy / camera.zoom };
        requestFrame();
      },
      zoom(factor, at) {
        letGo();
        camera = zoomAtPoint(camera, clampZoom(camera.zoom * factor, zoomRange), at, viewport());
        requestFrame();
      },
      grab: letGo,
      moveEnded() {},
      hover() {},
      leave() {},
      tap() {},
      step(by) {
        const stop = shownStop(clock) + by;
        if (stop >= 0 && stop <= last) scrubTo(stop);
      },
      escape() {},
      find: () => false,
      stepHit: () => false,
      goTo: () => false,
    },
  });

  draw();
  document.documentElement.dataset.loaded = '';

  // After the first draw, which does not wait for the liturgy map's file.
  const { day, services } = ANIMATIONS.find(({ slug }) => slug === service)!;
  const liturgy = await loadFiles([structureFile(day)]);
  if (!liturgy.has(structureFile(day))) return;
  const sentences = firstSentences(structureFrom(liturgy, day), services);
  bar.linkSentences((verse) => {
    const sentence = sentences.get(verse);
    return sentence === undefined ? null : quoteLink(day, sentence, __LIVE__);
  });
}

reportUncaughtErrors();
start().catch((error) => reportError('main', error));
