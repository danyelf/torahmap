// The siddur's page: the Tanakh's map, drawn straight on the engine.
import {
  cameraToFit,
  clampZoom,
  createRenderContext,
  createRenderState,
  fitCanvas,
  getWebGL2,
  mapPoint,
  rebuildGeometry,
  render,
  zoomAtPoint,
  type RenderContext,
  type Viewport,
} from '@torahmap/engine';
import { loadFiles } from '@torahmap/kit/data/files.ts';
import { reportError } from '@torahmap/kit/data/report.ts';
import { sectionLabelReach } from '@torahmap/kit/labels/mapLabels.ts';
import { LINK_KEYS } from '@torahmap/overlay-catalog';
import { reportUncaughtErrors } from '@torahmap/shell/analytics.ts';
import { showCannotDraw } from '@torahmap/shell/cannotDraw.ts';
import { createMapGestures } from '@torahmap/shell/mapGestures.ts';
import { tanakhFiles } from '@torahmap/tanakh/files.ts';
import { SECTION_SIZE } from '@torahmap/tanakh/labels.ts';
import { tanakhMap } from '@torahmap/tanakh/map.ts';
import '@torahmap/shell/styles/zoom-buttons.css';
import '@torahmap/shell/styles/map.css';
import './siddur.css';

async function start(): Promise<void> {
  const canvas = document.getElementById('canvas') as HTMLCanvasElement;
  // Before any download: without WebGL 2 the map cannot draw at all.
  if (!getWebGL2(canvas)) return showCannotDraw();
  const files = loadFiles(tanakhFiles.first);
  // Some browsers with WebGL 2 still fail to compile the shaders.
  let context: RenderContext;
  try {
    context = createRenderContext(canvas);
  } catch (error) {
    showCannotDraw();
    reportError('main', error, 'compiling the shaders');
    return;
  }

  const { map, bounds } = tanakhMap(await files);
  const zoomRange = LINK_KEYS.zoom;

  const labelLayer = document.createElement('div');
  labelLayer.id = 'map-labels';
  document.body.appendChild(labelLayer);
  const moveLabels = map.labels(labelLayer);

  const dpr = window.devicePixelRatio || 1;
  let origin = fitCanvas(canvas, dpr);
  const viewport = (): Viewport => ({ width: canvas.clientWidth, height: canvas.clientHeight });

  const renderState = createRenderState(context, map.items, dpr);
  rebuildGeometry(context.gl, renderState, { colors: map.items.map(map.baseColor) });

  // The sections' names stand right of the squares.
  const maxX = bounds.width + sectionLabelReach(SECTION_SIZE);
  const wholeMap = { minX: 0, minY: 0, maxX, maxY: bounds.height };
  const { width, height } = viewport();
  let camera = cameraToFit(wholeMap, width, height, zoomRange);

  function draw(): void {
    const offset = render(context, renderState, camera, null, null);
    moveLabels(offset, camera.zoom);
  }

  let frame: number | null = null;
  function requestDraw(): void {
    frame ??= requestAnimationFrame(() => {
      frame = null;
      draw();
    });
  }

  new ResizeObserver(() => {
    origin = fitCanvas(canvas, dpr);
    // At once, since sizing the canvas blanks it.
    draw();
  }).observe(canvas);

  createMapGestures({
    canvas,
    zoomIn: document.getElementById('zoom-in'),
    zoomOut: document.getElementById('zoom-out'),
    onMap: (e) => mapPoint(e.clientX, e.clientY, origin),
    squareUnder: () => null,
    clickable: () => false,
    direction: 'rtl',
    intents: {
      pan(dx, dy) {
        camera = { ...camera, x: camera.x - dx / camera.zoom, y: camera.y - dy / camera.zoom };
        requestDraw();
      },
      zoom(factor, at) {
        camera = zoomAtPoint(camera, clampZoom(camera.zoom * factor, zoomRange), at, viewport());
        requestDraw();
      },
      grab() {},
      moveEnded() {},
      hover() {},
      leave() {},
      tap() {},
      step() {},
      escape() {},
      find: () => false,
      stepHit: () => false,
      goTo: () => false,
    },
  });

  draw();
  document.documentElement.dataset.loaded = '';
}

reportUncaughtErrors();
start().catch((error) => reportError('main', error));
