/**
 * Review composite that mimics the in-game view: layers at 3x, cropped to the
 * 1704x780 battlefield (bottom-anchored), with real unit sprites at 6x.
 */
import path from 'node:path';
import { Canvas, hex } from '../lib/canvas.ts';
import { H, W, wrap } from './lib.ts';
import { LAYERS, type LayerName, type Theme } from './theme.ts';

const VIEW_W = 568;
const VIEW_H = 260;
const UNITS = path.resolve(import.meta.dirname, '../../../public/assets/units');

const HEROES: [string, number, number][] = [
  ['aetheryn', 210, 470],
  ['solmara', 300, 640],
  ['nyxara', 440, 540],
  ['thalkor', 560, 720],
  ['vaelzhor', 640, 450],
];
const ENEMIES: [number, number][] = [
  [1080, 560],
  [1220, 715],
  [1340, 455],
  [1500, 620],
];

export function preview(theme: Theme, layers: Record<LayerName, Canvas>, scroll = 0) {
  const compose = (names: LayerName[]) => {
    const v = new Canvas(VIEW_W, VIEW_H);
    for (const [name, factor] of LAYERS) {
      if (!names.includes(name)) continue;
      const src = layers[name];
      for (let y = 0; y < VIEW_H; y++)
        for (let x = 0; x < VIEW_W; x++) v.blend(x, y, src.get(wrap(x + scroll * factor), y + (H - VIEW_H)));
    }
    return v.scaled(3);
  };
  const out = compose(['sky', 'far', 'mid', 'near', 'ground']);
  const shadow = hex(theme.shadow, 120);
  const unit = (id: string, dir: string, x: number, y: number) => {
    out.ellipse(x, y - 4, 62, 13, shadow);
    const s = Canvas.load(path.join(UNITS, id, `${dir}.png`)).scaled(6);
    // sprites have ~2 empty rows under the feet at 1x
    out.blit(s, Math.round(x - s.w / 2), Math.round(y - s.h + 10));
  };
  const all: [string, string, number, number][] = [
    ...HEROES.map(([id, x, y]) => [id, 'south-east', x, y] as [string, string, number, number]),
    ...ENEMIES.map(([x, y]) => ['placeholderenemie', 'south-west', x, y] as [string, string, number, number]),
  ];
  all.sort((a, b) => a[3] - b[3]).forEach((u) => unit(...u));
  out.blit(compose(['fore']), 0, 0);
  return out;
}

/**
 * Seam check: the jump across the wrap seam (col W-1 -> col 0) compared with
 * the largest jump between any two neighbouring interior columns.
 */
export function seamScore(c: Canvas) {
  const diff = (a: number, b: number) => {
    let d = 0;
    for (let y = 0; y < H; y++) {
      const p = c.get(a, y);
      const q = c.get(b, y);
      d += Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) + Math.abs(p[3] - q[3]);
    }
    return d / H;
  };
  let interior = 0;
  for (let x = 0; x < W - 1; x++) interior = Math.max(interior, diff(x, x + 1));
  return { seam: diff(W - 1, 0), interior };
}
