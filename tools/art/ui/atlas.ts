/** Packs named canvases into one atlas with 1px transparent padding. */
import { Canvas } from '../lib/canvas.ts';

export interface AtlasEntry {
  name: string;
  canvas: Canvas;
}

export function pack(entries: AtlasEntry[], maxWidth = 256) {
  const seen = new Set<string>();
  for (const e of entries) {
    if (seen.has(e.name)) throw new Error(`atlas: duplicate name ${e.name}`);
    seen.add(e.name);
  }
  // Shelf packing in declaration order, grouped by height so rows stay tidy.
  const order = [...entries].sort((a, b) => b.canvas.h - a.canvas.h);
  const rects: Record<string, { x: number; y: number; w: number; h: number }> = {};
  let x = 1;
  let y = 1;
  let rowH = 0;
  let width = 0;
  for (const e of order) {
    if (x + e.canvas.w + 1 > maxWidth) {
      x = 1;
      y += rowH + 1;
      rowH = 0;
    }
    rects[e.name] = { x, y, w: e.canvas.w, h: e.canvas.h };
    x += e.canvas.w + 1;
    rowH = Math.max(rowH, e.canvas.h);
    width = Math.max(width, x);
  }
  const atlas = new Canvas(width, y + rowH + 1);
  for (const e of order) atlas.blit(e.canvas, rects[e.name].x, rects[e.name].y);
  // keep the JSON in declaration order: easier to read and diff
  const index = Object.fromEntries(entries.map((e) => [e.name, rects[e.name]]));
  return { atlas, index };
}
