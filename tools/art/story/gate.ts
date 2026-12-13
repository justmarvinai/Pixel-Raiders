/**
 * Panel 1, "gate": the golden age at dawn. The Gate stands whole on the far
 * shore of a still lake, the sun behind it; through it shines the noon of
 * another realm. A causeway runs to it, lanterns lit, and processions walk it.
 */
import {
  type Col,
  type Panel,
  Canvas,
  H,
  Rng,
  W,
  alpha,
  bands,
  bayer,
  centreOn,
  clamp,
  cloud,
  cols,
  fbm1D,
  blobs,
  glowAt,
  hash,
  hazed,
  hex,
  layer,
  limb,
  mix,
  paintSky,
  profile,
  smooth,
  shadeMass,
  sprite,
  standAt,
} from './kit.ts';
import { type RingGeo, type RingLook, glyphSpots, paintRing } from './ring.ts';

const SEED = 9100;
/** The Gate on the mid layer, centred over the slide, standing on the horizon. */
export const GATE: RingGeo = { x: Math.round(centreOn('mid')), y: 90, R: 58, r: 42 };
/** Mid-layer x minus back-layer x for the same spot, half way through the slide. */
export const BACK_SHIFT = Math.round(centreOn('mid') - centreOn('back'));
/** The far shore, where the Gate stands; the causeway's vanishing point. */
export const HORIZON = 151;
export const VP = { x: GATE.x, y: HORIZON };

const SKY = cols(
  '#2a3474',
  '#363b80',
  '#4a448a',
  '#614d92',
  '#7b5696',
  '#985f97',
  '#b46a94',
  '#cc788e',
  '#e08a88',
  '#ee9f84',
  '#f7b784',
  '#fccd8c',
  '#ffe0a0',
  '#fff0c2',
  '#fff9e4',
);
const GOLD = cols('#9a5a3a', '#d98a4a', '#ffbe6a', '#ffe09a', '#fff6d0');
/** Backlit stone of the Gate and its plinth. */
const STONE = cols('#22162f', '#2e2040', '#3c2a50', '#4d3762', '#664a78');
const BODY = hex('#2b1d3c');
const RIM = hex('#ffd08a');

/* ------------------------------------------------------------------ back */

function sky(c: Canvas) {
  const sun = { x: GATE.x - BACK_SHIFT, y: GATE.y + 8 };
  paintSky(c, SKY, (x, y) => {
    const v = clamp(y / HORIZON);
    const dx = (x - sun.x) / 150;
    const dy = (y - sun.y) / 96;
    return Math.pow(v, 1.6) * 0.8 + Math.exp(-(dx * dx + dy * dy)) * 0.36;
  });
  const rng = new Rng(SEED + 1);
  // Heavy banks up high, lit rose from below; long gold streaks low down.
  const bank = cols('#2e3270', '#3f3c7e', '#7a5490', '#d48896');
  const high = cols('#3c3a7c', '#55488a', '#9a6496', '#e2969a');
  const mid = cols('#7a5490', '#a06696', '#e8988c', '#ffd2a0');
  const low = cols('#c07890', '#e49488', '#ffd49a', '#fff2c8');
  const banks: [number, number, number, number][] = [
    [70, 30, 190, 16],
    [440, 22, 220, 18],
    [250, 8, 160, 10],
  ];
  for (const [x, y, w, h] of banks) cloud(c, x, y, w, h, rng, bank);
  const streaks: [number, number, number, number][] = [
    [120, 58, 150, 5],
    [400, 60, 170, 4.5],
    [30, 84, 120, 3.5],
    [500, 88, 110, 3.5],
    [150, 108, 140, 3],
    [380, 112, 130, 3],
    [60, 128, 120, 2.6],
    [460, 130, 110, 2.6],
    [200, 138, 90, 2.2],
    [330, 141, 90, 2],
  ];
  for (const [x, y, w, h] of streaks) cloud(c, x, y, w * rng.range(0.9, 1.1), h, rng, y < 70 ? high : y < 100 ? mid : low);
}

/** Two hazy ranges, low near the Gate so the sun stays clear, and the far shore. */
function mountains(c: Canvas) {
  const cx = GATE.x - BACK_SHIFT;
  const ranges: [number, number, number, Col, Col, Col][] = [
    [SEED + 11, 34, 6, hex('#a7739a'), hex('#eaa68e'), hex('#f7c39a')],
    [SEED + 12, 20, 9, hex('#8a6494'), hex('#c98896'), hex('#e9ab98')],
  ];
  for (const [seed, amp, cells, body, lit, haze] of ranges) {
    const f = fbm1D(seed, W, cells, 5);
    const top = Array.from({ length: W }, (_, x) => {
      const pass = 1 - 0.85 * Math.exp(-(((x - cx) / 80) ** 2));
      return Math.round(HORIZON - 1 - amp * (0.2 + 0.8 * Math.pow(f(x), 1.4)) * pass);
    });
    for (let x = 0; x < W; x++) {
      const toSun = x < cx ? 1 : -1;
      for (let y = top[x]; y <= HORIZON + 6; y++) {
        const facing = top[Math.max(0, Math.min(W - 1, x + toSun * 3))] > y && top[Math.max(0, Math.min(W - 1, x - toSun * 2))] <= y + 1;
        const h = clamp((y - (HORIZON - amp * 0.6)) / (amp * 0.6)) * 0.7;
        c.set(x, y, hazed(facing ? lit : body, haze, h, x, y, 4));
      }
    }
  }
  // The far shore: a low wooded strip.
  const shore = profile(SEED + 13, HORIZON, 2, 40, 3);
  for (let x = 0; x < W; x++) for (let y = shore[x]; y < H; y++) c.set(x, y, y === shore[x] ? hex('#f0b496') : hex('#9a6488'));
}

/** Another realm seen through the Gate: bright noon, a castle of spires, a dragon round a peak. */
function realm(c: Canvas) {
  const cx = GATE.x - BACK_SHIFT;
  const cy = GATE.y;
  const rad = GATE.r + 9;
  const inside = (x: number, y: number) => Math.hypot(x - cx, y - cy) <= rad;
  const fill = (x: number, y: number, col: Col) => inside(x, y) && c.set(x, y, col);
  const AIR = cols('#5cc0c8', '#7ad2d0', '#9ee2d8', '#c4f0e0', '#e6fbea', '#fff8dc');
  for (let y = cy - rad; y <= cy + rad; y++) for (let x = cx - rad; x <= cx + rad; x++) fill(x, y, bands(AIR, (y - (cy - rad)) / (rad * 1.7), x, y, 3.5));
  const rng = new Rng(SEED + 31);
  for (const [x, y, w] of [
    [cx - 22, cy - 34, 30],
    [cx + 26, cy - 30, 22],
    [cx - 32, cy - 10, 20],
  ])
    cloud(c, x, y, w, 2.4, rng, cols('#b6ece2', '#d4f6ea', '#f4fff4', '#ffffff'));
  // A far peak, jagged, snow on its sunlit face.
  const apex = { x: cx + 20, y: cy - 10 };
  const rough = fbm1D(SEED + 33, W, 30, 3);
  for (let x = cx - 10; x <= cx + rad; x++) {
    const top = Math.round(apex.y + Math.abs(x - apex.x) * (x < apex.x ? 1.25 : 0.95) + (rough(x * 3) - 0.5) * 5);
    for (let y = top; y <= cy + rad; y++) {
      const lit = x < apex.x + (y - apex.y) * 0.25;
      const snow = y < apex.y + 9 + (rough(x * 5 + 40) - 0.5) * 6;
      fill(x, y, snow ? (lit ? hex('#ffffff') : hex('#b4e2e6')) : lit ? hex('#8ccad0') : hex('#5aa2b4'));
    }
  }
  // A dragon wheeling round the peak.
  const dragon = sprite(
    [
      '..............k...........',
      '.............kk...........',
      '............kkk...........',
      '...........kkkk...........',
      '..........kkkkk.........k.',
      '.........kkkkkk........kk.',
      '........kkkkkkk.......kkkk',
      '...kk..kkkkkkkk......kkk..',
      '..kk..kkkkkkkkkkkkkkkkk...',
      '.k....kkkkkkkkkkkkkkk.....',
      'k......kkkkkkkkkkk........',
      '........kk...kk...........',
      '.......k....k.............',
    ],
    { k: '#2a5670' },
  );
  c.blit(dragon, apex.x - 30, apex.y - 26);
  // Lower hills and the sea.
  const hills = profile(SEED + 32, cy + 28, 6, 5, 3);
  for (let x = cx - rad; x <= cx + rad; x++) for (let y = hills[x]; y <= cy + rad; y++) fill(x, y, y - hills[x] < 1 ? hex('#d4f6ea') : hex('#7cc6c4'));
  for (let y = cy + 35; y <= cy + rad; y++) for (let x = cx - rad; x <= cx + rad; x++) fill(x, y, y & 1 && hash(x >> 1, y, 8) > 0.6 ? hex('#e6fbea') : hex('#5cb0bc'));
  // A castle of spires on a cliff: a keep and towers under steep gold roofs.
  const cliff = { x: cx - 20, y: cy + 18 };
  for (let y = cliff.y; y <= cy + rad; y++)
    for (let x = cliff.x - 30; x <= cliff.x + 12 + (y - cliff.y) * 0.6; x++) {
      const edge = cliff.x + 12 + (y - cliff.y) * 0.6 - x;
      fill(x, y, y === cliff.y ? hex('#d4f6ea') : edge < 2 ? hex('#5aa2b4') : hex('#86c6c8'));
    }
  const towers: [number, number, number][] = [
    [-17, 12, 5],
    [-9, 24, 6],
    [-1, 34, 7],
    [8, 20, 6],
    [15, 10, 4],
  ];
  // Curtain walls first, then the towers in front.
  for (let x = cliff.x - 16; x <= cliff.x + 17; x++) for (let y = cliff.y - 6; y < cliff.y; y++) fill(x, y, y === cliff.y - 6 ? (x & 1 ? hex('#e6fbea') : AIR[2]) : hex('#a6dad6'));
  for (const [ox, h, w] of towers) {
    const x0 = cliff.x + ox - Math.floor(w / 2);
    const top = cliff.y - h;
    for (let y = top; y < cliff.y; y++) for (let i = 0; i < w; i++) fill(x0 + i, y, i === 0 ? hex('#f0fff6') : i >= w - 2 ? hex('#6ab4c0') : hex('#b0e0dc'));
    for (let y = top + 3; y < cliff.y - 2; y += 5) fill(x0 + Math.floor(w / 2), y, hex('#2e6a84'));
    // Roof: an overhanging cone, lit on the left.
    const roofH = Math.round(w * 1.3) + 2;
    for (let k = 0; k < roofH; k++) {
      const half = ((roofH - k) / roofH) * (w / 2 + 1);
      for (let i = Math.round(-half); i <= Math.round(half); i++) fill(x0 + Math.floor(w / 2) + i, top - 1 - k, i < 0 ? hex('#ffd98a') : i === 0 ? hex('#f0b860') : hex('#c4823e'));
    }
    fill(x0 + Math.floor(w / 2), top - 1 - roofH, hex('#fff2c0'));
  }
}

function back(): Canvas {
  const c = layer();
  sky(c);
  mountains(c);
  realm(c);
  return c;
}

/* ------------------------------------------------------------------- mid */

/** Half-width of the causeway at row y (it narrows to the vanishing point). */
export const roadHalf = (y: number) => (y - VP.y) * 0.62;
/** Scale of a thing standing at row y (1 at y = 200). */
export const depthAt = (y: number) => (y - VP.y) / 49;

const WALKERS = {
  // Seen from behind, small to large.
  xs: ['r', 'k', 'k'],
  s: ['.r.', 'rkr', 'kkk', 'k.k'],
  m: ['.rr.', 'rkkr', '.kk.', 'kkkk', 'kkkk', '.kk.', '.k.k'],
  l: ['..rr..', '.rkkr.', '..kk..', '.kkkk.', 'kkkkkk', 'kkkkkk', '.kkkk.', '.kk.k.', '.k..k.'],
  banner: ['r....', 'krrr.', 'kbbbb', 'kbbb.', 'kbb..', 'k....', 'k.rr.', 'krkkr', 'k.kk.', 'kkkkk', 'kkkkk', '.kkk.', '.k.k.'],
  // A crowned rider, a pennant on his lance.
  king: [
    '........r..',
    '....g...kbb',
    '...gkg..kb.',
    '...rkr..k..',
    '..rkkkr.k..',
    '..kkkkkkk..',
    '.rkkkkkr...',
    'rkkkkkkkr..',
    'kkkkkkkkk..',
    '.kkkkkkk...',
    '.kk.k.kk...',
    '.k..k..k...',
    '.k.....k...',
  ],
  // The giant: long hair and robe, a staff, and a ring of light round the head.
  giant: [
    '.......ggggg.......',
    '......g.....g......',
    '.....g..rrr..g.....',
    '.....g.rkkkr.g.....',
    '.....g.kkkkk.g.....',
    '......gkkkkkg......',
    '.......kkkkk.....r.',
    '....rrrkkkkkrrr..k.',
    '...rkkkkkkkkkkkr.k.',
    '..rkkkkkkkkkkkkkrk.',
    '..kkkkkkkkkkkkkkkk.',
    '..kkk.kkkkkkkk.kkk.',
    '..kkk.kkkkkkkk.kk..',
    '..kk..kkkkkkkk..k..',
    '..kk..kkkkkkkk..k..',
    '..k..kkkkkkkkkk.k..',
    '.....kkkkkkkkkk.k..',
    '.....kkkkkkkkkk.k..',
    '....kkkkkkkkkkkkk..',
    '....kkkkkkkkkkkkk..',
    '...kkkkkkkkkkkkk.k.',
    '...kkkkkkkkkkkkk.k.',
    '..kkkkkkkkkkkkkkkk.',
    '..kkkkkkkkkkkkkkkk.',
  ],
  // A great horned beast seen from behind, a canopy on its back.
  beast: [
    '.......rrrrrr.......',
    '......rbbbbbbr......',
    '......kbbbbbbk......',
    '......k......k......',
    '.rr...kkkkkkkk...rr.',
    'rkkr.rkkkkkkkkr.rkkr',
    '...kkkkkkkkkkkkkk...',
    '..rkkkkkkkkkkkkkkr..',
    '..kkkkkkkkkkkkkkkk..',
    '..kkkkkkkkkkkkkkkk..',
    '..kkkkkkkkkkkkkkkk..',
    '...kkkkkkkkkkkkkk...',
    '...kkkkkkk.kkkkkk...',
    '...kkk..kk.kk..kkk..',
    '...kkk..k...k..kkk..',
    '...kkk.........kkk..',
    '...kk...........kk..',
  ],
} as const;

const walkerPal = { k: BODY, r: RIM, b: hex('#b0303e'), g: alpha(hex('#ffe2a0'), 230) };

/** A walker standing on the road at (x, y), with a long shadow toward the viewer. */
function walker(c: Canvas, kind: keyof typeof WALKERS, x: number, y: number) {
  const s = sprite(WALKERS[kind], walkerPal);
  // Shadow: away from the sun, which sits on the vanishing point.
  const len = Math.round(s.h * 1.5);
  const lean = (x - VP.x) / (y - VP.y);
  for (let k = 1; k <= len; k++) {
    const w = Math.max(1, Math.round((s.w - 2) * (1 - (k / len) * 0.5)));
    for (let i = 0; i < w; i++) {
      const px = Math.round(x - w / 2 + i + lean * k);
      const here = c.get(px, y + k);
      if (here[3]) c.set(px, y + k, mix(here, hex('#3a2648'), 0.45));
    }
  }
  standAt(c, s, x, y);
}

/** Lantern posts down both sides of the causeway. Returns the flame positions. */
function lanterns(c: Canvas): [number, number][] {
  const out: [number, number][] = [];
  for (let k = 0; k < 9; k++) {
    const y = Math.round(VP.y + 340 / (k + 1.6));
    if (y < VP.y + 3 || y > H) continue;
    const s = depthAt(y);
    const h = Math.max(2, Math.round(s * 16));
    for (const side of [-1, 1]) {
      const x = Math.round(VP.x + side * (roadHalf(y) + Math.max(1, s * 2)));
      const w = Math.max(1, Math.round(s * 2));
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(x - Math.floor(w / 2) + i, y - j, (side < 0 ? i === w - 1 : i === 0) && j > 0 ? RIM : BODY);
      const lw = Math.max(1, Math.round(s * 3));
      const lh = Math.max(1, Math.round(s * 3));
      for (let j = 0; j < lh; j++) for (let i = 0; i < lw; i++) c.set(x - Math.floor(lw / 2) + i, y - h - lh + j, j === 0 || i === 0 ? hex('#fff2c0') : hex('#ffb44a'));
      out.push([x, y - h - Math.ceil(lh / 2)]);
    }
  }
  return out;
}

/** The causeway: pale stone in perspective, a gold inlay down its middle, low parapets. */
function causeway(c: Canvas) {
  const DECK = cols('#6a4a6e', '#8c6478', '#b88480', '#e2ac8c', '#ffd8a4');
  for (let y = VP.y + 1; y < H; y++) {
    const half = roadHalf(y);
    const d = (y - VP.y) / (H - VP.y);
    const wall = Math.max(1, Math.round(depthAt(y) * 2.4));
    for (let x = Math.round(VP.x - half - wall); x <= Math.round(VP.x + half + wall); x++) {
      const off = Math.abs(x - VP.x) - half;
      let col: Col;
      if (off > 0) col = off <= 1 ? RIM : STONE[2];
      else {
        // Glare from the sun ahead: brightest far away and down the middle.
        const u = (x - VP.x) / half;
        col = bands(DECK, (1 - d) * 0.85 + (1 - Math.abs(u)) * 0.3 - 0.18, x, y, 3);
        if (Math.abs(x - VP.x) < 0.5 + d * 1.6) col = hex('#ffe9a8');
      }
      c.set(x, y, col);
    }
  }
  // Paving joints, closer together toward the Gate.
  for (let k = 0; k < 60; k++) {
    const y = Math.round(VP.y + 700 / (k + 5));
    if (y <= VP.y + 2 || y >= H) continue;
    const half = roadHalf(y);
    for (let x = Math.round(VP.x - half) + 1; x < VP.x + half; x++) if (Math.abs(x - VP.x) > 1) c.set(x, y, mix(c.get(x, y), hex('#4a3460'), 0.3));
  }
}

/** The two horns of stone that cradle the ring. */
function cradle(c: Canvas) {
  const { x, y, R } = GATE;
  for (let yy = y + 16; yy <= HORIZON - 8; yy++)
    for (let xx = x - R - 14; xx <= x + R + 14; xx++) {
      const d = Math.hypot(xx - x, yy - y);
      const a = (Math.atan2(yy - y, xx - x) * 180) / Math.PI;
      const t = 1 - Math.abs(a - 90) / 74;
      if (t <= 0 || d <= R - 1 || d > R + 3 + 10 * Math.sqrt(t)) continue;
      const edge = d > R + 1.6 + 10 * Math.sqrt(t);
      c.set(xx, yy, edge ? RIM : xx < x ? STONE[2] : STONE[1]);
    }
}

/** A stepped plinth on the far shore, in front of the ring's foot. */
function plinth(c: Canvas) {
  const { x, R } = GATE;
  let bottom = HORIZON;
  for (const [half, h] of [
    [R + 26, 4],
    [R + 17, 4],
    [R + 9, 4],
  ]) {
    for (let j = 0; j < h; j++)
      for (let i = -half; i <= half; i++) {
        const y = bottom - h + 1 + j;
        let col = j === 0 ? RIM : j === 1 ? STONE[3] : STONE[1];
        if (Math.abs(i) >= half - 1) col = j === 0 ? GOLD[2] : STONE[0];
        else if (j > 1 && (i + half + h * 3) % 9 === 0) col = STONE[0];
        c.set(x + i, y, col);
      }
    bottom -= h;
  }
}

const RING_LOOK: RingLook = {
  stone: STONE,
  seam: hex('#160e22'),
  outer: (a) => (a < -15 && a > -165 ? GOLD[3] : a < 40 && a > -220 ? GOLD[2] : GOLD[1]),
  inner: [GOLD[4], GOLD[3]],
  glyph: hex('#c8844a'),
};

/** Light across the opening: rings of gold rippling in from the rim, the middle clear. */
function veil(c: Canvas) {
  const { x: gx, y: gy, r } = GATE;
  const tones = [alpha(hex('#fff4d0'), 40), alpha(hex('#ffe2a0'), 70), alpha(hex('#fff6dc'), 110), alpha(hex('#ffffff'), 150)];
  for (let y = gy - r; y <= gy + r; y++)
    for (let x = gx - r; x <= gx + r; x++) {
      const dx = x - gx;
      const dy = y - gy;
      const d = Math.hypot(dx, dy);
      if (d > r + 0.5) continue;
      const shimmer = 0.16 * Math.sin((dx * 0.7 + dy) * 0.3) * smooth((d / r - 0.35) / 0.5);
      const t = Math.pow(clamp(d / r), 3.4) * 1.05 + shimmer - 0.08;
      if (t < 0.14) continue;
      c.blend(x, y, bands(tones, clamp(t), x, y, 2.4));
    }
}

/** Water: a rippled mirror of the sky and the Gate about the far shore. */
function lake(c: Canvas, scene: Canvas) {
  const TINT = hex('#3c2a66');
  for (let y = HORIZON + 1; y < H; y++)
    for (let x = 0; x < W; x++) {
      const k = y - HORIZON;
      const ripple = (k & 1 ? 1 : -1) * (hash(x >> 2, y, 3) > 0.5 ? 1 : 0) * Math.min(3, 1 + (k >> 4));
      let col = mix(scene.get(x + ripple, Math.max(0, 2 * HORIZON - y)), TINT, 0.18 + 0.007 * k);
      if (k % 5 === 2 && hash(x >> 3, y, 4) > 0.45) col = mix(col, TINT, 0.3);
      else if (k % 6 === 4 && hash(x >> 2, y, 5) > 0.7) col = mix(col, hex('#ffe9c0'), 0.35);
      c.set(x, y, col);
    }
}

function procession(c: Canvas) {
  const list: [keyof typeof WALKERS, number, number][] = [
    ['xs', -1, 158],
    ['xs', 2, 160],
    ['xs', -2, 163],
    ['s', 3, 167],
    ['s', -4, 170],
    ['s', 1, 173],
    ['m', -6, 178],
    ['s', 6, 179],
    ['beast', 9, 189],
    ['m', -2, 185],
    ['king', -13, 192],
    ['m', 16, 197],
    ['banner', 2, 199],
    ['giant', -15, 207],
    ['l', 17, 207],
    ['banner', 29, 212],
    ['l', 5, 213],
  ];
  for (const [k, dx, y] of list) walker(c, k, VP.x + dx, y);
}

function mid(sky: Canvas): { mid: Canvas; lights: [number, number][] } {
  const c = layer();
  const gate = layer();
  paintRing(gate, GATE, RING_LOOK);
  cradle(gate);
  plinth(gate);
  // What the lake mirrors: the sky (on the back layer) with the Gate in front.
  const scene = layer().blit(sky, BACK_SHIFT, 0).blit(gate, 0, 0);
  veil(scene);
  lake(c, scene);
  causeway(c);
  const lights = lanterns(c);
  c.blit(gate, 0, 0);
  veil(c);
  procession(c);
  // A flight of birds heading for the Gate.
  for (const [x, y] of [
    [356, 56],
    [362, 52],
    [369, 59],
    [348, 60],
    [377, 54],
  ])
    c.stamp(['k.k', '.k.'], { k: BODY }, x, y);
  // A griffin and its rider, bound for the Gate.
  c.stamp(
    [
      '.....k....................',
      '....kk....................',
      '...kkk....................',
      '..kkkk.......r............',
      '.kkkkk......rkr...........',
      'kkkkkkk.....kkk...........',
      '...kkkkk...rkkk...........',
      '.....kkkkkrkkkkrrrr.......',
      '.......kkkkkkkkkkkkkrr....',
      '.....kkkkkkkkkkkkkkkkkkr..',
      '...kk..kkkkkkkkkkkk..kkkr.',
      '..k....kk..kkkk.kk.....k..',
      '.......k....k...k.........',
    ],
    { k: BODY, r: RIM },
    118,
    64,
  );
  return { mid: c, lights };
}

/* ----------------------------------------------------------------- front */

/** The near shore: reeds and grass in the lower corners, and a tree in blossom, backlit. */
function front(): Canvas {
  const c = layer();
  const n = fbm1D(SEED + 41, W, 12, 3);
  const top = (x: number) => {
    const left = 226 - 34 * smooth((110 - x) / 110);
    const right = 226 - 36 * smooth((x - 410) / 118);
    return Math.round(Math.min(left, right) + (n(x) - 0.5) * 5);
  };
  const DARK = cols('#2a1f40', '#221a36', '#1b152e');
  for (let x = 0; x < W; x++)
    for (let y = top(x); y < H; y++) {
      const d = y - top(x);
      c.set(x, y, d === 0 ? hex('#ffc890') : d === 1 && hash(x, 2, 3) > 0.4 ? hex('#a0607a') : bands(DARK, d / 30, x, y, 2.5));
    }
  // Reeds and grass along the bank, rim-lit.
  const rng = new Rng(SEED + 42);
  for (let x = 0; x < W; x += rng.int(1, 3)) {
    const y = top(x);
    if (y > 218) continue;
    const reed = rng.chance(0.3);
    const h = reed ? rng.int(8, 18) : rng.int(2, 6);
    const lean = rng.range(-0.25, 0.1);
    for (let j = 1; j <= h; j++) c.set(Math.round(x + lean * j), y - j, j === h ? hex('#ffd59a') : DARK[0]);
    if (reed) {
      const hx = Math.round(x + lean * h);
      c.rect(hx, y - h + 1, 1, 3, hex('#4a2e48'));
      c.set(hx + 1, y - h + 2, hex('#ffb880'));
    } else if (rng.chance(0.15)) c.set(x, y - h - 1, rng.pick([hex('#ff9ab0'), hex('#fff0b0'), hex('#ffc0d8')]));
  }
  // The tree: a gnarled trunk leaning in from the right, boughs heavy with blossom.
  const ink = hex('#22152e');
  const tree = new Canvas(W, H);
  const arm = (pts: [number, number, number][]) => {
    for (let i = 0; i + 1 < pts.length; i++) limb(tree, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pts[i][2], pts[i + 1][2], ink);
  };
  arm([[514, 272, 20], [508, 230, 15], [498, 186, 11], [490, 150, 8]]);
  arm([[496, 180, 6], [470, 156, 4], [446, 146, 2.4]]);
  arm([[490, 152, 6], [462, 120, 4], [438, 104, 2.4]]);
  arm([[490, 150, 5], [506, 110, 3.6], [520, 76, 2.4]]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tree.get(x, y)[3] && !tree.get(x - 1, y)[3]) tree.set(x, y, hex('#b0687a'));
  c.blit(tree, 0, 0);
  const puffs: [number, number, number][] = [];
  // Blossom heaped round the boughs: dense at the heart, thinning at the edge.
  for (let i = 0; i < 110; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = Math.pow(rng.float(), 0.7);
    const x = Math.round(488 + Math.cos(a) * r * 60);
    const y = Math.round(84 + Math.sin(a) * r * 58);
    if (y > 146 || (x < 444 && y < 44)) continue;
    puffs.push([x, y, rng.range(6, 11) * (1.1 - r * 0.4)]);
  }
  puffs.push([446, 142, 8], [440, 104, 9], [452, 120, 10], [430, 128, 6]);
  const mass = blobs(puffs, 0.8, 47);
  shadeMass(c, mass, cols('#3a1a40', '#5e2652', '#93406e', '#d06a8e', '#f6a0b2', '#ffd8d0'), [-1, 0.35], 14, 48, 0.2);
  // Petals catching the light all through the canopy.
  for (let y = 0; y < H; y++) for (let x = 380; x < W; x++) if (mass.get(x, y)[3] && hash(x, y, 49) > 0.975) c.set(x, y, hex('#ffc0c8'));
  // Loose blossom drifting off the canopy.
  for (let i = 0; i < 18; i++) c.set(rng.int(380, 460), rng.int(40, 190), rng.chance(0.5) ? hex('#ffc4c0') : hex('#ff9ab0'));
  return c;
}

/* ------------------------------------------------------------------ glow */

function glow(lights: [number, number][]): Canvas {
  const c = layer();
  const { x, y, R } = GATE;
  // The sun's halo round the ring, and its bloom on the water below.
  glowAt(c, x, y + 10, R * 2.8, R * 2.1, hex('#ffb070'), [0, 0, 10, 18, 26, 36, 48], 1.5);
  glowAt(c, x, HORIZON + 6, 150, 30, hex('#ffc890'), [0, 0, 12, 22, 32], 1.2);
  glowAt(c, x, y, GATE.r * 2.2, GATE.r * 2.2, hex('#fff0c0'), [0, 0, 20, 40, 60], 1.2);
  // Rays fanning out from behind the ring.
  const rng = new Rng(SEED + 61);
  const beams = Array.from({ length: 11 }, () => ({ a: rng.range(-176, -4), w: rng.range(2, 5), len: rng.range(150, 230), k: rng.range(0.5, 1) }));
  for (let yy = 0; yy < HORIZON; yy++)
    for (let xx = 0; xx < W; xx++) {
      const dx = xx - x;
      const dy = yy - (y + 8);
      const d = Math.hypot(dx, dy);
      if (d < R) continue;
      const a = (Math.atan2(dy, dx) * 180) / Math.PI;
      let v = 0;
      for (const b of beams) {
        const da = Math.abs(a - b.a);
        if (da > b.w) continue;
        v += b.k * (1 - da / b.w) * clamp(1 - (d - R) / b.len);
      }
      const al = bands([0, 0, 12, 20, 30], clamp(v), xx, yy, 2.5);
      if (al) c.blend(xx, yy, alpha(hex('#ffd59a'), al));
    }
  // Glyphs softly alight, and the lanterns.
  for (const [gx, gy] of glyphSpots(GATE)) glowAt(c, gx, gy, 6, 6, hex('#ff9a40'), [0, 26, 44], 1);
  for (const [lx, ly] of lights) {
    const s = Math.max(3, (ly - HORIZON) * 0.22);
    glowAt(c, lx, ly, s * 2, s * 2, hex('#ffa040'), [0, 22, 44, 70], 1.2);
  }
  // Rim of light on the inner edge of the ring.
  for (let yy = y - R; yy <= y + R; yy++)
    for (let xx = x - R; xx <= x + R; xx++) {
      const d = Math.hypot(xx - x, yy - y);
      if (d < GATE.r - 5 || d > GATE.r + 2) continue;
      const al = d < GATE.r ? (d > GATE.r - 2 ? 70 : bayer(xx, yy) > 0.5 ? 30 : 0) : 40;
      if (al) c.blend(xx, yy, alpha(hex('#fff0c0'), al));
    }
  return c;
}

export default function gate(): Panel {
  const b = back();
  const m = mid(b);
  return { back: b, mid: m.mid, front: front(), glow: glow(m.lights) };
}
