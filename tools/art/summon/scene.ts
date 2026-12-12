/** The sanctum: its backdrop, the great ring, the ring's lit runes and the rune circle on the dais. */
import { boulder, vGradient } from '../backdrops/lib.ts';
import { Canvas, Rng, hex, mix } from '../lib/canvas.ts';
import { RIFT, crack, riftLight } from '../lib/rift.ts';
import { BRAZIERS, CH, CW, type Col, DAIS, GATE, GLYPHS, INK, RUNES, clamp, cols, ditherAlpha, fillPoly, lerp, noise2D, stepMix, white } from './lib.ts';

const SEED = 9100;
const WALL = cols('#10101f', '#1a1b33', '#262846', '#35385c', '#4a4e78');
const FLOOR = cols('#131426', '#20223a', '#2e3152', '#3f4368');
const STEP = cols('#22253f', '#363a5e', '#4e547c', '#666d98', '#858db6');
const STONE = cols('#1b1e34', '#333956', '#50587e', '#7882a8', '#a4aed0');
const FIRE = cols('#8a2a12', '#d85a1e', '#ff9a3c', '#ffd27a', '#fff4c8');
const CLOTH = cols('#2e0c18', '#541624', '#7c2230', '#a0343a');
const GOLD = cols('#7a5a1e', '#c8892a', '#f2c14e');
const WARM = hex('#ff9a48');
const DARK = hex('#05050c');
/** Vanishing point of the floor. */
const VP = { x: 320, y: 140 };
const FLOOR_Y = 236;

const hash = (a: number, b: number) => new Rng((a * 73856093) ^ (b * 19349663) ^ SEED).float();
const inEllipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

// --------------------------------------------------------------------- sky

function sky(c: Canvas, rng: Rng) {
  vGradient(c, 0, 236, cols('#060512', '#0a081c', '#100c2a', '#17103a', '#20154c', '#2a1a5c'));
  // rift haze: violet clouds and thin teal wisps, in flat steps
  const n1 = noise2D(SEED + 1, 52);
  const n2 = noise2D(SEED + 2, 21);
  const n3 = noise2D(SEED + 3, 64);
  for (let y = 0; y < FLOOR_Y; y++)
    for (let x = 0; x < CW; x++) {
      const v = n1(x, y * 1.7) * 0.68 + n2(x, y * 1.7) * 0.32;
      const t = n3(x + 311, y * 1.5);
      let col = c.get(x, y);
      col = stepMix(col, hex('#5a2fb0'), clamp((v - 0.5) * 2.4) * 0.5, x, y, 3);
      col = stepMix(col, hex('#1c6a8a'), clamp((t - 0.6) * 3) * 0.36, x, y, 2);
      c.set(x, y, col);
    }
  for (let i = 0; i < 240; i++) {
    const x = rng.int(0, CW - 1);
    const y = rng.int(0, 228);
    const b = rng.float();
    c.set(x, y, hex(b > 0.8 ? '#ffffff' : b > 0.45 ? '#c9c2f2' : '#7a72b8'));
    if (b > 0.94) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.set(x + ox, y + oy, hex('#9a90d8'));
  }
  // the wound in the sky where the Gate's light still pours through
  const tx = 318;
  const ty = 38;
  const veins = [
    ...crack(rng, tx - 30, ty + 2, Math.PI - 0.1, 104, 0.07),
    ...crack(rng, tx + 30, ty - 2, -0.12, 112, 0.07),
    ...crack(rng, tx - 8, ty + 3, Math.PI / 2 + 0.5, 22, 0),
    ...crack(rng, tx + 12, ty - 3, -Math.PI / 2 + 0.4, 18, 0),
  ];
  riftLight(c, veins, { reach: 22, hot: 0.3, yMax: 120 });
  for (let i = -44; i <= 44; i++) {
    const half = 4.2 * Math.pow(Math.cos((i / 46) * (Math.PI / 2)), 0.7);
    const cy = ty - i * 0.06;
    for (let j = -Math.ceil(half) - 2; j <= Math.ceil(half) + 2; j++) {
      const a = Math.abs(j);
      const col = a <= half - 1.6 ? hex('#ffffff') : a <= half ? hex('#aef4fa') : a <= half + 1 ? RIFT[2] : a <= half + 2 ? RIFT[1] : null;
      if (col) c.set(tx + i, Math.round(cy + j), col);
    }
  }
  // splinters of the Gate adrift around it
  for (let i = 0; i < 16; i++) {
    const a = rng.range(0, Math.PI * 2);
    const x = Math.round(tx + Math.cos(a) * rng.range(40, 170));
    const y = Math.round(ty + 14 + Math.sin(a) * rng.range(8, 34));
    const big = rng.chance(0.4);
    const tone = rng.chance(0.3) ? cols('#1c9ab8', '#5fe3e6', '#e0ffff') : [RIFT[1], RIFT[2], RIFT[3]];
    for (let j = big ? -3 : -2; j <= (big ? 3 : 2); j++) {
      const w = (big ? 1.5 : 1) * (1 - Math.abs(j) / (big ? 3.6 : 2.6));
      for (let k = -Math.ceil(w); k <= Math.ceil(w); k++) if (Math.abs(k) <= w + 0.2) c.set(x + k, y + j, k < 0 ? tone[2] : k === 0 ? tone[1] : tone[0]);
    }
  }
}

// -------------------------------------------------------------------- walls

/** Broken top edge of the back wall: intact at the sides, torn down to a breach behind the ring. */
function wallTop(rng: Rng): number[] {
  const top = new Array<number>(CW).fill(0);
  for (const dir of [-1, 1]) {
    let x = 320;
    while (x >= 0 && x < CW) {
      const dx = Math.abs(x - 320);
      const run = dx < 88 ? rng.int(10, 22) : dx < 158 ? rng.int(5, 9) : rng.int(14, 30);
      const target = dx < 88 ? 180 : dx < 158 ? lerp(168, 44, (dx - 88) / 70) : dx < 244 ? 40 : 20;
      const y = Math.round(target / 10) * 10 + (dx < 88 ? rng.pick([0, 0, 10, -10]) : dx < 158 ? 0 : rng.pick([0, 0, 0, 10]));
      for (let i = 0; i < run; i++) {
        const xx = x + dir * i;
        if (xx >= 0 && xx < CW) top[xx] = y;
      }
      x += dir * run;
    }
  }
  return top;
}

function backWall(c: Canvas, rng: Rng) {
  const top = wallTop(rng);
  for (let x = 0; x < CW; x++)
    for (let y = top[x]; y < FLOOR_Y + 2; y++) {
      const row = Math.floor(y / 10);
      const bx = (x + (row % 2) * 11) % 22;
      const h = hash(row, Math.floor((x + (row % 2) * 11) / 22));
      let col = mix(WALL[2], h > 0.5 ? WALL[3] : WALL[1], Math.abs(h - 0.5) * 0.9);
      if (y % 10 === 0 || bx === 0) col = WALL[0];
      else if (y % 10 === 1 || bx === 1) col = mix(col, WALL[4], 0.3);
      // broken edges catch the sky
      const d = y - top[x];
      if (d === 0) col = WALL[4];
      else if (d === 1) col = WALL[3];
      else if (x > 0 && top[x - 1] > y) col = WALL[3];
      else if (x < CW - 1 && top[x + 1] > y) col = WALL[0];
      c.set(x, y, stepMix(col, DARK, clamp((y - 50) / 210) * 0.5, x, y, 4));
    }
  // engaged pillars, their heads long gone
  for (const [px, capY] of [[58, 26], [152, 52], [488, 46], [582, 22]] as const) {
    const w = 20;
    for (let i = 0; i < w; i++) {
      const jag = capY + [0, 2, 1, 5, 3, 7, 4][Math.floor(i / 3) % 7];
      for (let y = jag; y < FLOOR_Y + 2; y++) {
        const v = (i + 0.5) / w;
        let col = v < 0.12 ? WALL[4] : v < 0.6 ? WALL[3] : WALL[1];
        if ((y - capY) % 22 === 0) col = v < 0.6 ? WALL[2] : WALL[0];
        if (y === jag) col = WALL[4];
        if (i === w - 1) col = WALL[0];
        c.set(px - w / 2 + i, y, stepMix(col, DARK, clamp((y - 50) / 210) * 0.4, px + i, y, 4));
      }
    }
    for (const [dy, ww, hh] of [[-16, w + 4, 3], [-13, w + 8, 4], [-9, w + 12, 11]]) {
      for (let j = 0; j < hh; j++)
        for (let i = 0; i < ww; i++) {
          const v = (i + 0.5) / ww;
          c.set(px - ww / 2 + i, FLOOR_Y + dy + j, j === 0 ? WALL[3] : i === ww - 1 || j === hh - 1 ? WALL[0] : v < 0.55 ? WALL[2] : WALL[1]);
        }
    }
  }
  // rubble spilled from the breach
  const rock = [WALL[0], WALL[1], WALL[2], WALL[4]];
  for (const [x, w, h] of [[226, 30, 16], [252, 20, 10], [398, 34, 18], [424, 18, 9], [204, 16, 8], [448, 14, 7]]) {
    const b = boulder(rng, w, h, rock, hex('#07070f'));
    c.blit(b, Math.round(x - b.w / 2), FLOOR_Y + 1 - b.h + 1);
  }
}

/** What is left of the roof: dark vault masses in the top corners, with broken rafters. */
function roof(c: Canvas) {
  const mass = hex('#080812');
  const left: [number, number][] = [[0, 0], [216, 0], [196, 7], [170, 8], [150, 19], [118, 22], [96, 35], [62, 40], [44, 57], [18, 62], [0, 86]];
  const right: [number, number][] = [[640, 0], [428, 0], [452, 9], [472, 9], [486, 21], [520, 23], [548, 31], [574, 45], [600, 51], [622, 67], [640, 80]];
  for (const poly of [left, right]) fillPoly(c, poly, mass);
  // the torn underside catches a little of the rift's light
  for (let y = 1; y < 96; y++)
    for (let x = 0; x < CW; x++) {
      const here = c.get(x, y);
      if (here[0] !== mass[0] || here[1] !== mass[1] || here[2] !== mass[2]) continue;
      const below = c.get(x, y + 1);
      if (below[0] !== mass[0] || below[2] !== mass[2]) c.set(x, y, hex('#2a2a58'));
    }
  const beam = (x0: number, y0: number, x1: number, y1: number, chainLen: number) => {
    for (let k = 0; k < 4; k++) c.line(x0, y0 + k, x1, y1 + k, hex(k === 0 ? '#34366a' : k === 3 ? '#05050c' : '#12132a'));
    for (let y = y1 + 4; y < y1 + 4 + chainLen; y++) {
      const k = (y - y1) % 6;
      if (k === 0 || k === 3) c.set(x1, y, hex('#3a3c60'));
      else if (k < 3) {
        c.set(x1 - 1, y, hex('#3a3c60'));
        c.set(x1 + 1, y, hex('#1e2038'));
      } else c.set(x1, y, hex('#1e2038'));
    }
  };
  beam(112, 18, 178, 44, 34);
  beam(52, 40, 92, 66, 0);
  beam(528, 20, 466, 50, 22);
  beam(596, 46, 558, 72, 40);
}

function banner(c: Canvas, rng: Rng, x: number, top: number, w: number, h: number) {
  const x0 = Math.round(x - w / 2);
  for (let i = 0; i < w; i++) {
    const tail = Math.abs(i - (w - 1) / 2) / ((w - 1) / 2);
    const cut = Math.round(h - (1 - tail) * h * 0.12 - (rng.chance(0.3) ? rng.int(3, 12) : rng.int(0, 2)));
    const fold = Math.sin((i / w) * Math.PI * 3 + 0.4);
    for (let j = 0; j < cut; j++) {
      let col = fold > 0.55 ? CLOTH[3] : fold > -0.15 ? CLOTH[2] : fold > -0.75 ? CLOTH[1] : CLOTH[0];
      if (j < 3) col = fold > -0.15 ? GOLD[2] : GOLD[1];
      else if (j === 3 || j === cut - 1 || i === 0 || i === w - 1) col = CLOTH[0];
      else if (j > cut - 5 && j < cut - 2) col = GOLD[0];
      c.set(x0 + i, top + j, stepMix(col, DARK, clamp(j / h) * 0.35, x0 + i, top + j, 3));
    }
  }
  // crest: the Gate's ring, broken, with a shard at its heart
  const ey = top + Math.round(h * 0.34);
  const r = Math.round(w * 0.3);
  for (let a = 0; a < Math.PI * 2; a += 0.015) {
    if (a > 5.05 && a < 5.75) continue;
    for (const rr of [r, r - 1]) c.set(x + Math.cos(a) * rr, ey + Math.sin(a) * rr, a > 2.4 && a < 5.2 ? GOLD[2] : GOLD[1]);
  }
  for (let j = -4; j <= 4; j++) {
    const half = 2 * (1 - Math.abs(j) / 4.6);
    for (let i = -Math.round(half); i <= Math.round(half); i++) c.set(x + i, ey + j, i < 0 ? GOLD[2] : GOLD[1]);
  }
  // rod and finials
  c.rect(x0 - 5, top - 3, w + 10, 2, hex('#4a4c72')).rect(x0 - 5, top - 1, w + 10, 1, hex('#14152a'));
  c.rect(x0 - 7, top - 5, 3, 5, GOLD[1]).rect(x0 + w + 4, top - 5, 3, 5, GOLD[1]);
}

// -------------------------------------------------------------------- floor

function floor(c: Canvas) {
  for (let y = FLOOR_Y; y < CH; y++)
    for (let x = 0; x < CW; x++) {
      const z = 220 / (y - VP.y);
      const row = Math.floor((z - 1) / 0.16);
      const u = ((x - VP.x) * z) / 58 + (row % 2) * 0.5 + 1000;
      const slab = Math.floor(u);
      const fu = ((u - slab) * 58) / z;
      const fy = y - (VP.y + 220 / (1 + (row + 1) * 0.16));
      const h = hash(row + 50, slab);
      let col = mix(FLOOR[2], h > 0.5 ? FLOOR[3] : FLOOR[1], Math.abs(h - 0.5) * 0.9);
      if (fu < 1 || fy < 1) col = FLOOR[0];
      else if (fu < 2 || fy < 2) col = mix(col, FLOOR[3], 0.55);
      c.set(x, y, col);
    }
  // where the wall meets the floor
  for (let x = 0; x < CW; x++) {
    c.set(x, FLOOR_Y, hex('#07070f'));
    c.set(x, FLOOR_Y + 1, mix(c.get(x, FLOOR_Y + 1), hex('#07070f'), 0.5));
  }
}

function dais(c: Canvas) {
  const steps = 3;
  const riser = 6;
  // its shadow on the flagstones
  const last = { y: DAIS.y + steps * riser + riser, rx: DAIS.rx + steps * 16, ry: DAIS.ry + steps * 3 };
  for (let y = FLOOR_Y; y < CH; y++)
    for (let x = 0; x < CW; x++) {
      if (inEllipse(x, y, DAIS.x, last.y + 3, last.rx + 9, last.ry + 3)) c.set(x, y, mix(c.get(x, y), DARK, 0.5));
    }
  for (let k = steps; k >= 0; k--) {
    const cy = DAIS.y + k * riser;
    const rx = DAIS.rx + k * 16;
    const ry = DAIS.ry + k * 3;
    for (let y = cy - ry - 1; y <= cy + ry + riser + 1; y++)
      for (let x = DAIS.x - rx - 1; x <= DAIS.x + rx + 1; x++) {
        const onTop = inEllipse(x, y, DAIS.x, cy, rx, ry);
        if (!onTop && !inEllipse(x, y, DAIS.x, cy + riser, rx, ry)) continue;
        let col: Col;
        if (onTop) {
          col = k === 0 ? STEP[3] : STEP[2];
          // the lip of each tread is worn bright
          if (!inEllipse(x, y + 1, DAIS.x, cy, rx, ry) || !inEllipse(x, y + 2, DAIS.x, cy, rx, ry)) col = STEP[4];
          else if (!inEllipse(x, y - 1, DAIS.x, cy, rx, ry)) col = STEP[1];
        } else {
          // riser: curved courses, darker toward the sides
          const side = Math.abs(x - DAIS.x) / rx;
          col = side > 0.86 ? STEP[0] : side > 0.6 ? mix(STEP[1], STEP[0], 0.5) : STEP[1];
          if ((x + k * 9) % 18 === 0) col = STEP[0];
          if (!inEllipse(x, y + 1, DAIS.x, cy + riser, rx, ry)) col = STEP[0];
        }
        c.set(x, y, col);
      }
  }
  // the top: an inlaid border, radial joints, and the light of the rift pooling at its heart
  for (let y = DAIS.y - DAIS.ry; y <= DAIS.y + DAIS.ry; y++)
    for (let x = DAIS.x - DAIS.rx; x <= DAIS.x + DAIS.rx; x++) {
      const nx = (x - DAIS.x) / DAIS.rx;
      const ny = (y - DAIS.y) / DAIS.ry;
      const d = Math.hypot(nx, ny);
      if (d > 0.965) continue;
      let col = c.get(x, y);
      const deg = ((Math.atan2(ny, nx) * 180) / Math.PI + 360) % 360;
      if (Math.abs(d - 0.93) < 0.012 + 0.01 * Math.abs(ny)) col = STEP[1];
      else if (d > 0.3 && d < 0.9 && Math.abs(((deg + 11.25) % 22.5) - 11.25) * d < 0.5) col = mix(col, STEP[1], 0.45);
      col = stepMix(col, hex('#aab4e0'), clamp(1 - d / 0.8) * 0.4, x, y, 3);
      c.set(x, y, col);
    }
}

function brazier(c: Canvas, x: number, y: number) {
  // stone pedestal
  for (let yy = y + 8; yy < y + 58; yy++)
    for (let i = -6; i < 6; i++) {
      let col = i < -4 ? STEP[4] : i < 1 ? STEP[2] : STEP[1];
      if ((yy - y) % 16 === 9) col = STEP[0];
      if (i === 5) col = STEP[0];
      c.set(x + i, yy, stepMix(col, WARM, clamp(1 - (yy - y) / 50) * 0.45, x + i, yy, 3));
    }
  for (const [dy, w, h] of [[5, 18, 3], [54, 18, 3], [57, 24, 6]]) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(x - w / 2 + i, y + dy + j, j === 0 ? STEP[4] : i === w - 1 || j === h - 1 ? STEP[0] : i < w * 0.4 ? STEP[2] : STEP[1]);
  }
  // iron bowl
  const iron = cols('#0a0a12', '#1c1c2a', '#3a3848', '#6a5a58');
  [28, 26, 24, 20, 14, 8].forEach((w, j) => {
    for (let i = 0; i < w; i++) c.set(x - w / 2 + i, y + j, j === 0 ? (i % 4 === 1 ? FIRE[1] : iron[3]) : i < w * 0.3 ? iron[2] : i > w * 0.8 ? iron[0] : iron[1]);
  });
  // glowing coals; the fire itself is the animated `flame` sheet
  for (let i = -11; i <= 10; i++) c.set(x + i, y - 1, Math.abs(i) > 8 ? FIRE[0] : (i + 12) % 3 === 0 ? FIRE[3] : FIRE[2]);
  for (let i = -8; i <= 7; i++) c.set(x + i, y - 2, (i + 9) % 4 === 1 ? FIRE[4] : (i + 9) % 2 ? FIRE[2] : FIRE[1]);
}

/** Firelight in flat steps on everything already drawn. */
function firelight(c: Canvas, cx: number, cy: number, r: number, strength: number, squash = 1) {
  for (let y = Math.max(0, Math.floor(cy - r * squash)); y <= Math.min(CH - 1, cy + r * squash); y++)
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(CW - 1, cx + r); x++) {
      const d = Math.hypot(x - cx, (y - cy) / squash) / r;
      if (d <= 1) c.set(x, y, stepMix(c.get(x, y), WARM, Math.pow(1 - d, 1.4) * 0.34 * strength, x, y, 5));
    }
}

function frame(c: Canvas, rng: Rng) {
  // near columns close the stage left and right
  for (const side of [0, 1]) {
    for (let i = 0; i < 34; i++) {
      const x = side ? CW - 1 - i : i;
      for (let y = 0; y < CH; y++) {
        let col = hex('#06060e');
        if (i === 33) col = hex('#2a2c56');
        else if (i === 32 || i === 31) col = hex('#15162e');
        else if (i % 7 === 3) col = hex('#0c0c1a');
        c.set(x, y, col);
      }
    }
    for (const [yy, w, h] of [[330, 40, 4], [334, 46, 26]]) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(side ? CW - 1 - i : i, yy + j, j === 0 || i === w - 1 ? hex('#2a2c56') : hex('#08080f'));
    }
  }
  const rock = cols('#040409', '#0a0a16', '#14152a', '#24264a');
  for (const [x, w, h] of [[66, 44, 18], [98, 22, 10], [574, 48, 20], [540, 24, 11], [330, 30, 8]]) {
    const b = boulder(rng, w, h, rock, hex('#020205'));
    c.blit(b, Math.round(x - b.w / 2), CH + 2 - b.h);
  }
}

export function bg(): Canvas {
  const c = new Canvas(CW, CH);
  const rng = new Rng(SEED);
  sky(c, rng);
  backWall(c, rng);
  roof(c);
  banner(c, rng, 105, 66, 30, 112);
  banner(c, rng, 535, 66, 30, 108);
  floor(c);
  dais(c);
  // light: fire at the sides, the dark closing in at the corners
  for (const b of BRAZIERS) {
    firelight(c, b.x, b.y - 8, 92, 1);
    firelight(c, b.x, b.y + 62, 84, 1, 0.24);
  }
  for (let y = 0; y < CH; y++)
    for (let x = 0; x < CW; x++) {
      const d = Math.hypot((x - 320) / 400, (y - 176) / 250);
      c.set(x, y, stepMix(c.get(x, y), DARK, clamp((d - 0.7) * 1.5) * 0.85, x, y, 5));
    }
  for (const b of BRAZIERS) {
    // a halo of hot air round each fire
    for (let y = b.y - 54; y <= b.y + 36; y++)
      for (let x = b.x - 46; x <= b.x + 46; x++) {
        const d = Math.hypot(x - b.x, y - (b.y - 10)) / 44;
        if (d < 1) c.set(x, y, stepMix(c.get(x, y), WARM, Math.pow(1 - d, 1.7) * 0.42, x, y, 5));
      }
    brazier(c, b.x, b.y);
  }
  frame(c, rng);
  return c;
}

// --------------------------------------------------------------------- gate

/** Point on the ring: `rho` out from the middle of the rune band, `tau` along it. */
function onRing(deg: number, rho: number, tau: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  const r = 69 + rho;
  return [GATE.x + Math.cos(a) * r - Math.sin(a) * tau, GATE.y + Math.sin(a) * r + Math.cos(a) * tau];
}

/** The eleven runes carved round the ring (the keystone takes the twelfth place). */
function ringRunes(): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (let k = 1; k < 12; k++) {
    const deg = -90 + k * 30;
    for (const [t0, r0, t1, r1] of GLYPHS[k % GLYPHS.length]) {
      const [x0, y0] = onRing(deg, -r0 * 1.1, t0 * 1.1);
      const [x1, y1] = onRing(deg, -r1 * 1.1, t1 * 1.1);
      out.push([Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1)]);
    }
  }
  return out;
}

const KEY_GEM = { x: GATE.x, y: GATE.y - 85 };
const BOSSES = [GATE.x - 83, GATE.x + 83];

export function gate(): Canvas {
  const c = new Canvas(CW, CH);
  const rng = new Rng(SEED + 500);
  const block = (x: number, y: number, w: number, h: number, joints = 0) => {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const v = (i + 0.5) / w;
        let col = j < 2 ? STONE[4] : v < 0.08 ? STONE[3] : v < 0.7 ? STONE[2] : STONE[1];
        if (joints && j >= 2 && (i + 7) % joints === 0) col = STONE[1];
        if (j === 2) col = STONE[3];
        if (j === h - 1) col = STONE[0];
        c.set(x + i, y + j, col);
      }
  };
  // cradle: two horns of stone that hold the ring, on a stepped plinth
  for (let y = GATE.y; y < GATE.y + 100; y++)
    for (let x = GATE.x - 100; x <= GATE.x + 100; x++) {
      const d = Math.hypot(x - GATE.x, y - GATE.y);
      const deg = (Math.atan2(y - GATE.y, x - GATE.x) * 180) / Math.PI;
      const t = 1 - Math.abs(deg - 90) / 64;
      if (t <= 0 || d <= GATE.rOut - 1 || d > GATE.rOut + 3 + 9 * Math.sqrt(t)) continue;
      const edge = d > GATE.rOut + 1.5 + 9 * Math.sqrt(t);
      c.set(x, y, edge ? STONE[0] : t < 0.12 ? STONE[4] : x < GATE.x - 30 ? STONE[2] : STONE[1]);
    }
  block(GATE.x - 76, 236, 152, 12, 26);
  block(GATE.x - 90, 248, 180, 15, 30);
  // the ring
  for (let y = GATE.y - GATE.rOut; y <= GATE.y + GATE.rOut; y++)
    for (let x = GATE.x - GATE.rOut; x <= GATE.x + GATE.rOut; x++) {
      const dx = x - GATE.x;
      const dy = y - GATE.y;
      const d = Math.hypot(dx, dy);
      if (d < GATE.rIn || d > GATE.rOut) continue;
      const a = Math.atan2(dy, dx);
      const lit = -Math.sin(a) * 0.85 - Math.cos(a) * 0.3;
      const deg = ((a * 180) / Math.PI + 360) % 360;
      const joint = (Math.abs(((deg + 15) % 30) - 15) * Math.PI * d) / 180 < 0.7;
      let col: Col;
      if (d < 60.6) col = -lit > 0.35 ? STONE[4] : -lit > -0.3 ? STONE[2] : STONE[0];
      else if (d < 62.6) col = STONE[0];
      else if (d < 75.4) col = joint ? STONE[0] : lit > 0.5 ? STONE[3] : lit > -0.25 ? STONE[2] : STONE[1];
      else if (d < 77) col = STONE[0];
      else col = joint ? STONE[1] : lit > 0.25 ? STONE[4] : lit > -0.35 ? STONE[2] : STONE[1];
      c.set(x, y, col);
    }
  for (const [x0, y0, x1, y1] of ringRunes()) c.line(x0, y0, x1, y1, hex('#12142a'));
  // keystone with its socket, and a boss on either side
  fillPoly(c, [[GATE.x - 14, GATE.y - 98], [GATE.x + 14, GATE.y - 98], [GATE.x + 11, GATE.y - 71], [GATE.x - 11, GATE.y - 71]], STONE[3]);
  for (let y = GATE.y - 98; y < GATE.y - 71; y++) {
    const half = 14 - ((y - (GATE.y - 98)) / 27) * 3;
    c.set(Math.round(GATE.x - half), y, STONE[4]);
    c.set(Math.round(GATE.x + half) - 1, y, STONE[1]);
  }
  c.rect(GATE.x - 14, GATE.y - 98, 28, 2, STONE[4]).rect(GATE.x - 11, GATE.y - 72, 22, 1, STONE[0]);
  for (let j = -7; j <= 7; j++) {
    const half = Math.round(4.5 * (1 - Math.abs(j) / 7.5));
    for (let i = -half; i <= half; i++) c.set(KEY_GEM.x + i, KEY_GEM.y + j, Math.abs(i) === half || Math.abs(j) === 7 ? hex('#0c0d1c') : i < 0 && j < 0 ? hex('#3c4266') : hex('#22263e'));
  }
  for (const bx of BOSSES) {
    for (let j = 0; j < 22; j++)
      for (let i = 0; i < 12; i++) c.set(bx - 6 + i, GATE.y - 11 + j, j < 2 ? STONE[4] : i === 0 ? STONE[3] : i === 11 || j === 21 ? STONE[0] : i < 8 ? STONE[2] : STONE[1]);
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) <= 2) c.set(bx + i, GATE.y + j, Math.abs(i) + Math.abs(j) === 2 ? hex('#0c0d1c') : hex('#2a2e4a'));
  }
  // age: cracks, and bites out of the outer rim
  for (const [deg, dir, len] of [[-52, 2.6, 22], [158, -0.4, 18], [38, -2.2, 16], [-128, 0.9, 14], [102, -1.3, 12]]) {
    const [sx, sy] = onRing(deg, 10, 0);
    for (const v of crack(rng, sx, sy, dir, len, 0.12)) if (c.get(Math.round(v.x), Math.round(v.y))[3]) c.set(Math.round(v.x), Math.round(v.y), hex('#101226'));
  }
  for (const deg of [-38, -146, 22, 200, 64]) {
    const [nx, ny] = onRing(deg, 11.5, 0);
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (Math.abs(i) + Math.abs(j) * 1.3 < 2.6 + ((i * 5 + j * 3 + deg) % 2)) c.set(Math.round(nx) + i, Math.round(ny) + j, [0, 0, 0, 0]);
  }
  c.outline(INK);
  // a soft footing shadow so the ring sits on the dais
  for (let y = 256; y < 272; y++)
    for (let x = GATE.x - 104; x <= GATE.x + 104; x++) if (c.get(x, y)[3] === 0 && inEllipse(x, y, GATE.x, 262, 100, 7)) c.set(x, y, [5, 5, 12, inEllipse(x, y, GATE.x, 262, 92, 4.5) ? 120 : 70]);
  return c;
}

/** The ring awake: runes, sockets and the inner rim, in white for tinting. */
export function gateLit(): Canvas {
  const c = new Canvas(CW, CH);
  // light spilling into the opening and off the outer edge
  for (let y = GATE.y - 96; y <= GATE.y + 96; y++)
    for (let x = GATE.x - 96; x <= GATE.x + 96; x++) {
      const d = Math.hypot(x - GATE.x, y - GATE.y);
      let a = 0;
      if (d < GATE.rIn) a = ditherAlpha(Math.pow(clamp(1 - (GATE.rIn - d) / 22), 1.6), x, y, [0, 34, 70, 112, 160]);
      else if (d < 60.6) a = 255;
      else if (d < 62.6) a = 150;
      else if (d > GATE.rOut && y < GATE.y + 62) a = ditherAlpha(clamp(1 - (d - GATE.rOut) / 11) * 0.6, x, y, [0, 30, 60, 96]);
      if (a) c.set(x, y, white(a));
    }
  const strokes = new Canvas(CW, CH);
  for (const [x0, y0, x1, y1] of ringRunes()) strokes.line(x0, y0, x1, y1, white(255));
  for (let j = -6; j <= 6; j++) {
    const half = Math.round(3.5 * (1 - Math.abs(j) / 6.5));
    for (let i = -half; i <= half; i++) strokes.set(KEY_GEM.x + i, KEY_GEM.y + j, white(255));
  }
  for (const bx of BOSSES) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (Math.abs(i) + Math.abs(j) <= 1) strokes.set(bx + i, GATE.y + j, white(255));
  // each mark bleeds a little light into the stone around it
  const halo = strokes.clone().outline(white(120), true);
  c.blit(halo, 0, 0);
  return c;
}

/** The rune circle inlaid in the dais, drawn flat in white for additive tinting. */
export function floorRunes(): Canvas {
  const c = new Canvas(CW, CH);
  const k = RUNES.ry / RUNES.rx;
  const at = (r: number, a: number): [number, number] => [RUNES.x + Math.cos(a) * r, RUNES.y + Math.sin(a) * r * k];
  const put = (x: number, y: number, alpha: number) => {
    if (c.get(Math.round(x), Math.round(y))[3] < alpha) c.set(x, y, white(alpha));
  };
  const ring = (r: number, alpha: number) => {
    for (let a = 0; a < Math.PI * 2; a += 0.002) put(...at(r, a), alpha);
  };
  const seg = (r0: number, a0: number, r1: number, a1: number, alpha: number) => {
    const [x0, y0] = at(r0, a0);
    const [x1, y1] = at(r1, a1);
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.5) + 1;
    for (let i = 0; i <= n; i++) put(lerp(x0, x1, i / n), lerp(y0, y1, i / n), alpha);
  };
  ring(138, 255);
  ring(137, 255);
  ring(130, 170);
  ring(104, 255);
  ring(99, 150);
  ring(30, 255);
  ring(25, 150);
  // a graduated rim
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    seg(i % 6 === 0 ? 124 : 131, a, 137, a, i % 6 === 0 ? 255 : 190);
  }
  // sixteen runes between the rings, standing radially
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * Math.PI * 2;
    for (const [t0, r0, t1, r1] of GLYPHS[(i * 5) % GLYPHS.length]) seg(117 - r0 * 1.9, a + (t0 * 1.5) / 117, 117 - r1 * 1.9, a + (t1 * 1.5) / 117, 255);
  }
  // an eight-pointed star tying the inner ring to the heart
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    seg(99, a, 99, a + (3 / 8) * Math.PI * 2, 200);
    seg(30, a, 99, a, 110);
  }
  for (let i = 0; i < 4; i++) seg(21, (i / 4) * Math.PI * 2, 21, ((i + 1) / 4) * Math.PI * 2, 255);
  return c;
}
