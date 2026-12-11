/** Mirefen: murky teal dusk, drowned trees, mud banks and still pools. */
import {
  Canvas, H, HORIZON, Rng, W, blotches, boulder, cols, fillHills, glow, groundBase, heights, hex, layer, mist, place, px, scatter, spread, streak,
  tuft, vGradient, wEllipse, wLine, wRect,
} from '../lib.ts';
import { bush, mushroom, reeds, sunDisc } from '../props.ts';
import type { Theme } from '../theme.ts';

const SEED = 5500;
type C = ReturnType<typeof layer>;

function sky() {
  const c = layer();
  vGradient(c, 52, 170, cols('#11303a', '#173f49', '#215359', '#326c66', '#4f8873', '#7ba581', '#aac18d', '#d3d69a'));
  sunDisc(c, 372, 124, 11, hex('#f4f6cc'), cols('#86ac88', '#a3c092', '#c0d3a0'));
  const rng = new Rng(SEED + 1);
  for (const x of spread(rng, 9, 0.45)) streak(c, x, rng.int(70, 118), rng.int(44, 110), rng.int(2, 5), hex('#2a5f60'), hex('#1b464e'));
  return c;
}

/** Bare forked tree drawn with lines; recursion keeps it readable at any size. */
function deadTree(c: C, rng: Rng, x: number, base: number, h: number, tones: string[], thick = 2) {
  const [dark, lite] = cols(...tones);
  const branch = (bx: number, by: number, ang: number, len: number, w: number, level: number) => {
    const ex = bx + Math.sin(ang) * len;
    const ey = by - Math.cos(ang) * len;
    for (let i = 0; i < w; i++) wLine(c, bx + i, by, ex + i, ey, i === 0 ? lite : dark);
    if (level <= 0 || len < 4) return;
    const n = rng.int(2, 3);
    for (let i = 0; i < n; i++) branch(ex, ey, ang + rng.range(-0.9, 0.9), len * rng.range(0.5, 0.72), Math.max(1, w - 1), level - 1);
  };
  branch(x, base, rng.range(-0.15, 0.15), h * 0.45, thick, 3);
}

function far() {
  const c = layer();
  const rng = new Rng(SEED + 10);
  const line = heights(SEED + 11, 166, 15, 6, 3);
  fillHills(c, line, { rim: hex('#7dab92'), body: hex('#6c9c88'), low: hex('#629280'), lowFrom: 5, haze: { col: hex('#c6d39c'), from: 158, to: 180, max: 0.7 } });
  for (const x of spread(rng, 22, 0.45)) deadTree(c, rng, x, line[x] + 2, rng.int(34, 62), ['#5f9282', '#76a890'], rng.chance(0.4) ? 2 : 1);
  mist(c, 161, 9, hex('#d2dca4'), SEED + 12, 0.8);
  return c;
}

/** Drooping swamp tree: bent trunk, flat canopy pads and hanging moss. tones [outline, dark, mid, light]. */
function mossTree(c: C, rng: Rng, x: number, base: number, h: number, w: number, trunkTones: string[], leaf: string[], moss: string[], outline = true) {
  const [line, tDark, tMid, tLite] = cols(...trunkTones);
  const [lDark, lMid, lLite] = cols(...leaf);
  const lean = rng.range(-0.3, 0.3);
  const top = base - h;
  for (let y = top; y <= base + 1; y++) {
    const u = (y - top) / h;
    const half = Math.round((w / 2) * (0.6 + 0.4 * u + Math.pow(Math.max(0, u - 0.82) / 0.18, 2) * 0.9));
    const cx = x + Math.round(lean * (1 - u) * h * 0.5 + Math.sin(u * 5 + x) * 2);
    for (let i = -half; i <= half; i++) {
      const v = (i + half) / (half * 2 || 1);
      let col = v < 0.25 ? tLite : v < 0.65 ? tMid : tDark;
      if (outline && (i === -half || i === half)) col = line;
      px(c, cx + i, y, col);
    }
  }
  // arched stilt roots
  for (const side of [-1, 1]) {
    for (let k = 0; k <= 10; k++) {
      const a = (k / 10) * Math.PI * 0.5;
      px(c, x + side * (w / 2 + Math.sin(a) * w * 0.6), base - 9 + (1 - Math.cos(a)) * 10, side < 0 ? tLite : tDark);
      px(c, x + side * (w / 2 + Math.sin(a) * w * 0.6) + 1, base - 9 + (1 - Math.cos(a)) * 10, line);
    }
  }
  // canopy pads
  const tx = x + Math.round(lean * h * 0.5);
  const pads = rng.int(3, 5);
  for (let i = 0; i < pads; i++) {
    const pxc = tx + rng.int(-w * 2, w * 2);
    const pyc = top + rng.int(-6, 12);
    const rx = rng.int(w, w * 2);
    const ry = Math.max(3, Math.round(rx * 0.42));
    // a flat pad with a few leafy bumps along the top so it does not read as a disc
    const blobs: [number, number, number, number][] = [[pxc, pyc, rx, ry]];
    for (let k = 0; k < 4; k++) blobs.push([pxc + (k - 1.5) * rx * 0.5 + rng.int(-1, 1), pyc - ry * rng.range(0.45, 0.8), rx * rng.range(0.28, 0.4), ry * rng.range(0.55, 0.8)]);
    if (outline) for (const [bx, by, brx, bry] of blobs) wEllipse(c, bx, by, brx + 1, bry + 1, line);
    for (const [bx, by, brx, bry] of blobs) wEllipse(c, bx, by, brx, bry, lDark);
    for (const [bx, by, brx, bry] of blobs) wEllipse(c, bx - 1, by - 1, brx * 0.8, bry * 0.65, lMid);
    for (const [bx, by, brx, bry] of blobs.slice(1, 4)) wEllipse(c, bx - 1, by - 2, brx * 0.5, bry * 0.35, lLite);
    // hanging moss
    for (let k = -rx + 2; k < rx - 1; k += rng.int(2, 4)) {
      const len = rng.int(4, Math.round(h * 0.32));
      const mc = hex(moss[rng.int(0, moss.length - 1)]);
      for (let j = 0; j < len; j++) px(c, pxc + k + (j > len * 0.6 ? Math.round(Math.sin(j) * 0.6) : 0), pyc + ry - 1 + j, mc);
    }
  }
}

function mid() {
  const c = layer();
  const rng = new Rng(SEED + 20);
  const bank = heights(SEED + 21, 171, 9, 8, 3);
  for (const x of spread(rng, 9, 0.4)) mossTree(c, rng, x, bank[x] + 3, rng.int(54, 82), rng.int(5, 8), ['#244a48', '#2a5550', '#356a5e', '#4b8570'], ['#2a5a52', '#377062', '#4f8c74'], ['#3f7566', '#57917a'], false);
  fillHills(c, bank, { rim: hex('#5f9478'), body: hex('#3f725e'), low: hex('#335f52'), lowFrom: 4 });
  for (const x of spread(rng, 26, 0.48)) reeds(c, rng, x, bank[x] + 2, rng.int(3, 6), rng.int(7, 13), cols('#335f52', '#4f8468'), hex('#5a4a3a'));
  mist(c, 153, 6, hex('#a9c592'), SEED + 23, 0.55, 5);
  return c;
}

function hut(c: C, x: number, base: number) {
  const wood = cols('#1d1713', '#3d2e24', '#5c4634', '#806448');
  // stilts
  for (const dx of [2, 15, 30, 43]) {
    wRect(c, x + dx, base - 26, 3, 28, wood[2]);
    wRect(c, x + dx + 2, base - 26, 1, 28, wood[1]);
    wRect(c, x + dx - 1, base - 26, 1, 28, wood[0]);
  }
  wLine(c, x + 4, base - 3, x + 16, base - 24, wood[1]);
  wLine(c, x + 31, base - 24, x + 43, base - 3, wood[1]);
  // platform
  wRect(c, x - 5, base - 30, 58, 4, wood[2]);
  wRect(c, x - 5, base - 30, 58, 1, wood[3]);
  wRect(c, x - 6, base - 31, 60, 1, wood[0]);
  wRect(c, x - 5, base - 26, 58, 1, wood[0]);
  // plank walls
  for (let i = 0; i < 40; i++) {
    const col = i % 5 === 4 ? wood[0] : i < 12 ? wood[3] : wood[2];
    wRect(c, x + 4 + i, base - 54, 1, 24, col);
  }
  wRect(c, x + 3, base - 55, 1, 25, wood[0]);
  wRect(c, x + 44, base - 55, 1, 25, wood[0]);
  // lit window and door
  glow(c, x + 31, base - 42, 22, hex('#ffb347'), 0.9);
  wRect(c, x + 26, base - 47, 10, 9, wood[0]);
  wRect(c, x + 27, base - 46, 8, 7, hex('#ffcf6a'));
  wRect(c, x + 27, base - 46, 8, 2, hex('#fff1b0'));
  wRect(c, x + 30, base - 46, 1, 7, wood[1]);
  wRect(c, x + 9, base - 46, 9, 16, wood[0]);
  wRect(c, x + 10, base - 45, 7, 15, wood[1]);
  // thatched roof
  for (let r = 0; r < 16; r++) {
    const half = 8 + r * 1.55;
    for (let i = -half; i <= half; i++) {
      const tone = (i + r * 2) % 5 === 0 ? '#3f4a2c' : i < -half * 0.2 ? '#8a9a52' : i > half * 0.5 ? '#4f5f34' : '#6b7c42';
      px(c, x + 24 + i, base - 70 + r, hex(tone));
    }
    px(c, x + 24 - half - 1, base - 70 + r, wood[0]);
    px(c, x + 24 + half + 1, base - 70 + r, wood[0]);
  }
  wRect(c, x + 16, base - 71, 17, 1, wood[0]);
  wRect(c, x - 2, base - 54, 53, 1, wood[0]);
  // hanging lantern
  wLine(c, x + 50, base - 54, x + 50, base - 47, wood[0]);
  glow(c, x + 50, base - 44, 12, hex('#ffb347'), 0.9);
  wRect(c, x + 48, base - 47, 5, 6, wood[0]);
  wRect(c, x + 49, base - 46, 3, 4, hex('#ffe08a'));
  // ladder
  for (let k = 0; k < 26; k += 4) wRect(c, x - 12, base - 26 + k, 7, 1, wood[2]);
  wRect(c, x - 13, base - 30, 1, 32, wood[1]);
  wRect(c, x - 5, base - 30, 1, 32, wood[1]);
}

function near() {
  const c = layer();
  const rng = new Rng(SEED + 30);
  const base = HORIZON + 3;
  for (const x of spread(rng, 10, 0.45)) place(c, bush(rng, rng.int(16, 28), rng.int(7, 12), cols('#1f3f38', '#2c5a4a', '#467a5c'), hex('#10231f')), x, base + 2);
  hut(c, 500, base);
  spread(rng, 4, 0.25, 60).forEach((x) => {
    if (Math.abs(x - 520) < 80) x += 150;
    mossTree(c, rng, x, base + 1, rng.int(80, 104), rng.int(11, 16), ['#10201d', '#22332d', '#34493c', '#4f6a4e'], ['#173832', '#235044', '#3a7058'], ['#44745a', '#6a9a6c', '#355f4c']);
  });
  // broken pier posts
  for (const [x, h] of [[640, 14], [654, 9], [668, 17], [683, 6]]) {
    wRect(c, x, base - h, 4, h + 2, hex('#5c4634'));
    wRect(c, x, base - h, 1, h + 2, hex('#806448'));
    wRect(c, x + 3, base - h, 1, h + 2, hex('#2a201a'));
    wRect(c, x, base - h - 1, 4, 1, hex('#1d1713'));
  }
  // pale giant toadstools
  for (const x of [118, 372, 806]) {
    wRect(c, x + 5, base - 12, 4, 13, hex('#cfd8b8'));
    wRect(c, x + 8, base - 12, 1, 13, hex('#8f9c80'));
    wEllipse(c, x + 7, base - 14, 10, 4, hex('#2a5a52'));
    wEllipse(c, x + 6, base - 15, 9, 3, hex('#5fb0a0'));
    wEllipse(c, x + 4, base - 16, 5, 1.5, hex('#a8e6d0'));
    for (const d of [-5, 0, 6]) px(c, x + 7 + d, base - 14, hex('#e6fff0'));
  }
  for (const x of spread(rng, 6, 0.45, 40)) place(c, mushroom(cols('#1c2f2c', '#5fb0a0', '#e6fff0'), cols('#9fb09a', '#d6e0c0')), x, base + 1);
  for (const x of spread(rng, 16, 0.48)) reeds(c, rng, x, base + 1, rng.int(4, 8), rng.int(12, 24), cols('#1f3f38', '#2f5f48', '#4f8458'), hex('#4a3526'));
  return c;
}

function pool(c: Canvas, rng: Rng, x: number, y: number, rx: number, ry: number) {
  wEllipse(c, x, y, rx + 1, ry + 1, hex('#454c38'));
  wEllipse(c, x, y, rx, ry, hex('#3a7570'));
  wEllipse(c, x - rx * 0.15, y - ry * 0.25, rx * 0.6, Math.max(1, ry * 0.45), hex('#4c8f84'));
  for (let k = 0; k < rx; k += rng.int(5, 9)) wRect(c, x - rx * 0.55 + k, y - (k % 3 === 0 ? 1 : 0), rng.int(2, 4), 1, hex('#9fd4bc'));
  // lily pads
  for (let i = 0; i < Math.max(1, rx / 14); i++) {
    const lx = x + rng.int(-rx + 5, rx - 6);
    const ly = y + rng.int(-ry + 1, ry - 1);
    wRect(c, lx, ly, 4, 2, hex('#5f9a52'));
    px(c, lx + 1, ly, hex('#8cc46a'));
    px(c, lx + 3, ly + 1, hex('#3a7570'));
    if (rng.chance(0.35)) px(c, lx + 2, ly - 1, hex('#f2b8d0'));
  }
}

function ground() {
  const c = layer();
  const rng = new Rng(SEED + 40);
  groundBase(c, {
    seed: SEED + 41,
    ramp: cols('#98a274', '#889268', '#78825c', '#697352', '#5c6549'),
    blotch: { light: hex('#aab482'), dark: hex('#4c543e'), count: 120, amount: 0.28 },
  });
  // darker, wetter mud patches
  blotches(c, rng, 34, hex('#5a6348'), hex('#525a44'), 0.4);
  const pools: [number, number, number, number][] = [
    [70, 181, 52, 4], [262, 185, 36, 4], [430, 180, 60, 4], [628, 184, 44, 5], [820, 181, 58, 4],
    [150, 312, 70, 7], [470, 314, 84, 6], [790, 311, 66, 7],
    [345, 232, 13, 2], [705, 268, 16, 3], [905, 226, 11, 2],
  ];
  for (const p of pools) pool(c, rng, ...p);
  // reeds on the banks of the far pools
  for (const [x, y, rx] of pools.slice(0, 5)) for (let k = -rx; k <= rx; k += rng.int(9, 18)) reeds(c, rng, x + k, y - 2, rng.int(2, 4), rng.int(4, 8), cols('#4c6a44', '#6f9058'), hex('#4a3526'));
  scatter(rng, 150, HORIZON + 4, H - 2, (x, y, d) => tuft(c, x, y, d < 0.25 ? 0.5 : d < 0.75 ? 1 : 2, cols('#4c5f3c', '#74884e', '#9aae64'), rng));
  // stones and twigs
  scatter(rng, 46, HORIZON + 6, H - 4, (x, y, d) => {
    px(c, x, y, hex('#b4bc94'));
    px(c, x + 1, y, hex('#43493a'));
    if (d > 0.5 && rng.chance(0.4)) for (let k = 0; k < 5; k++) px(c, x + 3 + k, y + Math.round(k * 0.4), hex('#4a3f30'));
  });
  for (let x = 0; x < W; x++) if ((x * 7 + Math.floor(x / 5) * 3) % 6 === 0) px(c, x, HORIZON - 1, hex('#889268'));
  return c;
}

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  const tones = cols('#0b201c', '#13352c', '#215040');
  for (const x of spread(rng, 9, 0.4)) reeds(c, rng, x, H, rng.int(7, 13), rng.int(14, 26), tones, hex('#241a15'));
  for (const x of [120, 560, 760]) {
    wEllipse(c, x, H - 4, 12, 3, tones[1]);
    wEllipse(c, x - 2, H - 5, 8, 2, tones[2]);
    px(c, x + 6, H - 4, hex('#0b201c'));
  }
  place(c, boulder(rng, 34, 13, cols('#0e1f1c', '#1a312b', '#2a4a3e', '#3d6452'), hex('#07120f')), 360, H + 1);
  return c;
}

export const swamp: Theme = {
  id: 'swamp',
  name: 'Mirefen',
  ambient: '#e6f5ea',
  shadow: '#353c2a',
  particles: 'ambient/fireflies',
  build: () => ({ sky: sky(), far: far(), mid: mid(), near: near(), ground: ground(), fore: fore() }),
};
