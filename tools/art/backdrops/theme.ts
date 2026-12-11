import type { Canvas } from '../lib/canvas.ts';

export const LAYERS = [
  ['sky', 0],
  ['far', 0.1],
  ['mid', 0.3],
  ['near', 0.6],
  ['ground', 1],
  ['fore', 1.4],
] as const;

export type LayerName = (typeof LAYERS)[number][0];

export interface Theme {
  id: string;
  name: string;
  /** light tint for units standing in this scene (near white) */
  ambient: string;
  /** colour of the blob shadow under units */
  shadow: string;
  /** optional PVFX ambient loop id */
  particles?: string;
  build(): Record<LayerName, Canvas>;
}
