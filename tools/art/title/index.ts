/**
 * Title-screen scene art: a Raider camp at dusk above the rift-torn valley.
 *   npm run art -- title
 * Layers share one 720x400 space; the game shows a 480x270 window of it (see `view` in
 * title.json) and moves the layers against each other. Also writes a flat review composite
 * to .shots/title/art.png.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Canvas, FIRE, GATE, HORIZON, LH, LW, OX, OY, POLE, VH, VW, glowSprite, hex } from './kit.ts';
import { paintCloudsFar, paintCloudsNear, paintGate, paintGateGlow, paintMist, paintMountains, paintRays, paintRift, paintSky, paintValley } from './far.ts';
import { BANNER, LANTERN, paintBanner, paintCliff, paintCursor, paintFore, paintLantern, paintRidge } from './camp.ts';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const OUT = path.join(ROOT, 'public/assets/title');
const SHOTS = path.join(ROOT, '.shots/title');

/** The UI logo, cut into the three pieces the reveal animates. */
function logoPieces() {
  const logo = Canvas.load(path.join(ROOT, 'public/assets/ui/sprites/logo.png'));
  const guard = 40;
  const top = logo.crop(0, 0, logo.w, 35).map((c, x, y) => (y >= 32 && x < guard ? [0, 0, 0, 0] : c));
  const sword = logo.crop(0, 32, logo.w, 12).map((c, x, y) => (y < 3 && x >= guard ? [0, 0, 0, 0] : c));
  const bottom = logo.crop(0, 44, logo.w, logo.h - 44);
  return { size: [logo.w, logo.h], top, sword, bottom, offsets: { top: 0, sword: 32, bottom: 44 } };
}

function add(dst: Canvas, src: Canvas, dx: number, dy: number, k = 1) {
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const s = src.get(x, y);
      if (!s[3] || !dst.inside(dx + x, dy + y)) continue;
      const d = dst.get(dx + x, dy + y);
      const a = (s[3] / 255) * k;
      dst.set(dx + x, dy + y, [Math.min(255, d[0] + s[0] * a), Math.min(255, d[1] + s[1] * a), Math.min(255, d[2] + s[2] * a), 255]);
    }
}

export default function title() {
  const sky = paintSky();
  const cloudsFar = paintCloudsFar();
  const cloudsNear = paintCloudsNear();
  const mountains = paintMountains();
  const gate = paintGate();
  const riftA = paintRift(6301);
  const riftB = paintRift(6302);
  const glow = paintGateGlow();
  const raysA = paintRays(6401);
  const raysB = paintRays(6402);

  // What the lake mirrors.
  const back = sky.clone().blit(cloudsFar, 0, 0).blit(mountains, 0, 0).blit(gate.ring, 0, 0).blit(gate.veil, 0, 0);
  back.blit(riftA, GATE.x - 32, GATE.y - 36);
  const valley = paintValley(back);
  const mist = paintMist(7501);
  const ridge = paintRidge();
  const camp = paintCliff();
  const banner = paintBanner();
  const fore = paintFore();
  const lantern = paintLantern();
  const fireGlow = glowSprite(170, 78, hex('#ff8a30'), [0, 0, 10, 18, 28, 40, 54, 70], 1.3);
  const halo = glowSprite(72, 72, hex('#ffa848'), [0, 0, 9, 16, 26, 38, 54, 74], 1.5);
  const logo = logoPieces();

  const files: Record<string, Canvas> = {
    sky,
    clouds_far: cloudsFar,
    clouds_near: cloudsNear,
    mountains,
    rays_a: raysA,
    rays_b: raysB,
    gate: gate.ring,
    veil: gate.veil,
    rift_a: riftA,
    rift_b: riftB,
    gate_glow: glow,
    shards: gate.shardAtlas,
    valley: valley.valley,
    veins: valley.veins,
    mist,
    ridge,
    cliff: camp.cliff,
    cliff_lit: camp.lit,
    banner,
    fire_glow: fireGlow,
    halo,
    fore: fore.fore,
    lantern,
    cursor: paintCursor(),
    logo_top: logo.top,
    logo_sword: logo.sword,
    logo_bottom: logo.bottom,
  };
  for (const [name, canvas] of Object.entries(files)) canvas.save(path.join(OUT, `${name}.png`));

  const meta = {
    size: [LW, LH],
    view: [OX, OY, VW, VH],
    horizon: HORIZON,
    skyTop: '#090b22',
    gate: GATE,
    runes: gate.runes,
    shards: gate.shards,
    lights: valley.lights,
    motes: valley.motes,
    shimmer: valley.shimmer,
    fire: FIRE,
    pole: { x: POLE.x - 2, y: POLE.top + 6 },
    banner: BANNER,
    lantern: LANTERN,
    grass: { cliff: camp.grass, fore: fore.grass },
    logo: { size: logo.size, ...logo.offsets },
    files: Object.keys(files),
  };
  fs.writeFileSync(path.join(OUT, 'title.json'), JSON.stringify(meta));

  // Flat composite for review.
  const p = sky.clone().blit(cloudsNear, 0, 0).blit(cloudsFar, 0, 0).blit(mountains, 0, 0);
  add(p, raysA, GATE.x - 130, GATE.y - 130);
  add(p, glow, GATE.x - 110, GATE.y - 110, 0.8);
  p.blit(gate.ring, 0, 0).blit(gate.veil, 0, 0).blit(riftA, GATE.x - 32, GATE.y - 36);
  for (const s of gate.shards) p.blit(gate.shardAtlas.crop(s.sx, s.sy, s.w, s.h), s.x, s.y);
  p.blit(valley.valley, 0, 0).blit(valley.veins, 0, 0).blit(mist, 0, HORIZON + 14).blit(ridge, 0, 0).blit(mist, 260, HORIZON + 44);
  p.blit(camp.cliff, 0, 0).blit(camp.lit, 0, 0);
  add(p, fireGlow, FIRE.x - 85, FIRE.y - 39);
  add(p, halo, FIRE.x - 36, FIRE.y - 48);
  p.blit(banner.crop(0, BANNER.h, BANNER.w, BANNER.h), meta.pole.x - BANNER.w, meta.pole.y);
  p.blit(fore.fore, 0, 0).blit(lantern, LANTERN.x - 3, LANTERN.y + LANTERN.len);
  add(p, halo, LANTERN.x - 36, LANTERN.y + LANTERN.len - 31);
  p.blit(logo.top, OX + 130, OY + 18).blit(logo.bottom, OX + 130, OY + 62).blit(logo.sword, OX + 130, OY + 50);
  p.crop(OX, OY, VW, VH).scaled(3).save(path.join(SHOTS, 'art.png'));
  p.scaled(2).save(path.join(SHOTS, 'art_full.png'));
  console.log(`title: ${Object.keys(files).length} sprites`);
}
