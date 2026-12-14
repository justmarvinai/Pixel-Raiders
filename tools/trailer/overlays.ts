/**
 * The trailer's words, drawn as transparent 1920×1080 PNGs for edit.ts to lay
 * over the footage: the alpha notice that opens it, a caption per shot, the build
 * mark in the corner and the end card. Set in the game's pixel fonts and Ember
 * colours (docs/ART_DIRECTION.md), by tools/trailer/overlay-page.js.
 */
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './browser.ts';
import { BUILD, CAPTIONS, END_CARD, HEIGHT, NOTICE, ROOT, WIDTH, WORK } from './shots.ts';

export const OVERLAYS = path.join(WORK, 'overlays');

const INK = '#0d0a08';
const GOLD = ['#fff8e6', '#ffeab8', '#ffd98a', '#ffc44d', '#f7a33c', '#ec8530'];
const EMBER = ['#ffcf9a'];
const CREAM = ['#eadfcb'];

/**
 * Text styles: font, screen pixels per font pixel, fill colours from the top row
 * to the bottom one, outline, shadow row, and whether the canvas is cut to its ink
 * (stacked lines) or keeps the font's full height (words side by side).
 */
const STYLES = {
  hero: { font: 'text', scale: 6, spacing: 1, fill: GOLD, outline: INK, shadow: true, tight: true },
  headline: { font: 'text', scale: 4, spacing: 1, fill: GOLD, outline: INK, shadow: true, tight: true },
  tagline: { font: 'text', scale: 3, spacing: 1, fill: GOLD, outline: INK, shadow: true, tight: true },
  build: { font: 'text', scale: 3, spacing: 1, fill: EMBER, outline: INK, shadow: true, tight: true },
  line: { font: 'text', scale: 2, fill: CREAM, outline: INK, shadow: true, tight: true },
  note: { font: 'text', scale: 2, fill: ['#cbbb9e'], outline: INK, shadow: true, tight: true },
  mark: { font: 'text', scale: 1, fill: EMBER, outline: INK, shadow: true },
  markLight: { font: 'text', scale: 1, fill: CREAM, outline: INK, shadow: true },
  badge: { font: 'text', scale: 2, fill: EMBER, outline: INK, shadow: true },
  badgeLight: { font: 'text', scale: 2, fill: CREAM, outline: INK, shadow: true },
  studio: { font: 'ui', scale: 3, spacing: 1, fill: ['#a8987f'], outline: INK },
};
type Style = keyof typeof STYLES;

/** Screen pixels per art pixel of the ember rule. */
const RULE_SCALE = 4;
/** Where captions sit unless a shot says otherwise: low, inside the title-safe area, under the fighters' feet in close-ups. */
const CAPTION_TOP = 850;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const text = (style: Style, words: string) => `<canvas data-style="${style}" data-text="${esc(words)}"></canvas>`;
const rule = (length: number) => `<canvas data-rule="${length}"></canvas>`;
const build = (big: boolean) => `<div class="plate${big ? ' big' : ''}">${text(big ? 'badge' : 'mark', 'ALPHA BUILD')}${text(big ? 'badgeLight' : 'markLight', BUILD)}</div>`;

/** The overlays, by file name: the markup of each layer. */
function layers(): Record<string, string> {
  const out: Record<string, string> = {};
  out.notice = `
    <div class="col middle">
      ${text('hero', NOTICE.title.toUpperCase())}
      ${text('build', BUILD)}
      <div class="gap"></div>${rule(121)}<div class="gap"></div>
      ${NOTICE.lines.map((l) => text('line', l)).join('')}
    </div>`;
  CAPTIONS.forEach((c, i) => {
    const top = c.top ?? CAPTION_TOP;
    out[`caption-${i + 1}`] = `
      <div class="scrim" style="top:${top - 122}px"></div>
      <div class="col" style="top:${top}px">
        ${text('headline', c.title.toUpperCase())}
        ${rule(91)}
        ${text('line', c.sub)}
      </div>`;
  });
  out.watermark = `<div class="corner">${build(false)}</div>`;
  out.endcard = `
    <div class="scrim end"></div>
    <div class="col end">
      ${text('tagline', END_CARD.tagline)}
      <div class="gap"></div>${rule(121)}<div class="gap"></div>
      ${build(true)}
      ${text('note', END_CARD.notice)}
    </div>
    <div class="col" style="top:1018px">${text('studio', END_CARD.studio.toUpperCase())}</div>`;
  return out;
}

const font = (name: string) => {
  const file = path.join(ROOT, 'node_modules', '@fontsource', name, 'files', `${name}-latin-400-normal.woff2`);
  return `url(data:font/woff2;base64,${fs.readFileSync(file).toString('base64')}) format('woff2')`;
};

function page(body: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @font-face { font-family: 'Jersey 25'; src: ${font('jersey-25')}; }
    @font-face { font-family: 'Jersey 10'; src: ${font('jersey-10')}; }
    html, body { margin: 0; width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; background: transparent; }
    canvas { display: block; image-rendering: pixelated; }
    .col { position: absolute; left: 0; right: 0; display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .col.middle { top: 0; bottom: 0; justify-content: center; }
    .gap { height: 6px; }
    canvas[data-style='headline'], canvas[data-style='hero'], canvas[data-style='tagline'] { filter: drop-shadow(0 0 18px rgba(240, 113, 44, 0.45)); }
    .col.end { bottom: 90px; }
    .scrim {
      position: absolute; left: 0; right: 0; height: 420px;
      background: radial-gradient(ellipse 980px 200px at 50% 50%, rgba(13, 10, 8, 0.62), rgba(13, 10, 8, 0) 100%);
    }
    .scrim.end { top: 560px; height: 520px; background: radial-gradient(ellipse 1100px 300px at 50% 55%, rgba(13, 10, 8, 0.72), rgba(13, 10, 8, 0) 100%); }
    .corner { position: absolute; top: 60px; right: 30px; }
    .plate { display: flex; align-items: center; gap: 8px; padding: 2px 12px 2px 9px; background: rgba(13, 10, 8, 0.66); border-left: 6px solid #f0712c; }
    .plate.big { gap: 14px; padding: 4px 18px 4px 14px; margin: 4px 0 6px; }
  </style><script>${fs.readFileSync(path.join(import.meta.dirname, 'overlay-page.js'), 'utf8')}</script></head><body>${body}</body></html>`;
}

/** Draw every overlay into .trailer/overlays/<name>.png. */
export async function renderOverlays(): Promise<string[]> {
  fs.mkdirSync(OVERLAYS, { recursive: true });
  const { browser, page: tab } = await launch();
  const done: string[] = [];
  try {
    for (const [name, body] of Object.entries(layers())) {
      await tab.setContent(page(body), { waitUntil: 'load' });
      await tab.evaluate(([styles, scale]) => (window as unknown as { drawText(s: object, k: number): Promise<void> }).drawText(styles, scale), [STYLES, RULE_SCALE] as const);
      await tab.screenshot({ path: path.join(OVERLAYS, `${name}.png`), omitBackground: true, type: 'png' });
      done.push(name);
    }
  } finally {
    await browser.close();
  }
  return done;
}
