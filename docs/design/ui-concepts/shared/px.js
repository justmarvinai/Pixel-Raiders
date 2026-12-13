// A small pixel painter for the mock-ups' chrome: hard pixels, no anti-aliasing.
// Shapes are filled, then their edges are found from a mask snapshot so borders,
// bevels and stitches follow any outline (banners, shields, shards).

import { hexRgb, loadImage } from './kit.js';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

function rgba(c) {
  if (Array.isArray(c)) return c;
  const s = c.replace('#', '');
  const [r, g, b] = hexRgb(s.slice(0, 6));
  const a = s.length === 8 ? parseInt(s.slice(6, 8), 16) : 255;
  return [r, g, b, a];
}

export class Px {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.d = new Uint8ClampedArray(w * h * 4);
    this.mask = null;
    this.dist = null;
  }
  inside(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }
  set(x, y, c) {
    x |= 0;
    y |= 0;
    if (!this.inside(x, y)) return this;
    const [r, g, b, a] = rgba(c);
    const i = (y * this.w + x) * 4;
    if (a === 255 || this.d[i + 3] === 0) {
      this.d[i] = r; this.d[i + 1] = g; this.d[i + 2] = b; this.d[i + 3] = a;
    } else {
      const t = a / 255;
      this.d[i] = this.d[i] * (1 - t) + r * t;
      this.d[i + 1] = this.d[i + 1] * (1 - t) + g * t;
      this.d[i + 2] = this.d[i + 2] * (1 - t) + b * t;
      this.d[i + 3] = Math.max(this.d[i + 3], a);
    }
    return this;
  }
  get(x, y) {
    if (!this.inside(x, y)) return [0, 0, 0, 0];
    const i = (y * this.w + x) * 4;
    return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]];
  }
  alpha(x, y) {
    return this.inside(x, y) ? this.d[(y * this.w + x) * 4 + 3] : 0;
  }
  erase(x, y) {
    if (this.inside(x, y)) this.d[(y * this.w + x) * 4 + 3] = 0;
  }
  rect(x, y, w, h, c) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c);
    return this;
  }
  hline(x, y, w, c) {
    return this.rect(x, y, w, 1, c);
  }
  vline(x, y, h, c) {
    return this.rect(x, y, 1, h, c);
  }
  line(x0, y0, x1, y1, c) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return this;
  }
  /** Fills a polygon (pixel centres inside, even-odd). */
  poly(pts, c) {
    const ys = pts.map((p) => p[1]);
    const y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(this.h - 1, Math.ceil(Math.max(...ys)));
    for (let y = y0; y <= y1; y++) {
      const yc = y + 0.5;
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) this.set(x, y, c);
    }
    return this;
  }
  disc(cx, cy, r, c) {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.8) this.set(cx + x, cy + y, c);
    return this;
  }
  ellipse(cx, cy, rx, ry, c) {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx + 0.6 * rx) + (y * y) / (ry * ry + 0.6 * ry) <= 1) this.set(cx + x, cy + y, c);
    return this;
  }
  /** A 1px ring, optionally only between two angles (radians, 0 = up, clockwise). */
  ring(cx, cy, r, c, a0 = 0, a1 = Math.PI * 2) {
    const seen = new Set();
    const n = Math.ceil(r * 8);
    for (let k = 0; k <= n; k++) {
      const a = a0 + ((a1 - a0) * k) / n;
      const x = Math.round(cx + Math.sin(a) * r), y = Math.round(cy - Math.cos(a) * r);
      const key = x + ',' + y;
      if (!seen.has(key)) { seen.add(key); this.set(x, y, c); }
    }
    return this;
  }
  /** Fills with a Bayer dither between transparent and c (t = coverage), where `where` allows. */
  dither(x, y, w, h, c, t, where = null) {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) if (bayer(i, j) < t && (!where || where(i, j))) this.set(i, j, c);
    return this;
  }
  /** Snapshot of the current shape (alpha > 0), with each pixel's 4-way distance to the outside. */
  snap() {
    const { w, h } = this;
    this.mask = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) this.mask[i] = this.d[i * 4 + 3] > 0 ? 1 : 0;
    const dist = new Int16Array(w * h).fill(-1);
    const q = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!this.mask[y * w + x]) continue;
        const out = (i, j) => i < 0 || j < 0 || i >= w || j >= h || !this.mask[j * w + i];
        if (out(x - 1, y) || out(x + 1, y) || out(x, y - 1) || out(x, y + 1)) {
          dist[y * w + x] = 0;
          q.push(y * w + x);
        }
      }
    for (let k = 0; k < q.length; k++) {
      const p = q[k], x = p % w, y = (p / w) | 0;
      for (const [i, j] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (i < 0 || j < 0 || i >= w || j >= h) continue;
        const n = j * w + i;
        if (this.mask[n] && dist[n] < 0) { dist[n] = dist[p] + 1; q.push(n); }
      }
    }
    this.dist = dist;
    return this;
  }
  in(x, y) {
    return this.inside(x, y) && this.mask[y * this.w + x] === 1;
  }
  /** Colours mask pixels whose distance to the outside is in [d0, d1] (and pass `where`). */
  edge(d0, d1, c, where = null) {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const d = this.dist[y * this.w + x];
        if (d >= d0 && d <= d1 && (!where || where(x, y, d))) this.set(x, y, c);
      }
    return this;
  }
  /** Colours mask pixels within k steps of the outside in direction (dx, dy): bevels. */
  side(dx, dy, c, k = 1, where = null) {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (!this.in(x, y)) continue;
        let hit = false;
        for (let j = 1; j <= k && !hit; j++) if (!this.in(x + dx * j, y + dy * j)) hit = true;
        if (hit && (!where || where(x, y))) this.set(x, y, c);
      }
    return this;
  }
  /** Fills every mask pixel that passes `where` (texture, stripes, dither). */
  fill(c, where = null) {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) if (this.in(x, y) && (!where || where(x, y, this.dist[y * this.w + x]))) this.set(x, y, c);
    return this;
  }
  /** A 1px outline outside the current opaque pixels. */
  outline(c) {
    const pts = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (!this.alpha(x, y) && (this.alpha(x - 1, y) || this.alpha(x + 1, y) || this.alpha(x, y - 1) || this.alpha(x, y + 1))) pts.push([x, y]);
    for (const [x, y] of pts) this.set(x, y, c);
    return this;
  }
  /** A hard drop shadow of the current opaque pixels. */
  shadow(dx, dy, c) {
    const src = new Uint8ClampedArray(this.d);
    const sh = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const sx = x - dx, sy = y - dy;
        if (this.inside(sx, sy) && src[(sy * this.w + sx) * 4 + 3] > 0 && src[(y * this.w + x) * 4 + 3] === 0) sh.push([x, y]);
      }
    for (const [x, y] of sh) this.set(x, y, c);
    return this;
  }
  /** Copies an image region (pixel for pixel) onto this canvas. */
  image(img, sx, sy, sw, sh, dx, dy, opts = {}) {
    const c = document.createElement('canvas');
    c.width = sw; c.height = sh;
    const g = c.getContext('2d');
    g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const d = g.getImageData(0, 0, sw, sh).data;
    for (let y = 0; y < sh; y++)
      for (let x = 0; x < sw; x++) {
        const i = (y * sw + x) * 4;
        if (d[i + 3] < 8) continue;
        const col = opts.tint ? [...rgba(opts.tint).slice(0, 3), d[i + 3]] : [d[i], d[i + 1], d[i + 2], d[i + 3]];
        this.set(opts.flip ? dx + sw - 1 - x : dx + x, dy + y, col);
      }
    return this;
  }
  /** Paints another painter onto this one. */
  stamp(p, x, y) {
    for (let j = 0; j < p.h; j++)
      for (let i = 0; i < p.w; i++) {
        const k = (j * p.w + i) * 4;
        if (p.d[k + 3]) this.set(x + i, y + j, [p.d[k], p.d[k + 1], p.d[k + 2], p.d[k + 3]]);
      }
    return this;
  }
  canvas() {
    const c = document.createElement('canvas');
    c.width = this.w; c.height = this.h;
    c.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0);
    return c;
  }
  /** Puts it on the page at `scale` screen pixels per pixel, top-left at (x, y) screen pixels. */
  put(x, y, scale = 3, parent = null, z = 0, cls = '') {
    const c = this.canvas();
    c.className = cls;
    c.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${this.w * scale}px;height:${this.h * scale}px;image-rendering:pixelated;z-index:${z}`;
    (parent ?? document.getElementById('frame')).appendChild(c);
    return c;
  }
}

export { loadImage };
