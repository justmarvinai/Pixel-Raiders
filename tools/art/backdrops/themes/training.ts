/** Training Grounds: a palisaded camp yard at golden hour. The training-mode scene. */
import {
  Canvas, H, HORIZON, Rng, W, blotches, cloud, cols, fillHills, fillRidge, glow, groundBase, heights, hex, layer, mix, pineTree, place, px, scatter,
  spread, stampCanvas, streak, tuft, vGradient, wEllipse, wLine, wRect, wrap, pal,
} from '../lib.ts';
import { sunDisc } from '../props.ts';
import type { Theme } from '../theme.ts';

const SEED = 6600;
const WOOD = cols('#35210f', '#6b4728', '#99693b', '#cb975a');
const RED = cols('#6e1f1c', '#a8322b', '#d04b3a', '#f07a55');
const GOLD = hex('#f2c14e');

function sky() {
  const c = layer();
  vGradient(c, 50, 170, cols('#5270bc', '#7686c8', '#a297cb', '#cfa6c3', '#f0b4a6', '#ffc890', '#ffdb9a', '#ffe9b2'));
  sunDisc(c, 132, 148, 17, hex('#fffbe0'), cols('#ffc98c', '#ffd89e', '#ffe7b4'));
  const rng = new Rng(SEED + 1);
  for (const x of spread(rng, 9, 0.45)) {
    if (Math.abs(x - 132) < 60) continue;
    streak(c, x, rng.int(124, 156), rng.int(40, 100), rng.int(2, 4), hex('#ffe4bc'), hex('#ec9c94'));
  }
  for (const x of spread(rng, 4, 0.3, 120)) cloud(c, x, rng.int(92, 118), rng.int(56, 96), rng.int(13, 20), cols('#fff3da', '#ffc9a6', '#d595a8'), rng);
  return c;
}

function far() {
  const c = layer();
  const haze = { col: hex('#ffcf9e'), from: 140, to: 178, max: 0.9 };
  fillRidge(c, heights(SEED + 10, 170, 40, 3, 4), { light: hex('#d3b2d0'), shade: hex('#bea0c8'), facet: 7, skew: 0.9, haze });
  fillRidge(c, heights(SEED + 11, 172, 62, 5, 5, (v) => Math.pow(v, 1.3)), {
    light: hex('#c2a0cb'),
    shade: hex('#a086bc'),
    rim: hex('#ecc8d6'),
    facet: 5,
    skew: 0.75,
    snow: { y: 126, light: hex('#fff0e4'), shade: hex('#d9bcd4'), jag: 3 },
    haze: { ...haze, from: 146 },
  });
  return c;
}

function keep(c: Canvas, x: number, base: number) {
  const st = cols('#6f6688', '#9a8ea8', '#d9bfb0', '#f6dcc0');
  const tower = (tx: number, w: number, h: number, roof: boolean) => {
    wRect(c, tx, base - h, w, h + 2, st[1]);
    wRect(c, tx, base - h, Math.ceil(w * 0.4), h + 2, st[2]);
    px(c, tx, base - h, st[3]);
    for (let i = 0; i < w; i += 2) px(c, tx + i, base - h - 1, i < w * 0.4 ? st[2] : st[1]);
    wRect(c, tx + Math.floor(w / 2), base - h + 4, 1, 3, st[0]);
    if (roof) for (let r = 0; r < 6; r++) wRect(c, tx + Math.floor(w / 2) - r, base - h - 7 + r, r * 2 + 1, 1, hex(r < 2 ? '#d9685a' : '#b84f48'));
  };
  wRect(c, x + 6, base - 12, 30, 14, st[1]);
  wRect(c, x + 6, base - 12, 12, 14, st[2]);
  for (let i = 0; i < 30; i += 3) px(c, x + 6 + i, base - 13, st[1]);
  tower(x, 9, 22, true);
  tower(x + 16, 11, 31, true);
  tower(x + 34, 8, 18, false);
  wLine(c, x + 21, base - 38, x + 21, base - 46, st[0]);
  wRect(c, x + 22, base - 46, 5, 3, RED[2]);
}

function mid() {
  const c = layer();
  const rng = new Rng(SEED + 20);
  const hill = heights(SEED + 21, 164, 14, 5, 3);
  let peak = 0;
  hill.forEach((y, x) => {
    if (y < hill[peak]) peak = x;
  });
  keep(c, peak - 20, hill[peak] + 2);
  // tree line: pines with a golden rim
  for (const x of spread(rng, 64, 0.48)) {
    if (Math.abs(x - peak) < 30) continue;
    const t = pineTree({ h: rng.int(15, 26), w: rng.int(9, 14), leaf: cols('#33503f', '#456a48', '#8f9f55'), trunk: hex('#4a3628') });
    place(c, t, x, hill[wrap(x)] + rng.int(3, 8));
  }
  fillHills(c, hill.map((y) => y + 6), { rim: hex('#a4ab5e'), body: hex('#587a4c'), low: hex('#456640'), lowFrom: 4, rimW: 2 });
  return c;
}

const BARREL = ['.11111.', '1433321', '1AAAAA1', '1433321', '1433321', '1433321', '1AAAAA1', '1433321', '.11111.'];
const CRATE = ['1111111111', '1433333321', '1341111231', '1314112131', '1311421131', '1311241131', '1312114131', '1321111431', '1222222221', '1111111111'];

function palisade(c: Canvas, rng: Rng, x0: number, x1: number, base: number) {
  for (let x = x0; x < x1; x += 6) {
    const top = base - 34 - rng.int(0, 4);
    for (let y = top; y <= base + 1; y++) {
      const tip = y - top;
      for (let i = 0; i < 6; i++) {
        if (tip < 3 && (i < 2 - tip || i > 3 + tip)) continue;
        const col = i === 0 ? WOOD[3] : i === 5 ? WOOD[0] : i === 4 ? WOOD[1] : WOOD[2];
        px(c, x + i, y, col);
      }
    }
    if (rng.chance(0.3)) wRect(c, x + 2, top + rng.int(8, 26), 1, rng.int(3, 6), WOOD[1]);
  }
  for (const y of [base - 24, base - 9]) {
    wRect(c, x0, y, x1 - x0, 2, hex('#e0c890'));
    wRect(c, x0, y + 2, x1 - x0, 1, WOOD[0]);
    for (let x = x0 + 3; x < x1; x += 6) px(c, x, y, hex('#b89c66'));
  }
}

function banner(c: Canvas, x: number, base: number, h: number) {
  wRect(c, x, base - h, 2, h + 2, WOOD[2]);
  wRect(c, x + 1, base - h, 1, h + 2, WOOD[0]);
  wRect(c, x - 1, base - h - 2, 4, 2, GOLD);
  wRect(c, x + 2, base - h + 2, 13, 2, WOOD[1]);
  for (let r = 0; r < 24; r++) {
    for (let i = 0; i < 12; i++) {
      if (r > 19 && Math.abs(i - 5.5) < (r - 19) * 1.3) continue;
      px(c, x + 3 + i, base - h + 4 + r, i < 2 ? RED[3] : i > 9 ? RED[0] : i > 6 ? RED[1] : RED[2]);
    }
  }
  // crossed-blades emblem
  for (let k = 0; k < 7; k++) {
    px(c, x + 5 + k, base - h + 9 + k, GOLD);
    px(c, x + 11 - k, base - h + 9 + k, GOLD);
  }
  wRect(c, x + 3, base - h + 4, 12, 1, GOLD);
}

function tent(c: Canvas, x: number, base: number, w: number, h: number) {
  const canvas = cols('#8f7350', '#c9ac82', '#ecd8b0', '#fff1d0');
  for (let r = 0; r <= h; r++) {
    const half = Math.round((w / 2) * (r / h));
    for (let i = -half; i <= half; i++) {
      let col = i < -half * 0.15 ? canvas[2] : canvas[1];
      if (i < -half * 0.75) col = canvas[3];
      if ((Math.abs(i) + (h - r)) % 9 < 2 && r > 4) col = i < 0 ? RED[2] : RED[1];
      if (i === -half || i === half) col = WOOD[0];
      px(c, x + i, base - h + r, col);
    }
  }
  // door flap
  for (let r = 0; r < h * 0.62; r++) {
    const half = Math.round(r * 0.3);
    for (let i = -half; i <= half; i++) px(c, x + 2 + i, base - Math.round(h * 0.62) + r + 1, i < 0 ? hex('#3a2616') : hex('#22140c'));
  }
  wLine(c, x, base - h, x, base - h - 7, WOOD[1]);
  wRect(c, x + 1, base - h - 7, 5, 3, RED[2]);
  px(c, x + 6, base - h - 6, RED[2]);
}

function rack(c: Canvas, x: number, base: number) {
  wRect(c, x, base - 20, 2, 22, WOOD[2]);
  wRect(c, x + 30, base - 20, 2, 22, WOOD[1]);
  wRect(c, x - 1, base - 17, 34, 2, WOOD[3]);
  wRect(c, x - 1, base - 15, 34, 1, WOOD[0]);
  wRect(c, x - 1, base - 6, 34, 2, WOOD[2]);
  const steel = cols('#6d7884', '#aeb9c2', '#e8f0f4');
  for (const sx of [5, 12, 19]) {
    wRect(c, x + sx, base - 28, 2, 22, steel[1]);
    wRect(c, x + sx, base - 28, 1, 22, steel[2]);
    px(c, x + sx, base - 29, steel[2]);
    wRect(c, x + sx - 2, base - 7, 6, 1, GOLD);
    wRect(c, x + sx, base - 6, 2, 4, WOOD[1]);
  }
  // spear
  wRect(c, x + 26, base - 36, 1, 37, WOOD[3]);
  wRect(c, x + 25, base - 41, 3, 5, steel[1]);
  px(c, x + 26, base - 42, steel[2]);
  // round shield leaning on the rack
  wEllipse(c, x + 38, base - 6, 6, 7, WOOD[0]);
  wEllipse(c, x + 38, base - 6, 5, 6, RED[2]);
  wEllipse(c, x + 37, base - 7, 3, 4, RED[3]);
  wEllipse(c, x + 38, base - 6, 1.5, 1.5, GOLD);
}

function target(c: Canvas, x: number, base: number) {
  wLine(c, x - 8, base + 1, x - 1, base - 16, WOOD[2]);
  wLine(c, x + 8, base + 1, x + 1, base - 16, WOOD[1]);
  wLine(c, x, base + 1, x, base - 12, WOOD[0]);
  for (const [r, col] of [[10, '#3a2616'], [9, '#f4ead0'], [7, '#d04b3a'], [5, '#f4ead0'], [3, '#d04b3a'], [1.2, '#f2c14e']] as const) wEllipse(c, x, base - 19, r * 0.8, r, hex(col));
  wLine(c, x + 2, base - 21, x + 10, base - 25, WOOD[3]);
  px(c, x + 11, base - 26, hex('#e8f0f4'));
}

function hay(c: Canvas, x: number, base: number) {
  wRect(c, x, base - 10, 18, 12, hex('#d9b24c'));
  wRect(c, x, base - 10, 18, 2, hex('#f2d46e'));
  wRect(c, x + 13, base - 10, 5, 12, hex('#b08a36'));
  for (let i = 1; i < 18; i += 3) wRect(c, x + i, base - 8, 1, 9, hex('#b08a36'));
  wRect(c, x, base - 5, 18, 1, WOOD[1]);
  wRect(c, x - 1, base - 11, 20, 1, hex('#7a5a22'));
  wRect(c, x - 1, base - 10, 1, 12, hex('#7a5a22'));
  wRect(c, x + 18, base - 10, 1, 12, hex('#7a5a22'));
}

function watchtower(c: Canvas, x: number, base: number) {
  for (const dx of [0, 26]) {
    wRect(c, x + dx, base - 74, 4, 76, WOOD[2]);
    wRect(c, x + dx, base - 74, 1, 76, WOOD[3]);
    wRect(c, x + dx + 3, base - 74, 1, 76, WOOD[0]);
  }
  for (let k = 0; k < 3; k++) {
    wLine(c, x + 3, base - 10 - k * 16, x + 26, base - 24 - k * 16, WOOD[1]);
    wLine(c, x + 26, base - 10 - k * 16, x + 3, base - 24 - k * 16, WOOD[1]);
  }
  wRect(c, x - 6, base - 62, 42, 4, WOOD[3]);
  wRect(c, x - 6, base - 58, 42, 1, WOOD[0]);
  wRect(c, x - 6, base - 72, 42, 2, WOOD[2]);
  for (let i = 0; i < 42; i += 6) wRect(c, x - 6 + i, base - 72, 2, 10, WOOD[2]);
  for (let r = 0; r < 12; r++) {
    const half = 4 + r * 2;
    for (let i = -half; i <= half; i++) px(c, x + 15 + i, base - 92 + r, i < -half * 0.2 ? RED[2] : i > half * 0.5 ? RED[0] : RED[1]);
  }
  wRect(c, x - 10, base - 80, 50, 1, WOOD[0]);
  wLine(c, x + 15, base - 92, x + 15, base - 102, WOOD[1]);
  wRect(c, x + 16, base - 102, 7, 4, GOLD);
}

function near() {
  const c = layer();
  const rng = new Rng(SEED + 30);
  const base = HORIZON + 3;
  watchtower(c, 690, base);
  // wall with a gate gap
  palisade(c, rng, 0, 408, base);
  palisade(c, rng, 510, W, base);
  // gate posts, lintel and a hanging shield
  for (const gx of [404, 506]) {
    wRect(c, gx, base - 52, 7, 54, WOOD[2]);
    wRect(c, gx, base - 52, 2, 54, WOOD[3]);
    wRect(c, gx + 6, base - 52, 1, 54, WOOD[0]);
    wRect(c, gx - 1, base - 55, 9, 3, WOOD[1]);
  }
  wRect(c, 398, base - 50, 121, 5, WOOD[2]);
  wRect(c, 398, base - 50, 121, 1, WOOD[3]);
  wRect(c, 398, base - 45, 121, 1, WOOD[0]);
  wEllipse(c, 458, base - 37, 8, 9, WOOD[0]);
  wEllipse(c, 458, base - 37, 7, 8, RED[2]);
  wEllipse(c, 456, base - 39, 4, 5, RED[3]);
  for (let k = -4; k <= 4; k++) {
    px(c, 458 + k, base - 37 + k, GOLD);
    px(c, 458 - k, base - 37 + k, GOLD);
  }
  // yard furniture in front of the wall
  tent(c, 190, base + 1, 62, 44);
  tent(c, 846, base + 1, 54, 38);
  banner(c, 92, base, 62);
  banner(c, 560, base, 66);
  banner(c, 930, base, 58);
  rack(c, 286, base);
  target(c, 620, base);
  hay(c, 640, base);
  hay(c, 652, base - 11);
  place(c, stampCanvas(BARREL, { ...pal(WOOD), A: hex('#8f9aa4'), 4: WOOD[3] }), 352, base + 1);
  place(c, stampCanvas(BARREL, { ...pal(WOOD), A: hex('#8f9aa4'), 4: WOOD[3] }), 362, base + 1);
  place(c, stampCanvas(CRATE, { ...pal(WOOD), 4: WOOD[3] }), 790, base + 1);
  place(c, stampCanvas(CRATE, { ...pal(WOOD), 4: WOOD[3] }), 60, base + 1);
  // campfire with a warm glow
  glow(c, 760, base - 6, 20, hex('#ff9a3a'), 0.9);
  wRect(c, 753, base - 2, 15, 3, WOOD[0]);
  wRect(c, 755, base - 3, 11, 1, WOOD[1]);
  for (const [dx, hgt, col] of [[2, 6, '#ff7a2a'], [5, 10, '#ffb03a'], [8, 7, '#ff7a2a'], [5, 5, '#fff0a0']] as const) wRect(c, 753 + dx, base - 3 - hgt, 3, hgt, hex(col));
  return c;
}

function ground() {
  const c = layer();
  const rng = new Rng(SEED + 40);
  groundBase(c, {
    seed: SEED + 41,
    ramp: cols('#e8cb94', '#ddbb83', '#d0ac74', '#c49e68', '#b9925e'),
    blotch: { light: hex('#f3dca8'), dark: hex('#a98450'), count: 120, amount: 0.26 },
  });
  // chalk sparring rings, worn and broken
  for (const [cx, cy, rx, ry] of [[300, 250, 150, 36], [780, 246, 130, 32]]) {
    for (let a = 0; a < Math.PI * 2; a += 0.004) {
      const x = wrap(cx + Math.cos(a) * rx);
      const y = Math.round(cy + Math.sin(a) * ry);
      if ((Math.floor(a * 40) * 7) % 11 < 3) continue;
      c.set(x, y, mix(c.get(x, y), hex('#fff8e6'), 0.5));
    }
  }
  blotches(c, rng, 30, hex('#b08a56'), hex('#a57f4e'), 0.3);
  // straw, footprints, pebbles
  scatter(rng, 120, HORIZON + 5, H - 3, (x, y, d) => {
    const len = d < 0.4 ? 2 : rng.int(3, 5);
    const dy = rng.chance(0.5) ? 1 : -1;
    for (let k = 0; k < len; k++) px(c, x + k, y + (k > len / 2 ? dy : 0), hex(rng.chance(0.5) ? '#f4dc80' : '#e0c060'));
  });
  scatter(rng, 60, HORIZON + 10, H - 6, (x, y, d) => {
    const w = d < 0.4 ? 2 : 3;
    for (let i = 0; i < w; i++) c.set(wrap(x + i), y, mix(c.get(wrap(x + i), y), hex('#8a6a40'), 0.4));
    c.set(wrap(x + w + 2), y + 1, mix(c.get(wrap(x + w + 2), y + 1), hex('#8a6a40'), 0.4));
  });
  scatter(rng, 50, HORIZON + 6, H - 3, (x, y) => {
    px(c, x, y, hex('#f6e4b8'));
    px(c, x + 1, y, hex('#9c7a4c'));
  });
  // grass creeping in along the wall and the near edge
  scatter(rng, 70, HORIZON + 2, HORIZON + 14, (x, y) => tuft(c, x, y, 0.5, cols('#7f9a4c', '#a8bd5e'), rng));
  scatter(rng, 40, H - 14, H - 2, (x, y) => tuft(c, x, y, 2, cols('#6f8a44', '#93ab52'), rng));
  for (let x = 0; x < W; x++) if ((x * 3 + Math.floor(x / 5) * 7) % 7 === 0) px(c, x, HORIZON - 1, hex('#e8cb94'));
  return c;
}

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  const dk = cols('#1d120a', '#3a2414', '#553620', '#70482a');
  const crate = (x: number, w: number, h: number) => {
    wRect(c, x, H - h, w, h, dk[1]);
    wRect(c, x, H - h, w, 2, dk[3]);
    wRect(c, x + w - 3, H - h, 3, h, dk[0]);
    wRect(c, x + 2, H - h + 4, w - 6, 1, dk[2]);
    wRect(c, x - 1, H - h - 1, w + 2, 1, dk[0]);
    wRect(c, x - 1, H - h, 1, h, dk[0]);
    wRect(c, x + w, H - h, 1, h, dk[0]);
  };
  crate(40, 34, 18);
  crate(70, 26, 11);
  crate(610, 40, 15);
  // barrel top and a planted practice sword
  wEllipse(c, 880, H - 4, 17, 8, dk[0]);
  wEllipse(c, 880, H - 5, 15, 6, dk[2]);
  wEllipse(c, 880, H - 6, 11, 3, dk[1]);
  wRect(c, 420, H - 22, 3, 22, hex('#4a4038'));
  wRect(c, 420, H - 22, 1, 22, hex('#7a6c5c'));
  wRect(c, 415, H - 24, 13, 2, dk[2]);
  wRect(c, 420, H - 29, 3, 5, dk[1]);
  const grass = cols('#2c3a1c', '#40542a', '#5a7236');
  for (const x0 of spread(rng, 7, 0.45, 60)) {
    const wide = rng.int(12, 26);
    for (let i = 0; i < wide; i++) {
      if (rng.chance(0.35)) continue;
      const hgt = Math.round((4 + Math.sin((i / wide) * Math.PI) * rng.range(6, 13)) * rng.range(0.6, 1));
      const lean = rng.range(-0.4, 0.4);
      for (let k = 0; k < hgt; k++) px(c, x0 + i + Math.round(lean * k * 0.5), H - 1 - k, k > hgt - 3 ? grass[2] : grass[rng.int(0, 1)]);
    }
  }
  return c;
}

export const training: Theme = {
  id: 'training',
  name: 'Training Grounds',
  ambient: '#fff0d8',
  shadow: '#86603a',
  particles: 'ambient/dust-motes',
  build: () => ({ sky: sky(), far: far(), mid: mid(), near: near(), ground: ground(), fore: fore() }),
};
