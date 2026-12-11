/** Greenreach Plains: bright day, rolling hills, a dirt road through meadow. */
import {
  Canvas, H, HORIZON, Rng, W, blotches, boulder, cloud, cols, fillHills, fillRidge, groundBase, heights, hex, layer, leafTree, lerp,
  path, place, px, scatter, spread, tuft, vGradient, wEllipse, wLine, wRect,
} from '../lib.ts';
import type { Theme } from '../theme.ts';

const SEED = 1100;

function sky() {
  const c = layer();
  vGradient(c, 44, 168, cols('#2f6ecf', '#3d82dc', '#539ae8', '#6fb2f0', '#8fc8f5', '#b0dbf8', '#cfeafa', '#e4f4fb'));
  const rng = new Rng(SEED + 1);
  // distant small clouds near the horizon, hazier
  for (const x of spread(rng, 9, 0.45)) cloud(c, x, rng.int(150, 162), rng.int(22, 44), rng.int(5, 8), cols('#f6fcff', '#e3f1fb', '#cfe5f6'), rng);
  // big cumulus
  for (const x of spread(rng, 5, 0.3, 60)) cloud(c, x, rng.int(96, 132), rng.int(64, 118), rng.int(16, 27), cols('#ffffff', '#e6f2fc', '#bdd6ef'), rng);
  return c;
}

function far() {
  const c = layer();
  const haze = { col: hex('#d6ecf9'), from: 138, to: 178, max: 0.9 };
  fillRidge(c, heights(SEED + 10, 170, 44, 3, 4), { light: hex('#bcd5f0'), shade: hex('#a8c6ea'), facet: 7, skew: 0.9, haze });
  fillRidge(c, heights(SEED + 11, 172, 70, 5, 5, (v) => Math.pow(v, 1.35)), {
    light: hex('#a7c4ea'),
    shade: hex('#84a6da'),
    rim: hex('#c6dcf4'),
    facet: 5,
    skew: 0.75,
    snow: { y: 124, light: hex('#f6fcff'), shade: hex('#c7dcf3'), jag: 3 },
    haze: { ...haze, from: 144 },
  });
  return c;
}

function windmill(c: Canvas, x: number, base: number) {
  const wall = cols('#e9e2c9', '#cfc5a8', '#a99f88');
  for (let y = 0; y < 13; y++) {
    const half = 2 + Math.floor(y * 0.2);
    for (let i = -half; i <= half; i++) px(c, x + i, base - 12 + y, i < -half * 0.3 ? wall[0] : i > half * 0.4 ? wall[2] : wall[1]);
  }
  for (let y = 0; y < 3; y++) wRect(c, x - (y + 1), base - 15 + y, (y + 1) * 2 + 1, 1, hex(y === 0 ? '#b9584a' : '#9c463f'));
  px(c, x, base - 5, hex('#6f6552'));
  px(c, x, base - 6, hex('#6f6552'));
  const hub: [number, number] = [x, base - 13];
  for (const a of [0.5, 2.07, 3.64, 5.21]) {
    const ex = hub[0] + Math.cos(a) * 10;
    const ey = hub[1] + Math.sin(a) * 10;
    wLine(c, hub[0], hub[1], ex, ey, hex('#7b6a55'));
    wLine(c, hub[0] + Math.cos(a) * 4 - Math.sin(a) * 1.6, hub[1] + Math.sin(a) * 4 + Math.cos(a) * 1.6, ex - Math.sin(a) * 1.6, ey + Math.cos(a) * 1.6, hex('#f3ecd6'));
  }
  px(c, hub[0], hub[1], hex('#5a4c3d'));
}

function house(c: Canvas, x: number, base: number, roof: string) {
  wRect(c, x, base - 3, 6, 4, hex('#e6dcc2'));
  wRect(c, x + 4, base - 3, 2, 4, hex('#c2b596'));
  for (let i = 0; i < 3; i++) wRect(c, x - 1 + i, base - 4 - i, 8 - i * 2, 1, hex(roof));
  px(c, x + 2, base, hex('#7a644b'));
  px(c, x + 2, base - 1, hex('#7a644b'));
}

function mid() {
  const c = layer();
  const rng = new Rng(SEED + 20);
  const back = heights(SEED + 21, 166, 22, 4, 3);
  fillHills(c, back, { rim: hex('#c3e59b'), body: hex('#a3d684'), low: hex('#94cb7b'), lowFrom: 6, haze: { col: hex('#cdeacb'), from: 158, to: 182, max: 0.7 } });
  // crop fields on the back hills: slanted stripes
  for (const fx of spread(rng, 5, 0.4, 40)) {
    const fw = rng.int(26, 46);
    const tone = rng.pick(cols('#d6dc86', '#b7dc8a', '#e3d58c'));
    for (let i = 0; i < fw; i++) {
      const x = fx + i;
      const top = back[((x % W) + W) % W] + 4 + Math.abs(i - fw / 2) * 0.12;
      for (let y = Math.round(top); y < top + 7; y++) if ((i + y) % 4 !== 0) px(c, x + Math.round((y - top) * 0.6), y, tone);
    }
  }
  // landmark: windmill and a hamlet on the back hills
  const wx = 300;
  windmill(c, wx, back[wx] + 1);
  ['#c0584a', '#b8763f', '#c0584a', '#8f6aa8'].forEach((roof, i) => {
    const hx = 338 + i * 11 + (i % 2) * 3;
    house(c, hx, back[hx % W] + 2 + (i % 2), roof);
  });
  const tx = 760;
  wRect(c, tx, back[tx] - 12, 5, 14, hex('#c9c2b0'));
  wRect(c, tx + 3, back[tx] - 12, 2, 14, hex('#a59d8d'));
  wRect(c, tx - 1, back[tx] - 14, 7, 2, hex('#b7af9d'));
  for (let i = 0; i < 4; i += 2) px(c, tx - 1 + i * 2, back[tx] - 15, hex('#b7af9d'));
  // tree clumps on the back hills
  for (let i = 0; i < 46; i++) {
    const x = rng.int(0, W - 1);
    if (Math.abs(x - 320) < 70 || Math.abs(x - tx) < 12) continue;
    const y = back[x] + rng.int(1, 7);
    const r = rng.int(2, 4);
    wEllipse(c, x, y - r * 0.6, r + 1, r, hex('#6fae68'));
    wEllipse(c, x - 1, y - r * 0.6 - 1, r * 0.6, r * 0.55, hex('#8cc67c'));
  }
  const front = heights(SEED + 22, 171, 13, 6, 3);
  fillHills(c, front, { rim: hex('#a6dc74'), body: hex('#7cc462'), low: hex('#68b358'), lowFrom: 5, rimW: 2 });
  for (let i = 0; i < 60; i++) {
    const x = rng.int(0, W - 1);
    const y = front[x] + rng.int(0, 5);
    const r = rng.int(3, 6);
    wEllipse(c, x, y - r * 0.5, r + 1, r * 0.9, hex('#4f9a4f'));
    wEllipse(c, x - 1, y - r * 0.5 - 1, r * 0.65, r * 0.55, hex('#69b25d'));
    px(c, x - 1, y - r, hex('#8fce74'));
  }
  return c;
}

const OAK = { leaf: cols('#2f7a3c', '#429447', '#5fb352', '#8fd465'), trunk: cols('#4a3324', '#6a4a31', '#8b6742'), outline: hex('#1f4a2e') };
const BIRCH = { leaf: cols('#5a9a3a', '#7ab545', '#a3d255', '#d2ec7a'), trunk: cols('#8d8a80', '#c9c6ba', '#efeee6'), outline: hex('#33582c') };

function fence(c: Canvas, x0: number, len: number, base: number) {
  const wood = cols('#5b3f2a', '#8a6540', '#b58a57');
  for (let x = x0; x < x0 + len; x++) {
    px(c, x, base - 6, wood[2]);
    px(c, x, base - 5, wood[0]);
    px(c, x, base - 2, wood[1]);
    px(c, x, base - 1, wood[0]);
  }
  for (let x = x0; x <= x0 + len; x += 11) {
    wRect(c, x, base - 9, 2, 10, wood[1]);
    wRect(c, x + 1, base - 9, 1, 10, wood[0]);
    px(c, x, base - 9, wood[2]);
  }
}

function near() {
  const c = layer();
  const rng = new Rng(SEED + 30);
  const base = HORIZON + 2;
  // bushes first (behind trunks)
  for (const x of spread(rng, 13, 0.45)) {
    const b = leafTree(rng, { r: rng.int(6, 10), trunkH: 0, style: OAK, squash: 0.7 });
    place(c, b, x, base + 3);
  }
  fence(c, 120, 132, base);
  fence(c, 610, 99, base);
  // a standing stone with moss, and a signpost: small landmarks at the roadside
  place(c, boulder(rng, 30, 17, cols('#5d6a72', '#7f8d93', '#a2aeb0', '#c5cfcd'), hex('#353f47')), 470, base + 2);
  place(c, boulder(rng, 13, 9, cols('#5d6a72', '#7f8d93', '#a2aeb0', '#c5cfcd'), hex('#353f47')), 492, base + 2);
  for (let i = 0; i < 9; i++) px(c, 458 + i * 2 + (i % 3), base - 14 + (i % 2), hex('#7fc05a'));
  wRect(c, 852, base - 20, 2, 21, hex('#6a4a31'));
  wRect(c, 845, base - 19, 13, 5, hex('#b58a57'));
  wRect(c, 845, base - 15, 13, 1, hex('#5b3f2a'));
  px(c, 858, base - 17, hex('#b58a57'));
  // trees
  spread(rng, 7, 0.3, 30).forEach((x, i) => {
    if (Math.abs(x - 470) < 34) x += 60;
    const birch = i % 4 === 2;
    const t = leafTree(rng, { r: birch ? rng.int(14, 17) : rng.int(21, 30), trunkH: birch ? rng.int(14, 19) : rng.int(18, 26), trunkW: birch ? 3 : undefined, style: birch ? BIRCH : OAK, squash: birch ? 1.25 : 0.85 });
    place(c, t, x, base + 1, rng.chance(0.5));
  });
  return c;
}

function ground() {
  const c = layer();
  const rng = new Rng(SEED + 40);
  groundBase(c, {
    seed: SEED + 41,
    ramp: cols('#a9d76c', '#93cc60', '#7fbf57', '#6bb04f', '#5aa049'),
    blotch: { light: hex('#bfe07a'), dark: hex('#4f9446'), count: 110, amount: 0.3 },
  });
  const road = path(c, {
    seed: SEED + 42,
    top: 203,
    bottom: 293,
    wobble: 5,
    ramp: cols('#e6cd9c', '#dcc08c', '#d0b07d', '#c3a070', '#b79466'),
    lipDark: hex('#7d9a46'),
    lipLight: hex('#ecd9ad'),
  });
  const onRoad = (x: number, y: number) => y > road.top[x] + 2 && y < road.bot[x] - 2;
  blotches(c, rng, 46, hex('#eed9aa'), hex('#b08c60'), 0.28, onRoad, 206, 290);
  // wheel ruts: long soft dashes that follow the road
  for (const [f, tone] of [[0.3, '#cdb083'], [0.68, '#b28d60']] as const)
    for (let x = 0; x < W; x++) {
      if ((x + Math.floor(x / 37) * 11) % 29 > 19) continue;
      const y = Math.round(lerp(road.top[x], road.bot[x], f));
      px(c, x, y, hex(tone));
      if (f > 0.5) px(c, x, y + 1, hex('#a9855b'));
    }
  // pebbles on the road
  scatter(rng, 70, 208, 290, (x, y, d) => {
    if (y < road.top[x] + 3 || y > road.bot[x] - 3) return;
    const big = d > 0.5 && rng.chance(0.4);
    px(c, x, y, hex('#f0dfb8'));
    px(c, x + 1, y, hex('#a88b63'));
    if (big) {
      px(c, x, y - 1, hex('#f0dfb8'));
      px(c, x + 2, y, hex('#a88b63'));
      px(c, x + 1, y - 1, hex('#d9c8a2'));
    }
  });
  // grass intruding on the road edges
  for (let x = 0; x < W; x += rng.int(5, 13)) {
    tuft(c, x, road.top[x] + rng.int(0, 2), 1, cols('#6fae4c', '#8fc85a'), rng);
    tuft(c, x + 3, road.bot[(x + 3) % W] + rng.int(-1, 1), 2, cols('#4f9446', '#72b452'), rng);
  }
  // meadow tufts and flowers, sized by depth
  const grassTones = cols('#4f9446', '#79bd55', '#b5df73');
  scatter(rng, 190, HORIZON + 3, H - 2, (x, y, d) => {
    if (y > road.top[x] - 2 && y < road.bot[x] + 3) return;
    tuft(c, x, y, d < 0.2 ? 0.5 : d < 0.7 ? 1 : 2, grassTones, rng);
  });
  scatter(rng, 70, HORIZON + 5, H - 3, (x, y, d) => {
    if (y > road.top[x] - 3 && y < road.bot[x] + 4) return;
    const tone = rng.pick(cols('#fff6d8', '#ffe066', '#ff8f8f', '#d9b3ff'));
    px(c, x, y, tone);
    if (d > 0.5) {
      px(c, x + 1, y, tone);
      px(c, x, y - 1, hex('#ffffff'));
      px(c, x, y + 1, hex('#4f9446'));
    }
  });
  // ragged top edge: blades poking over the horizon
  for (let x = 0; x < W; x++) {
    if ((x * 7 + Math.floor(x / 5) * 3) % 4 === 0) px(c, x, HORIZON - 1, hex('#a9d76c'));
    if ((x * 5 + Math.floor(x / 9)) % 11 === 0) {
      px(c, x, HORIZON - 1, hex('#bfe07a'));
      px(c, x, HORIZON - 2, hex('#bfe07a'));
    }
  }
  return c;
}

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  const tones = cols('#1d4a2c', '#2a6336', '#3c8443');
  for (const x0 of spread(rng, 9, 0.4)) {
    const wide = rng.int(26, 58);
    for (let i = 0; i < wide; i += 1) {
      if (rng.chance(0.25)) continue;
      const u = i / wide;
      const hgt = Math.round((7 + Math.sin(u * Math.PI) * rng.range(9, 20)) * rng.range(0.6, 1));
      const lean = rng.range(-0.35, 0.35);
      const tone = tones[rng.int(0, 2)];
      for (let k = 0; k < hgt; k++) px(c, x0 + i + Math.round(lean * k * 0.5), H - 1 - k, k > hgt - 3 ? tones[2] : tone);
    }
    if (rng.chance(0.6)) {
      const fx = x0 + rng.int(4, wide - 4);
      const fy = H - rng.int(12, 20);
      const tone = rng.pick(cols('#ffe066', '#fff6d8', '#ff8f8f'));
      wRect(c, fx, fy, 3, 3, tone);
      px(c, fx + 1, fy + 1, hex('#c98a2e'));
      wLine(c, fx + 1, fy + 3, fx + 1, H - 1, tones[1]);
    }
  }
  const rock = boulder(rng, 26, 13, cols('#27343a', '#3a4b50', '#52666a', '#6d8384'), hex('#162024'));
  place(c, rock, 700, H + 1);
  return c;
}

export const plains: Theme = {
  id: 'plains',
  name: 'Greenreach Plains',
  ambient: '#fffaf0',
  shadow: '#5d4a33',
  particles: 'ambient/dust-motes',
  build: () => ({ sky: sky(), far: far(), mid: mid(), near: near(), ground: ground(), fore: fore() }),
};
