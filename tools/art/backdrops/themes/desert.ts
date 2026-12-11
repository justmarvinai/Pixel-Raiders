/** Scorched Dunes: hot late afternoon, mesas and pyramids, rippled sand. */
import {
  Canvas, H, HORIZON, Rng, W, boulder, cols, fillRidge, groundBase, hazeMix, heights, hex, layer, lerp, mix, place, px, scatter, spread,
  streak, tuft, vGradient, wEllipse, wLine, wRect, clamp,
} from '../lib.ts';
import { bush, cactus, sunDisc } from '../props.ts';
import type { Theme } from '../theme.ts';

const SEED = 3300;
const HAZE = hex('#ffc88c');

function sky() {
  const c = layer();
  vGradient(c, 52, 170, cols('#3f7db6', '#5a96c2', '#82b0c8', '#b3c8b8', '#e4d6a2', '#ffd68e', '#ffc27c', '#ffb272'));
  sunDisc(c, 396, 128, 15, hex('#fffbe0'), cols('#ffd08a', '#ffdd9e', '#ffecb8'));
  const rng = new Rng(SEED + 1);
  for (const x of spread(rng, 10, 0.45)) {
    if (Math.abs(x - 396) < 48) continue;
    streak(c, x, rng.int(84, 148), rng.int(34, 96), rng.int(2, 4), hex('#ffe9bc'), hex('#f2ae86'));
  }
  return c;
}

function pyramid(c: Canvas, ax: number, ay: number, base: number, light: string, shade: string, line: string) {
  for (let y = ay; y < base; y++) {
    const d = y - ay;
    const left = Math.round(ax - d * 1.2);
    const right = Math.round(ax + d * 0.8);
    const split = Math.round(ax + d * 0.12);
    for (let x = left; x <= right; x++) {
      let col = x <= split ? hex(light) : hex(shade);
      if (d % 6 === 5 && (x + d) % 9 > 1) col = mix(col, hex(line), 0.55);
      col = hazeMix(col, HAZE, clamp((y - (base - 26)) / 30) * 0.9, x, y);
      px(c, x, y, col);
    }
  }
}

function far() {
  const c = layer();
  pyramid(c, 590, 128, 176, '#f3c796', '#dba77c', '#c99670');
  // mesas: plateau-shaped ridge
  const plateau = (v: number) => (v < 0.4 ? v * 0.25 : v < 0.52 ? 0.1 + (v - 0.4) * 5.5 : 0.76 + (v - 0.52) * 0.25);
  fillRidge(c, heights(SEED + 10, 172, 52, 5, 3, plateau), {
    light: hex('#ecae80'),
    shade: hex('#cf8e6e'),
    rim: hex('#f8cb9c'),
    facet: 3,
    skew: 0.35,
    haze: { col: HAZE, from: 146, to: 178, max: 0.92 },
    tex: (x, y, d, lit) => (d > 3 && y % 9 === 2 && (x + y) % 13 > 2 ? (lit ? hex('#dc9d76') : hex('#c08264')) : null),
  });
  pyramid(c, 450, 108, 176, '#f6c88e', '#d69a6c', '#c08a60');
  return c;
}

function palm(c: Canvas, x: number, base: number, h: number, lean: number) {
  for (let k = 0; k <= h; k++) px(c, x + Math.round(Math.sin((k / h) * 1.2) * lean), base - k, hex(k % 3 === 0 ? '#8f7350' : '#a88a60'));
  const tx = x + Math.round(Math.sin(1.2) * lean);
  const ty = base - h;
  for (const [dx, dy, len] of [[-1, -0.5, 7], [1, -0.5, 7], [-1, 0.35, 6], [1, 0.35, 6], [-0.3, -1, 4], [0.4, -1, 4]] as const)
    for (let k = 0; k <= len; k++) px(c, tx + Math.round(dx * k), ty + Math.round(dy * k + (k * k) / 14), hex(k < 3 ? '#6f9a52' : '#557f47'));
}

function mid() {
  const c = layer();
  const back = heights(SEED + 20, 168, 22, 3, 2);
  fillRidge(c, back, { light: hex('#fadf9e'), shade: hex('#e6ba7c'), rim: hex('#fff0be'), facet: 10, skew: 2.4, haze: { col: hex('#ffd89c'), from: 158, to: 182, max: 0.6 } });
  // a small oasis in a dip of the back dunes
  let ox = 0;
  back.forEach((y, x) => {
    if (y > back[ox]) ox = x;
  });
  wEllipse(c, ox, back[ox] + 3, 17, 2, hex('#7fc6c0'));
  wRect(c, ox - 9, back[ox] + 2, 12, 1, hex('#c8f0e4'));
  [[-13, 13, -4], [-6, 17, 3], [6, 15, 4], [14, 11, -3]].forEach(([dx, h, lean]) => palm(c, ox + dx, back[ox] + 2, h, lean));
  const front = heights(SEED + 21, 173, 18, 4, 2);
  fillRidge(c, front, { light: hex('#f6d38c'), shade: hex('#d9a666'), rim: hex('#ffe9b0'), facet: 9, skew: 2.2 });
  return c;
}

const ROCK = cols('#7b4330', '#a85f3e', '#cf8650', '#efb270');
const ROCK_LINE = hex('#4b271d');

/** Sandstone arch: a slab with an elliptical opening, lit from the top-left. */
function rockArch(x: number, w: number, h: number) {
  const t = new Canvas(w + 4, h + 3);
  for (let yy = 0; yy <= h; yy++)
    for (let xx = 0; xx < w; xx++) {
      const u = xx / (w - 1);
      const topCurve = 4 + Math.round(Math.pow(Math.abs(u - 0.45) * 2, 2.4) * h * 0.22 + Math.sin(u * 11) * 1.5);
      if (yy < topCurve) continue;
      const hx = (xx - w * 0.5) / (w * 0.27);
      const hy = (yy - h) / (h * 0.66);
      if (hx * hx + hy * hy < 1) continue;
      const nearHole = hx * hx + hy * hy < 1.5 && yy < h * 0.75;
      let col = u < 0.26 ? ROCK[3] : u < 0.62 ? ROCK[2] : ROCK[1];
      if (nearHole && xx > w * 0.38) col = ROCK[0];
      if (yy - topCurve < 2 && u < 0.7) col = ROCK[3];
      if ((yy + Math.round(Math.sin(xx * 0.4) * 1.5)) % 8 === 0) col = mix(col, ROCK[0], 0.4);
      t.set(xx + 2, yy + 1, col);
    }
  t.outline(ROCK_LINE);
  return { canvas: t, x };
}

/** Wind-carved stack of sandstone slabs with a narrow neck and a wide cap. */
function hoodoo(rng: Rng, h: number) {
  const t = new Canvas(42, h + 3);
  const n = Math.max(3, Math.round(h / 11));
  let y = h + 1;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const sh = Math.round(h / n);
    const w = i === n - 1 ? 27 : Math.round(lerp(30, 11, Math.pow(u, 0.75))) + rng.int(-1, 2);
    const x0 = 21 - Math.floor(w / 2) + rng.int(-1, 1);
    for (let yy = y - sh + 1; yy <= y; yy++)
      for (let xx = 0; xx < w; xx++) {
        const edgeRow = yy === y - sh + 1 || yy === y;
        if (edgeRow && (xx === 0 || xx === w - 1)) continue;
        const v = xx / (w - 1);
        let col = v < 0.28 ? ROCK[3] : v < 0.62 ? ROCK[2] : ROCK[1];
        if (yy === y) col = ROCK[0];
        if (yy === y - sh + 1 && v < 0.7) col = ROCK[3];
        if ((yy * 2 + (xx % 3)) % 9 === 0 && v > 0.3) col = mix(col, ROCK[0], 0.35);
        t.set(x0 + xx, yy, col);
      }
    y -= sh;
  }
  t.outline(ROCK_LINE);
  return t;
}

function saguaro(rng: Rng, h: number) {
  const tones = cols('#1f3f2c', '#356b42', '#4f8f52', '#86bd68');
  const t = new Canvas(30, h + 3);
  const column = (cx: number, y0: number, y1: number, w: number) => {
    for (let y = y0; y <= y1; y++) {
      const inset = y - y0 < 2 ? 2 - (y - y0) : 0;
      for (let i = inset; i < w - inset; i++) {
        const u = i / (w - 1);
        t.set(cx - Math.floor(w / 2) + i, y, u < 0.3 ? tones[3] : i % 2 === 0 ? tones[2] : u > 0.7 ? tones[1] : tones[2]);
      }
      if (inset === 0) t.set(cx + Math.floor((w - 1) / 2), y, tones[1]);
    }
  };
  const cx = 15;
  column(cx, 1, h + 1, 8);
  const armL = Math.round(h * rng.range(0.4, 0.55));
  const armR = Math.round(h * rng.range(0.52, 0.7));
  column(cx - 9, armL - rng.int(9, 15), armL, 5);
  t.rect(cx - 9, armL - 1, 7, 4, tones[2]);
  t.rect(cx - 9, armL + 2, 6, 1, tones[1]);
  column(cx + 9, armR - rng.int(7, 12), armR, 5);
  t.rect(cx + 4, armR - 1, 7, 4, tones[2]);
  t.rect(cx + 4, armR + 2, 6, 1, tones[1]);
  if (rng.chance(0.6)) t.rect(cx - 1, 0, 2, 2, hex('#ffd0e0'));
  t.outline(tones[0]);
  return t;
}

function ribs(c: Canvas, x: number, base: number) {
  const bone = cols('#8f7c60', '#c9b999', '#f4ecd8');
  for (let i = 0; i < 6; i++) {
    const hgt = 12 + Math.sin((i / 5) * Math.PI) * 9;
    const rx = x + i * 7;
    for (let k = 0; k <= 20; k++) {
      const a = (k / 20) * Math.PI * 0.85;
      const xx = rx + Math.round(Math.sin(a) * 7);
      const yy = base - Math.round((1 - Math.cos(a)) * hgt * 0.62);
      px(c, xx, yy, bone[2]);
      px(c, xx + 1, yy, bone[1]);
      px(c, xx + 2, yy, bone[0]);
    }
  }
  wRect(c, x - 3, base - 2, 52, 2, bone[1]);
  wRect(c, x - 3, base - 3, 52, 1, bone[2]);
  // skull
  wRect(c, x - 20, base - 9, 12, 8, bone[2]);
  wRect(c, x - 22, base - 5, 4, 4, bone[2]);
  wRect(c, x - 20, base - 2, 12, 1, bone[1]);
  wRect(c, x - 17, base - 7, 3, 3, hex('#3a2a22'));
  px(c, x - 21, base - 3, hex('#3a2a22'));
  wLine(c, x - 9, base - 9, x - 4, base - 14, bone[2]);
  wLine(c, x - 12, base - 10, x - 9, base - 15, bone[1]);
}

function column(c: Canvas, x: number, base: number, h: number, broken: boolean) {
  const st = cols('#8a5a3c', '#c08a58', '#e6b47a', '#f8d9a0');
  for (let y = base - h; y <= base + 1; y++)
    for (let i = 0; i < 10; i++) px(c, x + i, y, i < 2 ? st[3] : i % 3 === 0 ? st[1] : i > 7 ? st[1] : st[2]);
  if (!broken) {
    wRect(c, x - 2, base - h - 4, 14, 4, st[2]);
    wRect(c, x - 2, base - h - 4, 14, 1, st[3]);
    wRect(c, x - 3, base - h - 5, 16, 1, st[0]);
  } else for (let i = 0; i < 10; i++) wRect(c, x + i, base - h - ((i * 5) % 4), 1, (i * 5) % 4, st[2]);
  for (let y = base - h - (broken ? 3 : 4); y <= base + 1; y++) {
    px(c, x - 1, y, st[0]);
    px(c, x + 10, y, st[0]);
  }
}

function near() {
  const c = layer();
  const rng = new Rng(SEED + 30);
  const base = HORIZON + 3;
  for (const x of spread(rng, 9, 0.45)) place(c, bush(rng, rng.int(12, 20), rng.int(5, 8), cols('#7c7a44', '#a09c56', '#c7c078'), hex('#4d4a2a')), x, base + 1);
  const arch = rockArch(150, 96, 74);
  place(c, arch.canvas, arch.x, base + 2);
  place(c, hoodoo(rng, 58), 250, base + 2);
  place(c, hoodoo(rng, 36), 282, base + 2);
  place(c, boulder(rng, 22, 20, ROCK, ROCK_LINE), 78, base + 2);
  column(c, 540, base, 44, false);
  column(c, 566, base, 23, true);
  column(c, 512, base, 12, true);
  ribs(c, 760, base + 1);
  place(c, boulder(rng, 44, 30, ROCK, ROCK_LINE), 905, base + 2);
  for (const x of [330, 420, 668, 846]) place(c, saguaro(rng, rng.int(34, 50)), x, base + 2, rng.chance(0.5));
  for (const x of [372, 624, 716]) place(c, cactus(rng.chance(0.5) ? 0 : 1, cols('#1f3f2c', '#356b42', '#4f8f52', '#86bd68')), x, base + 1);
  return c;
}

function ground() {
  const c = layer();
  const rng = new Rng(SEED + 40);
  groundBase(c, {
    seed: SEED + 41,
    ramp: cols('#f9e0a0', '#f2d38e', '#eac680', '#e1b873', '#d8ab68'),
    blotch: { light: hex('#ffeeb8'), dark: hex('#cc9c5e'), count: 110, amount: 0.26 },
  });
  // wind ripples: shallow arcs with a lit upper lip
  scatter(rng, 260, HORIZON + 4, H - 3, (x, y, d) => {
    const len = Math.round(lerp(5, 24, d) * rng.range(0.6, 1.2));
    const bow = lerp(0.5, 2.4, d);
    for (let k = 0; k <= len; k++) {
      const yy = y - Math.round(Math.sin((k / len) * Math.PI) * bow);
      const xx = ((x + k) % W + W) % W;
      if (yy <= HORIZON || yy >= H) continue;
      c.set(xx, yy, mix(c.get(xx, yy), hex('#c4935a'), 0.34));
      if (yy - 1 > HORIZON) c.set(xx, yy - 1, mix(c.get(xx, yy - 1), hex('#fff2c4'), 0.4));
    }
  });
  // pebbles and dry tufts
  scatter(rng, 70, HORIZON + 6, H - 3, (x, y, d) => {
    px(c, x, y, hex('#fff0c4'));
    px(c, x + 1, y, hex('#b98a56'));
    if (d > 0.55 && rng.chance(0.4)) {
      px(c, x, y - 1, hex('#f1dcae'));
      px(c, x + 2, y, hex('#a87a4c'));
    }
  });
  scatter(rng, 46, HORIZON + 4, H - 2, (x, y, d) => tuft(c, x, y, d < 0.3 ? 0.5 : d < 0.75 ? 1 : 2, cols('#a08a48', '#c2ab5c', '#8a7440'), rng));
  // sun-bleached bone shards near the far edge
  scatter(rng, 9, HORIZON + 6, HORIZON + 26, (x, y) => {
    wRect(c, x, y, 4, 1, hex('#f8f0dc'));
    px(c, x + 4, y - 1, hex('#f8f0dc'));
    px(c, x - 1, y + 1, hex('#cdb994'));
  });
  for (let x = 0; x < W; x++) if ((x * 3 + Math.floor(x / 7) * 5) % 9 === 0) px(c, x, HORIZON - 1, hex('#f9e0a0'));
  return c;
}

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  const dark = cols('#3a2018', '#573224', '#774630', '#99603e');
  for (const x of spread(rng, 5, 0.4)) place(c, boulder(rng, rng.int(22, 40), rng.int(9, 17), dark, hex('#22110c')), x, H + 1);
  const grass = cols('#4a3420', '#6a4a2a', '#8c6836');
  for (const x0 of spread(rng, 8, 0.45, 50)) {
    const wide = rng.int(14, 30);
    for (let i = 0; i < wide; i++) {
      if (rng.chance(0.4)) continue;
      const hgt = Math.round((5 + Math.sin((i / wide) * Math.PI) * rng.range(7, 17)) * rng.range(0.6, 1));
      const lean = rng.range(-0.5, 0.5);
      for (let k = 0; k < hgt; k++) px(c, x0 + i + Math.round(lean * k * 0.6), H - 1 - k, k > hgt - 3 ? grass[2] : grass[rng.int(0, 1)]);
    }
  }
  return c;
}

export const desert: Theme = {
  id: 'desert',
  name: 'Scorched Dunes',
  ambient: '#fff1d6',
  shadow: '#9a6a3c',
  particles: 'ambient/dust-motes',
  build: () => ({ sky: sky(), far: far(), mid: mid(), near: near(), ground: ground(), fore: fore() }),
};
