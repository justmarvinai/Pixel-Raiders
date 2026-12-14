import { Sprite, Texture } from 'pixi.js';
import { COLORS } from './config';

/**
 * Crisp pixel text for the battle scene. The pixel fonts are drawn straight at
 * their final size, always a whole number of device pixels per font pixel, so
 * every glyph edge lands on a pixel boundary. The outline is the same text
 * stamped in eight directions at a fixed thickness, whatever the text size, so
 * big numbers do not turn into dark plates.
 */
export type FontId = 'ui' | 'title';

const FONTS: Record<FontId, { css: string; px: number; asc: number; height: number }> = {
  // Jersey 10: 10 font pixels per em.
  ui: { css: '"Jersey 10"', px: 10, asc: 8, height: 10 },
  // Jacquard 24: 24 font pixels per em.
  title: { css: '"Jacquard 24"', px: 24, asc: 19, height: 25 },
};

export interface TextStyle {
  font?: FontId;
  fill?: number;
  outline?: number;
  /** Extra dark pixel row under the glyphs. */
  shadow?: boolean;
}

/** Outline thickness in logical pixels. */
const OUTLINE_PX = 2;

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const cache = new Map<string, Texture>();
const CACHE_LIMIT = 400;
const DIRS = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

let measurer: CanvasRenderingContext2D | null = null;

export async function loadFonts() {
  await Promise.all(Object.values(FONTS).map((f) => document.fonts.load(`${f.px * 3}px ${f.css}`)));
}

function render(text: string, style: Required<TextStyle>, unit: number, edge: number): HTMLCanvasElement {
  const f = FONTS[style.font];
  const font = `${f.px * unit}px ${f.css}`;
  measurer ??= document.createElement('canvas').getContext('2d')!;
  measurer.font = font;
  const textW = Math.ceil(measurer.measureText(text).width / unit) * unit;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(unit, textW + edge * 2);
  canvas.height = f.height * unit + edge * 2 + (style.shadow ? unit : 0);
  const ctx = canvas.getContext('2d')!;
  ctx.font = font;
  ctx.textBaseline = 'alphabetic';
  const x = edge;
  const y = f.asc * unit + edge;
  ctx.fillStyle = hex(style.outline);
  for (const [dx, dy] of DIRS) ctx.fillText(text, x + dx * edge, y + dy * edge);
  if (style.shadow) for (const dx of [-1, 0, 1]) ctx.fillText(text, x + dx * edge, y + edge + unit);
  ctx.fillStyle = hex(style.fill);
  ctx.fillText(text, x, y);
  return canvas;
}

/**
 * Texture for a piece of text at `unit` device pixels per font pixel, with an
 * outline `edge` device pixels thick.
 * Cached when `keep` is set (labels that repeat); otherwise the caller owns it
 * and should destroy it when done.
 */
export function textTexture(text: string, style: TextStyle, unit: number, edge: number, keep = false): Texture {
  const full: Required<TextStyle> = { font: style.font ?? 'ui', fill: style.fill ?? 0xffffff, outline: style.outline ?? COLORS.ink, shadow: style.shadow ?? false };
  if (!keep) return Texture.from(render(text, full, unit, edge));
  const key = `${full.font}|${unit}|${edge}|${hex(full.fill)}|${hex(full.outline)}|${full.shadow ? 1 : 0}|${text}`;
  let t = cache.get(key);
  if (!t) {
    if (cache.size >= CACHE_LIMIT) {
      const first = cache.keys().next().value as string;
      cache.get(first)?.destroy(true);
      cache.delete(first);
    }
    t = Texture.from(render(text, full, unit, edge));
    cache.set(key, t);
  }
  return t;
}

/**
 * A sprite of pixel text, anchored at its centre.
 * `size` is logical pixels per font pixel; `k` is device pixels per logical pixel.
 * The sprite's scale is set so the texture maps 1:1 to the screen.
 */
export function textSprite(text: string, style: TextStyle, size: number, k: number, keep = false): Sprite {
  const unit = Math.max(1, Math.round(size * k));
  const edge = Math.max(1, Math.round(OUTLINE_PX * k));
  const s = new Sprite(textTexture(text, style, unit, edge, keep));
  s.anchor.set(0.5);
  s.scale.set(1 / k);
  return s;
}
