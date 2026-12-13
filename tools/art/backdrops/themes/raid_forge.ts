/**
 * The Worldforge: the lair of Ghor'Malag, the Worldbreaker. A forge the size
 * of a city, built inside a volcano: the caldera walls cut into terraces, an
 * aqueduct of molten metal broken where the titan tore free, a moat of lava
 * round the arena, obsidian pillars hung with his broken chains and, behind
 * him, the stepped mouth of the great furnace. Raid arena: shown still at
 * scroll 0, so the composition sits in layer x 0..568, y 60..320; the boss
 * stands in front of the furnace mouth, which is centred on his head.
 */
import {
  type Col, Canvas, H, HORIZON, Rng, W, blotches, boulder, clamp, cols, depth, fbm1D, glow, hazeMix, hex, layer, lerp, mix, place, px, scatter,
  vGradient, wrap,
} from '../lib.ts';
import type { Theme } from '../theme.ts';

const SEED = 11100;
type Haze = { col: Col; from: number; to: number; max: number };

// ------------------------------------------------------------------ palette

/** The caldera's air, top -> the glow over the lava: smoke above, heat haze below. */
const AIR = cols('#0c0508', '#12070a', '#18090c', '#200c0e', '#2a100f', '#361411', '#441913', '#541f15', '#662617', '#792e19', '#8c381c');
/** The heat haze that distant things fade into. */
const HAZE = hex('#8a3820');
/** The glare of the lava seen through the heat haze. */
const GLARE = hex('#b2501f');
/** Molten rock and metal: crust -> white heat. */
const LAVA = cols('#3a0d0a', '#7a1a0f', '#c0331a', '#ee6420', '#ff9a36', '#ffd474', '#fff3c4');
/** Obsidian: outline, dark, body, lit, glassy rim, purple-blue sheen, glint. */
const OBS = cols('#060409', '#0e0a14', '#17111f', '#221a2d', '#342a47', '#56588e', '#a5b0ea');
/** Dressed basalt of the forge: outline, dark, body, lit, rim, edge. */
const STONE = cols('#0a0607', '#140c0e', '#1d1315', '#291b1c', '#3b2827', '#55392f');
/** Iron of the chains: outline, dark, body, lit, rim, glint. */
const IRON = cols('#040305', '#100b10', '#1d161c', '#2e242b', '#463840', '#6a5658');
/** Lava light on things that face it. */
const HEAT = hex('#ff5a1e');

/** The furnace, centred behind the boss: `sill` is its hearth, `top` the underside of the lintel. */
const FORGE = { x: 452, half: 102, sill: 158, top: 78, outer: 144 };
/** Where the broken aqueduct pours into the moat. */
const POUR = { x: 287, y: 93 };

// ---------------------------------------------------------------- helpers

/** Deterministic per-cell noise in [0, 1). */
const hash = (x: number, salt = 0) => (Math.imul(wrap(x) + salt * 7919, 2654435761) >>> 0) / 4294967296;

const hazed = (col: Col, hz: Haze, x: number, y: number) => hazeMix(col, hz.col, clamp((y - hz.from) / (hz.to - hz.from)) * hz.max, x, y);

/** Horizontal distance with wrap. */
const span = (x: number, cx: number) => {
  const d = Math.abs(wrap(x) - wrap(cx));
  return Math.min(d, W - d);
};

/** Flat steps of lava light on whatever opaque pixels are nearby. */
function heat(c: Canvas, cx: number, cy: number, r: number, strength = 1, squash = 1, col = HEAT) {
  for (let y = Math.floor(cy - r * squash); y <= cy + r * squash; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, (y - cy) / squash) / r;
      if (d > 1 || y < 0 || y >= H) continue;
      const here = c.get(wrap(x), y);
      if (here[3] < 255) continue;
      c.set(wrap(x), y, mix(here, col, (d < 0.4 ? 0.3 : d < 0.7 ? 0.17 : 0.07) * strength));
    }
}

/** Half-width of the furnace mouth at row y: stepped corbels narrowing toward the lintel. */
function mouthHalf(y: number, grow = 0) {
  if (y < FORGE.top - grow) return -1;
  const steps = Math.max(0, Math.ceil((138 - y - grow * 0.4) / 12));
  return FORGE.half - steps * 9 + grow;
}

/** Rune 3x5 cut into stone and filled with metal: a full stave with twigs. */
const GLYPHS = [
  ['.1.', '.11', '.1.', '.11', '.1.'],
  ['1.1', '.1.', '.1.', '.1.', '.1.'],
  ['.1.', '1.1', '.1.', '.1.', '.1.'],
  ['.1.', '.11', '.1.', '11.', '.1.'],
  ['11.', '.1.', '.1.', '.1.', '.11'],
  ['.1.', '11.', '.1.', '11.', '.1.'],
  ['1.1', '.1.', '.1.', '.1.', '1.1'],
];

function rune(c: Canvas, x: number, y: number, hot: Col, dim: Col) {
  GLYPHS[Math.floor(hash(x * 3 + y, 11) * GLYPHS.length)].forEach((row, ry) =>
    [...row].forEach((ch, rx) => {
      if (ch === '1') px(c, x + rx, y + ry, ry === 2 ? hot : dim);
    }),
  );
}

// ---------------------------------------------------------------------- sky

interface Puff {
  x: number;
  y: number;
  r: number;
  sq: number;
  /** body, rim (top-left), belly (lit from below), hot edge */
  t: Col[];
}

/** Banks of smoke: each puff gets a faint top-left rim and a belly lit red from below. */
function billows(c: Canvas, puffs: Puff[]) {
  for (const p of puffs) {
    const [body, rim, belly, hot] = p.t;
    for (let y = Math.floor(p.y - p.r * p.sq); y <= p.y + p.r * p.sq; y++)
      for (let x = Math.floor(p.x - p.r); x <= p.x + p.r; x++) {
        const nx = (x - p.x) / p.r;
        const ny = (y - p.y) / (p.r * p.sq);
        const d = Math.hypot(nx, ny);
        if (d > 1) continue;
        const edge = (1 - d) * p.r;
        let col = body;
        if (ny > 0.3 && edge < 1.2) col = hot;
        else if (ny > 0.05 && edge < 2.8) col = belly;
        else if ((ny < -0.35 || nx < -0.65) && edge < 1.3) col = rim;
        px(c, x, y, col);
      }
  }
}

/**
 * The far wall of the caldera, cut into terraces by the builders: tiers of
 * uneven height, colossal buttresses at an uneven beat and rows of small lit
 * windows, all of it sinking into the glow of the lava toward its foot.
 */
function terraces(c: Canvas, rng: Rng) {
  const tiers = [70, 92, 112, 129, 144, 156, 166];
  const hz: Haze = { col: HAZE, from: 70, to: 160, max: 0.9 };
  const lean = fbm1D(SEED + 5, W, 7, 3);
  const posts: number[] = [];
  for (let x = rng.int(0, 30); x < W - 40; x += rng.int(64, 118)) posts.push(x);
  const FACE = cols('#2e120f', '#3a1712', '#4a1d15');
  for (let k = 0; k < tiers.length; k++) {
    const y0 = tiers[k];
    const y1 = tiers[k + 1] ?? 176;
    for (let x = 0; x < W; x++) {
      const top = y0 + Math.round((lean(x + k * 131) - 0.5) * 5);
      const post = posts.find((p) => span(x, p) <= 7 - Math.floor(k / 2));
      for (let y = top; y < y1 + 3; y++) {
        const d = y - top;
        let col = FACE[1];
        if (post !== undefined) {
          const i = wrap(x - post + 7);
          col = i < 2 ? FACE[2] : i > 10 ? FACE[0] : mix(FACE[1], FACE[2], 0.5);
        }
        // the ledge: a dark lip, then its face catching the glow from below
        if (d === 0) col = hex('#1e0b0b');
        else if (d === 1) col = hex('#4a1c14');
        c.set(x, y, hazed(col, hz, x, y));
      }
      // rows of windows: tiny furnace lights, dimmer the farther they are
      const wy = top + 6;
      if (k >= 1 && k <= 4 && post === undefined && (x + k * 5) % 9 < 2 && hash(Math.floor(x / 9), k + 20) < 0.3) {
        c.set(x, wy, hazed(LAVA[k > 2 ? 4 : 3], hz, x, wy));
        c.set(x, wy + 1, hazed(LAVA[2], hz, x, wy + 1));
      }
    }
  }
}

/**
 * Molten metal pouring from a lip at (x, y0) down to the moat: it shoots out
 * to the right, bends down, widens and frays, with a splash and a glow at the foot.
 */
function pour(c: Canvas, x: number, y0: number, w: number, haze: number, throwX = 0) {
  const foot = 176;
  heat(c, x + throwX, (y0 + foot) / 2, Math.max(16, (foot - y0) * 0.5), 0.6 * (1 - haze * 0.6), 1.5);
  const fray = fbm1D(SEED + Math.round(x), 400, 40, 2);
  for (let y = y0; y < foot; y++) {
    const t = (y - y0) / (foot - y0);
    const cx = x + throwX * Math.sqrt(t);
    const half = w * (0.8 + t * 0.7) + (fray(y * 3) - 0.5) * 1.6 + (y > foot - 8 ? (y - foot + 8) * 0.9 : 0);
    for (let i = Math.floor(cx - half); i <= Math.ceil(cx + half); i++) {
      const v = Math.abs(i + 0.5 - cx) / (half + 0.5);
      if (v > 1) continue;
      let col = v < 0.3 ? LAVA[5] : v < 0.62 ? LAVA[4] : v < 0.88 ? LAVA[3] : LAVA[2];
      // streaks of crust and of white heat running down the sheet
      if ((Math.round(y * 0.45) + i * 5) % 9 === 0 && v < 0.7) col = LAVA[6];
      else if ((y + i * 4) % 13 === 0 && v > 0.3) col = LAVA[2];
      px(c, i, y, hazeMix(col, HAZE, haze, i, y));
    }
  }
  glow(c, x + throwX, foot - 2, w * 3 + 10, LAVA[4], 0.6 * (1 - haze * 0.5), 0.45);
}

/**
 * The aqueduct that fed the forge: round arches on square piers under a
 * trough of molten metal. It runs in from the left and breaks off at `end`.
 * Dark against the glow, which shows through its arches.
 */
function aqueduct(c: Canvas, from: number, end: number, deck: number) {
  const hz: Haze = { col: HAZE, from: 96, to: 178, max: 0.46 };
  const STEP = 76;
  const PW = 10;
  const R = (STEP - PW) / 2;
  const spring = deck + 8 + R;
  const tone = cols('#140809', '#1e0c0c', '#2a110f', '#3c1912', '#56241a');
  const broken = fbm1D(SEED + 7, W, 40, 2);
  for (let xx = from; xx <= end; xx++) {
    const x = wrap(xx);
    // the broken end crumbles back course by course
    const cut = xx > end - 16 ? Math.round((xx - (end - 16)) * 1.5 + broken(x) * 7) : 0;
    const p = (((xx - from) % STEP) + STEP) % STEP;
    const dx = p + 0.5 - STEP / 2;
    for (let y = deck - 5 + cut; y < 178; y++) {
      const d = y < spring ? Math.hypot(dx, y - spring) : 99;
      const pier = p < PW / 2 || p >= STEP - PW / 2;
      let col: Col | null = null;
      if (y < deck + 2) col = y === deck - 5 ? tone[4] : y < deck - 2 ? tone[3] : y === deck + 1 ? tone[0] : tone[2];
      else if (pier && y >= spring) {
        const pp = p < PW / 2 ? p + PW / 2 : p - (STEP - PW / 2);
        col = pp < 2 ? tone[3] : pp > PW - 3 ? tone[0] : tone[1];
        if ((y - spring) % 12 === 11) col = tone[0];
      } else if (d >= R) {
        // the arch ring: its underside lit by the glare below, voussoir joints
        col = d < R + 1.5 ? mix(tone[4], GLARE, 0.35) : d < R + 6 ? tone[2] : tone[1];
        const a = Math.atan2(spring - y, dx);
        if (d >= R + 1.5 && d < R + 6 && ((a * 13) / Math.PI) % 1 < 0.12) col = tone[0];
        if ((y - deck) % 10 === 9 && d > R + 7) col = tone[0];
      }
      if (col) c.set(x, y, hazed(col, hz, x, y));
    }
    // the metal in the trough
    if (xx < end - 1 - cut) {
      c.set(x, deck - 4, hazed(LAVA[(xx * 7) % 19 === 0 ? 6 : 5], hz, x, deck - 4));
      c.set(x, deck - 3, hazed(LAVA[4], hz, x, deck - 3));
    }
  }
}

function sky() {
  const c = layer();
  vGradient(c, 30, 176, AIR);
  const rng = new Rng(SEED + 1);
  terraces(c, rng);
  // heat rising off the lava: the foot of the far wall is lost in a bright haze
  for (let y = 128; y < 178; y++) for (let x = 0; x < W; x++) c.set(x, y, hazeMix(c.get(x, y), GLARE, clamp((y - 128) / 46) * 0.85, x, y, 4));
  // smoke banked under the roof, its underside lit by the lava
  const lid = fbm1D(SEED + 2, W, 5, 3);
  const roofT = cols('#11060a', '#1a0a0d', '#32120f', '#4a1a12');
  const edge = (x: number) => 64 + (lid(x) - 0.5) * 34;
  for (let x = 0; x < W; x++) for (let y = 0; y < edge(x) - 8; y++) c.set(x, y, roofT[0]);
  const puffs: Puff[] = [];
  for (let x = rng.int(0, 10); x < W + 10; x += rng.int(10, 22)) {
    const big = rng.chance(0.4);
    puffs.push({ x, y: edge(x) + 2 + rng.range(-4, 4), r: big ? rng.range(22, 32) : rng.range(10, 18), sq: 0.45, t: roofT });
  }
  billows(c, puffs);
  // falls from the terraces, thin and far
  for (const [x, y0, hz] of [[48, 120, 0.62], [224, 134, 0.68], [668, 126, 0.62], [884, 116, 0.62]] as const) pour(c, x, y0, 0.7, hz);
  // the aqueduct runs in from the left and breaks off before the furnace; its metal pours into the moat
  aqueduct(c, -360, POUR.x, POUR.y + 4);
  pour(c, POUR.x, POUR.y, 2.2, 0.08, 6);
  // the furnace lights the caldera round it
  heat(c, FORGE.x, 140, 240, 0.55, 0.5);
  return c;
}

// ---------------------------------------------------------------------- far

/**
 * The furnace front: colossal courses of dressed basalt round a stepped
 * mouth, a carved border following the steps. The corbels and jambs are lit
 * from inside and the hearth is a bed of white-hot metal, while the deep of
 * the furnace stays a calm dark red behind the titan.
 */
function furnace(c: Canvas) {
  const { x: cx, outer, sill, top } = FORGE;
  const x0 = cx - outer;
  const x1 = cx + outer;
  const B = 9;
  for (let y = 0; y < 176; y++)
    for (let x = x0; x <= x1; x++) {
      const ax = Math.abs(x - cx);
      const half = mouthHalf(y);
      if (half > 0 && ax < half && y < sill) {
        const e = half - ax;
        const t = clamp((y - top) / (sill - top));
        // the deep of the furnace: dark under the crown, warmer toward the hearth
        let col = hazeMix(hex('#1a0708'), hex('#44140e'), Math.pow(t, 1.5), x, y, 4);
        // the reveal: the inner face of a jamb or corbel, lit by the fire
        if (e < 2) col = LAVA[5];
        else if (e < 4) col = LAVA[4];
        else if (e < 7) col = mix(col, LAVA[3], 0.55);
        else if (e < 11) col = mix(col, LAVA[2], 0.28);
        // the underside of each corbel step
        for (let k = 1; k <= 3; k++) {
          const above = mouthHalf(y - k);
          if (above > 0 && ax >= above) {
            col = LAVA[[6, 5, 3][k - 1]];
            break;
          }
        }
        if (y <= top + 1) col = LAVA[y === top ? 6 : 5];
        c.set(x, y, col);
        continue;
      }
      // the carved border: a raised band following the steps of the mouth
      const outerHalf = mouthHalf(y, B);
      if (outerHalf > 0 && ax < outerHalf && y < sill) {
        const e = outerHalf - ax;
        const stepTop = mouthHalf(y - 1, B) < 0 || ax >= mouthHalf(y - 1, B);
        let col = e < 2 ? STONE[5] : e > B - 2 ? STONE[1] : STONE[3];
        if (stepTop) col = STONE[5];
        if (x > cx && e < 2) col = STONE[2];
        if (e >= 3 && e <= 4 && (y + ax) % 8 < 4) col = mix(STONE[3], LAVA[2], 0.5);
        c.set(x, y, col);
        continue;
      }
      // masonry: colossal courses, the joints dark, a dim lit edge on each block
      const course = 22;
      const row = Math.floor((y + 4) / course);
      const bw = 52;
      const bx = (x - x0 + (row % 2) * 26) % bw;
      const by = (y + 4) % course;
      let col = STONE[2];
      if (by === 0 || bx === 0) col = STONE[0];
      else if (by === 1 || bx === 1) col = STONE[4];
      else if (by === course - 1 || bx === bw - 1) col = STONE[1];
      else if (by < 4 && bx < bw * 0.7) col = STONE[3];
      if (x === x0) col = STONE[4];
      if (x === x1) col = STONE[0];
      c.set(x, y, col);
    }
  // the jambs: tall obsidian pilasters with a channel of molten runes
  for (const side of [-1, 1]) pilaster(c, cx + side * (FORGE.half + 28), 26, sill + 2);
  // the lintel: a beam of obsidian across the crown with a band of runes
  const L = FORGE.half - 5 * 9 + 26;
  for (let y = top - 20; y < top - 1; y++)
    for (let x = cx - L; x <= cx + L; x++) {
      const v = (y - (top - 20)) / 19;
      let col = v < 0.08 ? OBS[4] : v < 0.5 ? OBS[3] : v < 0.9 ? OBS[2] : OBS[1];
      if (x === cx - L) col = OBS[4];
      if (x === cx + L) col = OBS[0];
      c.set(x, y, col);
    }
  for (let x = cx - L + 6; x < cx + L - 6; x += 6) rune(c, x, top - 13, LAVA[4], LAVA[2]);
  // the hearth: a bed of white-hot metal with low flames licking up the back
  for (let x = cx - FORGE.half + 1; x < cx + FORGE.half; x++) {
    const u = Math.abs(x - cx) / FORGE.half;
    const f = Math.round(Math.max(0, Math.sin(x * 0.55) * 3 + Math.sin(x * 0.21) * 2) * (1 - u));
    for (let k = 0; k < f; k++) c.set(x, sill - 5 - k, mix(c.get(x, sill - 5 - k), LAVA[3], k === f - 1 ? 0.5 : 0.8));
    c.set(x, sill - 5, mix(c.get(x, sill - 5), LAVA[3], 0.5));
    c.set(x, sill - 4, u < 0.85 ? LAVA[3] : LAVA[2]);
    c.set(x, sill - 3, u < 0.8 ? LAVA[4] : LAVA[3]);
    c.set(x, sill - 2, u < 0.7 ? LAVA[5] : LAVA[4]);
    c.set(x, sill - 1, u < 0.6 ? LAVA[6] : LAVA[5]);
  }
  // the sill: a broad step of basalt under the mouth, metal spilling over it
  for (let y = sill; y < 178; y++)
    for (let x = cx - FORGE.half - 12; x <= cx + FORGE.half + 12; x++) {
      let col = y === sill ? STONE[5] : y === sill + 1 ? STONE[4] : STONE[2];
      if (x === cx + FORGE.half + 12) col = STONE[0];
      c.set(x, y, col);
    }
  for (const [sx, w] of [[cx - 90, 2], [cx - 26, 1], [cx + 50, 1], [cx + 94, 2]] as const)
    for (let y = sill; y < 178; y++)
      for (let i = 0; i < w + (y > 172 ? 2 : 0); i++) c.set(sx + i - (y > 172 ? 1 : 0), y, LAVA[y < sill + 3 ? 6 : i === 0 ? 5 : 4]);
  // light from the mouth on the front around it
  heat(c, cx, sill - 24, outer + 30, 0.75, 0.85);
}

/** A pilaster of obsidian: faceted, banded with iron, a column of molten runes down its face. */
function pilaster(c: Canvas, x: number, w: number, base: number) {
  const x0 = Math.round(x - w / 2);
  for (let y = 0; y < base; y++)
    for (let i = 0; i < w; i++) {
      const v = (i + 0.5) / w;
      let col = v < 0.1 ? OBS[4] : v < 0.38 ? OBS[3] : v < 0.82 ? OBS[2] : OBS[1];
      if (i === 1 && hash(y >> 2, x) < 0.6) col = OBS[5];
      if (i === w - 1) col = OBS[0];
      const band = (base - y) % 48;
      if (band < 5) col = band === 4 ? IRON[5] : band === 0 ? IRON[0] : i < 2 ? IRON[4] : IRON[2];
      px(c, x0 + i, y, col);
    }
  for (let y = 4; y < base - 6; y++) {
    if ((base - y) % 48 < 7) continue;
    px(c, x - 3, y, OBS[0]);
    px(c, x + 3, y, OBS[4]);
  }
  for (let y = 6; y < base - 8; y += 7) if ((base - y) % 48 > 9 && (base - y) % 48 < 42) rune(c, x - 1, y, LAVA[5], LAVA[3]);
}

function far() {
  const c = layer();
  furnace(c);
  return c;
}

// ---------------------------------------------------------------------- mid

/**
 * One link of a giant chain at (cx, cy), its long axis along `a`. Face-on
 * links are rings, edge-on links are bars; lit from the top-left, they catch
 * the lava's light on their undersides.
 */
function link(c: Canvas, cx: number, cy: number, a: number, face: boolean, len: number, wid: number, hot: number, squash = 1) {
  const ax = Math.cos(a);
  const ay = Math.sin(a);
  const hl = len / 2;
  const hw = face ? wid / 2 : 2.1;
  const R = Math.ceil(hl) + 2;
  const t = new Canvas(R * 2 + 3, R * 2 + 3);
  const o = R + 1;
  for (let y = 0; y < t.h; y++)
    for (let x = 0; x < t.w; x++) {
      const dx = x + 0.5 - o - (cx - Math.floor(cx));
      // a link lying on the floor is seen foreshortened
      const dy = (y + 0.5 - o - (cy - Math.floor(cy))) / squash;
      const u = (dx * ax + dy * ay) / hl;
      const v = (-dx * ay + dy * ax) / hw;
      if (Math.hypot(u, v) > 1) continue;
      let inner = 2;
      if (face) {
        inner = Math.hypot((dx * ax + dy * ay) / (hl - 3.4), (-dx * ay + dy * ax) / (hw - 3.2));
        if (inner < 1) continue;
      }
      // the bar's roundness: lit on the side toward the top-left
      const nx = dx / R;
      const ny = dy / R;
      const lit = face ? (inner < 1.35 ? nx + ny : -nx - ny) : -v * Math.sign(ax - ay || 1);
      let col = lit > 0.45 ? IRON[4] : lit > 0.05 ? IRON[3] : lit > -0.4 ? IRON[2] : IRON[1];
      if (!face && Math.abs(v) < 0.35) col = IRON[3];
      if (ny > 0.25 && (face ? inner > 1.3 : true)) col = mix(col, HEAT, hot * clamp(ny * 1.6));
      t.set(x, y, col);
    }
  t.outline(IRON[0]);
  c.blit(t, Math.floor(cx) - o, Math.floor(cy) - o, { wrapX: true });
}

type ChainOpts = { len?: number; wid?: number; hot?: number };

/**
 * A chain slung between two anchors with a given sag, torn through at `gap`
 * (fractions along it): each torn end hangs straight down for a few links.
 */
function chain(c: Canvas, x0: number, y0: number, x1: number, y1: number, sag: number, gap: [number, number] | null, hang: [number, number], o: ChainOpts = {}) {
  const len = o.len ?? 18;
  const wid = o.wid ?? 12;
  const hot = o.hot ?? 0.45;
  const step = len - 5;
  const at = (t: number) => [lerp(x0, x1, t), lerp(y0, y1, t) + sag * 4 * t * (1 - t)] as const;
  const links: { x: number; y: number; a: number; t: number }[] = [];
  let acc = step / 2;
  let [qx, qy] = at(0);
  for (let i = 1; i <= 4000; i++) {
    const t = i / 4000;
    const [x, y] = at(t);
    acc += Math.hypot(x - qx, y - qy);
    qx = x;
    qy = y;
    if (acc < step) continue;
    acc = 0;
    const [xa, ya] = at(Math.max(0, t - 0.01));
    const [xb, yb] = at(Math.min(1, t + 0.01));
    links.push({ x, y, a: Math.atan2(yb - ya, xb - xa), t });
  }
  const kept = links.filter((l) => !gap || l.t < gap[0] || l.t > gap[1]);
  kept.forEach((l) => link(c, l.x, l.y, l.a, links.indexOf(l) % 2 === 0, len, wid, hot));
  if (!gap) return;
  // the torn ends: a few links hanging down from the last whole link on each side
  const ends = [kept.filter((l) => l.t < gap[0]).pop(), kept.find((l) => l.t > gap[1])];
  ends.forEach((e, side) => {
    if (!e) return;
    const n = hang[side];
    const idx = links.indexOf(e);
    for (let k = 1; k <= n; k++) {
      const swing = (side ? -1 : 1) * 0.12 * k;
      link(c, e.x + (side ? -1 : 1) * 3 + swing * 4, e.y + k * step - 2, Math.PI / 2 + swing * 0.5, (idx + k) % 2 === 0, len, wid, hot);
    }
  });
}

/**
 * A colossal obsidian pillar running out of the top of the view: three facets
 * (glassy and lit, dark, warm with the lava's light), long glints down the
 * glass, carved collars and a stepped plinth.
 */
function pillar(c: Canvas, rng: Rng, x: number, w: number, base: number, collars: number[]) {
  const x0 = Math.round(x - w / 2);
  const f1 = Math.round(w * 0.3);
  const f2 = Math.round(w * 0.74);
  const streak = fbm1D(rng.int(1, 1e6), 320, 18, 2);
  for (let y = 0; y < base - 13; y++)
    for (let i = 0; i < w; i++) {
      let col: Col;
      if (i < f1) col = i === 0 ? OBS[4] : OBS[3];
      else if (i < f2) col = i === f1 ? OBS[4] : OBS[2];
      else col = i === w - 1 ? OBS[0] : mix(OBS[1], HEAT, i === w - 2 ? 0.22 : 0.08);
      // long glints running down the glass of the lit facet
      if (i === 2 && streak(y) > 0.48) col = OBS[5];
      if (i === 3 && streak(y + 40) > 0.62) col = OBS[5];
      if (i === f1 + 2 && streak(y + 90) > 0.66) col = OBS[4];
      // the glass mirrors the lava at its foot
      const r = (y - (base - 50)) / 37;
      if (r > 0 && i < w - 1) col = hazeMix(col, HEAT, r * 0.42, x0 + i, y, 3);
      px(c, x0 + i, y, col);
    }
  // conchoidal chips: short bright arcs where flakes have broken away
  for (let k = 0; k < Math.round(base / 20); k++) {
    const y = rng.int(6, base - 24);
    const i = rng.int(1, f2 - 3);
    px(c, x0 + i, y, OBS[6]);
    px(c, x0 + i + 1, y - 1, OBS[5]);
    px(c, x0 + i + 2, y - 1, OBS[4]);
    px(c, x0 + i + 1, y + 1, OBS[1]);
  }
  // carved basalt collars with a molten rune band
  for (const y of collars) {
    for (let j = 0; j < 9; j++)
      for (let i = -3; i < w + 3; i++) {
        const v = (i + 3) / (w + 6);
        let col = v < 0.12 ? STONE[4] : v < 0.6 ? STONE[3] : v < 0.92 ? STONE[2] : STONE[1];
        if (j === 0) col = STONE[5];
        if (j === 8) col = STONE[0];
        if (i === w + 2) col = STONE[0];
        px(c, x0 + i, y + j, col);
      }
    for (let i = 1; i < w - 1; i += 5) rune(c, x0 + i, y + 2, LAVA[4], LAVA[2]);
  }
  // the plinth
  for (const [dy, ext, h] of [[13, 3, 4], [9, 6, 4], [5, 10, 6]] as const)
    for (let j = 0; j < h; j++)
      for (let i = -ext; i < w + ext; i++) {
        let col = j === 0 ? STONE[5] : i < -ext + 2 ? STONE[4] : i > w + ext - 3 ? STONE[1] : STONE[3];
        if (j === h - 1) col = STONE[0];
        px(c, x0 + i, base - dy + j, col);
      }
}

/** An iron anchor plate bolted to a pillar, with the ring a chain hangs from. */
function anchor(c: Canvas, x: number, y: number) {
  for (let j = -7; j <= 7; j++)
    for (let i = -5; i <= 5; i++) {
      const col = Math.abs(j) === 7 || Math.abs(i) === 5 ? IRON[0] : i < -2 || j < -4 ? IRON[4] : IRON[2];
      px(c, x + i, y + j, col);
    }
  for (const [i, j] of [[-3, -5], [3, -5], [-3, 5], [3, 5]]) px(c, x + i, y + j, IRON[5]);
}

function mid() {
  const c = layer();
  const rng = new Rng(SEED + 20);
  const base = HORIZON + 4;
  // the pillars that held the titan's chains
  pillar(c, rng, 252, 32, base, [40, 126]);
  pillar(c, rng, 4, 36, base, [28, 118]);
  pillar(c, rng, 692, 32, base, [52, 128]);
  // his chains: slung from pillar to pillar and torn through
  chain(c, 244, 96, 14, 84, 64, [0.4, 0.66], [2, 3]);
  chain(c, 700, 90, 964, 84, 60, [0.3, 0.58], [3, 1]);
  for (const [x, y] of [[244, 96], [14, 84], [700, 90]] as const) anchor(c, x, y);
  // lava light on the feet of the pillars
  for (const x of [4, 252, 692]) heat(c, x, base, 44, 0.8, 0.7);
  return c;
}

// --------------------------------------------------------------------- near

/** A crucible on its trunnions: an iron pot glowing at the rim, a thread of smoke. */
function crucible(c: Canvas, x: number, base: number) {
  for (let y = base - 14; y < base; y++) {
    const u = (y - (base - 14)) / 14;
    const hw = Math.round(lerp(8, 5, u * u));
    for (let i = -hw; i <= hw; i++) px(c, x + i, y, i === -hw ? IRON[4] : i === hw ? IRON[0] : i < 0 ? IRON[3] : IRON[2]);
  }
  for (let i = -7; i <= 7; i++) px(c, x + i, base - 14, i < 4 ? LAVA[5] : LAVA[4]);
  for (const s of [-1, 1]) for (let j = 0; j < 3; j++) px(c, x + s * 10, base - 10 + j, IRON[3]);
  glow(c, x, base - 16, 8, LAVA[4], 0.5, 0.7);
}

function near() {
  const c = layer();
  const rng = new Rng(SEED + 30);
  const base = HORIZON + 3;
  // slag and rubble along the far bank of the moat, crucibles left where they stood
  const rock = OBS.slice(0, 5);
  for (const x of [30, 620, 770, 900]) place(c, boulder(rng, rng.int(10, 20), rng.int(5, 9), rock, OBS[0]), x + rng.int(-5, 5), base + 1);
  for (const x of [64, 600, 820]) crucible(c, x, base);
  return c;
}

// ------------------------------------------------------------------- ground

/**
 * The lava of the moat: open and white-hot where the furnace and the pour
 * feed it, elsewhere crusted over in rafts with thin glowing seams, so the
 * heroes' side stays calm.
 */
function moat(c: Canvas, rng: Rng, y0: number, y1: number) {
  const open = (x: number) => Math.max(clamp(1 - span(x, FORGE.x) / 190), clamp(1 - span(x, POUR.x + 6) / 34));
  for (let x = 0; x < W; x++)
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / (y1 - y0);
      let col = t < 0.25 ? LAVA[3] : t < 0.7 ? LAVA[4] : LAVA[3];
      if ((x * 3 + y * 7) % 29 === 0) col = LAVA[5];
      c.set(x, y, col);
    }
  // rafts of crust, overlapping where the lava has cooled: their rims are the seams
  for (let i = 0; i < 900; i++) {
    const x = rng.range(0, W);
    if (rng.float() < Math.pow(open(x), 0.7) * 1.1) continue;
    const y = rng.range(y0, y1);
    const rx = rng.range(4, 15);
    const ry = rng.range(1, 2.6);
    for (let yy = Math.floor(y - ry); yy <= y + ry; yy++)
      for (let xx = Math.floor(x - rx); xx <= x + rx; xx++) {
        if (yy < y0 || yy >= y1) continue;
        const d = Math.hypot((xx - x) / rx, (yy - y) / ry);
        if (d > 1) continue;
        c.set(wrap(xx), yy, d > 0.78 ? LAVA[1] : yy < y - ry * 0.4 && xx < x ? hex('#4a1a12') : (xx * 3 + yy) % 7 === 0 ? LAVA[1] : LAVA[0]);
      }
  }
}

/**
 * A length of the titan's chain lying where it fell, in front of the arena:
 * links foreshortened on the floor, a torn link at its end, a dark shadow
 * under it.
 */
function fallenChain(c: Canvas, pts: [number, number][]) {
  const step = 13;
  const at: { x: number; y: number; a: number }[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) at.push({ x: lerp(x0, x1, k / n), y: lerp(y0, y1, k / n), a: Math.atan2(y1 - y0, x1 - x0) });
  }
  for (const p of at)
    for (let y = -2; y <= 3; y++)
      for (let x = -10; x <= 10; x++) {
        if (Math.hypot(x / 10, (y - 1) / 3) > 1) continue;
        c.set(wrap(p.x + x), p.y + y + 2, mix(c.get(wrap(p.x + x), p.y + y + 2), hex('#22151b'), 0.4));
      }
  at.forEach((p, k) => link(c, p.x, p.y, p.a, k % 2 === 0, 18, 12, 0.2, k % 2 === 0 ? 0.42 : 0.8));
}

function ground() {
  const c = layer();
  const rng = new Rng(SEED + 40);
  // basalt flags, warm, calm and mid-valued
  const ramp = cols('#735955', '#6a514e', '#614a49', '#584345', '#4f3d41');
  const JOINT = hex('#33232a');
  const LIT = hex('#8f7068');
  const SHADE = hex('#3d2c31');
  const top = 185;
  const N = 8;
  const rows = Array.from({ length: N + 1 }, (_, k) => Math.round(top + (H - top) * Math.pow(k / N, 1.6)));
  for (let k = 0; k < N; k++) {
    const y0 = rows[k];
    const y1 = rows[k + 1];
    const d = depth((y0 + y1) / 2);
    const p = d * (ramp.length - 1);
    const base = mix(ramp[Math.floor(p)], ramp[Math.min(ramp.length - 1, Math.floor(p) + 1)], p - Math.floor(p));
    const widths: number[] = [];
    for (let sum = 0; sum < W; ) {
      const sw = lerp(40, 110, d) * rng.range(0.7, 1.35);
      widths.push(sw);
      sum += sw;
    }
    const scale = W / widths.reduce((a, b) => a + b, 0);
    let at = rng.range(0, W);
    for (const sw of widths) {
      const xa = Math.round(at);
      const xb = Math.round(at + sw * scale);
      at += sw * scale;
      const v = rng.range(-1, 1);
      const tone = v > 0 ? mix(base, LIT, v * 0.14) : mix(base, SHADE, -v * 0.2);
      const bevel = d > 0.45 ? 2 : 1;
      for (let y = y0; y < y1; y++)
        for (let x = xa; x < xb; x++) {
          let col = tone;
          if (y === y0) col = mix(tone, JOINT, 0.55);
          else if (x === xa) col = mix(tone, JOINT, 0.38);
          else if (y - y0 <= bevel) col = mix(tone, LIT, 0.18);
          else if (y === y1 - 1) col = mix(tone, SHADE, 0.16);
          c.set(wrap(x), y, col);
        }
    }
  }
  blotches(c, rng, 46, hex('#86685f'), hex('#3e2e32'), 0.1, () => true, top + 2);
  // soot and scorch toward the furnace
  blotches(c, rng, 26, hex('#3a2a2c'), hex('#2e2024'), 0.2, (x) => span(x, FORGE.x) < 170, top + 2);
  // hairline cracks, the ones that reach toward the furnace still glowing
  scatter(rng, 26, top + 6, H - 4, (x, y, d) => {
    const len = Math.round(lerp(6, 26, d) * rng.range(0.6, 1.2));
    const glowing = span(x, FORGE.x) < 150 && rng.chance(0.6);
    let yy = y;
    for (let k = 0; k < len; k++) {
      if (rng.chance(0.3)) yy += rng.chance(0.5) ? 1 : -1;
      const xx = wrap(x + k);
      if (yy <= top + 2 || yy >= H - 1) continue;
      const u = Math.sin((Math.PI * (k + 0.5)) / len);
      c.set(xx, yy, glowing ? LAVA[u > 0.7 ? 4 : u > 0.35 ? 3 : 2] : mix(c.get(xx, yy), JOINT, 0.55));
      if (glowing) c.set(xx, yy - 1, mix(c.get(xx, yy - 1), HEAT, 0.25));
    }
  });
  // embers settled on the floor
  scatter(rng, 36, top + 4, H - 3, (x, y, d) => {
    px(c, x, y, rng.chance(0.3) ? LAVA[4] : LAVA[3]);
    if (d > 0.5) px(c, x + 1, y, LAVA[1]);
  });
  // the moat between the far bank and the arena
  moat(c, rng, 170, 179);
  // the coping along the edge of the arena: a lit lip, a dark face toward the moat
  for (let x = 0; x < W; x++) {
    const joint = (x + 7) % 46 === 0;
    for (let y = 179; y < top; y++) {
      let col = y === 179 ? hex('#a07462') : y === 180 ? hex('#7e5e54') : y < 183 ? hex('#56403c') : hex('#2e2023');
      if (joint) col = JOINT;
      c.set(x, y, col);
    }
  }
  // the moat lights the back of the floor; the furnace lights the floor in front of it
  for (let y = top; y < top + 40; y++) for (let x = 0; x < W; x++) c.set(x, y, hazeMix(c.get(x, y), HEAT, (1 - (y - top) / 40) * 0.16, x, y, 3));
  heat(c, FORGE.x, 186, 180, 0.7, 0.34);
  fallenChain(c, [[292, 308], [312, 302], [332, 305], [350, 299], [364, 292]]);
  return c;
}

// --------------------------------------------------------------------- fore

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  const rock = cols('#050307', '#0d0912', '#16101c', '#221a2a');
  for (const [x, w, h] of [[10, 44, 15], [306, 30, 10], [624, 46, 16], [826, 36, 12]] as const) place(c, boulder(rng, w, h, rock, hex('#030205')), x, H + 2);
  return c;
}

export const raidForge: Theme = {
  id: 'raid_forge',
  name: 'The Worldforge',
  ambient: '#ffe6d6',
  shadow: '#1e1114',
  particles: 'ambient/rising-embers',
  build: () => ({ sky: sky(), far: far(), mid: mid(), near: near(), ground: ground(), fore: fore() }),
};
