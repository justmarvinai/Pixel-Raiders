/** Contact sheets for reviewing the UI kit. Written to .shots/ui/ (not shipped). */
import path from 'node:path';
import { Canvas, hex } from '../lib/canvas.ts';
import { nineSlice, type FrameDef } from './frames.ts';
import type { AtlasEntry } from './atlas.ts';
import { PAL } from './palette.ts';

const OUT = path.resolve(import.meta.dirname, '../../../.shots/ui');

/** Icons in a grid at `scale`, on alternating panel colours so contrast problems show. */
export function iconSheet(file: string, icons: AtlasEntry[], scale = 6, cols = 12) {
  const cell = Math.max(...icons.map((i) => Math.max(i.canvas.w, i.canvas.h))) * scale + 12;
  const rows = Math.ceil(icons.length / cols);
  const sheet = new Canvas(cols * cell, rows * cell).fill(hex(PAL.n));
  icons.forEach((it, i) => {
    const cx = (i % cols) * cell;
    const cy = Math.floor(i / cols) * cell;
    if ((i + Math.floor(i / cols)) % 2) sheet.rect(cx, cy, cell, cell, hex(PAL.N));
    const s = it.canvas.scaled(scale);
    sheet.blit(s, cx + Math.floor((cell - s.w) / 2), cy + Math.floor((cell - s.h) / 2));
  });
  sheet.save(path.join(OUT, file));
}

/** Same icons at the real in-game 3x, to judge readability at size. */
export function iconSheetActual(file: string, icons: AtlasEntry[], cols = 24) {
  iconSheet(file, icons, 3, cols);
}

export function frameSheet(file: string, frames: FrameDef[], sizes: Record<string, [number, number][]>) {
  const scale = 3;
  const items: { name: string; canvas: Canvas }[] = [];
  for (const f of frames) {
    for (const [w, h] of sizes[f.name] ?? [[60, 40]]) items.push({ name: f.name, canvas: nineSlice(f, w, h).scaled(scale) });
  }
  // simple flow layout
  const W = 1900;
  let x = 16;
  let y = 16;
  let rowH = 0;
  const placed: { x: number; y: number; canvas: Canvas }[] = [];
  for (const it of items) {
    if (x + it.canvas.w + 16 > W) {
      x = 16;
      y += rowH + 16;
      rowH = 0;
    }
    placed.push({ x, y, canvas: it.canvas });
    x += it.canvas.w + 16;
    rowH = Math.max(rowH, it.canvas.h);
  }
  const sheet = new Canvas(W, y + rowH + 16).fill(hex('#0b0d1a'));
  // a strip of mid-tone so frames are judged on both dark and lighter ground
  sheet.rect(0, 0, W, Math.floor(sheet.h / 2), hex('#141833'));
  for (const p of placed) sheet.blit(p.canvas, p.x, p.y);
  sheet.save(path.join(OUT, file));
}

export function spriteSheet(file: string, sprites: AtlasEntry[], scale = 6) {
  const pad = 16;
  const W = sprites.reduce((s, e) => s + e.canvas.w * scale + pad, pad);
  const H = Math.max(...sprites.map((e) => e.canvas.h)) * scale + pad * 2;
  const sheet = new Canvas(W, H).fill(hex('#2a3a2f'));
  sheet.rect(0, 0, Math.floor(W / 2), H, hex(PAL.n));
  let x = pad;
  for (const s of sprites) {
    sheet.blit(s.canvas.scaled(scale), x, pad);
    x += s.canvas.w * scale + pad;
  }
  sheet.save(path.join(OUT, file));
}
