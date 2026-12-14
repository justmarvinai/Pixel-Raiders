// Pieces copied from today's game, for concepts that keep them as they are: the
// overhead bars (affinity pip, HP, shield, turn meter, statuses) from
// src/render/unitView.ts, and the squad card's skill tiles, affinity badge and
// HP bar from src/ui/HeroBar.tsx and src/ui/kit.tsx. Same sizes, same colours.
import { canvas, iconCanvas, icon, hexRgb } from './kit.js';
import { Px } from './px.js';
import { LIVE_SQUAD, LIVE_ENEMIES } from './state.js';

/** src/render/config.ts COLORS and ART.ui */
export const LIVE = {
  ink: '#0b0d1a',
  heroHp: '#5fdc4a',
  enemyHp: '#e9483d',
  bossHp: '#ff8a2a',
  hpBack: '#2a1420',
  tm: '#f2c14e',
  tmBack: '#1b2040',
  shield: '#8fd8ff',
  ui: 3,
};
/** src/data/affinities.ts */
export const AFFINITY = {
  might: { name: 'Might', icon: 'af_might', color: '#e0503c' },
  guile: { name: 'Guile', icon: 'af_guile', color: '#4cc46a' },
  arcana: { name: 'Arcana', icon: 'af_arcana', color: '#4c9cf0' },
  rift: { name: 'Rift', icon: 'af_rift', color: '#a56cf0' },
};
/** src/render/config.ts RARITY_COLORS */
export const RARITY_LIVE = { common: '#c9d0dc', rare: '#6bb8ff', epic: '#c79bff', legendary: '#ffc857', mythical: '#ff4b4b' };

/** src/game/format.ts fmt */
export function fmt(n) {
  const a = Math.abs(n);
  if (a < 10000) return Math.round(n).toLocaleString('en-US');
  for (const [v, s] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) {
    if (a >= v) {
      const x = n / v;
      return `${x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2)}${s}`;
    }
  }
  return String(Math.round(n));
}

const mix = (a, b, t) => {
  const [r1, g1, b1] = hexRgb(a), [r2, g2, b2] = hexRgb(b);
  const h = (v) => Math.round(v).toString(16).padStart(2, '0');
  return `#${h(r1 + (r2 - r1) * t)}${h(g1 + (g2 - g1) * t)}${h(b1 + (b2 - b1) * t)}`;
};

/**
 * The overhead bar of today's battle scene above one unit (box from kit.battle):
 * affinity pip, HP with its light top row and dark bottom row, shield, turn meter,
 * and the status icons above it.
 */
export function overhead(F, box, { affinity, hp, tm = 0, shield = 0, foe = false, rank = 'normal', statuses = [] }, z = 2) {
  const w = rank === 'raid' ? 64 : rank === 'boss' ? 46 : rank === 'midboss' ? 40 : rank === 'elite' ? 34 : 28;
  const p = new Px(w + 8, 7);
  p.rect(0, 0, 7, 7, LIVE.ink).rect(1, 1, 5, 5, AFFINITY[affinity].color).rect(1, 4, 5, 2, mix(AFFINITY[affinity].color, '#000000', 0.22));
  p.rect(6, 0, w + 2, 7, LIVE.ink).rect(7, 1, w, 3, LIVE.hpBack);
  const col = foe ? (rank === 'normal' || rank === 'elite' ? LIVE.enemyHp : LIVE.bossHp) : LIVE.heroHp;
  const hw = hp > 0 ? Math.max(1, Math.ceil(hp * w)) : 0;
  if (hw) p.rect(7, 1, hw, 3, col).rect(7, 1, hw, 1, mix(col, '#ffffff', 0.35)).rect(7, 3, hw, 1, mix(col, '#000000', 0.25));
  if (shield > 0) p.rect(7, 1, Math.max(1, Math.ceil(shield * w)), 2, LIVE.shield);
  p.rect(7, 5, w, 1, LIVE.tmBack);
  const tw = Math.round(tm * w);
  if (tw) p.rect(7, 5, tw, 1, LIVE.tm);
  const left = Math.round(box.cx - (Math.round(w / 2) + 7) * LIVE.ui);
  const top = box.y - 27;
  p.put(left, top, LIVE.ui, F, z);
  // statuses: 12px icons at 2x, centred over the HP part, 6px above the bar
  const step = 26;
  const x0 = box.cx - ((statuses.length - 1) * step) / 2;
  statuses.forEach((id, i) => {
    const c = iconCanvas(id);
    c.style.cssText = `position:absolute;left:${Math.round(x0 + i * step - 12)}px;top:${top - 30}px;width:24px;height:24px;image-rendering:pixelated;z-index:${z}`;
    F.appendChild(c);
  });
}

/** Overhead bars for all ten units of the mock battle. */
export function overheads(F, boxes, squad, enemies, z = 2) {
  boxes.forEach((b, i) => {
    if (i < 5) {
      const h = squad[i], L = LIVE_SQUAD[h.id];
      overhead(F, b, { affinity: h.affinity, hp: L.hp / L.maxHp, tm: L.tm, shield: L.shield ?? 0, statuses: L.statuses.filter((s) => s !== 'st_shield') }, z);
    } else {
      const e = enemies[i - 5], L = LIVE_ENEMIES[i - 5];
      overhead(F, b, { affinity: L.affinity, hp: e.hp, tm: L.tm, foe: true, statuses: L.statuses }, z);
    }
  });
}

/**
 * A skill tile as the squad card shows it: the element plate (octagonal for a
 * passive) with the skill's glyph, at 2x (48 px). While the skill cools down the
 * tile is greyed and shows the turns left. `numCss` styles that number.
 */
export function skillTile(element, { glyph, passive = false, wait = 0 }, numCss = '') {
  const host = document.createElement('span');
  host.style.cssText = 'position:relative;display:inline-block;width:48px;height:48px;line-height:0;flex:none';
  const [c, g] = canvas(24, 24);
  g.drawImage(iconCanvas(`skbg_${element}${passive ? '_passive' : ''}`), 0, 0);
  g.drawImage(iconCanvas(glyph), 4, 4);
  c.style.cssText = `width:48px;height:48px;image-rendering:pixelated;${wait > 0 ? 'filter:grayscale(.85) brightness(.5)' : ''}`;
  host.appendChild(c);
  if (wait > 0) {
    const n = document.createElement('span');
    n.textContent = String(wait);
    n.style.cssText = `position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;text-shadow:3px 3px 0 ${LIVE.ink},-3px 0 0 ${LIVE.ink},0 -3px 0 ${LIVE.ink};${numCss}`;
    host.appendChild(n);
  }
  return host;
}

/** The squad's skill row for one champion (basic, skill, passive). */
export function skillRow(h, numCss = '', gap = 6) {
  const row = document.createElement('span');
  row.style.cssText = `display:flex;gap:${gap}px;line-height:0`;
  for (const k of LIVE_SQUAD[h.id].kit) row.appendChild(skillTile(h.element, k, numCss));
  return row;
}

/** The affinity icon on its ink chip, as on the card portraits (16px icon at 2x). */
export function affinityChip(affinity, extra = '') {
  return icon(AFFINITY[affinity].icon, 2, `background-color:${LIVE.ink};${extra}`);
}

/** Status icons in a row (12px at 2x). */
export function statusRow(ids, gap = 2) {
  const row = document.createElement('span');
  row.style.cssText = `display:flex;gap:${gap}px;line-height:0`;
  for (const id of ids) row.appendChild(icon(id, 2));
  return row;
}

/**
 * The card's HP bar and turn meter: a 3px ink frame, the green fill with its
 * light and dark inner rows, "hp / max" on top, and the gold turn meter under it.
 * Returns an element `width` px wide and 27 px tall.
 */
export function cardHp(width, h, textCss = '') {
  const L = LIVE_SQUAD[h.id];
  const frac = Math.max(0, Math.min(1, L.hp / L.maxHp));
  const box = document.createElement('div');
  box.style.cssText = `position:relative;width:${width}px;height:27px;background:${LIVE.ink}`;
  const inner = width - 6;
  box.innerHTML =
    `<div style="position:absolute;left:3px;top:3px;width:${Math.round(inner * frac)}px;height:15px;background:linear-gradient(#7af05c,#3fae36);box-shadow:inset 0 3px 0 rgba(255,255,255,.28),inset 0 -3px 0 rgba(0,0,0,.22)"></div>` +
    `<div style="position:absolute;left:3px;top:21px;width:${Math.round(inner * L.tm)}px;height:3px;background:${LIVE.tm}"></div>` +
    `<div style="position:absolute;left:0;top:0;width:${width}px;height:21px;display:flex;align-items:center;justify-content:center;color:#fff;white-space:nowrap;text-shadow:2px 2px 0 ${LIVE.ink},-2px 0 0 ${LIVE.ink},0 -2px 0 ${LIVE.ink};${textCss}">${fmt(L.hp)} / ${fmt(L.maxHp)}</div>`;
  return box;
}
