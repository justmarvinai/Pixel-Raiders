/** Hollowdeep Caverns: dark stone, hanging spikes, glowing crystal clusters. */
import {
  Canvas, H, HORIZON, Rng, W, boulder, cols, fillRidge, glow, groundBase, hex, layer, lerp, mix, place, px, scatter, spread, vGradient, wEllipse,
  wRect, wrap,
} from '../lib.ts';
import { crystalCluster, hangingMass, spikes } from '../props.ts';
import type { Theme } from '../theme.ts';

const SEED = 4400;
const CYAN = cols('#0e4f72', '#1c9ab8', '#5fe3e6', '#e0ffff');
const MAGENTA = cols('#4f1c7a', '#9a3fc4', '#e083f2', '#ffe6ff');

function sky() {
  const c = layer();
  vGradient(c, 44, 176, cols('#0a0918', '#0e0d22', '#13122e', '#19183b', '#201f4a', '#28275a'));
  const rng = new Rng(SEED + 1);
  // rock wall: big flat patches a shade lighter or darker
  for (let i = 0; i < 150; i++) {
    const x = rng.int(0, W - 1);
    const y = rng.int(40, 172);
    const rx = rng.int(9, 34);
    const ry = rng.int(4, 12);
    const tone = rng.chance(0.5) ? hex('#33327a') : hex('#070712');
    for (let yy = y - ry; yy <= y + ry; yy++)
      for (let xx = x - rx; xx <= x + rx; xx++) {
        // blocky diamond-ish patch reads as chiselled stone
        if (Math.abs(xx - x) / rx + Math.abs(yy - y) / ry > 1) continue;
        if (yy < 0 || yy >= H) continue;
        c.set(wrap(xx), yy, mix(c.get(wrap(xx), yy), tone, 0.22));
      }
  }
  // far-off crystal light bleeding through the dark
  for (const x of spread(rng, 6, 0.4)) {
    const cyan = rng.chance(0.6);
    const y = rng.int(110, 160);
    glow(c, x, y, rng.int(30, 46), hex(cyan ? '#1a3f66' : '#3a2466'), 0.7, 0.7);
    glow(c, x, y + 4, rng.int(12, 18), hex(cyan ? '#27668a' : '#5a3590'), 0.8, 0.7);
    for (let k = 0; k < 4; k++) px(c, x + rng.int(-6, 6), y + rng.int(0, 8), hex(cyan ? '#6fd6e0' : '#c080e6'));
  }
  return c;
}

function far() {
  const c = layer();
  const rng = new Rng(SEED + 10);
  hangingMass(c, { seed: SEED + 11, base: 72, amp: 7, cells: 7, body: hex('#26265a'), edge: hex('#35357a'), spikes: { every: 30, len: 38, rng } });
  fillRidge(c, spikes(SEED + 12, 176, 12, 36, 46), { light: hex('#3c3c80'), shade: hex('#2c2c66'), rim: hex('#4d4d96'), facet: 2, skew: 0.3, bottom: 180 });
  return c;
}

function pillar(c: Canvas, x: number, w: number, tones: string[]) {
  const [lite, body, shade, line] = cols(...tones);
  for (let y = 0; y < 178; y++) {
    const u = y / 177;
    const half = Math.round((w / 2) * (0.62 + 1.5 * Math.pow(u * 2 - 1, 2)) + Math.sin(y * 0.21 + x) * 1.2);
    for (let i = -half; i <= half; i++) {
      const v = (i + half) / (half * 2 || 1);
      let col = v < 0.2 ? lite : v < 0.66 ? body : shade;
      if ((y + Math.round(Math.sin(i * 0.5 + x) * 2)) % 13 === 0) col = shade;
      if (i === -half || i === half) col = line;
      px(c, x + i, y, col);
    }
  }
}

function mid() {
  const c = layer();
  const rng = new Rng(SEED + 20);
  for (const x of spread(rng, 5, 0.3, 40)) pillar(c, x, rng.int(14, 24), ['#4d4c90', '#3a3974', '#2a2a5c', '#1f1f48']);
  hangingMass(c, { seed: SEED + 21, base: 66, amp: 7, cells: 8, body: hex('#22224e'), edge: hex('#33336e'), spikes: { every: 24, len: 30, rng } });
  fillRidge(c, spikes(SEED + 22, 177, 14, 26, 34), { light: hex('#3f3e7c'), shade: hex('#2b2a5e'), rim: hex('#5756a0'), facet: 2, skew: 0.35, bottom: 181 });
  for (const x of spread(rng, 7, 0.4)) {
    const cyan = rng.chance(0.55);
    crystalCluster(c, rng, x, 172, rng.int(11, 17), cyan ? cols('#123f66', '#1f7f9c', '#4cc4cc', '#b6f0f0') : cols('#3c1f66', '#7a3aa6', '#bb70d6', '#ecc8f6'), hex(cyan ? '#1e5a80' : '#4a2a80'));
  }
  return c;
}

function near() {
  const c = layer();
  const rng = new Rng(SEED + 30);
  const base = HORIZON + 3;
  const rock = cols('#1b1932', '#2d2b4e', '#44416c', '#625e92');
  const line = hex('#0d0c1c');
  // rubble mounds and stalagmites
  fillRidge(c, spikes(SEED + 31, base + 2, 7, 60, 52), { light: rock[2], shade: rock[1], rim: rock[3], facet: 2, skew: 0.3, bottom: base + 4 });
  c.outline(line);
  for (const x of spread(rng, 6, 0.4)) place(c, boulder(rng, rng.int(20, 38), rng.int(11, 22), rock, line), x, base + 2);
  // landmark crystal clusters
  const big: [number, number, boolean][] = [[130, 40, true], [330, 30, false], [520, 46, true], [700, 28, true], [860, 38, false]];
  for (const [x, size, cyan] of big) {
    crystalCluster(c, rng, x, base + 1, size, cyan ? CYAN : MAGENTA, hex(cyan ? '#1f6f90' : '#6b2f94'));
    crystalCluster(c, rng, x + rng.int(18, 26), base + 1, Math.round(size * 0.45), cyan ? CYAN : MAGENTA);
    place(c, boulder(rng, 18, 8, rock, line), x - 14, base + 2);
  }
  // glowing fungi
  for (const x of spread(rng, 9, 0.45)) {
    const y = base - 1;
    wRect(c, x, y - 4, 5, 2, hex('#63f0d0'));
    wRect(c, x + 1, y - 5, 3, 1, hex('#c8fff0'));
    wRect(c, x + 2, y - 2, 1, 3, hex('#9adcc8'));
    px(c, x + 6, y - 2, hex('#63f0d0'));
  }
  // dark stalactites framing the top of the view
  hangingMass(c, { seed: SEED + 32, base: 64, amp: 5, cells: 8, body: hex('#0d0c1e'), edge: hex('#1d1b3c'), edgeW: 2, spikes: { every: 44, len: 44, rng } });
  return c;
}

function ground() {
  const c = layer();
  const rng = new Rng(SEED + 40);
  groundBase(c, {
    seed: SEED + 41,
    ramp: cols('#7a7aaa', '#6c6c9c', '#5f5e8e', '#535280', '#494874'),
    blotch: { light: hex('#8f8fbe'), dark: hex('#3c3b68'), count: 110, amount: 0.26 },
  });
  // slab cracks: jagged, mostly horizontal, with a lit lower lip
  scatter(rng, 105, HORIZON + 5, H - 3, (x, y, d) => {
    const len = Math.round(lerp(6, 30, d) * rng.range(0.6, 1.2));
    let yy = y;
    for (let k = 0; k < len; k++) {
      if (rng.chance(0.22)) yy += rng.chance(0.5) ? 1 : -1;
      const xx = wrap(x + k);
      if (yy <= HORIZON + 1 || yy >= H - 1) continue;
      c.set(xx, yy, mix(c.get(xx, yy), hex('#262550'), 0.55));
      c.set(xx, yy + 1, mix(c.get(xx, yy + 1), hex('#a0a0d0'), 0.22));
    }
  });
  // still pools catching the crystal light
  const pools: [number, number, number, number][] = [[90, 184, 34, 3], [420, 181, 46, 3], [760, 186, 38, 4], [250, 312, 56, 6], [640, 313, 70, 6], [905, 250, 16, 3], [520, 262, 13, 2]];
  for (const [x, y, rx, ry] of pools) {
    wEllipse(c, x, y, rx + 1, ry + 1, hex('#34336a'));
    wEllipse(c, x, y, rx, ry, hex('#3d5f96'));
    wEllipse(c, x - rx * 0.2, y - ry * 0.3, rx * 0.55, Math.max(1, ry * 0.4), hex('#4f86b4'));
    for (let k = 0; k < rx * 0.5; k += 3) px(c, x - rx * 0.4 + k * 1.5, y - (k % 2), hex('#9fe6ee'));
  }
  // crystal shards on the floor with a tiny halo
  scatter(rng, 22, HORIZON + 6, H - 4, (x, y, d) => {
    const cyan = rng.chance(0.6);
    const r = cyan ? CYAN : MAGENTA;
    c.set(wrap(x - 1), y, mix(c.get(wrap(x - 1), y), r[1], 0.4));
    c.set(wrap(x + 2), y, mix(c.get(wrap(x + 2), y), r[1], 0.4));
    px(c, x, y, r[2]);
    px(c, x + 1, y, r[1]);
    px(c, x, y - 1, r[3]);
    if (d > 0.5) px(c, x + 1, y - 2, r[2]);
  });
  // pebbles
  scatter(rng, 60, HORIZON + 5, H - 3, (x, y) => {
    px(c, x, y, hex('#9c9cc8'));
    px(c, x + 1, y, hex('#34336a'));
  });
  for (let x = 0; x < W; x++) if ((x * 5 + Math.floor(x / 6) * 7) % 8 === 0) px(c, x, HORIZON - 1, hex('#6c6c9c'));
  return c;
}

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  const rock = cols('#0a0916', '#14122c', '#211f44', '#302d5c');
  for (const x of spread(rng, 6, 0.4)) place(c, boulder(rng, rng.int(26, 52), rng.int(10, 20), rock, hex('#05050c')), x, H + 1);
  for (const x of [210, 590, 880]) {
    crystalCluster(c, rng, x, H + 2, rng.int(15, 22), cols('#0a2c40', '#115a74', '#2a9cae', '#86dfe8'));
  }
  return c;
}

export const cave: Theme = {
  id: 'cave',
  name: 'Hollowdeep Caverns',
  ambient: '#e3e8ff',
  shadow: '#1f1e40',
  particles: 'ambient/magic-motes',
  build: () => ({ sky: sky(), far: far(), mid: mid(), near: near(), ground: ground(), fore: fore() }),
};
