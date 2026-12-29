// Rendering module - handles WebGL rendering state and operations

import type { Color } from '@torahmap/utils';
import {
  initWebGL,
  createProgram,
  createOutlineProgram,
  SQUARE_PASSES,
  type OutlineProgram,
  type ShaderProgram,
} from './webgl.ts';
import {
  buildItemGeometry,
  createBuffer,
  ITEM_ATTRIBUTES,
  ITEM_OFFSETS,
  FLOATS_PER_ITEM,
  SQUARE_GAP,
  type Picture,
} from './geometry.ts';
import { buildOutlineGeometry } from './outline.ts';
import type { SpatialItem } from './types.ts';
import { sameItem } from './items.ts';
import { viewOffset, type Camera } from './camera.ts';
import {
  HIGHLIGHT_CONSTANTS,
  hasRingRoom,
  MAP_BACKGROUND,
  RINGS,
  STANDOUT_MIN_PX,
  SLANT_MIN_PX,
} from './constants.ts';

function offsetFor(
  canvas: HTMLCanvasElement,
  dpr: number,
  camera: Camera,
): { x: number; y: number } {
  return viewOffset(camera, { width: canvas.width / dpr, height: canvas.height / dpr });
}

/** Immutable WebGL infrastructure created once at startup. */
export interface RenderContext {
  gl: WebGL2RenderingContext;
  programs: {
    main: ShaderProgram;
    outline: OutlineProgram;
  };
  canvas: HTMLCanvasElement;
}

/**
 * Mutable rendering state that changes during the application's lifecycle.
 * Generic over T, which the rendering code never reads.
 */
export interface RenderState<T> {
  buffer: WebGLBuffer;
  /** Points each per-square attribute of the main program at its slice of `buffer`. */
  vertexArray: WebGLVertexArrayObject;
  outlineBuffer: WebGLBuffer | null;
  hoverOutlineBuffer: WebGLBuffer | null;
  items: SpatialItem<T>[];
  dpr: number;
  /** How far the squares have gone from their first picture to their second, 0 to 1. */
  fade: number;
  /** The squares that stand out in either picture, as drawn, for hit detection. */
  standout: boolean[];
  /** Whether a square is large in either picture, which takes a draw of its own. */
  anyLarge: boolean;
}

export function createRenderContext(canvas: HTMLCanvasElement): RenderContext {
  const gl = initWebGL(canvas);
  const programs = {
    main: createProgram(gl),
    outline: createOutlineProgram(gl),
  };

  return { gl, programs, canvas };
}

export function createRenderState<T>(
  context: RenderContext,
  items: SpatialItem<T>[],
  dpr: number,
): RenderState<T> {
  const { gl, programs } = context;
  const geometry = buildItemGeometry(items);
  const buffer = createBuffer(gl, geometry);

  const vertexArray = gl.createVertexArray();
  if (!vertexArray) throw new Error('Failed to create vertex array');
  gl.bindVertexArray(vertexArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const stride = FLOATS_PER_ITEM * 4;
  for (const { name, size } of ITEM_ATTRIBUTES) {
    const location = programs.main.attribs[name];
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, ITEM_OFFSETS[name] * 4);
    // Advance once per square rather than once per corner
    gl.vertexAttribDivisor(location, 1);
  }
  // Unbound, so the outline program's setup is not recorded into it
  gl.bindVertexArray(null);

  return {
    buffer,
    vertexArray,
    outlineBuffer: null,
    hoverOutlineBuffer: null,
    items,
    dpr,
    fade: 0,
    standout: [],
    anyLarge: false,
  };
}

/**
 * Refills the per-square buffer with updated colors. Call after overlay
 * changes; a hover needs none, as render() hands the shader the hovered square.
 * The buffer object stays the same, so the vertex array still points at it.
 * Given a second picture, `state.fade` then moves between the two.
 */
export function rebuildGeometry<T>(
  gl: WebGL2RenderingContext,
  state: RenderState<T>,
  from?: Picture,
  to?: Picture,
): void {
  const geometry = buildItemGeometry(state.items, from, to);
  state.standout = state.items.map((_, i) => !!(from?.standout?.[i] || to?.standout?.[i]));
  // The shader draws only a standout large.
  const large = (p?: Picture) => !!p?.large?.some((big, i) => big && p.standout?.[i]);
  state.anyLarge = large(from) || large(to);
  gl.bindBuffer(gl.ARRAY_BUFFER, state.buffer);
  gl.bufferData(gl.ARRAY_BUFFER, geometry, gl.STATIC_DRAW);
}

/**
 * Draws the map and returns the pan offset it drew at (see viewOffset), for
 * anything placed over the map to follow. `over` draws over the squares and
 * under the outlines, at that offset.
 */
export function render<T>(
  context: RenderContext,
  state: RenderState<T>,
  camera: Camera,
  hoveredItem: SpatialItem<T> | null,
  pinnedItem: SpatialItem<T> | null,
  over?: (offset: { x: number; y: number }) => void,
): { x: number; y: number } {
  const { gl, programs, canvas } = context;
  const { vertexArray, items, dpr } = state;

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(...MAP_BACKGROUND, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT);

  gl.useProgram(programs.main.program);

  // Scale zoom by dpr for high-DPI displays
  gl.uniform2f(programs.main.uniforms.resolution, canvas.width, canvas.height);
  const offset = offsetFor(canvas, dpr, camera);
  gl.uniform2f(programs.main.uniforms.pan, offset.x, offset.y);
  gl.uniform1f(programs.main.uniforms.zoom, camera.zoom * dpr);
  gl.uniform1f(programs.main.uniforms.fade, state.fade);
  const { RING_OUTSIDE_PX, RING_INSIDE_PX, RING_MIN_SQUARE_PX } = RINGS;
  gl.uniform3f(
    programs.main.uniforms.ring,
    RING_OUTSIDE_PX * dpr,
    RING_INSIDE_PX * dpr,
    RING_MIN_SQUARE_PX * dpr,
  );
  // Hit detection hands back an item of `items` itself, so identity finds it.
  gl.uniform1i(programs.main.uniforms.hovered, hoveredItem ? items.indexOf(hoveredItem) : -1);

  gl.uniform1f(programs.main.uniforms.standoutSide, STANDOUT_MIN_PX * dpr);

  gl.bindVertexArray(vertexArray);
  // Six corners (two triangles) for each square: the rest, then the standouts over them.
  gl.uniform1i(programs.main.uniforms.pass, SQUARE_PASSES.REST);
  gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, items.length);
  gl.uniform1i(programs.main.uniforms.pass, SQUARE_PASSES.STANDOUTS);
  // A standout's glow blends over the squares under it; the canvas stays opaque.
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
  gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, items.length);
  if (state.anyLarge) {
    gl.uniform1i(programs.main.uniforms.pass, SQUARE_PASSES.LARGE);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, items.length);
  }
  gl.disable(gl.BLEND);
  gl.bindVertexArray(null);
  over?.(offset);

  if (hoveredItem && !sameItem(hoveredItem, pinnedItem)) {
    const hoverColor = pinnedItem
      ? HIGHLIGHT_CONSTANTS.HOVER_WHILE_PINNED_OUTLINE_COLOR
      : HIGHLIGHT_CONSTANTS.HOVER_OUTLINE_COLOR;

    state.hoverOutlineBuffer = renderOutline(
      context,
      state,
      hoveredItem,
      hoverColor,
      state.hoverOutlineBuffer,
      camera,
    );
  }

  // Pinned outline draws on top of the hover outline.
  if (pinnedItem) {
    state.outlineBuffer = renderOutline(
      context,
      state,
      pinnedItem,
      HIGHLIGHT_CONSTANTS.PINNED_OUTLINE_COLOR,
      state.outlineBuffer,
      camera,
      HIGHLIGHT_CONSTANTS.PINNED_OUTLINE_THICKNESS,
    );
  }

  return offset;
}

export function renderOutline<T>(
  context: RenderContext,
  state: RenderState<T>,
  item: SpatialItem<T>,
  color: Color,
  buffer: WebGLBuffer | null,
  camera: Camera,
  thickness?: number,
): WebGLBuffer {
  const { gl, programs, canvas } = context;
  const { dpr } = state;

  const width = (item.width ?? item.size) - SQUARE_GAP;
  const side = Math.min(width, item.size - SQUARE_GAP);
  const drawn =
    item.shape === 'circle'
      ? hasRingRoom(side, camera.zoom)
      : side * camera.zoom * dpr >= SLANT_MIN_PX;
  const shape = drawn ? item.shape : undefined;
  const geometry = buildOutlineGeometry(item, thickness, shape);

  let currentBuffer = buffer;
  if (!currentBuffer) {
    currentBuffer = createBuffer(gl, geometry);
  } else {
    gl.bindBuffer(gl.ARRAY_BUFFER, currentBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, geometry, gl.STATIC_DRAW);
  }

  gl.useProgram(programs.outline.program);

  // Same pan/zoom as the main render
  gl.uniform2f(programs.outline.uniforms.resolution, canvas.width, canvas.height);
  const offset = offsetFor(canvas, dpr, camera);
  gl.uniform2f(programs.outline.uniforms.pan, offset.x, offset.y);
  gl.uniform1f(programs.outline.uniforms.zoom, camera.zoom * dpr);
  gl.uniform3f(programs.outline.uniforms.color, ...color);
  const radius = width / 2;
  const band = thickness ?? HIGHLIGHT_CONSTANTS.OUTLINE_THICKNESS;
  gl.uniform4f(
    programs.outline.uniforms.disc,
    item.x + (item.jitter?.x ?? 0) + radius,
    item.y + (item.jitter?.y ?? 0) + radius,
    radius,
    shape === 'circle' ? radius + band : 0,
  );

  gl.bindBuffer(gl.ARRAY_BUFFER, currentBuffer);

  gl.enableVertexAttribArray(programs.outline.attribs.position);
  gl.vertexAttribPointer(programs.outline.attribs.position, 2, gl.FLOAT, false, 0, 0);

  gl.drawArrays(gl.TRIANGLES, 0, geometry.length / 2);

  return currentBuffer;
}
