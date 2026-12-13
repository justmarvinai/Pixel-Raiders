/**
 * Panel 4, "vault": a snowy night in the mountains. A colossal door is carved
 * into the rock, a ring-shaped seal at its heart and violet rift-light
 * leaking from its seams, two giant guardians standing either side. Braziers
 * burn at the threshold; far below, four small figures climb the long stair
 * behind one torch.
 */
import {
  type Col,
  type Panel,
  Canvas,
  H,
  RIFT,
  Rng,
  W,
  bands,
  bayer,
  centreOn,
  clamp,
  cols,
  fbm1D,
  fbm2D,
  glowAt,
  hash,
  hex,
  layer,
  mix,
  paintSky,
  poly,
  shadeMass,
  sprite,
} from './kit.ts';

const SEED = 9400;
/** The door's axis on the mid layer (centred mid-slide). */
const CX = Math.round(centreOn('mid'));
/** The door leaves, the seal on them, the terrace at their foot. */
const DOOR = { x: CX, top: 70, bottom: 158, half: 27 };
const SEAL = { x: CX, y: 108, R: 19, r: 12 };
const TERRACE = 160;
const MOON = { x: 92, y: 42, r: 7 };

const SKY = cols('#04050d', '#060812', '#090c1a', '#0d1124', '#12172e', '#181f3a', '#1f2846', '#283352');
const STONE = cols('#0a0c15', '#10131f', '#171c2c', '#20273a', '#2c364c', '#3e4b64', '#5a6a86', '#7e90ae');
const SNOW = cols('#4a5878', '#7a8cb0', '#b4c6e2', '#e6f0ff');
const IRON = cols('#06070c', '#10121b', '#1c2030', '#2e3446', '#4a5268');
const FIRE = cols('#8a2a12', '#d85a1e', '#ff9a3c', '#ffd27a', '#fff4c8');
const WHITE: Col = [255, 255, 255, 255];
/** Moonlight comes from the upper left. */
const MOONLIGHT: [number, number] = [-0.6, -0.8];

/* ------------------------------------------------------------------ back */

function back(): Canvas {
  const c = layer();
  paintSky(c, SKY, (_x, y) => Math.pow(clamp(y / 175), 1.15));
  // Stars, thinning toward the horizon, a few with a cross of light.
  const rng = new Rng(SEED + 1);
  for (let i = 0; i < 260; i++) {
    const x = rng.int(0, W - 1);
    const y = Math.round(Math.pow(rng.float(), 1.6) * 150);
    const b = rng.float();
    c.set(x, y, b > 0.85 ? hex('#e8f0ff') : b > 0.5 ? hex('#8a9ac8') : hex('#4a5688'));
    if (b > 0.96) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.set(x + dx, y + dy, hex('#6a7ab0'));
  }
  aurora(c);
  // The moon, small and cold, a ring of haze about it.
  for (let y = -MOON.r - 9; y <= MOON.r + 9; y++)
    for (let x = -MOON.r - 9; x <= MOON.r + 9; x++) {
      const d = Math.hypot(x, y);
      const px = MOON.x + x;
      const py = MOON.y + y;
      if (d <= MOON.r) {
        const shade = Math.hypot(x + 2.5, y - 1.5) > MOON.r ? hex('#9aa8cc') : hash(x, y, 4) > 0.86 ? hex('#c8d4ee') : hex('#eef4ff');
        c.set(px, py, shade);
      } else if (d <= MOON.r + 9 && bayer(px, py) < 0.35 * (1 - (d - MOON.r) / 9)) c.set(px, py, mix(c.get(px, py), hex('#6a78b0'), 0.5));
    }
  // Far ranges under snow, moonlit from the left.
  const ranges = [
    { seed: SEED + 2, base: 168, amp: 70, cells: 5, rock: cols('#1c2440', '#2a3556', '#3c4a70'), snow: cols('#5a6a96', '#8a9cc8', '#b8c8e8'), haze: 0.45 },
    { seed: SEED + 3, base: 176, amp: 44, cells: 7, rock: cols('#121830', '#1c2442', '#2a3456'), snow: cols('#46547e', '#6a7ca8', '#98aad0'), haze: 0.2 },
  ];
  for (const r of ranges) {
    const f = fbm1D(r.seed, W, r.cells, 5);
    const top = Array.from({ length: W }, (_, x) => Math.round(r.base - r.amp * Math.pow(f(x), 1.5)));
    for (let x = 0; x < W; x++)
      for (let y = top[x]; y < H; y++) {
        const d = y - top[x];
        const facing = top[Math.max(0, x - 2)] > top[x] || top[Math.max(0, x - 1)] > top[x];
        const snowLine = d < 6 + hash(x >> 1, 0, r.seed) * 10 && y < r.base - 8;
        const ramp = snowLine ? r.snow : r.rock;
        let col = ramp[facing ? 2 : d < 2 ? 1 : 0];
        if (!snowLine && facing && hash(x, y, r.seed) > 0.5) col = ramp[1];
        c.set(x, y, mix(col, SKY[6], r.haze * clamp((y - top[x]) / 40 + 0.4)));
      }
  }
  return c;
}

/** The aurora: a violet curtain hanging from a slow wave, frayed into rays. */
function aurora(c: Canvas) {
  const wave = fbm1D(SEED + 5, W, 4, 3);
  const rays = fbm1D(SEED + 6, W, 90, 2);
  const tones = cols('#2e1c62', '#5232a0', '#8a56d8', '#c09cff');
  for (let x = 0; x < W; x++) {
    const base = 30 + 26 * wave(x) + 8 * Math.sin(x * 0.03);
    const len = 14 + 34 * rays(x);
    const strength = 0.35 + 0.65 * rays(x * 3 + 40);
    for (let y = Math.floor(base - len); y <= base + 1; y++) {
      const t = clamp((base - y) / len);
      const v = (1 - t) ** 1.4 * strength;
      if (v < bayer(x, y) * 0.9 + 0.08) continue;
      c.set(x, y, mix(c.get(x, y), tones[Math.min(3, Math.floor(v * 4.4))], 0.6 + v * 0.35));
    }
  }
}

/* ------------------------------------------------------------------- mid */

/**
 * The mountain: a craggy face lit by the moon from the upper left, snow lying
 * wherever the rock turns upward, gullies running down it.
 */
function mountain(c: Canvas): Canvas {
  const crag = fbm1D(SEED + 11, W, 40, 3);
  const peaks: [number, number, number][] = [
    [CX - 24, -70, 1.35],
    [CX + 120, 34, 1.2],
    [CX - 150, 62, 1.25],
    [CX + 210, 120, 1.1],
    [CX - 232, 136, 1.1],
  ];
  const mask = layer();
  for (let x = 0; x < W; x++) {
    let top = H;
    for (const [px, py, slope] of peaks) top = Math.min(top, py + Math.abs(x - px) * slope);
    top = Math.round(top + (crag(x) - 0.5) * 12);
    for (let y = Math.max(0, top); y < H; y++) mask.set(x, y, WHITE);
  }
  const big = fbm2D(SEED + 12, 48, 4);
  const gully = fbm2D(SEED + 13, 20, 3);
  const height = (x: number, y: number) => 0.65 * big(x, y * 0.55) + 0.35 * (1 - Math.abs(gully(x, y * 0.3) * 2 - 1));
  const L = [-0.55, -0.5, 0.67];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!mask.get(x, y)[3]) continue;
      const hx = (height(x + 1, y) - height(x - 1, y)) * 16;
      const hy = (height(x, y + 1) - height(x, y - 1)) * 16;
      const len = Math.hypot(hx, hy, 1);
      const lit = (-hx * L[0] - hy * L[1] + L[2]) / len - 0.14 * clamp((x - CX + 40) / 200, -1, 1);
      let col = bands(STONE.slice(0, 6), clamp((lit - 0.3) * 1.45), x, y, 3);
      // Snow streaks down the gullies, thinning lower down; caps where the rock turns up.
      const g = Math.abs(gully(x, y * 0.3) * 2 - 1);
      const line = 0.2 * (1 - y / H) ** 1.3;
      if (g < line) col = SNOW[lit > 0.7 ? 3 : lit > 0.45 ? 2 : 1];
      else if (g < line * 1.4 && bayer(x, y) > 0.5) col = SNOW[0];
      else if (-hy / len < -0.5 && lit > 0.6) col = SNOW[2];
      if (!mask.get(x, y - 1)[3] || !mask.get(x, y - 2)[3]) col = SNOW[!mask.get(x - 1, y - 1)[3] ? 3 : 2];
      c.set(x, y, col);
    }
  return mask;
}

/** The carved recess around the door: darker stone, stepped frames, a lintel with the ring carved over it. */
function facade(c: Canvas) {
  const recessTop = 24;
  // The recess: a tall pointed niche cut into the face.
  for (let y = recessTop; y < TERRACE + 2; y++) {
    const arch = y < recessTop + 40 ? Math.sqrt(clamp((y - recessTop) / 40)) : 1;
    const half = Math.round(96 * arch);
    for (let x = CX - half; x <= CX + half; x++) {
      const edge = x === CX - half || x === CX + half;
      c.set(x, y, edge ? STONE[x < CX ? 5 : 1] : bands([STONE[1], STONE[2]], 0.3 + 0.4 * ((y - recessTop) / 130), x, y, 3));
    }
  }
  // Stepped frames around the door, each set further back.
  for (let k = 3; k >= 0; k--) {
    const half = DOOR.half + 4 + k * 5;
    const top = DOOR.top - 6 - k * 6;
    for (let y = top; y < DOOR.bottom; y++)
      for (let x = CX - half; x <= CX + half; x++) {
        const archY = top + 14 - Math.sqrt(Math.max(0, 1 - ((x - CX) / half) ** 2)) * 14;
        if (y < archY) continue;
        const rim = x <= CX - half + 1 || y < archY + 1.5;
        const shadow = x >= CX + half - 1;
        c.set(x, y, rim ? STONE[5 - Math.min(2, k)] : shadow ? STONE[0] : STONE[2 + (k % 2)]);
      }
  }
  // Glyphs carved up the outer frame, faintly lit.
  for (let y = DOOR.top + 4; y < DOOR.bottom - 6; y += 7)
    for (const s of [-1, 1]) {
      const x = CX + s * (DOOR.half + 21);
      const g = Math.floor(hash(y, s, 9) * 4);
      const pts = [
        [[0, 0], [0, 4], [2, 2]],
        [[0, 0], [2, 0], [1, 4]],
        [[0, 2], [2, 0], [2, 4]],
        [[0, 0], [2, 4], [0, 4]],
      ][g];
      for (const [i, j] of pts) c.set(x + i - 1, y + j, RIFT[1]);
      c.set(x, y + 2, RIFT[2]);
    }
  // The lintel over the frames, snow along its top.
  for (let y = DOOR.top - 40; y < DOOR.top - 30; y++)
    for (let x = CX - 50; x <= CX + 50; x++)
      c.set(x, y, y === DOOR.top - 40 ? SNOW[2] : y === DOOR.top - 39 ? STONE[5] : y === DOOR.top - 31 ? STONE[0] : x < CX - 47 ? STONE[5] : STONE[3 + (hash(x >> 3, y, 2) > 0.7 ? 1 : 0)]);
  for (let x = CX - 44; x <= CX + 44; x += 8) for (let y = DOOR.top - 37; y < DOOR.top - 33; y++) c.set(x, y, RIFT[hash(x, 0, 3) > 0.5 ? 1 : 0]);
}

/** The door: two leaves of banded iron, a crack of rift-light between them, the seal over the crack. */
function door(c: Canvas) {
  for (let y = DOOR.top; y < DOOR.bottom; y++)
    for (let x = CX - DOOR.half; x <= CX + DOOR.half; x++) {
      const u = Math.abs(x - CX);
      const band = (y - DOOR.top) % 16;
      let col = bands([IRON[1], IRON[2]], 0.35 + 0.3 * Math.sin(u * 0.4), x, y, 3);
      if (band < 2) col = band === 0 ? IRON[4] : IRON[3];
      if (band === 2) col = IRON[0];
      if (band < 2 && (x - CX) % 6 === 0) col = IRON[1];
      if (u === DOOR.half) col = IRON[0];
      if (u === DOOR.half - 1) col = x < CX ? IRON[3] : IRON[1];
      c.set(x, y, col);
    }
  // The crack: a jagged seam of light down the middle, brightest at the seal.
  const rng = new Rng(SEED + 20);
  let off = 0;
  for (let y = DOOR.top; y < DOOR.bottom; y++) {
    if (y % 5 === 0) off = rng.int(-1, 1);
    const near = 1 - clamp(Math.abs(y - SEAL.y) / 50);
    c.set(CX + off, y, near > 0.5 ? RIFT[4] : RIFT[3]);
    c.set(CX + off - 1, y, RIFT[near > 0.3 ? 2 : 1]);
    c.set(CX + off + 1, y, RIFT[1]);
    if (near > 0.4 && rng.chance(0.15)) {
      const dir = rng.chance(0.5) ? -1 : 1;
      for (let k = 2; k < 2 + rng.int(2, 6); k++) c.set(CX + off + dir * k, y + Math.round(k * rng.range(-0.6, 0.6)), RIFT[1]);
    }
  }
  // Violet light leaking at the edges of the leaves and under them.
  for (let y = DOOR.top; y < DOOR.bottom; y++)
    for (const s of [-1, 1]) if (hash(y, s, 5) > 0.55) c.set(CX + s * (DOOR.half + 1), y, RIFT[1]);
  for (let x = CX - DOOR.half; x <= CX + DOOR.half; x++) c.set(x, DOOR.bottom, hash(x, 0, 6) > 0.3 ? RIFT[2] : RIFT[1]);
  // The seal: a stone ring set into the door, glyphs and seams aglow, a shard of light at its heart.
  const s = SEAL;
  for (let y = s.y - s.R - 1; y <= s.y + s.R + 1; y++)
    for (let x = s.x - s.R - 1; x <= s.x + s.R + 1; x++) {
      const d = Math.hypot(x - s.x, y - s.y);
      if (d > s.R + 0.5 || d < s.r - 0.5) continue;
      const a = Math.atan2(y - s.y, x - s.x);
      const lit = Math.cos(a + 2.3) > 0;
      let col = d > s.R - 1 ? (lit ? STONE[6] : STONE[2]) : d < s.r + 0.5 ? RIFT[2] : lit ? STONE[5] : STONE[4];
      const seam = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 12 + 0.5) % 12;
      const along = (((a + Math.PI) / (Math.PI * 2)) * 12 + 0.5) % 1;
      if (along < 0.09 && d > s.r && d < s.R - 0.5) col = RIFT[1];
      if (d > s.r + 2.2 && d < s.R - 2.2 && Math.abs(along - 0.5) < 0.12 && seam % 2 === 0) col = RIFT[2];
      c.set(x, y, col);
    }
  for (let y = s.y - s.r + 1; y < s.y + s.r; y++)
    for (let x = s.x - s.r + 1; x < s.x + s.r; x++) {
      const d = Math.hypot(x - s.x, y - s.y);
      if (d >= s.r - 0.5) continue;
      const shard = Math.abs(x - s.x) * 2.2 + Math.abs(y - s.y) * 0.55 < 6;
      c.set(x, y, shard ? (Math.abs(x - s.x) < 1 ? RIFT[4] : RIFT[3]) : d > s.r - 2 ? RIFT[1] : mix(IRON[1], RIFT[0], 0.6));
    }
}

/** A guardian: a hooded giant in stone, head bowed over a sword whose point rests on the plinth. */
function guardian(c: Canvas, cx: number, base: number, h: number, side: number) {
  const m = layer();
  const at = (dx: number, dy: number): [number, number] => [cx + dx, base - dy * h];
  const fill = (pts: [number, number][]) => poly(m, pts.map(([x, y]) => at(x, y)), WHITE);
  // Robe falling from broad shoulders to a heavy hem.
  fill([
    [-15, 0.74],
    [15, 0.74],
    [17, 0.4],
    [19, 0.06],
    [20, 0],
    [-20, 0],
    [-19, 0.06],
    [-17, 0.4],
  ]);
  m.ellipse(cx, base - 0.735 * h, 17, 6, WHITE);
  // Hood, pointed, bowed forward.
  fill([
    [-9, 0.76],
    [9, 0.76],
    [9, 0.86],
    [5, 0.93],
    [0, 0.965],
    [-5, 0.93],
    [-9, 0.86],
  ]);
  shadeMass(c, m, STONE.slice(1, 8), MOONLIGHT, 12, SEED + cx, 0.08);
  // Light from the door on the inner side.
  for (let y = 0; y < H; y++)
    for (let x = cx - 24; x <= cx + 24; x++) {
      if (!m.get(x, y)[3]) continue;
      if (!m.get(x - side, y)[3]) c.set(x, y, mix(c.get(x, y), RIFT[2], 0.55));
      else if (!m.get(x - side * 2, y)[3]) c.set(x, y, mix(c.get(x, y), RIFT[1], 0.3));
    }
  // The hood's dark mouth, the folds of the robe, the sleeves meeting at the hilt.
  for (let y = Math.round(base - 0.9 * h); y < base - 0.78 * h; y++) {
    const t = (y - (base - 0.9 * h)) / (0.12 * h);
    const half = 5 * Math.sin(Math.PI * Math.min(1, 0.25 + t * 0.85));
    for (let x = Math.round(cx - half); x <= cx + half; x++) c.set(x, y, t > 0.85 ? STONE[1] : STONE[0]);
  }
  for (const fx of [-13, -7, 6, 12])
    for (let y = Math.round(base - 0.36 * h); y < base - 2; y++) {
      const x = cx + fx + Math.round((y - (base - 0.36 * h)) * 0.06 * Math.sign(fx));
      c.set(x, y, STONE[1]);
      if (hash(x, y, 2) > 0.5) c.set(x - Math.sign(MOONLIGHT[0]), y, STONE[4]);
    }
  for (const s of [-1, 1]) {
    poly(
      c,
      [at(s * 15, 0.72), at(s * 18, 0.6), at(s * 6, 0.47), at(s * 2, 0.5), at(s * 10, 0.62)],
      s < 0 ? STONE[4] : STONE[2],
    );
    poly(c, [at(s * 18, 0.6), at(s * 6, 0.47), at(s * 7, 0.45), at(s * 19, 0.57)], STONE[1]);
  }
  // The sword: hands on the pommel, the guard, the blade down to the plinth.
  for (let y = Math.round(base - 0.45 * h); y < base - 1; y++) {
    const t = (y - (base - 0.45 * h)) / (0.45 * h);
    const half = t > 0.92 ? 0 : 2;
    for (let x = cx - half; x <= cx + half; x++) c.set(x, y, x === cx - half ? STONE[6] : x === cx + half ? STONE[2] : STONE[4]);
  }
  for (let x = cx - 9; x <= cx + 9; x++) {
    c.set(x, Math.round(base - 0.455 * h), SNOW[2]);
    c.set(x, Math.round(base - 0.455 * h) + 1, STONE[x < cx ? 5 : 3]);
    c.set(x, Math.round(base - 0.455 * h) + 2, STONE[1]);
  }
  c.ellipse(cx, base - 0.5 * h, 5, 3.2, STONE[5]);
  c.ellipse(cx + 1, base - 0.495 * h, 4, 2.2, STONE[3]);
  // Snow on every surface that faces up.
  for (let y = 0; y < H; y++)
    for (let x = cx - 24; x <= cx + 24; x++) {
      if (!m.get(x, y)[3]) continue;
      if (!m.get(x, y - 1)[3]) c.set(x, y, SNOW[3]);
      else if (!m.get(x, y - 2)[3] && hash(x, y, 7) > 0.4) c.set(x, y, SNOW[2]);
    }
  for (let x = cx - 9; x <= cx + 9; x++) if (hash(x, 1, 8) > 0.4) c.set(x, Math.round(base - 0.5 * h) - 3, SNOW[2]);
}

/** A plinth for each guardian: a stepped block, snow on its treads. */
function plinth(c: Canvas, cx: number, base: number) {
  const steps = [
    [24, 4],
    [27, 3],
    [30, 3],
  ];
  let y = base;
  for (const [half, hh] of steps) {
    for (let j = 0; j < hh; j++)
      for (let x = cx - half; x <= cx + half; x++) c.set(x, y + j, j === 0 ? SNOW[x < cx + half - 4 ? 3 : 2] : x < cx - half + 2 ? STONE[5] : x > cx + half - 2 ? STONE[1] : STONE[3]);
    y += hh;
  }
}

/** A brazier on a short pillar: an iron bowl and its fire. Returns the flame's heart. */
function brazier(c: Canvas, x: number, base: number): [number, number] {
  for (let y = base - 14; y < base; y++)
    for (let i = -2; i <= 2; i++) c.set(x + i, y, i === -2 ? STONE[5] : i === 2 ? STONE[1] : STONE[3]);
  for (let i = -5; i <= 5; i++) {
    c.set(x + i, base - 15, IRON[3]);
    if (Math.abs(i) < 5) c.set(x + i, base - 14, IRON[1]);
  }
  const flame = sprite(['....2....', '...22....', '...232.2.', '..2332...', '..23432..', '.234432..', '.2344432.', '23444432.', '.2344432.', '..23332..'], {
    '1': FIRE[0],
    '2': FIRE[1],
    '3': FIRE[2],
    '4': FIRE[3],
  });
  c.blit(flame, x - 4, base - 25);
  return [x, base - 20];
}

/** The stair from the terrace down toward us: risers facing us, thin snowy treads, low walls. */
function stair(c: Canvas) {
  const halfAt = (y: number) => 24 + (y - TERRACE) * 0.72;
  let y = TERRACE + 6;
  let k = 0;
  while (y < H) {
    const rise = 2 + Math.floor(k / 4);
    for (let j = 0; j < rise + 1 && y + j < H; j++) {
      const yy = y + j;
      const half = Math.round(halfAt(yy));
      for (let x = CX - half; x <= CX + half; x++) {
        const path = Math.abs(x - CX) < half * 0.22 + 1;
        let col = j === 0 ? (path ? (hash(x, yy, 6) > 0.5 ? STONE[3] : SNOW[0]) : SNOW[hash(x, yy, 3) > 0.25 ? 2 : 1]) : bands([STONE[3], STONE[2]], j / (rise + 1), x, yy, 3);
        if (j === 1) col = STONE[1];
        c.set(x, yy, col);
      }
    }
    y += rise + 1;
    k++;
  }
  // Low walls either side, capped with snow.
  for (let yy = TERRACE + 2; yy < H; yy++) {
    const half = Math.round(halfAt(yy));
    const wall = 3 + Math.round((yy - TERRACE) * 0.08);
    for (const s of [-1, 1])
      for (let i = 1; i <= wall; i++) {
        const x = CX + s * (half + i);
        c.set(x, yy, i === 1 ? STONE[s < 0 ? 5 : 1] : STONE[s < 0 ? 3 : 2]);
      }
    for (const s of [-1, 1]) c.set(CX + s * (half + 1 + Math.round(wall / 2)), yy - wall + 2, hash(yy, s, 2) > 0.3 ? SNOW[3] : SNOW[2]);
  }
}

/** The terrace before the door, swept with snow, the guardians' plinths at its ends. */
function terrace(c: Canvas) {
  for (let y = TERRACE; y < TERRACE + 7; y++)
    for (let x = CX - 92; x <= CX + 92; x++) {
      const col = y === TERRACE ? SNOW[3] : y < TERRACE + 3 ? SNOW[hash(x, y, 4) > 0.3 ? 2 : 1] : y === TERRACE + 6 ? STONE[0] : STONE[2];
      c.set(x, y, col);
    }
}

/** The four, small on the long stair, climbing behind one torch. Returns the torch's flame. */
function party(c: Canvas): [number, number] {
  const shapes = [
    ['......4.', '.....434', '......3.', '...11.2.', '..11112.', '..1111..', '.111111.', '.11111..', '.11111..', '..1..1..', '..1..1..', '.11..11.'],
    ['.5......', '..5.11..', '...1111.', '..111111', '.1111111', '.1111111', '.111111.', '..11111.', '..11.11.', '..11.11.', '.111.111'],
    ['5.......', '5..11...', '5.1111..', '5.1111..', '51111...', '5.1111..', '5.1111..', '5.111...', '5..1.1..', '5..1.1..', '5.11.11.'],
    ['..1....', '.111...', '.1111..', '111111.', '111111.', '.1111..', '.1..1..', '11..11.'],
  ];
  const pal = { '1': hex('#0c0d18'), '2': hex('#3a2a20'), '3': FIRE[2], '4': FIRE[4], '5': hex('#1c1e2c') };
  const spots: [number, number][] = [
    [CX - 3, 185],
    [CX - 11, 192],
    [CX + 6, 197],
    [CX - 3, 204],
  ];
  const figs = shapes.map((rows) => sprite(rows, pal));
  spots.forEach(([x, y], i) => c.blit(figs[i], x - 3, y - figs[i].h + 1));
  // Torchlight: a warm rim on each figure's edge toward the flame, a pool on the snow.
  const [tx, ty] = [spots[0][0] + 3, spots[0][1] - 10];
  const src = c.clone();
  const isFig = (x: number, y: number) => {
    const p = src.get(x, y);
    return p[0] === 0x0c && p[1] === 0x0d && p[2] === 0x18;
  };
  for (let y = ty - 20; y < ty + 28; y++)
    for (let x = tx - 24; x <= tx + 24; x++) {
      const d = Math.hypot(x - tx, (y - ty) * 1.3) / 24;
      const here = src.get(x, y);
      if (d > 1 || here[3] < 255) continue;
      if (isFig(x, y)) {
        if (!isFig(x, y - 1) && d < 0.8) c.set(x, y, d < 0.45 ? FIRE[2] : FIRE[1]);
        else if (!isFig(x + Math.sign(tx - x), y) && d < 0.5) c.set(x, y, FIRE[0]);
      } else if (!isFig(x, y)) c.set(x, y, mix(here, FIRE[2], (d < 0.3 ? 0.42 : d < 0.6 ? 0.24 : 0.1) * (bayer(x, y) < 0.8 ? 1 : 0.5)));
    }
  return [tx, ty];
}

/** A snowy pine: drooping tiers of branches, snow along their upper slopes, moonlit on the left. */
function pine(c: Canvas, x: number, foot: number, h: number, dark = hex('#0b0f1c'), lit = hex('#1e2840')) {
  const tiers = Math.max(3, Math.round(h / 9));
  const halfAt = (j: number) => {
    const u = j / h;
    const i = Math.min(tiers - 1, Math.floor(u * tiers));
    const t = u * tiers - i;
    return Math.round(((i + 1.3) / (tiers + 0.3)) * h * 0.3 * (0.35 + 0.65 * t));
  };
  for (let j = 0; j < h; j++) {
    const half = halfAt(j);
    const above = j > 0 ? halfAt(j - 1) : -1;
    for (let k = -half; k <= half; k++) {
      const px = x + k;
      const py = foot - h + j;
      let col = k < -half * 0.45 ? lit : dark;
      if (Math.abs(k) > above && (k < 0 ? hash(px, py, 3) > 0.12 : hash(px, py, 4) > 0.65)) col = SNOW[k < 0 ? 3 : 1];
      c.set(px, py, col);
    }
  }
  c.set(x, foot - h - 1, SNOW[2]);
  for (let j = 0; j < 3; j++) c.set(x, foot + j, dark);
}

function mid(): { mid: Canvas; lights: [number, number, number][] } {
  const c = layer();
  mountain(c);
  facade(c);
  door(c);
  terrace(c);
  for (const s of [-1, 1]) {
    const x = CX + s * 66;
    plinth(c, x, TERRACE - 10);
    guardian(c, x, TERRACE - 10, 118, s);
  }
  const lights: [number, number, number][] = [];
  for (const s of [-1, 1]) {
    const [fx, fy] = brazier(c, CX + s * (DOOR.half + 14), TERRACE);
    lights.push([fx, fy, 1]);
  }
  stair(c);
  // Snow banks and pines down either side of the stair.
  const rng = new Rng(SEED + 30);
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1;
    const x = CX + s * rng.int(110, 250);
    const foot = rng.int(150, 215);
    pine(c, x, foot, rng.int(10, 20) + Math.round((foot - 150) * 0.12));
  }
  const torch = party(c);
  lights.push([torch[0], torch[1], 2]);
  return { mid: c, lights };
}

/* ----------------------------------------------------------------- front */

/** Snowdrifts and big snowy pines at the corners, a rune-cut obelisk leaning on the right. */
function front(): Canvas {
  const c = layer();
  const n = fbm1D(SEED + 40, W, 10, 4);
  for (let x = 0; x < W; x++) {
    const top = Math.round(212 - 26 * Math.exp(-(((x - 20) / 70) ** 2)) - 22 * Math.exp(-(((x - 512) / 60) ** 2)) + (n(x) - 0.5) * 5);
    for (let y = Math.max(top, 0); y < H; y++) {
      const depth = y - top;
      c.set(x, y, depth === 0 ? SNOW[3] : bands([SNOW[2], SNOW[1], SNOW[0], hex('#2a3454')], depth / 26, x, y, 3));
    }
  }
  // The obelisk: a tall shard of dark stone, glyphs glowing down its face.
  const ob = { x: 470, foot: 204, h: 76 };
  for (let j = 0; j < ob.h; j++) {
    const y = ob.foot - j;
    const half = j > ob.h - 7 ? Math.max(0, ob.h - j - 1) : 6;
    const lean = Math.round(j * 0.08);
    for (let k = -half; k <= half; k++) {
      const x = ob.x + k + lean;
      let col = k <= -half + 1 ? STONE[4] : k >= half - 1 ? STONE[0] : STONE[2];
      if (k === -half && hash(x, y, 2) > 0.6) col = SNOW[2];
      c.set(x, y, col);
    }
    if (j > 8 && j < ob.h - 12 && j % 7 < 4) {
      const g = Math.floor(hash(j >> 3, 0, 7) * 3);
      const row = j % 7;
      const pts = [
        [-1, 1],
        [0, 1],
        [-1, 0],
      ][g];
      for (const k of pts) c.set(ob.x + k + lean + (row === 1 ? 1 : 0), y, row === 2 ? RIFT[2] : RIFT[1]);
    }
  }
  for (let k = -5; k <= 5; k++) c.set(ob.x + k + 6, ob.foot - ob.h + 8, SNOW[3]);
  // Big pines framing both corners.
  for (const [x, foot, h] of [
    [12, 226, 92],
    [44, 216, 64],
    [74, 222, 40],
    [440, 226, 44],
    [500, 220, 96],
    [524, 214, 70],
  ])
    pine(c, x, foot, h, hex('#070912'), hex('#151c30'));
  return c;
}

/* ------------------------------------------------------------------ glow */

function glow(lights: [number, number, number][]): Canvas {
  const c = layer();
  glowAt(c, CX, SEAL.y + 6, 190, 160, RIFT[1], [0, 14, 26, 40, 56], 1.3);
  glowAt(c, CX, SEAL.y, 64, 64, RIFT[2], [0, 30, 60, 90], 1.4);
  glowAt(c, CX, DOOR.bottom + 2, 120, 16, RIFT[1], [0, 30, 50], 1.2);
  for (const [x, y, s] of lights) {
    glowAt(c, x, y, 18 + 8 * s, 15 + 7 * s, FIRE[2], [0, 26, 50, 80], 1.3);
    glowAt(c, x, y, 8 * s, 8 * s, FIRE[3], [0, 60, 120], 1.2);
  }
  return c;
}

export default function vault(): Panel {
  const m = mid();
  return { back: back(), mid: m.mid, front: front(), glow: glow(m.lights) };
}
