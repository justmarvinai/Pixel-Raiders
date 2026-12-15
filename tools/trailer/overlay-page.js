/* global window, document */
/**
 * Draws the trailer's text (tools/trailer/overlays.ts) the way the battle scene
 * draws its own (src/render/pixelText.ts): every <canvas data-text> is set in its
 * pixel font at a whole number of screen pixels per font pixel, cut to hard
 * pixels, filled row by row from its style's colours, and outlined in ink one
 * font pixel thick, with a shadow row under it.
 */
(() => {
  const FONTS = {
    // Jersey 25: 25 font pixels per em. Jersey 10: 10.
    text: { css: '"Jersey 25"', px: 25 },
    ui: { css: '"Jersey 10"', px: 10 },
  };

  /** Alpha at which an anti-aliased edge pixel counts as part of the glyph. */
  const SOLID = 110;

  const hexRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  /** Grow `mask` by `r` pixels in all eight directions (a square brush). */
  function dilate(mask, w, h, r) {
    const across = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        for (let d = -r; d <= r; d++) {
          const xx = x + d;
          if (xx >= 0 && xx < w && mask[y * w + xx]) {
            across[y * w + x] = 1;
            break;
          }
        }
      }
    }
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        for (let d = -r; d <= r; d++) {
          const yy = y + d;
          if (yy >= 0 && yy < h && across[yy * w + x]) {
            out[y * w + x] = 1;
            break;
          }
        }
      }
    }
    return out;
  }

  function draw(canvas, styles) {
    const s = styles[canvas.dataset.style];
    const f = FONTS[s.font];
    const k = s.scale;
    const text = canvas.dataset.text;
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const setFont = () => {
      ctx.font = `${f.px * k}px ${f.css}`;
      ctx.letterSpacing = `${(s.spacing ?? 0) * k}px`;
    };
    setFont();
    const m = ctx.measureText(text);
    const asc = Math.ceil(m.fontBoundingBoxAscent);
    const desc = Math.ceil(m.fontBoundingBoxDescent);
    // Room for the outline and the shadow; even sizes keep centred text on whole pixels.
    const pad = 3 * k;
    let w = Math.ceil(m.width) + pad * 2;
    w += w % 2;
    const h = asc + desc + pad * 2;
    ctx.canvas.width = w;
    ctx.canvas.height = h;
    setFont();
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, pad, pad + asc);
    const src = ctx.getImageData(0, 0, w, h).data;
    const glyph = new Uint8Array(w * h);
    let top = h;
    let bottom = 0;
    for (let i = 0; i < w * h; i++) {
      if (src[i * 4 + 3] < SOLID) continue;
      glyph[i] = 1;
      top = Math.min(top, Math.floor(i / w));
      bottom = Math.max(bottom, Math.floor(i / w));
    }
    const edge = s.outline ? dilate(glyph, w, h, k) : new Uint8Array(w * h);
    const fill = s.fill.map(hexRgb);
    const ink = hexRgb(s.outline ?? '#000000');
    const out = ctx.createImageData(w, h);
    const put = (i, rgb, a = 255) => {
      out.data.set(rgb, i * 4);
      out.data[i * 4 + 3] = a;
    };
    // The fill's colours run in bands of whole font pixels, from the glyphs' top row to their bottom one.
    const rows = Math.max(1, Math.round((bottom - top + 1) / k));
    for (let y = 0; y < h; y++) {
      const band = fill[Math.min(fill.length - 1, Math.max(0, Math.floor((Math.floor((y - top) / k) * fill.length) / rows)))];
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (glyph[i]) put(i, band);
        else if (edge[i]) put(i, ink);
        else if (s.shadow && s.outline) {
          for (let d = 1; d <= k; d++) {
            const j = i - d * w;
            if (j >= 0 && (glyph[j] || edge[j])) {
              put(i, ink, 200);
              break;
            }
          }
        }
      }
    }
    // Tight styles keep only the rows that hold ink, so stacked lines can sit close.
    const y0 = s.tight ? Math.max(0, top - k - 1) : 0;
    const y1 = s.tight ? Math.min(h, bottom + 2 * k + 2) : h;
    const rowsKept = y1 - y0 + ((y1 - y0) % 2);
    canvas.width = w;
    canvas.height = rowsKept;
    canvas.getContext('2d').putImageData(out, 0, -y0);
  }

  /**
   * The ember rule under a heading: a gold diamond with a line either side that
   * cools from ember to iron towards its ends. `data-rule` is its length in art
   * pixels; it is shown at `scale`.
   */
  function rule(canvas, scale) {
    const len = Number(canvas.dataset.rule) | 1;
    const c = (len - 1) / 2;
    const ctx = canvas.getContext('2d');
    canvas.width = len;
    canvas.height = 5;
    const line = ['#f0712c', '#c4501c', '#9c3a12', '#6e2a0e', '#4a1c0b'];
    for (let x = 0; x < len; x++) {
      const d = Math.abs(x - c);
      if (d <= 2) continue;
      ctx.fillStyle = line[Math.min(line.length - 1, Math.floor(((d - 3) / (c - 2)) * line.length))];
      ctx.fillRect(x, 2, 1, 1);
    }
    ctx.fillStyle = '#ffc44d';
    for (let y = 0; y < 5; y++) {
      const r = 2 - Math.abs(y - 2);
      ctx.fillRect(c - r, y, r * 2 + 1, 1);
    }
    ctx.fillStyle = '#fff1cf';
    ctx.fillRect(c, 2, 1, 1);
    canvas.style.width = `${len * scale}px`;
    canvas.style.height = `${5 * scale}px`;
  }

  /** Draw every text canvas and rule on the page; resolves once the fonts are in. */
  window.drawText = async (styles, ruleScale) => {
    await Promise.all(Object.values(FONTS).map((f) => document.fonts.load(`${f.px * 3}px ${f.css}`)));
    for (const c of document.querySelectorAll('canvas[data-text]')) draw(c, styles);
    for (const c of document.querySelectorAll('canvas[data-rule]')) rule(c, ruleScale);
  };
})();
