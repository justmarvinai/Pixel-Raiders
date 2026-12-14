// Building blocks for the Shatter family (concept C and its variations): slanted
// blades cut at one angle, the squad card's content as today's game shows it, and
// the floating numbers. Each variation brings its own colours, fonts and layout.
import { sprite, canvas, el, icon } from './kit.js';
import { STATE, LIVE_SQUAD } from './state.js';
import { skillRow, affinityChip, statusRow, cardHp, RARITY_LIVE } from './live.js';

/** Rows per pixel of slant: every edge is cut at the same angle. */
export const SK = 3;

/** A parallelogram w x h (art pixels) whose left and right edges lean right by h/SK. */
export function blade(p, x, y, w, h, c, lean = true) {
  const d = lean ? h / SK : 0;
  return p.poly([[x + d, y], [x + w, y], [x + w - d, y + h], [x, y + h]], c);
}

/** A hard 8-way text outline of `s` px. */
export const outline = (c, s = 3) => `text-shadow:${s}px 0 0 ${c},-${s}px 0 0 ${c},0 ${s}px 0 ${c},0 -${s}px 0 ${c},${s}px ${s}px 0 ${c},-${s}px ${s}px 0 ${c},${s}px -${s}px 0 ${c},-${s}px -${s}px 0 ${c}`;

/** The head-and-shoulders crop of a champion's south-facing sprite (32 x rows). */
export async function bust(id, rows = 22) {
  const s = await sprite(id, 'south');
  const [c, g] = canvas(32, rows);
  g.drawImage(s.img, 0, s.y0, 32, rows, 0, 0, 32, rows);
  return c;
}

/**
 * The squad card's content, placed for a slanted card of 300 x 150 px whose top-left
 * corner is (x, y): the portrait breaks out of the top with the affinity chip on it;
 * name in its rarity colour, level and XP thread; today's HP bar and turn meter;
 * today's skill tiles (basic, skill, passive, turns left while cooling down) and the
 * status icons. `t` carries the variation's classes and colours.
 */
export async function cardContent(F, x, y, h, t) {
  const L = LIVE_SQUAD[h.id];
  const pc = await bust(h.id);
  pc.style.cssText = `position:absolute;left:${x + 36}px;top:${y - 36}px;width:96px;height:66px;image-rendering:pixelated;z-index:6`;
  F.appendChild(pc);
  const chip = affinityChip(h.affinity, `position:absolute;left:${x + 33}px;top:${y - 3}px;z-index:7;${t.chipCss ?? ''}`);
  F.appendChild(chip);
  el(`left:${x + 142}px;top:${y + t.nameTop}px;z-index:7;white-space:nowrap`, `<span class="${t.nameCls}" style="color:${t.rarity?.[h.rarity] ?? RARITY_LIVE[h.rarity]}">${t.upper ? h.name.toUpperCase() : h.name}</span>`);
  el(`left:${x + 142}px;top:${y + t.levelTop}px;z-index:7;white-space:nowrap`, `<span class="${t.labelCls}">${t.upper ? 'LV' : 'Lv'}</span><span class="${t.levelCls}">&nbsp;${h.level}</span>`);
  // XP thread under the level
  el(`left:${x + 142}px;top:${y + t.levelTop + t.xpGap}px;width:96px;height:3px;z-index:7;background:${t.xpBack}`, `<div style="width:${Math.round(96 * (t.xp?.[h.id] ?? 0.4))}px;height:3px;background:${t.xpFill}"></div>`);
  const hp = cardHp(226, h, t.hpTextCss ?? '');
  hp.style.cssText += `;position:absolute;left:${x + 34}px;top:${y + 62}px;z-index:7`;
  F.appendChild(hp);
  const row = skillRow(h, t.cdCss ?? '');
  row.style.cssText += `;position:absolute;left:${x + 20}px;top:${y + 96}px;z-index:7`;
  F.appendChild(row);
  if (L.statuses.length) {
    const st = statusRow(L.statuses);
    st.style.cssText += `;position:absolute;left:${x + 250 - L.statuses.length * 26}px;top:${y + 108}px;z-index:7`;
    F.appendChild(st);
  }
}

/** Floating numbers over the battle: crit, hit and heal, with a hard outline. */
export function floats(boxes, t) {
  for (const fl of STATE.floats) {
    const b = boxes[fl.on === 'enemy' ? 5 + fl.i : fl.i];
    const big = fl.kind === 'crit';
    const col = fl.kind === 'heal' ? t.heal : big ? t.crit : t.hit;
    el(
      `left:${b.cx - 150 + (fl.kind === 'hit' ? 70 : 0)}px;top:${b.y - (big ? 124 : 98)}px;width:300px;text-align:center;z-index:3;color:${col};${outline(t.ink)}`,
      `${big ? `<span class="${t.critCls}" style="vertical-align:${t.critLift ?? 16}px;margin-right:6px;color:${t.critLabel}">${t.critWord ?? 'CRIT!'}</span>` : ''}<span class="${t.numCls}" style="${big ? t.bigCss : ''}">${fl.text}</span>`,
    );
  }
}

export { icon };
