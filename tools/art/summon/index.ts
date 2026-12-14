/**
 * Summon-screen art: the Sanctum of Echoes.
 *   npm run art -- summon
 * Everything shares one 640x360 scene (the 1920x1080 stage at 3x). Layers are trimmed
 * to their painted area; summon.json says where each one sits. White layers are made
 * to be tinted and blended additively by the game. Also writes a review composite to
 * .shots/summon/art.png.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Canvas, type RGBA, hex } from '../lib/canvas.ts';
import { BRAZIERS, CH, CW, DAIS, GATE, RUNES, SHARD_FLOAT } from './lib.ts';
import { bg, floorRunes, gate, gateLit } from './scene.ts';
import { CRACK_FRAMES, SHARD, crackStrip, shards } from './shards.ts';
import { BURST, FLAME, PORTAL, SPARK, beam, burst, flame, floorLight, glow, portal, sparks } from './fx.ts';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const OUT = path.join(ROOT, 'public/assets/summon');
const SHOTS = path.join(ROOT, '.shots/summon');

/** Rarity light colours used for the review composite (the game tints from its own data). */
const TINT = { stone: '#c2c9d6', arcane: '#4fb3ff', astral: '#b266ff', mythic: '#f2c14e', event_legendary: '#ffc857' } as const;

interface Entry {
  file: string;
  w: number;
  h: number;
  /** top-left in the 640x360 scene */
  x?: number;
  y?: number;
  /** white art meant to be tinted and added */
  tint?: boolean;
  /** sprite strip: frames left to right */
  frames?: number;
  fw?: number;
  fh?: number;
  ms?: number;
  loop?: boolean;
  /** scene points where the sprite's own anchor (ax, ay) goes */
  ax?: number;
  ay?: number;
  at?: { x: number; y: number }[];
  tileY?: boolean;
}

/** Crop a full-scene layer to its painted bounds. */
function trim(c: Canvas): { canvas: Canvas; x: number; y: number } {
  let x0 = c.w;
  let y0 = c.h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++)
      if (c.get(x, y)[3]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return { canvas: c.crop(x0, y0, x1 - x0 + 1, y1 - y0 + 1), x: x0, y: y0 };
}

/** Additive blit of a white layer in a colour. */
function add(dst: Canvas, src: Canvas, dx: number, dy: number, col: RGBA, k = 1) {
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const s = src.get(x, y);
      if (!s[3] || !dst.inside(dx + x, dy + y)) continue;
      const d = dst.get(dx + x, dy + y);
      const a = (s[3] / 255) * k;
      dst.set(dx + x, dy + y, [Math.min(255, d[0] + col[0] * a), Math.min(255, d[1] + col[1] * a), Math.min(255, d[2] + col[2] * a), 255]);
    }
}

export default function summon() {
  const images: Record<string, Entry> = {};
  const canvases: Record<string, Canvas> = {};
  const put = (name: string, canvas: Canvas, extra: Omit<Entry, 'file' | 'w' | 'h'> = {}) => {
    canvases[name] = canvas;
    images[name] = { file: `${name}.png`, w: canvas.w, h: canvas.h, ...extra };
  };
  const layer = (name: string, full: Canvas, extra: Omit<Entry, 'file' | 'w' | 'h'> = {}) => {
    const t = trim(full);
    put(name, t.canvas, { x: t.x, y: t.y, ...extra });
    return t;
  };

  // scene layers, back to front
  put('bg', bg(), { x: 0, y: 0 });
  layer('floor_runes', floorRunes(), { tint: true });
  layer('floor_light', floorLight(), { tint: true });
  layer('gate', gate());
  layer('gate_lit', gateLit(), { tint: true });

  // light
  put('glow', glow(), { tint: true, ax: 128, ay: 128, at: [{ x: GATE.x, y: GATE.y }] });
  const beamArt = beam();
  put('beam', beamArt, { tint: true, tileY: true, ax: 32, ay: 0, at: [{ x: GATE.x, y: 0 }] });
  put('portal', portal(), { tint: true, frames: PORTAL.frames, fw: PORTAL.size, fh: PORTAL.size, ms: PORTAL.ms, loop: true, ax: PORTAL.size / 2, ay: PORTAL.size / 2, at: [{ x: GATE.x, y: GATE.y }] });
  put('flame', flame(), { frames: FLAME.frames, fw: FLAME.w, fh: FLAME.h, ms: FLAME.ms, loop: true, ax: FLAME.w / 2, ay: FLAME.h, at: BRAZIERS.map((b) => ({ x: b.x, y: b.y + 1 })) });
  put('burst', burst(), { tint: true, frames: BURST.frames, fw: BURST.size, fh: BURST.size, ms: BURST.ms, loop: false, ax: BURST.size / 2, ay: BURST.size / 2, at: [SHARD_FLOAT] });
  put('spark', sparks(), { tint: true, frames: SPARK.frames, fw: SPARK.size, fh: SPARK.size, ms: SPARK.ms, loop: false, ax: 4, ay: 4 });

  // the shards
  const set = shards();
  for (const [id, canvas] of Object.entries(set)) put(`shard_${id}`, canvas, { ax: SHARD.w / 2, ay: SHARD.h / 2, at: [SHARD_FLOAT] });
  put('shard_crack', crackStrip(Object.values(set)), { tint: true, frames: CRACK_FRAMES, fw: SHARD.w, fh: SHARD.h, ms: 110, loop: false, ax: SHARD.w / 2, ay: SHARD.h / 2, at: [SHARD_FLOAT] });

  for (const [name, canvas] of Object.entries(canvases)) canvas.save(path.join(OUT, `${name}.png`));

  const meta = {
    size: [CW, CH],
    scale: 3,
    /** draw order of the static scene */
    layers: ['bg', 'floor_runes', 'floor_light', 'gate', 'gate_lit'],
    gate: GATE,
    dais: DAIS,
    runes: RUNES,
    shardFloat: SHARD_FLOAT,
    braziers: BRAZIERS,
    /** small 16px icons for the same shards live in the UI icon atlas */
    icons: { stone: 'shard_stone', arcane: 'shard_arcane', astral: 'shard_astral', mythic: 'shard_mythic', event_legendary: 'shard_event_legendary' },
    images,
  };
  fs.writeFileSync(path.join(OUT, 'summon.json'), JSON.stringify(meta));

  // ---- review composites: asleep, and awake once per shard
  const frame = (c: Canvas, name: string, n: number) => {
    const e = images[name];
    return c.crop(n * (e.fw ?? c.w), 0, e.fw ?? c.w, e.fh ?? c.h);
  };
  const scene = (shard: keyof typeof TINT | null, lit: number, f: number) => {
    const p = canvases.bg.clone();
    const col = hex(shard ? TINT[shard] : '#8a7ad8');
    add(p, canvases.floor_runes, images.floor_runes.x!, images.floor_runes.y!, col, 0.25 + lit * 0.75);
    if (lit) add(p, canvases.floor_light, images.floor_light.x!, images.floor_light.y!, col, lit * 0.7);
    if (lit > 0.5) {
      for (let y = 0; y < DAIS.y; y += beamArt.h) add(p, beamArt.crop(0, 0, beamArt.w, Math.min(beamArt.h, DAIS.y - y)), GATE.x - 32, y, col, 0.5);
    }
    if (lit) add(p, frame(canvases.portal, 'portal', f % PORTAL.frames), GATE.x - PORTAL.size / 2, GATE.y - PORTAL.size / 2, col, lit);
    p.blit(canvases.gate, images.gate.x!, images.gate.y!);
    add(p, canvases.gate_lit, images.gate_lit.x!, images.gate_lit.y!, col, lit);
    if (lit) add(p, canvases.glow, GATE.x - 128, GATE.y - 128, col, lit * 0.45);
    for (const b of BRAZIERS) p.blit(frame(canvases.flame, 'flame', f % FLAME.frames), b.x - FLAME.w / 2, b.y + 1 - FLAME.h);
    if (shard) {
      p.blit(canvases[`shard_${shard}`], SHARD_FLOAT.x - SHARD.w / 2, SHARD_FLOAT.y - SHARD.h / 2);
      if (lit > 0.5) add(p, frame(canvases.shard_crack, 'shard_crack', 2), SHARD_FLOAT.x - SHARD.w / 2, SHARD_FLOAT.y - SHARD.h / 2, hex('#ffffff'));
    }
    return p;
  };
  scene(null, 0, 0).scaled(3).save(path.join(SHOTS, 'art.png'));
  scene('stone', 0.35, 1).scaled(2).save(path.join(SHOTS, 'art_stone.png'));
  scene('arcane', 0.7, 2).scaled(2).save(path.join(SHOTS, 'art_arcane.png'));
  scene('astral', 1, 3).scaled(2).save(path.join(SHOTS, 'art_astral.png'));
  scene('mythic', 1, 4).scaled(2).save(path.join(SHOTS, 'art_mythic.png'));
  scene('event_legendary', 1, 5).scaled(2).save(path.join(SHOTS, 'art_event_legendary.png'));
  const burstShot = scene(null, 1, 5);
  add(burstShot, frame(canvases.burst, 'burst', 3), SHARD_FLOAT.x - BURST.size / 2, SHARD_FLOAT.y - BURST.size / 2, hex(TINT.mythic));
  burstShot.scaled(2).save(path.join(SHOTS, 'art_burst.png'));

  // sprite sheet review
  const sheet = new Canvas(1040, 470).fill(hex('#15172c'));
  let sy = 4;
  Object.keys(set).forEach((id, i) => sheet.blit(canvases[`shard_${id}`].scaled(2), 4 + i * 90, sy));
  sheet.blit(canvases.shard_crack.scaled(2), 460, sy);
  sy += 120;
  sheet.blit(canvases.flame.scaled(2), 4, sy);
  sheet.blit(canvases.spark.scaled(3), 480, sy);
  sy += FLAME.h * 2 + 8;
  sheet.blit(canvases.burst, 4, sy);
  sy += BURST.size + 4;
  sheet.blit(canvases.portal, 4, sy);
  sheet.save(path.join(SHOTS, 'sheets.png'));
  console.log(`summon: ${Object.keys(canvases).length} sprites`);
}
