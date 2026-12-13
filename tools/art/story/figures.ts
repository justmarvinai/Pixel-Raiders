/**
 * Silhouette figures for the story panels: drawn part by part (limbs, polygons,
 * ovals) in one dark tone, then rim-lit from the side the light comes from.
 * Coordinates are local: dx to the right of the feet, dy up from the ground.
 */
import { type Canvas, type Col, hex, limb, mix, poly } from './kit.ts';

export class Fig {
  constructor(
    readonly c: Canvas,
    readonly x: number,
    readonly base: number,
    /** +1 facing right, -1 facing left (mirrors every dx). */
    readonly face = 1,
  ) {}

  at(dx: number, dy: number): [number, number] {
    return [this.x + dx * this.face, this.base - dy];
  }

  limb(a: [number, number], b: [number, number], w0: number, w1: number, col: Col) {
    const [x0, y0] = this.at(...a);
    const [x1, y1] = this.at(...b);
    limb(this.c, x0, y0, x1, y1, w0, w1, col);
    return this;
  }

  poly(pts: [number, number][], col: Col) {
    poly(
      this.c,
      pts.map((p) => this.at(...p)),
      col,
    );
    return this;
  }

  oval(dx: number, dy: number, rx: number, ry: number, col: Col) {
    const [x, y] = this.at(dx, dy);
    this.c.ellipse(x, y, rx, ry, col);
    return this;
  }

  dot(dx: number, dy: number, col: Col) {
    this.c.set(...this.at(dx, dy), col);
    return this;
  }

  line(a: [number, number], b: [number, number], col: Col) {
    this.c.line(...this.at(...a), ...this.at(...b), col);
    return this;
  }
}

/** Figure tones, nearest the viewer first: the light pass reads depth from them. */
export const NEAR = hex('#130b1d');
export const BODY = hex('#1d1430');
export const FAR = hex('#291c40');
const DEPTH = [NEAR, BODY, FAR];

export interface Rim {
  /** Edges square to the light, edges facing it, edges barely turned to it, edges turned away. */
  hot: Col;
  warm: Col;
  dim: Col;
  cool: Col;
}

/**
 * Light silhouettes drawn in the depth tones. Each edge pixel takes the
 * outward direction of its open (or farther) neighbours and is lit by how
 * squarely that faces `light`; where a nearer part overlaps a farther one the
 * rim is softer. Pixels in other colours (cloth, crystals) are left alone.
 */
export function lightFigures(c: Canvas, light: [number, number], rim: Rim) {
  const src = c.clone();
  const OPEN = 9;
  const depth = (x: number, y: number) => {
    const p = src.get(x, y);
    if (!p[3]) return OPEN;
    return DEPTH.findIndex((d) => d[0] === p[0] && d[1] === p[1] && d[2] === p[2]);
  };
  const ln = Math.hypot(...light);
  const [lx, ly] = [light[0] / ln, light[1] / ln];
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) {
      const k = depth(x, y);
      if (k < 0 || k === OPEN) continue;
      let nx = 0;
      let ny = 0;
      let open = 0;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const d = depth(x + i, y + j);
          if ((!i && !j) || d < 0 || d <= k) continue;
          const w = d === OPEN ? 1 : 0.6;
          nx += i * w;
          ny += j * w;
          if (d === OPEN) open++;
        }
      const n = Math.hypot(nx, ny);
      if (!n) continue;
      const facing = (nx * lx + ny * ly) / n;
      let col: Col | null = null;
      if (facing > 0.9) col = rim.hot;
      else if (facing > 0.45) col = rim.warm;
      else if (facing > 0) col = rim.dim;
      else if (facing < -0.55) col = rim.cool;
      if (col && !open) col = mix(DEPTH[k], col, 0.45);
      if (col) c.set(x, y, col);
    }
}

export interface Flag {
  /** Length from the pole to the tips of the tails, and height at the pole. */
  len: number;
  h: number;
  /** +1 streams to the right of the pole, -1 to the left. */
  dir: number;
  /** Ripple: amplitude at the fly end, wavelength, phase; how far the fly end sags. */
  amp: number;
  wave: number;
  phase: number;
  droop: number;
  /** Cloth dark -> lit (4), gold dark -> light (3), the rift-light in the crest. */
  cloth: Col[];
  gold: Col[];
  tear: Col[];
}

/**
 * The war banner, as on the title screen: red cloth in folds, dotted gold
 * lines along both edges, the Gate's broken ring as its crest with a thread
 * of rift-light through it, and a swallow tail. (x, y) is the top of the hoist.
 */
export function paintFlag(c: Canvas, x: number, y: number, f: Flag) {
  const off = (u: number) => f.amp * Math.pow(u / f.len, 0.8) * Math.sin((u / f.wave) * Math.PI * 2 + f.phase) + f.droop * (u / f.len) ** 2;
  const tall = (u: number) => f.h * (1 - 0.14 * (u / f.len));
  const crest = { u: Math.round(f.len * 0.38), v: f.h / 2 - 0.5, r: f.h * 0.27 };
  const notch = f.len * 0.17;
  for (let i = 0; i <= f.len; i++) {
    const hh = tall(i);
    const top = y + off(i) + (f.h - hh) / 2;
    // Folds turning toward the light glow through; the others fall into shade.
    const s = (off(i + 1.5) - off(i - 1.5)) * f.dir;
    const fold = s > 0.9 ? 3 : s > 0.1 ? 2 : s > -0.7 ? 1 : 0;
    for (let j = 0; j < Math.round(hh); j++) {
      const v = (j / hh) * f.h;
      if (i > f.len - notch * (1 - Math.abs(v - f.h / 2) / (f.h / 2))) continue;
      let col = f.cloth[fold];
      if (j === 0 || j === Math.round(hh) - 1) col = f.cloth[Math.max(0, fold - 1)];
      else if ((j === 2 || j === Math.round(hh) - 3) && i % 2 === 0 && i > 1) col = f.gold[fold >= 2 ? 2 : 1];
      const du = i - crest.u;
      const dv = v - crest.v;
      const d = Math.hypot(du, dv);
      const a = (Math.atan2(dv, du * f.dir) * 180) / Math.PI;
      if (d > crest.r - 1.2 && d < crest.r + 0.7 && !(a > -75 && a < -25)) col = f.gold[fold >= 2 ? 2 : 1];
      if (du === 0 && Math.abs(dv) < crest.r * 0.62) col = Math.abs(dv) < 1.5 ? f.tear[1] : f.tear[0];
      if (i <= 1) col = f.cloth[0];
      c.set(x + f.dir * i, top + j, col);
    }
  }
}
