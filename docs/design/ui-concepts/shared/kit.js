// Shared kit for the UI concept mock-ups: assets, the battle scene, icons and sprites.
// Static mock-ups only: nothing here is used by the game.

export const ROOT = new URL('../../../../', import.meta.url).href;
export const ASSETS = ROOT + 'public/assets/';

const images = new Map();
export function loadImage(url) {
  if (!images.has(url)) {
    images.set(
      url,
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('missing ' + url));
        img.src = url;
      }),
    );
  }
  return images.get(url);
}
export const loadJson = async (url) => (await fetch(url)).json();

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return [c, g];
}

/** Puts a canvas (or image) on the page at `scale` screen pixels per pixel. */
export function show(el, scale, x, y, parent, z = 0) {
  el.style.cssText += `;position:absolute;left:${x}px;top:${y}px;width:${el.width * scale}px;height:${el.height * scale}px;image-rendering:pixelated;z-index:${z}`;
  (parent ?? document.getElementById('frame')).appendChild(el);
  return el;
}

// ---------------------------------------------------------------- icons

let atlas = null;
let atlasImg = null;
export async function loadIcons() {
  atlas ??= await loadJson(ASSETS + 'ui/icons.json');
  atlasImg ??= await loadImage(ASSETS + 'ui/icons.png');
}
export const iconRect = (name) => {
  const r = atlas[name];
  if (!r) throw new Error('no icon ' + name);
  return r;
};

/** An icon as a CSS-scaled element (crisp). */
export function icon(name, scale = 3, extra = '') {
  const r = iconRect(name);
  const el = document.createElement('i');
  el.className = 'ico';
  el.style.cssText = `display:inline-block;flex:none;width:${r.w * scale}px;height:${r.h * scale}px;background:url(${ASSETS}ui/icons.png) ${-r.x * scale}px ${-r.y * scale}px / ${atlasImg.width * scale}px ${atlasImg.height * scale}px no-repeat;image-rendering:pixelated;${extra}`;
  return el;
}

/** An icon drawn into a 1x canvas, optionally recoloured (silhouette or duotone). */
export function iconCanvas(name, opts = {}) {
  const r = iconRect(name);
  const pad = opts.pad ?? 0;
  const [c, g] = canvas(r.w + pad * 2, r.h + pad * 2);
  g.drawImage(atlasImg, r.x, r.y, r.w, r.h, pad, pad, r.w, r.h);
  if (opts.duotone) recolour(c, opts.duotone);
  if (opts.outline) outlineCanvas(c, opts.outline);
  return c;
}

/** Maps luminance onto a ramp of colours (dark to light). */
export function recolour(c, ramp) {
  const g = c.getContext('2d');
  const d = g.getImageData(0, 0, c.width, c.height);
  const rgb = ramp.map(hexRgb);
  for (let i = 0; i < d.data.length; i += 4) {
    if (!d.data[i + 3]) continue;
    const l = (0.3 * d.data[i] + 0.55 * d.data[i + 1] + 0.15 * d.data[i + 2]) / 255;
    const k = Math.min(rgb.length - 1, Math.floor(l * rgb.length * 0.999 + 0.0001));
    [d.data[i], d.data[i + 1], d.data[i + 2]] = rgb[k];
  }
  g.putImageData(d, 0, 0);
}

/** Adds a 1px outline around the opaque pixels (needs a transparent margin). */
export function outlineCanvas(c, colour) {
  const g = c.getContext('2d');
  const d = g.getImageData(0, 0, c.width, c.height);
  const [r, gg, b] = hexRgb(colour);
  const a = (x, y) => (x < 0 || y < 0 || x >= c.width || y >= c.height ? 0 : d.data[(y * c.width + x) * 4 + 3]);
  const out = [];
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) out.push((y * c.width + x) * 4);
  for (const i of out) [d.data[i], d.data[i + 1], d.data[i + 2], d.data[i + 3]] = [r, gg, b, 255];
  g.putImageData(d, 0, 0);
}

export function hexRgb(h) {
  const s = h.replace('#', '');
  const n = parseInt(s.length === 3 ? [...s].map((ch) => ch + ch).join('') : s.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// ---------------------------------------------------------------- sprites

/** A unit sprite (32x32) cropped to its opaque box. */
export async function sprite(id, dir) {
  const img = await loadImage(`${ASSETS}units/${id}/${dir}.png`);
  const [c, g] = canvas(img.width, img.height);
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, img.width, img.height).data;
  let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++)
      if (d[(y * img.width + x) * 4 + 3] > 0) {
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      }
  return { img: c, x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** A portrait: the south-facing sprite, cropped to its head and shoulders when `bust` is set. */
export async function portrait(id, scale, opts = {}) {
  const s = await sprite(id, opts.dir ?? 'south');
  const top = s.y0;
  const h = opts.bust ? Math.min(s.h, opts.bust) : s.h;
  const pad = opts.pad ?? 0;
  const [c, g] = canvas(32 + pad * 2, h + pad * 2);
  g.drawImage(s.img, 0, top, 32, h, pad, pad, 32, h);
  if (opts.outline) outlineCanvas(c, opts.outline);
  if (opts.duotone) recolour(c, opts.duotone);
  const el = c;
  el.dataset.scale = scale;
  return el;
}

// ---------------------------------------------------------------- the battle

export const LOOKS = { dusk: { sky: '#ffb48c', land: '#f2d2be' }, night: { sky: '#7c8ad2', land: '#a6b0e0' } };

function tinted(img, colour) {
  const [c, g] = canvas(img.width, img.height);
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = colour;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(img, 0, 0);
  return c;
}

let vfxMeta = null;

/**
 * Draws the battlefield at screen resolution into a canvas of w x h:
 * backdrop layers at 3x (layer row 0 at `top`), units at 6x, effects at 4x.
 * Units: { id, dir, x, y } with x/y = feet in screen pixels.
 * Effects: { id, frame, x, y, alpha } with x/y = the effect's pivot.
 * Returns the canvas and each unit's box (screen pixels) by index.
 */
export async function battle({ w, h, theme = 'forest', top = 0, scroll = 0, look = null, units = [], fx = [], ambient = [], shadeTop = 0 }) {
  const meta = (await loadJson(ASSETS + 'backdrops/backdrops.json'))[theme];
  vfxMeta ??= await loadJson(ASSETS + 'vfx/vfx.json');
  const layers = await Promise.all(meta.layers.map((l) => loadImage(ASSETS + 'backdrops/' + l.file)));
  const [c, g] = canvas(w, h);
  const S = 3;
  const lk = look ? LOOKS[look] : null;
  const drawn = layers.map((img, i) => (lk ? tinted(img, i === 0 ? lk.sky : lk.land) : img));
  const tile = (img, factor, y, srcY = 0, srcH = img.height, dstH = srcH * S) => {
    const tw = img.width * S;
    let off = Math.round(scroll * factor) % tw;
    if (off < 0) off += tw;
    for (let x = -off; x < w; x += tw) g.drawImage(img, 0, srcY, img.width, srcH, x, y, tw, dstH);
  };
  meta.layers.forEach((l, i) => {
    if (l.factor > 1) return;
    if (i === 0 && top > 0) tile(drawn[0], 0, 0, 0, 1, 1, top);
    tile(drawn[i], l.factor, top);
  });
  // Below the art: mirror the ground's last rows down to the bottom edge.
  const ground = drawn[meta.layers.findIndex((l) => l.factor === 1)];
  for (let y = top + 320 * S, k = 0; y < h; y += S, k++) tile(ground, 1, y, 319 - (k % 40), 1, S);

  // Units, back to front, each on a soft pixel shadow.
  const boxes = [];
  const list = await Promise.all(units.map(async (u, i) => ({ u, i, s: await sprite(u.id, u.dir) })));
  list.sort((a, b) => a.u.y - b.u.y);
  const U = 6;
  for (const { u, i, s } of list) {
    const scale = u.scale ?? U;
    const x = Math.round((u.x - (s.x0 + s.w / 2) * scale) / 3) * 3;
    const y = Math.round((u.y - (s.y1 + 1) * scale) / 3) * 3;
    // shadow: a stepped ellipse
    const sw = Math.max(10, Math.round(s.w * 0.45)) * 3;
    g.fillStyle = meta.shadow + '70';
    for (let k = 0; k < 4; k++) {
      const ww = Math.round(sw * Math.sqrt(1 - ((k - 1.5) / 2) ** 2) / 3) * 3;
      g.fillRect(u.x - ww, u.y - 6 + k * 3, ww * 2, 3);
    }
    if (u.flash) {
      // a hit flash: draw the sprite white
      const [fc, fg] = canvas(32, 32);
      fg.drawImage(s.img, 0, 0);
      fg.globalCompositeOperation = 'source-in';
      fg.fillStyle = u.flash;
      fg.fillRect(0, 0, 32, 32);
      g.drawImage(fc, x, y, 32 * scale, 32 * scale);
    } else g.drawImage(s.img, x, y, 32 * scale, 32 * scale);
    boxes[i] = { x: x + s.x0 * scale, y: y + s.y0 * scale, w: s.w * scale, h: s.h * scale, cx: u.x, feet: u.y };
  }

  // Foreground strip (bottom-anchored), then the effects.
  meta.layers.forEach((l, i) => {
    if (l.factor > 1) tile(drawn[i], l.factor, h - 320 * S);
  });
  for (const e of [...ambient, ...fx]) {
    const m = vfxMeta[e.id];
    const img = await loadImage(`${ASSETS}vfx/${e.id}${e.v ? '@' + e.v : ''}.png`);
    const cols = Math.floor(img.width / m.w);
    const f = e.frame % m.n;
    const sc = e.scale ?? 4;
    g.globalAlpha = e.alpha ?? 1;
    g.drawImage(img, (f % cols) * m.w, Math.floor(f / cols) * m.h, m.w, m.h, Math.round(e.x - m.px * sc), Math.round(e.y - m.py * sc), m.w * sc, m.h * sc);
    g.globalAlpha = 1;
  }
  if (shadeTop) {
    // darken the top edge so a HUD reads on it
    const grd = g.createLinearGradient(0, 0, 0, shadeTop);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, shadeTop);
  }
  return { canvas: c, boxes, meta };
}

/**
 * The game's five-a-side formation, fitted to a field: x maps [0,1704] onto
 * [left,right], y keeps the game's distances below the horizon.
 */
export function formation(left, right, horizon, squeeze = 1) {
  const H = [
    [650, 470], [610, 695], [440, 580], [270, 480], [230, 700],
  ];
  const k = ((right - left) / 1704) * squeeze;
  const cx = (left + right) / 2;
  const fit = ([x, y]) => [Math.round(cx + (x - 852) * k), horizon + Math.round((y - 330) * (squeeze < 1 ? 0.92 : 1))];
  return { heroes: H.map(fit), enemies: H.map(([x, y]) => fit([1704 - x, y])) };
}

// ---------------------------------------------------------------- page helpers

/** An absolutely placed element with inline CSS; `html` may hold markup. */
export function el(css, html = '', parent = null, tag = 'div') {
  const e = document.createElement(tag);
  e.style.cssText = 'position:absolute;' + css;
  if (html instanceof Node) e.appendChild(html);
  else e.innerHTML = html;
  (parent ?? document.getElementById('frame')).appendChild(e);
  return e;
}

/** A row of children (flex), absolutely placed. */
export function row(css, children, parent = null) {
  const e = el('display:flex;align-items:center;' + css, '', parent);
  for (const c of children) e.appendChild(typeof c === 'string' ? Object.assign(document.createElement('span'), { innerHTML: c }) : c);
  return e;
}

export const span = (css, html) => Object.assign(document.createElement('span'), { innerHTML: html, style: css });
