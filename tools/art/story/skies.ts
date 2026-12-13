/**
 * Panel 5, "skies": the vault tears open like wet paper and four Raiders fall
 * into four different skies. Four tall strips side by side (a burning sunset
 * over dunes, a frozen night under the aurora, a storm over a dark sea, a
 * misty green dawn over forest and mountains) torn apart by seams of violet
 * rift-light. A still panel (one back layer, no slide): the strips fill the
 * window from x = 0, and their centres stay open for the falling Raiders the
 * game draws there.
 */
import { type Col, type Panel, Canvas, H, RIFT, Rng, VIEW, W, bands, bayer, blobs, clamp, cloud, cols, fbm1D, hash, hex, layer, mix, shadeMass } from './kit.ts';

const SEED = 9500;
/** Strip width; the last strip runs on past the window to the layer's edge. */
const STRIP = VIEW / 4;
const centre = (k: number) => STRIP * k + STRIP / 2;
/** Where each world's ground meets its sky. */
const HORIZON = 176;


/** Fill columns [x0, x1) with a vertical ramp, `at` giving 0..1 per pixel. */
function sky(c: Canvas, x0: number, x1: number, ramp: Col[], at: (x: number, y: number) => number) {
  for (let y = 0; y < H; y++) for (let x = x0; x < x1; x++) c.set(x, y, bands(ramp, at(x, y), x, y, 4));
}

/** A ridge line filled down to the bottom: `top` per column, `paint` per pixel (depth below the top). */
function ridge(c: Canvas, x0: number, x1: number, top: (x: number) => number, paint: (x: number, y: number, d: number) => Col) {
  for (let x = x0; x < x1; x++) {
    const t = Math.round(top(x));
    for (let y = Math.max(0, t); y < H; y++) c.set(x, y, paint(x, y, y - t));
  }
}

/* ---------------------------------------------------------------- sunset */

/** A burning sunset over dunes: the sun half sunk, slopes toward it aflame, the rest in plum shadow. */
function dunes(c: Canvas, x0: number, x1: number, cx: number) {
  const sun = { x: cx + 22, y: HORIZON - 4, r: 20 };
  const SKY = cols('#1c0a24', '#2e0e30', '#4a1438', '#6e1c3a', '#962838', '#c03c32', '#e0602c', '#f4862e', '#ffad44', '#ffd27a', '#fff0b8');
  sky(c, x0, x1, SKY, (x, y) => {
    const d = Math.hypot((x - sun.x) / 120, (y - sun.y) / 110);
    return Math.pow(clamp(y / HORIZON), 1.5) * 0.8 + Math.exp(-d * d * 3) * 0.22;
  });
  for (let y = sun.y - sun.r; y <= sun.y + sun.r; y++)
    for (let x = sun.x - sun.r; x <= sun.x + sun.r; x++) {
      const d = Math.hypot(x - sun.x, y - sun.y);
      if (d <= sun.r) c.set(x, y, d > sun.r - 1.5 ? hex('#ffd27a') : hex('#fff4cc'));
    }
  const rng = new Rng(SEED + 1);
  const clouds: [number, number, number, Col[]][] = [
    [34, 160, 9, cols('#2a0e2e', '#4a1638', '#8a2a3c', '#d0503a')],
    [70, 140, 6, cols('#4a1638', '#6e1e3c', '#c04436', '#ff8a40')],
    [112, 120, 4, cols('#6e1e3c', '#9a2c3a', '#f07a3a', '#ffc060')],
    [150, 100, 2.6, cols('#8a2a40', '#b8403c', '#ffa04a', '#ffe08a')],
    [166, 80, 1.6, cols('#9a3444', '#c04a40', '#ffc060', '#fff0b8')],
  ];
  for (const [y, w, h, pal] of clouds) cloud(c, cx + rng.range(-24, 24), y, w, h, rng, pal);
  // Three ranks of dunes: sharp crests, the slopes facing the sun lit, the rest in shadow.
  const ranks = [
    { base: HORIZON + 4, amp: 7, cells: 18, lit: cols('#f08a44', '#ffb460'), dark: cols('#9a3c44', '#b04c44') },
    { base: HORIZON + 16, amp: 13, cells: 12, lit: cols('#e0703a', '#f8984c'), dark: cols('#6a2438', '#82303c') },
    { base: HORIZON + 34, amp: 20, cells: 8, lit: cols('#c85a30', '#ee7c3e'), dark: cols('#3e1428', '#561e30') },
  ];
  ranks.forEach((r, i) => {
    const n = fbm1D(SEED + 10 + i, W, r.cells, 3);
    const top = (x: number) => r.base - r.amp * Math.pow(1 - Math.abs(n(x) * 2 - 1), 1.6);
    // A face is lit where the slope it falls from turns to the sun: the boundary runs down and
    // away from each crest, as a dune's slip face does.
    const facing = (x: number) => top(x + 1) - top(x - 1);
    ridge(c, x0, x1, top, (x, y, d) => {
      if (d === 0) return facing(x) > 0 ? hex('#ffd890') : r.lit[1];
      if (facing(x - d * 0.9) > 0.05) return bands(r.lit, 1 - d / 22, x, y, 3);
      const ripple = (y + Math.round(x * 0.3)) % 5 === 0 && d > 3;
      return ripple ? r.dark[1] : bands(r.dark, 0.75 - d / 30, x, y, 3);
    });
  });
}

/* ---------------------------------------------------------------- aurora */

/** A frozen night: green curtains of aurora over tabled icebergs and a frozen sea. */
function ice(c: Canvas, x0: number, x1: number, cx: number) {
  const SKY = cols('#01040b', '#030914', '#06101e', '#0a1a2c', '#0f2638', '#153246', '#1c4054');
  sky(c, x0, x1, SKY, (_x, y) => Math.pow(clamp(y / HORIZON), 1.3));
  const rng = new Rng(SEED + 20);
  for (let i = 0; i < 110; i++) {
    const x = rng.int(x0, x1 - 1);
    const y = Math.round(Math.pow(rng.float(), 1.4) * 165);
    c.set(x, y, rng.chance(0.2) ? hex('#e8f4ff') : hex('#5a7aa0'));
  }
  // Curtains: a bright hem along a gentle wave, rays rising from it, a pink fringe just under it.
  const GREEN = cols('#0c3236', '#14584a', '#208c64', '#46c886', '#a0ffc8');
  const curtains = [
    { base: 58, amp: 16, phase: 0.5, len: 50, seed: 21, power: 1 },
    { base: 30, amp: 10, phase: 2.6, len: 28, seed: 22, power: 0.65 },
  ];
  for (const cu of curtains) {
    const rays = fbm1D(SEED + cu.seed, W, 60, 2);
    for (let x = x0; x < x1; x++) {
      const u = (x - x0) / (x1 - x0);
      const hem = cu.base + cu.amp * Math.sin(u * Math.PI * 1.3 + cu.phase) + 5 * Math.sin(u * 19 + cu.phase) + 2 * Math.sin(u * 47);
      const len = cu.len * (0.55 + 0.7 * rays(x * 2));
      const power = cu.power * (0.4 + 0.6 * rays(x * 5 + 30));
      for (let y = Math.floor(hem - len); y <= hem + 2; y++) {
        if (y > hem) {
          if (power > 0.6 && bayer(x, y) < 0.5 * (power - 0.6) * 2.5) c.set(x, y, mix(c.get(x, y), hex('#ff6aa8'), 0.4));
          continue;
        }
        const v = (1 - clamp((hem - y) / len)) ** 1.5 * power;
        if (v < bayer(x, y) * 0.8 + 0.06) continue;
        c.set(x, y, mix(c.get(x, y), GREEN[Math.min(4, Math.floor(v * 5))], 0.75));
      }
    }
  }
  // The ice plain: wind-carved drifts, pressure ridges, the aurora's green caught in it.
  const drift = fbm1D(SEED + 24, W, 30, 3);
  for (let y = HORIZON; y < H; y++)
    for (let x = x0; x < x1; x++) {
      const d = (y - HORIZON) / (H - HORIZON);
      const wave = Math.sin(y * (0.9 - d * 0.5) + drift(x) * 9);
      let col = bands(cols('#4e7e9a', '#3a6680', '#2a4e68', '#1a3650'), d * 0.95 + (wave > 0.7 ? -0.12 : 0), x, y, 3);
      if (wave > 0.97 && hash(x, y, 24) > 0.6) col = hex('#8ac4d8');
      if (hash(x, y, 25) > 0.993) col = hex('#9affc8');
      c.set(x, y, mix(col, hex('#46c886'), 0.12 * (1 - d)));
    }
  const crack = new Rng(SEED + 26);
  for (let k = 0; k < 3; k++) {
    let px = crack.range(x0 + 10, x1 - 10);
    let py = HORIZON + crack.range(6, 20);
    for (let i = 0; i < 50; i++) {
      px += crack.range(-1.4, 1.4);
      py += crack.range(0.3, 1);
      c.set(px, py, hex('#16304a'));
      c.set(px + 1, py, hex('#7ac0d4'));
    }
  }
  // Tabled icebergs on the horizon: flat tops, sheer faces, the moonward side pale.
  const bergs: [number, number, number, number][] = [
    [cx - 38, HORIZON + 4, 34, 22],
    [cx + 30, HORIZON + 2, 22, 14],
    [cx + 52, HORIZON + 10, 16, 26],
    [cx - 8, HORIZON + 1, 14, 7],
  ];
  for (const [bx, foot, w, h] of bergs) {
    const n = fbm1D(SEED + bx, 512, 10, 2);
    for (let x = Math.round(bx - w / 2); x <= bx + w / 2; x++) {
      const edge = Math.min(x - (bx - w / 2), bx + w / 2 - x);
      const top = Math.round(foot - h + Math.max(0, 3 - edge) * 2 + (n(x * 5) - 0.5) * 2);
      for (let y = top; y <= foot; y++) {
        const u = (x - (bx - w / 2)) / w;
        let col = u < 0.35 ? hex('#cdf4f8') : u < 0.7 ? hex('#7ec4d8') : hex('#3e7896');
        if (y === top) col = hex('#f0ffff');
        else if ((x + y) % 6 === 0 && u > 0.35) col = hex('#5aa0bc');
        if (y > foot - 2) col = hex('#1e4058');
        c.set(x, y, col);
      }
      // Its reflection on the ice, broken.
      for (let j = 1; j < h * 0.6; j++) if (hash(x, j, bx) > 0.45) c.set(x, foot + j, mix(c.get(x, foot + j), hex('#7ec4d8'), 0.35));
    }
  }
}

/* ----------------------------------------------------------------- storm */

/** A storm over a dark sea: black cloud lit from inside, a bolt striking the water, swells and spray. */
function storm(c: Canvas, x0: number, x1: number, cx: number) {
  const bolt = { x: cx + 30, top: 58, foot: HORIZON + 3 };
  const SKY = cols('#05070d', '#0a0e18', '#101624', '#182032', '#222c44', '#2e3a56', '#3e4c6a');
  sky(c, x0, x1, SKY, (_x, y) => Math.pow(clamp(y / HORIZON), 1.3) * 0.9);
  // Cloud: heavy masses, lit from the bolt, ragged at the bottom.
  const list: [number, number, number][] = [];
  const rng = new Rng(SEED + 30);
  for (let i = 0; i < 90; i++) {
    const y = rng.range(-10, 96);
    list.push([rng.range(x0 - 10, x1 + 10), y, rng.range(9, 22) * (1.1 - y / 150)]);
  }
  const mass = blobs(list, 0.55, SEED + 31);
  shadeMass(c, mass, cols('#07090f', '#0e1220', '#1a2234', '#2c3a58', '#5a6a9a', '#a6b4e8'), (x, y) => [bolt.x - x, bolt.top + 10 - y], 9, SEED + 32, 0.1, (x, y) => clamp(1.4 - Math.hypot(x - bolt.x, y - bolt.top) / 70));
  // The sea: swells in rows, nearer ones taller, foam on their crests.
  for (let y = HORIZON; y < H; y++)
    for (let x = x0; x < x1; x++) {
      const d = (y - HORIZON) / (H - HORIZON);
      const col = bands(cols('#26344c', '#1a2638', '#111a28', '#0a101a'), Math.pow(d, 0.8), x, y, 3);
      c.set(x, y, col);
    }
  const chop = fbm1D(SEED + 34, 1024, 40, 3);
  for (let row = 0; row < 18; row++) {
    const y0 = HORIZON + 2 + Math.round(row * (1.4 + row * 0.4));
    const amp = 0.6 + row * 0.4;
    const len = 5 + row * 2.2;
    for (let x = x0; x < x1; x++) {
      const v = Math.sin(((x + chop(x * 2 + row * 97) * len * 3) / len) * Math.PI * 2);
      const y = Math.round(y0 - Math.max(0, v) * amp);
      // The crests under the bolt catch its flash, in a path widening toward us.
      const glare = clamp(1 - Math.abs(x - bolt.x) / (3 + row * 1.8)) * (1 - row / 20);
      if (v > 0.2 && glare > hash(x, row, 37)) {
        c.set(x, y, glare > 0.5 ? hex('#eef2ff') : hex('#a8b8f0'));
        if (v > 0.6) c.set(x, y + 1, hex('#5a6aa8'));
      } else if (v > 0.3 && hash(x, row, 35) > 0.15) c.set(x, y, v > 0.9 ? hex('#a8c0d8') : hex('#3e5474'));
      if (v > 0.75 && row > 8 && hash(x, row, 36) > 0.5) c.set(x, y - 1, hex('#d8e6f4'));
    }
  }
  // A sea stack on the left, lit along one edge by the flash.
  const crag = fbm1D(SEED + 33, 512, 40, 3);
  for (let y = HORIZON - 44; y < HORIZON + 4; y++) {
    const t = (y - (HORIZON - 44)) / 48;
    const sx = cx - 34 + Math.round(t * -3);
    const l = sx - (2 + t * 9) - crag(y * 3) * 3;
    const r = sx + (1 + t * 6) + crag(y * 3 + 100) * 3;
    for (let x = Math.round(l); x <= Math.round(r); x++) c.set(x, y, x >= Math.round(r) - 1 ? hex('#6a7ab0') : x === Math.round(l) ? hex('#1a2234') : hex('#080b14'));
  }
  // The bolt: a jagged stroke, two forks, a glow along it.
  const path: [number, number][] = [];
  let x = bolt.x - 2;
  for (let y = bolt.top; y <= bolt.foot; ) {
    // Straight runs of a few rows, each kinked off at a new angle.
    const len = rng.int(3, 7);
    const step = clamp(rng.range(-3, 3) + (bolt.x - x) * 0.3, -3.5, 3.5) / len;
    for (let i = 0; i < len && y <= bolt.foot; i++, y++) {
      x += step;
      path.push([Math.round(x), y]);
    }
  }
  for (const [px, py] of path)
    for (let i = -4; i <= 4; i++) if (Math.abs(i) > 1 && bayer(px + i, py) < 0.6 / Math.abs(i)) c.set(px + i, py, mix(c.get(px + i, py), hex('#8a9aff'), 0.6));
  for (const [px, py] of path) {
    c.set(px, py, hex('#ffffff'));
    c.set(px + 1, py, hex('#d0dcff'));
  }
  // Its reflection, broken up by the swell.
  for (const [px, py] of path) {
    const ry = 2 * bolt.foot - py;
    if (ry <= bolt.foot || ry >= H || hash(px, ry, 38) < (ry - bolt.foot) / 70) continue;
    const wob = Math.round((hash(ry, 0, 39) - 0.5) * 4);
    for (let i = -1; i <= 1; i++) c.set(px + wob + i, ry, i === 0 ? hex('#e0e8ff') : hex('#7a8ad0'));
  }
  for (let f = 0; f < 2; f++) {
    let [fx, fy] = path[Math.round(path.length * (0.3 + f * 0.25))];
    const dir = f ? 1 : -1;
    for (let i = 0; i < 16; i++) {
      fx += dir * rng.range(0.3, 1.3);
      fy += 1;
      c.set(fx, fy, i < 6 ? hex('#e0e8ff') : hex('#8a9aff'));
    }
  }
}

/* ----------------------------------------------------------------- dawn */

/** A misty green dawn: mountains fading back in the haze, pine forest along every ridge, mist between. */
function forest(c: Canvas, x0: number, x1: number, cx: number) {
  const sun = { x: cx + 26, y: HORIZON - 30 };
  const SKY = cols('#3e6a9a', '#527eaa', '#6a96b8', '#86aec4', '#a2c4cc', '#bed6cc', '#d8e2c4', '#f0e2b8', '#ffdcaa');
  sky(c, x0, x1, SKY, (x, y) => {
    const d = Math.hypot((x - sun.x) / 90, (y - sun.y) / 70);
    return Math.pow(clamp(y / HORIZON), 1.1) * 0.85 + Math.exp(-d * d) * 0.18;
  });
  const rng = new Rng(SEED + 40);
  for (const [y, w, h] of [
    [44, 130, 5],
    [80, 100, 3],
  ] as const)
    cloud(c, cx + rng.range(-30, 30), y, w, h, rng, cols('#6a8aac', '#9ab4c8', '#e8e0d0', '#fff4e0'));
  // Ranks, far to near: misty peaks, then forested ridges ever darker and greener.
  const ranks = [
    { base: 158, amp: 74, cells: 7, rock: '#86aab4', lit: '#d0e2de', snow: true, trees: 0 },
    { base: 172, amp: 38, cells: 6, rock: '#5a8a8a', lit: '#9cc4b6', snow: false, trees: 6 },
    { base: 190, amp: 28, cells: 6, rock: '#346656', lit: '#6aa07e', snow: false, trees: 9 },
    { base: 210, amp: 22, cells: 6, rock: '#173c2a', lit: '#357040', snow: false, trees: 13 },
  ];
  const mist = hex('#e4efe4');
  ranks.forEach((r, i) => {
    const n = fbm1D(SEED + 41 + i, W, r.cells, 4);
    const top = (x: number) => r.base - r.amp * Math.pow(n(x), 1.3);
    // Faces turned to the sun (on the right) are lit; the edge between runs down from each crest.
    const lit = (x: number) => top(x + 1) > top(x - 1);
    ridge(c, x0, x1, top, (x, y, d) => {
      const litSide = d < 2 ? lit(x) : lit(x - d * 0.8) && d < 26;
      let col = litSide ? hex(r.lit) : hex(r.rock);
      if (r.snow && d < 3 + hash(x >> 1, 0, 44) * 5 && y < r.base - r.amp * 0.45) col = litSide ? hex('#f4faf8') : hex('#b0ccd0');
      const fog = i < 2 ? clamp((d - 4) / 20) * (0.75 - i * 0.2) : 0;
      return fog > 0 && bayer(x, y) < fog ? mix(col, mist, 0.6) : col;
    });
    if (!r.trees) return;
    // Pines along the ridge: pointed, a lit flank toward the sun.
    for (let x = x0 - 6; x < x1 + 6; x += 2) {
      if (hash(x, i, 42) > 0.6) continue;
      const foot = Math.round(top(x)) + 3;
      const h = r.trees + Math.floor(hash(x, i, 43) * r.trees * 0.8);
      for (let j = 0; j < h; j++) {
        const half = Math.round((j / h) * h * 0.26);
        for (let k = -half; k <= half; k++) {
          const px = x + k;
          if (px < x0 || px >= x1) continue;
          c.set(px, foot - h + j, k > half * 0.3 ? hex(r.lit) : hex(r.rock));
        }
      }
    }
    // Mist pooled behind the next ridge.
    if (i < 3)
      for (let x = x0; x < x1; x++) {
        const y0 = Math.round(top(x)) + 8;
        for (let y = y0; y < y0 + 14; y++) if (bayer(x, y) < 0.7 * (1 - Math.abs(y - y0 - 7) / 7)) c.set(x, y, mix(c.get(x, y), mist, 0.75));
      }
  });
  for (const [bx, by] of [
    [cx + 40, 96],
    [cx + 48, 92],
    [cx + 45, 101],
  ]) {
    c.set(bx - 1, by - 1, hex('#2a3a44'));
    c.set(bx, by, hex('#2a3a44'));
    c.set(bx + 1, by - 1, hex('#2a3a44'));
  }
}

/* ----------------------------------------------------------------- seams */

/** Where the tear between strip k-1 and strip k runs, row by row: straight runs between kinks. */
function seamLine(k: number): number[] {
  const rng = new Rng(SEED + 60 + k);
  const xs: number[] = [];
  let x = STRIP * k;
  let target = x;
  for (let y = 0; y < H; y++) {
    if (y % rng.int(5, 9) === 0) target = STRIP * k + rng.range(-6, 6);
    x += clamp(target - x, -1.2, 1.2);
    xs.push(x);
  }
  return xs;
}

/** Torn open seams of rift-light between the worlds: a white core, violet edges, paper-thin torn lips. */
function seams(c: Canvas, lines: number[][]) {
  const src = c.clone();
  for (const xs of lines)
    for (let y = 0; y < H; y++) {
      const x = xs[y];
      const open = 2 + Math.round(1.5 + 1.5 * Math.sin(y * 0.09 + x) + hash(0, y >> 2, Math.round(x)) * 2);
      // Light flooding the edge of each world.
      for (let i = -16; i <= 16; i++) {
        const d = Math.abs(i) / 16;
        const px = Math.round(x + i);
        if (d > 1) continue;
        const here = src.get(px, y);
        const a = (1 - d) ** 2 * 0.65;
        if (bayer(px, y) < a * 1.5) c.set(px, y, mix(here, RIFT[d < 0.4 ? 2 : 1], a));
      }
      for (let i = -open; i <= open; i++) {
        const px = Math.round(x + i);
        const k = Math.abs(i) / open;
        c.set(px, y, k < 0.3 ? RIFT[4] : k < 0.65 ? RIFT[3] : k < 0.9 ? RIFT[2] : RIFT[1]);
      }
      // The torn lips, curling and pale.
      for (const s of [-1, 1]) {
        const lip = Math.round(x + s * (open + 1));
        if (hash(lip, y, 61) > 0.3) c.set(lip, y, mix(src.get(lip, y), hex('#ffe6ff'), 0.55));
      }
    }
  // Scraps of each world torn loose, drifting in the light.
  const rng = new Rng(SEED + 70);
  for (const xs of lines)
    for (let i = 0; i < 9; i++) {
      const y = rng.int(24, 200);
      const x = Math.round(xs[y] + rng.range(-3, 3));
      const from = src.get(x + (rng.chance(0.5) ? -8 : 8), y);
      const w = rng.int(1, 3);
      for (let j = 0; j < w; j++) for (let k = 0; k < w; k++) if (rng.chance(0.8)) c.set(x + k, y + j, from);
    }
}

export default function skies(): Panel {
  const c = layer();
  const lines = [1, 2, 3].map(seamLine);
  const worlds = [dunes, ice, storm, forest];
  // Paint every world wide, then keep each one's own columns between its seams.
  const painted = worlds.map((paint, k) => {
    const w = layer();
    paint(w, Math.max(0, STRIP * k - 12), k === 3 ? W : STRIP * (k + 1) + 12, centre(k));
    return w;
  });
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let k = 0;
      while (k < 3 && x >= lines[k][y]) k++;
      c.set(x, y, painted[k].get(x, y));
    }
  seams(c, lines);
  return { back: c, still: true };
}

