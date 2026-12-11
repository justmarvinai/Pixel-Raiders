/** Whisperwood: deep forest, light shafts through the canopy, a leaf-litter trail. */
import {
  H, HORIZON, Rng, W, blotches, boulder, cols, fillHills, groundBase, heights, hex, layer, mist, path, place, px, scatter, spread, tuft,
  vGradient, wEllipse, wLine, wRect,
} from '../lib.ts';
import { bush, fern, hangingMass, leafClusters, mushroom, rays, trunk } from '../props.ts';
import type { Theme } from '../theme.ts';

const SEED = 2200;

function sky() {
  const c = layer();
  vGradient(c, 56, 170, cols('#123029', '#183d31', '#21503b', '#316a47', '#4c8953', '#74ab60', '#a4cd72', '#cfe790'));
  rays(c, new Rng(SEED + 1), { count: 7, col: hex('#eaf8b6'), strength: 0.42, slope: 0.5, minW: 14, maxW: 40 });
  return c;
}

function far() {
  const c = layer();
  const rng = new Rng(SEED + 10);
  const edge = hangingMass(c, { seed: SEED + 11, base: 84, amp: 12, cells: 7, body: hex('#3d7c58'), edge: hex('#4d8f62'), edgeW: 3 });
  leafClusters(c, rng, edge, cols('#3d7c58', '#4d8f62'), 8, 5);
  for (const x of spread(rng, 34, 0.48)) {
    const w = rng.int(2, 4);
    for (let y = edge[x] - 2; y < 176; y++) {
      wRect(c, x, y, w, 1, hex('#6ea77a'));
      px(c, x, y, hex('#86bb88'));
    }
    if (rng.chance(0.4)) wLine(c, x, rng.int(100, 130), x + rng.int(6, 12) * (rng.chance(0.5) ? 1 : -1), rng.int(86, 100), hex('#6ea77a'));
  }
  mist(c, 158, 11, hex('#d2ea9c'), SEED + 12, 0.8);
  return c;
}

function mid() {
  const c = layer();
  const rng = new Rng(SEED + 20);
  const edge = hangingMass(c, { seed: SEED + 21, base: 78, amp: 15, cells: 6, body: hex('#21513c'), edge: hex('#2c6646'), edgeW: 3 });
  leafClusters(c, rng, edge, cols('#21513c', '#2c6646', '#3f8052'), 9, 7);
  const tones = cols('#274f3c', '#2f5d45', '#3d7451', '#5b9763');
  for (const x of spread(rng, 15, 0.4)) trunk(c, rng, x, rng.int(5, 9), edge[x] - 3, 176, tones, { lean: rng.range(-0.25, 0.25) });
  const under = heights(SEED + 22, 170, 15, 9, 3);
  fillHills(c, under, { rim: hex('#6aa95c'), body: hex('#3f7c4b'), low: hex('#30663f'), lowFrom: 4, rimW: 2 });
  for (let i = 0; i < 40; i++) {
    const x = rng.int(0, W - 1);
    fern(c, rng, x, under[x] + 2, rng.int(4, 7), cols('#4f9453', '#6aa95c'));
  }
  mist(c, 151, 6, hex('#b2d884'), SEED + 23, 0.5, 5);
  return c;
}

function ruin(c: ReturnType<typeof layer>, x: number, base: number) {
  const st = cols('#2b3a36', '#4d625a', '#70877a', '#9db39d');
  const pillar = (px0: number, h: number) => {
    wRect(c, px0, base - h, 11, h + 2, st[2]);
    wRect(c, px0, base - h, 3, h + 2, st[3]);
    wRect(c, px0 + 8, base - h, 3, h + 2, st[1]);
    wRect(c, px0 - 1, base - h - 3, 13, 3, st[2]);
    wRect(c, px0 - 1, base - h - 3, 13, 1, st[3]);
    for (let y = base - h + 6; y < base; y += 9) wRect(c, px0, y, 11, 1, st[1]);
    for (let y = base - h - 3; y <= base + 1; y++) {
      px(c, px0 - 1 - (y < base - h ? 1 : 0), y, st[0]);
      px(c, px0 + 11 + (y < base - h ? 1 : 0), y, st[0]);
    }
    wRect(c, px0 - 2, base - h - 4, 15, 1, st[0]);
  };
  pillar(x, 52);
  pillar(x + 40, 38);
  // broken lintel resting on the tall pillar
  wRect(c, x - 3, base - 62, 38, 7, st[2]);
  wRect(c, x - 3, base - 62, 38, 2, st[3]);
  wRect(c, x - 3, base - 56, 38, 1, st[1]);
  wRect(c, x - 4, base - 63, 40, 1, st[0]);
  wRect(c, x - 4, base - 55, 40, 1, st[0]);
  for (let y = base - 62; y < base - 55; y++) {
    px(c, x - 4, y, st[0]);
    px(c, x + 35 + ((y * 3) % 2), y, st[0]);
  }
  // moss and a faint rune
  for (let i = 0; i < 12; i++) px(c, x - 2 + i * 3 + (i % 2), base - 63 - (i % 3 === 0 ? 1 : 0), hex('#79b858'));
  wRect(c, x - 2, base - 63, 22, 1, hex('#4f8f45'));
  wRect(c, x + 39, base - 42, 13, 1, hex('#4f8f45'));
  for (const [dx, dy] of [[5, -30], [5, -29], [4, -28], [6, -28], [5, -27], [5, -26], [4, -31], [6, -31]]) px(c, x + dx, base + dy, hex('#8ff2d0'));
}

function near() {
  const c = layer();
  const rng = new Rng(SEED + 30);
  const base = HORIZON + 3;
  const bark = cols('#231a17', '#46332a', '#674b36', '#8d6b49');
  const moss = cols('#4f8f45', '#7cba58');
  const dark = { leaf: cols('#17382a', '#235239', '#32703f', '#55994a'), outline: hex('#0f241c') };
  // undergrowth behind the trunks
  for (const x of spread(rng, 12, 0.45)) place(c, bush(rng, rng.int(18, 30), rng.int(9, 14), dark.leaf, dark.outline), x, base + 2);
  ruin(c, 596, base);
  spread(rng, 5, 0.25, 70).forEach((x) => {
    if (Math.abs(x - 615) < 60) x -= 95;
    trunk(c, rng, x, rng.int(17, 27), 0, base + 1, bark, { moss, roots: true, lean: rng.range(-0.12, 0.12) });
  });
  for (const x of spread(rng, 4, 0.3, 300)) trunk(c, rng, x, rng.int(8, 11), 0, base, bark, { moss, lean: rng.range(-0.2, 0.2) });
  // canopy fringe framing the top of the view
  const edge = hangingMass(c, { seed: SEED + 31, base: 71, amp: 9, cells: 8, body: hex('#12291f'), edge: hex('#1b3f2c'), edgeW: 3 });
  leafClusters(c, rng, edge, cols('#1b3f2c', '#2a5c3a', '#47894a'), 8, 7);
  leafClusters(c, rng, edge.map((y) => y - 9), cols('#17352a', '#22503a'), 11, 8);
  // hanging vines
  for (const x of spread(rng, 9, 0.45)) {
    const len = rng.int(16, 44);
    for (let k = 0; k < len; k++) {
      const vx = x + Math.round(Math.sin(k * 0.3 + x) * 1.4);
      px(c, vx, edge[x] + k, hex('#2a5c3a'));
      if (k % 5 === 2) px(c, vx + (k % 2 ? 1 : -1), edge[x] + k, hex('#5aa04e'));
    }
  }
  // toadstools and ferns at the roots
  for (const x of spread(rng, 8, 0.45)) {
    place(c, mushroom(cols('#4a1712', '#c2412f', '#ffe9d6'), cols('#cbbd9c', '#efe6cf')), x, base + 1, rng.chance(0.5));
    fern(c, rng, x + rng.int(8, 16), base, rng.int(7, 11), cols('#32703f', '#55994a'));
  }
  return c;
}

function ground() {
  const c = layer();
  const rng = new Rng(SEED + 40);
  groundBase(c, {
    seed: SEED + 41,
    ramp: cols('#86b55c', '#6fa352', '#5b9149', '#4c7f41', '#416f3b'),
    blotch: { light: hex('#a6cf6a'), dark: hex('#356235'), count: 120, amount: 0.34 },
  });
  const trail = path(c, {
    seed: SEED + 42,
    top: 203,
    bottom: 294,
    wobble: 6,
    ramp: cols('#b29c6c', '#a38e62', '#948058', '#86724e', '#796645'),
    lipDark: hex('#4a6d38'),
    lipLight: hex('#bfa977'),
    ragged: 3,
  });
  const onTrail = (x: number, y: number) => y > trail.top[x] + 2 && y < trail.bot[x] - 2;
  blotches(c, rng, 40, hex('#8a7650'), hex('#6f5c40'), 0.3, onTrail, 206, 292);
  // dappled sunlight: bright warm patches
  blotches(c, rng, 26, hex('#e2d391'), hex('#d9c784'), 0.42, onTrail, 208, 290);
  blotches(c, rng, 22, hex('#c0e07a'), hex('#b4d870'), 0.42, (x, y) => !onTrail(x, y) && (y < trail.top[x] - 3 || y > trail.bot[x] + 3));
  // fallen leaves
  scatter(rng, 150, HORIZON + 6, H - 3, (x, y, d) => {
    const tone = rng.pick(cols('#d98a3a', '#e3bd4a', '#b8553a', '#c9a24a'));
    px(c, x, y, tone);
    if (d > 0.45) px(c, x + 1, y + (rng.chance(0.5) ? 0 : 1), tone);
  });
  // twigs and small stones on the trail
  scatter(rng, 26, 210, 288, (x, y, d) => {
    if (!onTrail(x, y)) return;
    const len = Math.round(2 + d * 5);
    for (let k = 0; k < len; k++) px(c, x + k, y + Math.round(k * 0.3), hex('#5f4a34'));
    px(c, x, y - 1, hex('#c9b684'));
  });
  for (let x = 0; x < W; x += rng.int(4, 11)) {
    tuft(c, x, trail.top[x] + rng.int(0, 2), 1, cols('#4c7f41', '#6fa352'), rng);
    tuft(c, x + 2, trail.bot[(x + 2) % W] + rng.int(-1, 2), 2, cols('#356235', '#5b9149'), rng);
  }
  scatter(rng, 150, HORIZON + 3, H - 2, (x, y, d) => {
    if (y > trail.top[x] - 2 && y < trail.bot[x] + 3) return;
    tuft(c, x, y, d < 0.2 ? 0.5 : d < 0.7 ? 1 : 2, cols('#356235', '#5b9149', '#9cc866'), rng);
  });
  // tiny mushrooms along the mossy verge
  scatter(rng, 16, HORIZON + 8, H - 6, (x, y) => {
    if (y > trail.top[x] - 5 && y < trail.bot[x] + 5) return;
    wRect(c, x, y, 3, 1, hex('#d9573f'));
    px(c, x + 1, y - 1, hex('#f08a6a'));
    px(c, x + 1, y + 1, hex('#efe6cf'));
  });
  for (let x = 0; x < W; x++) if ((x * 7 + Math.floor(x / 4) * 5) % 5 === 0) px(c, x, HORIZON - 1, hex('#86b55c'));
  return c;
}

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  const tones = cols('#0d2219', '#153427', '#225038');
  for (const x of spread(rng, 8, 0.4)) {
    fern(c, rng, x, H + 2, rng.int(15, 24), tones);
    fern(c, rng, x + rng.int(12, 22), H + 3, rng.int(10, 16), tones);
  }
  for (const x of spread(rng, 5, 0.45, 90)) fern(c, rng, x, H + 3, rng.int(9, 14), tones);
  place(c, boulder(rng, 30, 14, cols('#131f1c', '#1f302b', '#2e463c', '#406050'), hex('#0a1411')), 800, H + 1);
  wEllipse(c, 800, H - 13, 8, 2, hex('#225038'));
  return c;
}

export const forest: Theme = {
  id: 'forest',
  name: 'Whisperwood',
  ambient: '#f1ffe6',
  shadow: '#3a3524',
  particles: 'ambient/falling-leaves',
  build: () => ({ sky: sky(), far: far(), mid: mid(), near: near(), ground: ground(), fore: fore() }),
};
