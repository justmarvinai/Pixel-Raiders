// Concept D · Hearth: the squad marches through the land above; below it lies the
// Raiders' camp, and every menu is a place in it. Click the tent for your Raiders,
// the gate to summon, the board for quests. Wooden signs, warm firelight.
import { battle, formation, loadIcons, icon, iconCanvas, loadImage, loadJson, el as rawEl, ASSETS } from '../shared/kit.js';
import { Px, bayer } from '../shared/px.js';
import { STATE, battleUnits, battleFx, leaves } from '../shared/state.js';

const F = document.getElementById('frame');
const nums = (html) => html.replace(/(^|>)([^<]*)/g, (m, a, txt) => a + txt.replace(/[+]?\d[\d,.K]*(\/\d+)?(\/min)?/g, (d) => `<span class="n">${d}</span>`));
const el = (css, html = '', parent = null) => rawEl(css, typeof html === 'string' ? nums(html) : html, parent);
await loadIcons();

const INK = '#1a120c';
const WOOD = ['#b08454', '#8a6238', '#664626', '#452e18']; // light, base, dark, deep
const LEATHER = ['#8a5a3a', '#6a4028', '#4a2a1a'];
const PAPER = ['#fff6dc', '#f0e2bc', '#d4c08e', '#a8925e'];
const IRON = ['#c0c4d0', '#8a8e9e', '#5e6272', '#3a3c48'];
const GOLD = ['#ffe28a', '#eeb848', '#b07c22'];
const ROPE = '#c8b48a';
const FIELD_H = 744;

// ------------------------------------------------------------------ battle: the top of the screen
const HZ = 294;
const f = formation(0, 1920, HZ);
const { canvas: field, boxes } = await battle({ w: 1920, h: FIELD_H, top: HZ - 510, scroll: 140, look: 'dusk', units: battleUnits(f), fx: battleFx(f), ambient: leaves(1920, FIELD_H) });
field.style.cssText = 'position:absolute;left:0;top:0';
F.appendChild(field);
rawEl('left:0;top:0;width:1920px;height:170px;z-index:1;background:linear-gradient(rgba(12,8,6,.7),rgba(12,8,6,0))');

/** A wooden plank with a 1px ink edge, a lit top and grain. */
function plank(w, h, o = {}) {
  const p = new Px(w, h);
  p.rect(0, 0, w, h, WOOD[1]).snap();
  for (let y = 3; y < h - 1; y += 5) p.fill(WOOD[2], (x, yy) => yy === y && (x * 7 + y * 3) % 23 > 3);
  p.side(0, -1, WOOD[0], 1).side(0, 1, WOOD[3], 2).edge(0, 0, INK);
  if (o.nails !== false) for (const [x, y] of [[2, 2], [w - 3, 2], [2, h - 4], [w - 3, h - 4]]) p.set(x, y, IRON[1]).set(x, y + 1, IRON[3]);
  return p;
}
const put = (p, x, y, z = 5) => p.put(x, y, 3, F, z);
function rope(x, y0, y1) {
  const p = new Px(1, Math.round((y1 - y0) / 3));
  for (let y = 0; y < p.h; y++) p.set(0, y, y % 2 ? ROPE : '#9a845a');
  put(p, x, y0, 4);
}

// overhead bars for the foes, little wooden name plates under the squad's feet
boxes.forEach((b, i) => {
  if (i < 5) return;
  const hp = STATE.enemies[i - 5].hp;
  const p = new Px(24, 5);
  p.rect(0, 0, 24, 5, INK).rect(1, 1, 22, 3, '#3a1a14');
  p.rect(1, 1, Math.max(1, Math.round(22 * hp)), 3, '#e05a3a').rect(1, 1, Math.max(1, Math.round(22 * hp)), 1, '#ff9a6a');
  put(p, Math.round((b.cx - 36) / 3) * 3, b.y - 24, 2);
});
const OUT = (c, s = 3) => `text-shadow:${s}px 0 0 ${c},-${s}px 0 0 ${c},0 ${s}px 0 ${c},0 -${s}px 0 ${c},${s}px ${s}px 0 ${c},-${s}px ${s}px 0 ${c},${s}px -${s}px 0 ${c},-${s}px -${s}px 0 ${c}`;
for (const fl of STATE.floats) {
  const b = boxes[fl.on === 'enemy' ? 5 + fl.i : fl.i];
  const big = fl.kind === 'crit';
  const col = fl.kind === 'heal' ? '#9df07a' : big ? '#ffd45a' : '#fff1d6';
  rawEl(`left:${b.cx - 150 + (fl.kind === 'hit' ? 70 : 0)}px;top:${b.y - (big ? 92 : 64)}px;width:300px;text-align:center;z-index:3;color:${col};font-family:Tiny5;font-size:${big ? 40 : 32}px;line-height:1;${OUT(INK)}`, (big ? '<span style="font-size:24px;vertical-align:6px;margin-right:9px">CRIT</span>' : '') + fl.text);
}
for (const [i, h] of STATE.squad.entries()) {
  const b = boxes[i];
  const W = 54, H = 15;
  const x = Math.round((b.cx - (W * 3) / 2) / 3) * 3, y = b.feet + 6;
  const p = plank(W, H, { nails: false });
  const ready = h.skill.left === 0;
  // skill button sits on the plate's left end
  p.disc(7, 7, 6, INK).disc(7, 7, 5, ready ? GOLD[1] : IRON[3]).disc(7, 7, 4, ready ? '#5a2a10' : '#2a2c36');
  const hp = h.hp, low = hp < 0.35;
  p.rect(15, 9, 36, 4, INK).rect(16, 10, 34, 2, '#2a1a10').rect(16, 10, Math.round(34 * hp), 2, low ? '#e05a3a' : '#7ad35a');
  put(p, x, y, 3);
  const g = iconCanvas(h.skill.glyph);
  g.style.cssText = `position:absolute;left:${x + 9}px;top:${y + 9}px;width:24px;height:24px;image-rendering:pixelated;z-index:4;${ready ? '' : 'opacity:.4'}`;
  F.appendChild(g);
  if (ready) {
    const r = new Px(16, 16);
    r.ring(8, 8, 7, GOLD[0]).ring(8, 8, 7, '#fff2b0', -0.9, 0.6);
    const c = put(r, x - 3, y - 3, 4);
    c.style.filter = 'drop-shadow(0 0 6px rgba(255,210,100,.85))';
  } else rawEl(`left:${x + 3}px;top:${y + 11}px;width:36px;text-align:center;z-index:5;color:#f6ead0;${OUT(INK, 2)}`, `<span class="n16">${h.skill.left}</span>`);
  el(`left:${x + 48}px;top:${y + 5}px;z-index:4;white-space:nowrap`, `<span class="t20 cream" style="text-shadow:0 2px 0 ${WOOD[3]}">${h.name}</span>`);
}

// ------------------------------------------------------------------ commander (top left)
{
  const m = new Px(30, 30);
  m.disc(15, 15, 14, WOOD[1]).snap();
  m.side(1, 1, WOOD[3], 2).side(-1, -1, WOOD[0], 1).edge(0, 0, INK).edge(1, 1, IRON[2]);
  const a1 = Math.PI * 2 * STATE.commander.xp;
  m.ring(15, 15, 12, '#3a2614').ring(15, 15, 12, GOLD[1], 0, a1);
  put(m, 21, 15, 6);
  rawEl(`left:21px;top:${15 + 30}px;width:90px;text-align:center;z-index:7;color:#ffe9b0;${OUT(INK, 2)}`, `<span class="n32">${STATE.commander.level}</span>`);
  const p = plank(80, 24);
  put(p, 105, 24, 5);
  el(`left:129px;top:37px;z-index:6;white-space:nowrap`, `<span class="b24 cream" style="text-shadow:0 3px 0 ${WOOD[3]}">${STATE.commander.name}</span>`);
  el(`left:129px;top:67px;z-index:6;white-space:nowrap`, `<span class="t20 gold">Commander · XP 64%</span>`);
}

// ------------------------------------------------------------------ the signpost: stage and wave (top centre)
{
  const W = 170, H = 44, X = 960 - (W * 3) / 2, Y = 18;
  rope(X + 30, 0, Y + 3);
  rope(X + W * 3 - 33, 0, Y + 3);
  const p = plank(W, H);
  // the trail of waves 31-50, as stones on a path; flags mark the elite and the boss
  const first = 31, last = 50, TY = 28;
  const sx = (n) => 14 + Math.round(((n - first) / (last - first)) * (W - 30));
  p.rect(10, TY, W - 20, 3, WOOD[3]);
  for (let n = first; n <= last; n++) {
    const x = sx(n);
    if (n === 40) {
      p.rect(x, TY - 9, 1, 11, INK).poly([[x + 1, TY - 9], [x + 7, TY - 9], [x + 6, TY - 7], [x + 7, TY - 5], [x + 1, TY - 5]], '#8a5ac8');
    } else if (n === 50) {
      p.rect(x, TY - 11, 1, 13, INK).poly([[x + 1, TY - 11], [x + 8, TY - 11], [x + 7, TY - 8], [x + 8, TY - 5], [x + 1, TY - 5]], '#c8402e');
    } else if (n === STATE.wave.n) {
      p.disc(x, TY + 1, 3, INK).disc(x, TY + 1, 2, GOLD[0]);
    } else p.rect(x - 1, TY, 3, 3, n < STATE.wave.n ? GOLD[1] : '#5a4028');
  }
  put(p, X, Y, 5);
  el(`left:${X}px;top:${Y + 12}px;width:${W * 3}px;text-align:center;z-index:6;white-space:nowrap`, `<span class="t20 dim" style="vertical-align:4px">Stage 12&nbsp;&nbsp;</span><span class="b32 cream" style="text-shadow:0 3px 0 ${WOOD[3]}">${STATE.stage.name}</span><span class="t20 dim" style="vertical-align:4px">&nbsp;&nbsp;Dusk</span>`);
  el(`left:${X + 30}px;top:${Y + 54}px;z-index:6;white-space:nowrap`, `<span class="b24 cream" style="text-shadow:0 2px 0 ${WOOD[3]}">Wave 37</span><span class="t20 dim"> of 100</span>`);
  el(`left:${X + sx(40) * 3 - 100}px;top:${Y + 98}px;width:200px;text-align:center;z-index:6;white-space:nowrap`, `<span class="t20" style="color:#d9c0ff;text-shadow:0 2px 0 ${WOOD[3]}">Elite 40</span>`);
  el(`left:${X + W * 3 - 230}px;top:${Y + 98}px;width:200px;text-align:right;z-index:6;white-space:nowrap`, `<span class="t20" style="color:#ffb09a;text-shadow:0 2px 0 ${WOOD[3]}">Boss 50</span>`);
}

// ------------------------------------------------------------------ purse and goal (top right)
{
  const W = 196, H = 18, X = 1920 - W * 3 - 66, Y = 24;
  const p = new Px(W, H);
  p.rect(0, 0, W, H, LEATHER[1]).snap();
  p.side(0, -1, LEATHER[0], 1).side(0, 1, LEATHER[2], 2).edge(0, 0, INK);
  p.edge(2, 2, '#c8a070', (x, y) => (x + y) % 3 !== 0);
  put(p, X, Y, 5);
  const cells = STATE.currencies.map((c) => `<div style="display:flex;align-items:center;gap:8px">${icon(c.icon, 2).outerHTML}<span class="b24 cream" style="text-shadow:0 3px 0 ${LEATHER[2]}">${c.value}</span></div>`);
  el(`left:${X + 21}px;top:${Y + 11}px;width:${W * 3 - 42}px;display:flex;justify-content:space-between;z-index:6`, cells.join(''));
  // settings: an iron ring
  const s = new Px(20, 20);
  s.disc(10, 10, 9, IRON[2]).snap().side(1, 1, IRON[3], 2).side(-1, -1, IRON[0], 1).edge(0, 0, INK);
  put(s, 1920 - 63, 21, 5);
  el(`left:${1920 - 63 + 6}px;top:${21 + 6}px;z-index:6`, icon('cog', 2));
  // the Path goal: a parchment note pinned under the purse
  const GW = 120, GH = 24, GX = 1920 - GW * 3 - 24, GY = 96;
  const g = new Px(GW, GH);
  g.poly([[0, 1], [GW, 0], [GW - 1, GH], [1, GH - 1]], PAPER[1]).snap();
  g.side(0, 1, PAPER[2], 2).edge(0, 0, PAPER[3]);
  g.disc(GW / 2, 3, 2, '#c8402e').set(GW / 2 - 1, 2, '#ff8a6a');
  const prog = STATE.goal.progress / STATE.goal.of;
  g.rect(6, 17, 64, 4, PAPER[3]).rect(7, 18, 62, 2, '#e6d6a8').rect(7, 18, Math.round(62 * prog), 2, '#4a9a3a');
  put(g, GX, GY, 5);
  el(`left:${GX + 18}px;top:${GY + 15}px;z-index:6;white-space:nowrap`, `<span class="t20 ink" style="opacity:.7">Next goal</span>&nbsp;&nbsp;<span class="b24 ink">${STATE.goal.label}</span>`);
  el(`left:${GX + 222}px;top:${GY + 48}px;z-index:6;white-space:nowrap;display:flex;align-items:center;gap:6px`, `<span class="t20 ink">${STATE.goal.progress}/${STATE.goal.of}</span>${icon('gem', 2).outerHTML}<span class="b24 ink">${STATE.goal.reward.value}</span>`);
  el(`left:${X + 21}px;top:${Y + 60}px;z-index:6;white-space:nowrap`, `<span class="t20 gold" style="text-shadow:0 2px 0 #000">${STATE.currencies[0].rate}</span>`);
}

// ------------------------------------------------------------------ battle orders: a board resting on the log, bottom centre
{
  const W = 116, H = 26, X = 960 - (W * 3) / 2, Y = FIELD_H - H * 3 - 6;
  const p = plank(W, H);
  const TY = 11;
  const tab = (x, w, on, col) => {
    p.rect(x, TY, w, 12, INK).rect(x + 1, TY + 1, w - 2, 10, on ? col : WOOD[3]).rect(x + 1, TY + 1, w - 2, 1, on ? '#ffffff55' : WOOD[2]);
  };
  STATE.speeds.forEach((s, i) => tab(4 + i * 19, 18, s === STATE.speed, '#c8402e'));
  tab(64, 26, true, '#4a9a3a');
  tab(95, 16, false);
  put(p, X, Y, 6);
  STATE.speeds.forEach((s, i) => el(`left:${X + (4 + i * 19) * 3}px;top:${Y + TY * 3 + 6}px;width:54px;text-align:center;z-index:7`, `<span class="b24 cream">×${s}</span>`));
  el(`left:${X + 64 * 3}px;top:${Y + TY * 3 + 6}px;width:78px;text-align:center;z-index:7`, `<span class="b24 cream">Auto</span>`);
  el(`left:${X + 95 * 3 + 8}px;top:${Y + TY * 3 + 2}px;z-index:7`, icon('pause', 2));
  const lab = (x0, x1, t) => el(`left:${X + x0 * 3}px;top:${Y + 9}px;width:${(x1 - x0) * 3}px;text-align:center;z-index:7;white-space:nowrap`, `<span class="t20 dim" style="text-shadow:0 2px 0 ${WOOD[3]}">${t}</span>`);
  lab(4, 61, 'Speed');
  lab(64, 90, 'Skills');
  lab(93, 113, 'Pause');
}

// ------------------------------------------------------------------ a log rail between the road and the camp
{
  const p = new Px(640, 6);
  p.rect(0, 0, 640, 6, '#6a4428').snap();
  for (let x = 0; x < 640; x++) {
    if ((x * 13) % 29 < 9) p.set(x, 2, '#553620');
    if ((x * 7) % 31 < 5) p.set(x, 3, '#7a5232');
  }
  p.side(0, -1, '#9a6a40', 1).side(0, 1, '#3e2814', 1).edge(0, 0, INK);
  for (const jx of [150, 330, 490]) p.rect(jx, 1, 1, 4, INK).rect(jx + 1, 1, 1, 4, '#a87a4a');
  put(p, 0, FIELD_H - 9, 6);
}

// ------------------------------------------------------------------ the camp: every menu is a place
{
  const art = await loadJson('art/camp.json');
  const img = await loadImage(new URL('art/camp.png', location.href).href);
  img.style.cssText = `position:absolute;left:0;top:${FIELD_H}px;width:1920px;height:${art.h * 3}px;image-rendering:pixelated;z-index:2`;
  F.appendChild(img);
  // a few fireflies over the camp
  const ff = document.createElement('canvas');
  ff.width = 1920; ff.height = 336;
  const g = ff.getContext('2d');
  g.imageSmoothingEnabled = false;
  const fimg = await loadImage(ASSETS + 'vfx/ambient/fireflies.png');
  [[260, 120, 5], [820, 90, 17], [1500, 110, 29], [1780, 140, 11]].forEach(([x, y, fr]) => {
    const cols = fimg.width / 96;
    g.globalAlpha = 0.8;
    g.drawImage(fimg, (fr % cols) * 96, Math.floor(fr / cols) * 64, 96, 64, x - 144, y - 96, 288, 192);
  });
  ff.style.cssText = `position:absolute;left:0;top:${FIELD_H}px;width:1920px;height:336px;z-index:3;image-rendering:pixelated`;
  F.appendChild(ff);

  const labelY = FIELD_H + (art.ground + 3) * 3;
  for (const m of STATE.menu) {
    const st = art.stations[m.id];
    if (!st) continue;
    const W = 52, H = 12;
    const x = Math.min(1920 - 12 - W * 3, Math.max(12, Math.round(st.cx - W / 2) * 3));
    const p = plank(W, H, { nails: false });
    put(p, x, labelY, 6);
    el(`left:${x}px;top:${labelY + 9}px;width:${W * 3}px;text-align:center;z-index:7;white-space:nowrap`, m.locked ? `${icon('lock', 1).outerHTML}<span class="t20 dim" style="text-shadow:0 2px 0 ${WOOD[3]}">&nbsp;${m.label}</span>` : `<span class="t20 cream" style="text-shadow:0 2px 0 ${WOOD[3]}">${m.label}</span>`);
    if (m.locked) {
      // a locked place carries an iron tag saying when it opens
      const t = new Px(30, 11);
      t.rect(0, 0, 30, 11, IRON[3]).snap().side(0, -1, IRON[2], 1).side(0, 1, '#24252e', 1).edge(0, 0, INK);
      t.set(2, 2, IRON[1]).set(27, 2, IRON[1]);
      const tx = Math.min(1920 - 12 - 90, (st.cx - 15) * 3), ty = FIELD_H + (st.top - 13) * 3;
      put(t, tx, ty, 8);
      el(`left:${tx}px;top:${ty + 7}px;width:90px;text-align:center;z-index:9;white-space:nowrap`, `<span class="t20" style="color:#ffb09a">Lv 50</span>`);
    }
    if (m.badge) {
      // a speech bubble over the station
      const b = new Px(15, 14);
      b.rect(1, 0, 13, 10, PAPER[0]).rect(0, 1, 15, 8, PAPER[0]).poly([[4, 10], [8, 10], [4, 13]], PAPER[0]).snap();
      b.side(0, 1, PAPER[2], 1).edge(0, 0, INK);
      const bx = (st.cx + 8) * 3, by = FIELD_H + (st.top - 12) * 3;
      put(b, bx, by, 8);
      rawEl(`left:${bx + 1}px;top:${by - 1}px;width:45px;text-align:center;z-index:9;color:#c8402e;line-height:24px`, `<span class="n32">${m.badge === 'new' ? '3' : m.badge}</span>`);
    }
  }
}

window.READY = true;
