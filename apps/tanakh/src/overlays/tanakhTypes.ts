import type { TanakhIdentity } from '../types.ts';
import type { Overlay, ToolOnMap } from '@torahmap/kit/contracts/overlay.ts';

export type TanakhOverlay = Overlay<TanakhIdentity>;
export type TanakhTool = ToolOnMap<TanakhIdentity>;
