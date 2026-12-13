/**
 * Quiet backdrops for the full-screen menus: a dark sky in dithered bands with one
 * soft glow, drawn once per tone on a 640x360 canvas and shown at 3x, so it sits on
 * the same pixel grid as the rest of the UI. Calm on purpose: the menus carry the
 * information, the backdrop only sets the place.
 */

type Rgb = readonly [number, number, number];

export type BackdropTone = 'camp' | 'armoury' | 'road' | 'market' | 'festival' | 'stars';

const W = 640;
const H = 360;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** top and bottom of the sky, a glow centred at (gx, gy) in screen fractions with radius gr, and how many stars. */
const TONES: Record<BackdropTone, { top: Rgb; bottom: Rgb; glow: Rgb; gx: number; gy: number; gr: number; stars?: number }> = {
  // The camp at night: a warm fire glow rising from below.
  camp: { top: [17, 20, 36], bottom: [7, 8, 14], glow: [74, 34, 18], gx: 0.5, gy: 1.08, gr: 0.72 },
  // The armoury: cold steel light from above.
  armoury: { top: [12, 22, 34], bottom: [6, 8, 13], glow: [22, 52, 72], gx: 0.5, gy: -0.12, gr: 0.78 },
  // The road ahead (Quests, Challenges): first light on the far horizon.
  road: { top: [13, 17, 33], bottom: [6, 8, 13], glow: [30, 60, 62], gx: 0.18, gy: 1.02, gr: 0.8 },
  // The Merchant's stall: lantern light from the side.
  market: { top: [20, 15, 24], bottom: [8, 7, 11], glow: [84, 52, 18], gx: 0.9, gy: 0.52, gr: 0.66 },
  // Events: festival lights over the camp.
  festival: { top: [18, 13, 32], bottom: [7, 6, 14], glow: [64, 28, 76], gx: 0.5, gy: -0.12, gr: 0.82 },
  // The Skill Tree: a clear night sky full of stars, deepest around the constellation.
  stars: { top: [9, 11, 28], bottom: [5, 6, 15], glow: [30, 26, 70], gx: 0.37, gy: 0.55, gr: 0.62, stars: 420 },
};

const cache = new Map<BackdropTone, string>();

/** Stars at fixed places (a tiny LCG): mostly faint single pixels, a few bright ones with a cross. */
function sprinkle(img: ImageData, count: number) {
  let seed = 7;
  const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const put = (x: number, y: number, v: number) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    img.data[i] = Math.max(img.data[i], v * 0.86);
    img.data[i + 1] = Math.max(img.data[i + 1], v * 0.9);
    img.data[i + 2] = Math.max(img.data[i + 2], v);
  };
  for (let n = 0; n < count; n++) {
    const x = Math.floor(next() * W);
    const y = Math.floor(next() * H);
    const r = next();
    const v = r > 0.97 ? 235 : r > 0.85 ? 150 : 80 + Math.floor(next() * 40);
    put(x, y, v);
    if (r > 0.97) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + dx, y + dy, v * 0.45);
  }
}
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function menuBackdrop(tone: BackdropTone): string {
  const hit = cache.get(tone);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const t = TONES[tone];
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      // Sky: eight flat bands, dithered where they meet.
      const band = Math.max(0, Math.min(8, Math.floor((y / H) * 8 + d))) / 8;
      let c = mix(t.top, t.bottom, band);
      // Glow: five steps of a round falloff (screen is 16:9, so stretch x).
      const dx = ((x / W - t.gx) * 16) / 9;
      const dy = y / H - t.gy;
      const g = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / t.gr);
      const step = Math.max(0, Math.min(5, Math.floor(g * g * 5 + d))) / 5;
      if (step > 0) c = mix(c, t.glow, step * 0.85);
      // Vignette: the corners sink into the dark.
      const vx = Math.abs(x / W - 0.5) * 2;
      const vy = Math.abs(y / H - 0.5) * 2;
      const v = Math.max(0, Math.min(3, Math.floor(Math.max(0, vx * vx + vy * vy - 0.55) * 3 + d))) / 3;
      if (v > 0) c = mix(c, [3, 4, 8], v * 0.6);
      const i = (y * W + x) * 4;
      img.data[i] = c[0];
      img.data[i + 1] = c[1];
      img.data[i + 2] = c[2];
      img.data[i + 3] = 255;
    }
  }
  if (t.stars) sprinkle(img, t.stars);
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL();
  cache.set(tone, url);
  return url;
}
