// Concept A · Herald: the Commander's war camp on the march. The UI is cloth:
// pennants hang from a war pole (navigation), the squad stands as a shield wall,
// the wave is a road. Flat heraldic colours, stitched edges, pixel blackletter.
import { battle, formation, loadIcons, icon, iconCanvas, sprite, el as rawEl, canvas } from '../shared/kit.js';
import { Px, bayer } from '../shared/px.js';
import { STATE, battleUnits, battleFx, leaves } from '../shared/state.js';

const F = document.getElementById('frame');
/** Numbers are set in Tiny5: wrap digit runs found in text (not inside tags or attributes). */
const nums = (html) => html.replace(/(^|>)([^<]*)/g, (m, a, txt) => a + txt.replace(/[+]?\d[\d,.K]*(\/\d+)?(\/min)?/g, (d) => `<span class="n">${d}</span>`));
const el = (css, html = '', parent = null) => rawEl(css, typeof html === 'string' ? nums(html) : html, parent);
await loadIcons();

const INK = '#17111b';
const ARG = ['#fbf3df', '#efe4cc', '#cdbd98', '#9c8a66']; // argent cloth: light, base, dark, deep
const T = {
  azure: ['#4677c8', '#2f589f', '#203f78', '#152b54'],
  vert: ['#4aa865', '#318048', '#215a33', '#153d23'],
  gules: ['#d0465a', '#aa2a40', '#781a2e', '#50111f'],
  or: ['#f2c65a', '#d49b2f', '#9b6b1b', '#674610'],
  sable: ['#3d3346', '#2b2333', '#1e1825', '#130f18'],
  purpure: ['#9064c0', '#6c4296', '#4b2c6a', '#311c47'],
};
const GOLD = ['#ffe08a', '#e9b543', '#b07c22', '#6e4a12'];
const WOOD = ['#a07650', '#7c5736', '#5a3c24', '#3b2717'];
const IRON = ['#b9bccb', '#868a9c', '#5a5d6e', '#383a48'];
const WAX = ['#e25a5e', '#b8262f', '#801620'];
const ROLE = { defender: 'azure', attacker: 'gules', support: 'vert' };
const ELEM = { fire: 'gules', light: 'or', storm: 'azure', shadow: 'purpure', frost: 'azure', nature: 'vert' };

const at = (v) => Math.round(v / 3) * 3; // snap to the 3px art grid

// ------------------------------------------------------------------ battle
const HZ = 450;
const f = formation(0, 1920, HZ);
const { canvas: field, boxes } = await battle({ w: 1920, h: 1080, top: HZ - 510, scroll: 140, look: 'dusk', units: battleUnits(f), fx: battleFx(f), ambient: leaves(1920, 1080) });
field.style.cssText = 'position:absolute;left:0;top:0';
F.appendChild(field);
// a little shade under the shield wall and the war pole so the cloth reads
el('left:0;top:0;width:1920px;height:220px;z-index:1;background:linear-gradient(#0c080ecc,#0c080e00)');
el('left:0;top:840px;width:1920px;height:240px;z-index:1;background:linear-gradient(#0c080e00,#0c080ed0 55%)');

// overhead bars: little stitched cloth tabs
function hpTab(t, foe) {
  const w = 22;
  const p = new Px(w + 2, 5);
  p.rect(0, 0, w + 2, 5, INK);
  p.rect(1, 1, w, 3, foe ? '#3a1a1e' : '#1c2a1c');
  const n = Math.max(1, Math.round(w * t));
  p.rect(1, 1, n, 3, foe ? '#e0533e' : '#62c95a');
  p.rect(1, 3, n, 1, foe ? '#9a3026' : '#3c8a3a');
  p.rect(1, 1, n, 1, foe ? '#ff8a6a' : '#9be58a');
  return p;
}
boxes.forEach((b, i) => {
  const foe = i >= 5;
  const hp = foe ? STATE.enemies[i - 5].hp : STATE.squad[i].hp;
  hpTab(hp, foe).put(at(b.cx - 36), at(b.y - 27), 3, F, 2);
});

// floating numbers in the battle
const OUT = (c, s = 3) => `text-shadow:${s}px 0 0 ${c},-${s}px 0 0 ${c},0 ${s}px 0 ${c},0 -${s}px 0 ${c},${s}px ${s}px 0 ${c},-${s}px ${s}px 0 ${c},${s}px -${s}px 0 ${c},-${s}px -${s}px 0 ${c}`;
for (const fl of STATE.floats) {
  const b = boxes[fl.on === 'enemy' ? 5 + fl.i : fl.i];
  const big = fl.kind === 'crit';
  const col = fl.kind === 'heal' ? '#8df07a' : big ? '#ffd45a' : '#fff1d6';
  rawEl(`left:${b.cx - 150 + (fl.kind === 'hit' ? 66 : 0)}px;top:${b.y - (big ? 92 : 66)}px;width:300px;text-align:center;z-index:3;color:${col};font-family:Tiny5;font-size:${big ? 40 : 32}px;line-height:1;${OUT(INK)}`, (big ? '<span style="font-size:24px;vertical-align:6px;margin-right:9px">CRIT</span>' : '') + fl.text);
}

// ------------------------------------------------------------------ war pole
const pole = new Px(640, 14);
pole.rect(0, 4, 640, 6, WOOD[1]);
pole.rect(0, 4, 640, 1, WOOD[0]);
pole.rect(0, 8, 640, 1, WOOD[2]);
pole.rect(0, 9, 640, 1, WOOD[3]);
for (let x = 2; x < 640; x += 13) pole.hline(x, 6, 3 + ((x * 7) % 5), WOOD[2]);
pole.rect(0, 10, 640, 2, '#0000005a');
pole.put(0, 0, 3, F, 4);

/** Rope lashing where a cloth hangs on the pole. */
function lash(xv) {
  const p = new Px(4, 9);
  p.rect(0, 0, 4, 9, ARG[2]);
  for (let y = 0; y < 9; y += 2) p.hline(0, y, 4, ARG[3]);
  p.vline(0, 0, 9, INK).vline(3, 0, 9, INK);
  p.put(xv * 3, 6, 3, F, 7);
}

/** A hanging cloth with a swallowtail: sleeve over the pole, stitched border. */
function cloth(W, H, t, notch, opts = {}) {
  const p = new Px(W, H);
  p.poly([[0, 0], [W, 0], [W, H], [W / 2, H - notch], [0, H]], t[1]).snap();
  // folds: soft vertical bands
  if (opts.folds) for (const fx of opts.folds) p.fill(t[2], (x, y) => y > 7 && x >= fx && x < fx + 2 && bayer(x, y) < 0.5);
  p.side(1, 0, t[2], 2, (x, y) => y > 7);
  p.side(-1, 0, t[0], 1, (x, y) => y > 7);
  // sleeve that wraps the pole
  p.fill(t[2], (x, y) => y < 7);
  p.fill(t[3], (x, y) => y === 7);
  p.fill(t[0], (x, y) => y === 0);
  const s = opts.stitch ?? ARG[2];
  p.edge(3, 3, s, (x, y) => y > 10 && (x + y) % 3 !== 0);
  p.edge(0, 0, INK);
  return p;
}

// ------------------------------------------------------------------ the Commander's standard (left)
{
  const W = 80, H = 92, X = 6;
  const p = cloth(W, H, T.gules, 14, { folds: [19, 59], stitch: GOLD[1] });
  // sigil: a gold ring crossed by a sword
  const cx = 40, cy = 26;
  for (let r = 12; r >= 9; r--) p.ring(cx, cy, r, r === 12 ? GOLD[3] : r === 9 ? GOLD[2] : GOLD[1]);
  p.ring(cx, cy, 11, GOLD[0], -2.2, -0.9);
  p.rect(cx - 1, cy - 16, 3, 28, '#e6eef5');
  p.vline(cx + 1, cy - 16, 28, '#9fb6cf');
  p.vline(cx - 1, cy - 16, 28, '#ffffff');
  p.poly([[cx - 1, cy + 12], [cx + 2, cy + 12], [cx + 0.5, cy + 16]], '#e6eef5');
  p.rect(cx - 7, cy - 8, 15, 3, GOLD[1]).hline(cx - 7, cy - 8, 15, GOLD[0]).hline(cx - 7, cy - 6, 15, GOLD[2]);
  p.rect(cx - 1, cy - 14, 3, 5, WOOD[2]);
  p.disc(cx, cy - 17, 2, GOLD[1]);
  // xp thread
  const xw = 52, xx = (W - xw) / 2, xy = 64;
  p.rect(xx - 1, xy - 1, xw + 2, 5, INK);
  p.rect(xx, xy, xw, 3, T.gules[3]);
  p.rect(xx, xy, Math.round(xw * STATE.commander.xp), 3, GOLD[1]);
  p.hline(xx, xy, Math.round(xw * STATE.commander.xp), GOLD[0]);
  p.put(X * 3, 12, 3, F, 6);
  lash(X + 6);
  lash(X + W - 10);
  el(`left:${X * 3}px;top:${12 + 38 * 3}px;width:${W * 3}px;text-align:center;z-index:8`, `<div class="bl40 cream" style="text-shadow:0 3px 0 ${T.gules[3]}">${STATE.commander.name}</div>`);
  el(`left:${X * 3}px;top:${12 + 53 * 3}px;width:${W * 3}px;text-align:center;z-index:8`, `<span class="t20 gold">Commander · Lv ${STATE.commander.level}</span>`);
  el(`left:${X * 3}px;top:${12 + 68 * 3}px;width:${W * 3}px;text-align:center;z-index:8`, `<span class="t20 dim">XP ${Math.round(STATE.commander.xp * 100)}%</span>`);
}

// ------------------------------------------------------------------ navigation pennants (centre)
const GROUPS = [
  { t: 'azure', ids: ['raiders', 'summon', 'inventory', 'skilltree'] },
  { t: 'vert', ids: ['quests', 'challenges', 'events'] },
  { t: 'or', ids: ['merchant'] },
  { t: 'sable', ids: ['raids'] },
];
const PW = 40, PH = 54, STEP = 43, GAP = 6;
const navW = 9 * STEP - 3 + 3 * GAP;
let px = Math.round(92 + (548 - 92 - navW) / 2);
for (const g of GROUPS) {
  for (const id of g.ids) {
    pennant(px, STATE.menu.find((x) => x.id === id), T[g.t], g.t === 'or');
    px += STEP;
  }
  px += GAP;
}

function pennant(xv, m, t, light) {
  const p = cloth(PW, PH, t, 9, { folds: [12, 27] });
  p.put(xv * 3, 12, 3, F, 6);
  lash(xv + 3);
  lash(xv + PW - 7);
  const ic = icon(m.icon, 2);
  el(`left:${xv * 3 + (PW * 3 - 48) / 2}px;top:${12 + 33}px;z-index:8;filter:drop-shadow(0 3px 0 ${t[3]})${m.locked ? ' grayscale(1) brightness(.55)' : ''}`, ic);
  el(`left:${xv * 3}px;top:${12 + 96}px;width:${PW * 3}px;text-align:center;z-index:8;white-space:nowrap`, `<span class="t20 ${light ? 'ink' : m.locked ? 'dim' : 'cream'}" style="text-shadow:0 2px 0 ${light ? t[0] : t[3]}">${m.label}</span>`);
  if (m.locked) {
    // a padlock seal and the level that opens it
    const lk = new Px(18, 12);
    lk.rect(0, 0, 18, 12, IRON[2]).snap().side(0, 1, IRON[3], 2).side(0, -1, IRON[0], 1).edge(0, 0, INK);
    lk.put(xv * 3 + 33, 12 + 120, 3, F, 9);
    el(`left:${xv * 3 + 33}px;top:${12 + 126}px;width:54px;text-align:center;z-index:10`, `<span class="b16 cream">Lv 50</span>`);
    el(`left:${xv * 3 + 78}px;top:${12 + 30}px;z-index:10`, icon('lock', 2));
  } else if (m.badge) seal(xv + PW - 13, 4, m.badge === 'new' ? '3' : m.badge);
}

/** A red wax seal with a number, pressed onto the cloth. */
function seal(xv, yv, n) {
  const p = new Px(16, 16);
  p.disc(8, 8, 6, WAX[1]);
  for (const [dx, dy] of [[-6, 3], [5, -5], [6, 4], [-4, -6], [1, 7]]) p.disc(8 + dx, 8 + dy, 1, WAX[1]);
  p.snap().side(1, 1, WAX[2], 2).side(-1, -1, WAX[0], 1).edge(0, 0, INK);
  p.ring(8, 8, 4, WAX[2]);
  p.put(xv * 3, yv * 3, 3, F, 9);
  el(`left:${xv * 3}px;top:${yv * 3 + 12}px;width:48px;text-align:center;z-index:10`, `<span class="b24 cream" style="text-shadow:0 3px 0 ${WAX[2]}">${n}</span>`);
}

// ------------------------------------------------------------------ treasury standard and goal (right)
{
  const W = 80, H = 82, X = 554;
  const p = cloth(W, H, T.sable, 10, { folds: [19, 59], stitch: GOLD[2] });
  p.put(X * 3, 12, 3, F, 6);
  lash(X + 6);
  lash(X + W - 10);
  STATE.currencies.forEach((c, i) => {
    const y = 12 + 30 + i * 39 + (i ? 21 : 0);
    el(`left:${X * 3 + 30}px;top:${y}px;width:${W * 3 - 60}px;display:flex;align-items:center;justify-content:space-between;z-index:8`, `${icon(c.icon, 2).outerHTML}<span class="b24 cream" style="text-shadow:0 3px 0 #000">${c.value}</span>`);
  });
  el(`left:${X * 3 + 30}px;top:${12 + 63}px;width:${W * 3 - 60}px;text-align:right;z-index:8`, `<span class="t20 gold">${STATE.currencies[0].rate}</span>`);

  // the Path goal: a parchment scroll tied below the treasury
  const GW = 104, GH = 24, GX = 634 - GW, GY = 92;
  for (const cx of [GX + 30, GX + GW - 12]) {
    const c = new Px(2, 12);
    c.rect(0, 0, 2, 12, ARG[3]);
    c.put(cx * 3, (GY - 12) * 3, 3, F, 5);
  }
  const g = new Px(GW, GH);
  g.rect(0, 0, GW, GH, ARG[1]).snap();
  g.side(0, 1, ARG[2], 2).side(0, -1, ARG[0], 1).edge(0, 0, INK);
  const prog = STATE.goal.progress / STATE.goal.of;
  g.rect(5, 16, 50, 4, INK).rect(6, 17, 48, 2, ARG[3]).rect(6, 17, Math.round(48 * prog), 2, T.vert[1]);
  g.put(GX * 3, GY * 3, 3, F, 6);
  el(`left:${GX * 3 + 15}px;top:${GY * 3 + 10}px;z-index:8;white-space:nowrap`, `<span class="t20 ink" style="opacity:.75">Next</span>&nbsp;<span class="b24 ink">${STATE.goal.label}</span>`);
  el(`left:${GX * 3 + 174}px;top:${GY * 3 + 44}px;z-index:8;white-space:nowrap`, `<span class="t20 ink">${STATE.goal.progress}/${STATE.goal.of}</span>`);
  el(`left:${GX * 3 + 237}px;top:${GY * 3 + 36}px;z-index:8;display:flex;align-items:center;gap:3px`, `${icon('gem', 2).outerHTML}<span class="b24 ink">${STATE.goal.reward.value}</span>`);

  // settings: an iron ring hung from the pole
  const s = new Px(20, 26);
  s.rect(9, 0, 2, 7, IRON[2]);
  s.disc(10, 16, 9, IRON[2]).snap();
  s.side(1, 1, IRON[3], 2).side(-1, -1, IRON[0], 1).edge(0, 0, INK);
  s.disc(10, 16, 6, IRON[1]);
  s.put(530 * 3, 9 * 3, 3, F, 6);
  el(`left:${530 * 3 + 6}px;top:${9 * 3 + 24}px;z-index:8`, icon('cog', 3));
}

// ------------------------------------------------------------------ the shield wall (squad, bottom left)
const CW = 46, CH = 66;
function crestPts(W, H) {
  const pts = [[0, 0], [W, 0], [W, H * 0.42]];
  for (let k = 1; k <= 10; k++) {
    const a = (k / 10) * (Math.PI / 2);
    pts.push([W / 2 + (W / 2) * Math.cos(a), H * 0.42 + H * 0.58 * Math.sin(a)]);
  }
  for (let k = 9; k >= 0; k--) {
    const a = (k / 10) * (Math.PI / 2);
    pts.push([W / 2 - (W / 2) * Math.cos(a), H * 0.42 + H * 0.58 * Math.sin(a)]);
  }
  return pts;
}
for (const [i, h] of STATE.squad.entries()) {
  const xv = 8 + i * 51, yv = 284;
  const t = T[ROLE[h.role]];
  const p = new Px(CW, CH);
  p.poly(crestPts(CW, CH), t[1]).snap();
  p.fill(t[2], (x, y) => y >= 34 && bayer(x, y) < (y - 30) / 36);
  p.edge(1, 2, ARG[1]);
  p.edge(1, 2, ARG[2], (x, y) => x > CW / 2 + 4 || y > CH - 14);
  p.edge(0, 0, INK);
  // chief: a darker band behind the portrait
  p.fill(t[3], (x, y, d) => d > 2 && y < 26);
  p.fill(t[2], (x, y, d) => d > 2 && y === 26);
  p.put(xv * 3, yv * 3, 3, F, 6);
  // portrait: head and shoulders
  const s = await sprite(h.id, 'south');
  const [pc, pg] = canvas(32, 22);
  pg.drawImage(s.img, 0, s.y0, 32, 22, 0, 0, 32, 22);
  pc.style.cssText = `position:absolute;left:${(xv + 7) * 3}px;top:${(yv + 4) * 3}px;width:96px;height:66px;image-rendering:pixelated;z-index:7`;
  F.appendChild(pc);
  // level rondel
  const lv = new Px(13, 13);
  lv.disc(6, 6, 6, GOLD[1]).snap().side(1, 1, GOLD[2], 1).side(-1, -1, GOLD[0], 1).edge(0, 0, INK);
  lv.put((xv - 3) * 3, (yv - 3) * 3, 3, F, 9);
  el(`left:${(xv - 3) * 3}px;top:${(yv - 3) * 3 + 12}px;width:39px;text-align:center;z-index:10`, `<span class="b16 ink">${h.level}</span>`);
  // hp bar
  const hb = new Px(36, 5);
  hb.rect(0, 0, 36, 5, INK).rect(1, 1, 34, 3, '#1c2a1c');
  const n = Math.round(34 * h.hp);
  const low = h.hp < 0.35;
  hb.rect(1, 1, n, 3, low ? '#e0533e' : '#62c95a').rect(1, 1, n, 1, low ? '#ff8a6a' : '#9be58a').rect(1, 3, n, 1, low ? '#9a3026' : '#3c8a3a');
  hb.put((xv + 5) * 3, (yv + 27) * 3, 3, F, 7);
  // name scroll across the shield
  const sw = CW + 12;
  const sc = new Px(sw, 11);
  sc.poly([[0, 2], [5, 2], [5, 0], [sw - 5, 0], [sw - 5, 2], [sw, 2], [sw - 3, 6], [sw, 10], [5, 10], [0, 10], [3, 6]], ARG[1]).snap();
  sc.fill(ARG[3], (x) => x < 5 || x >= sw - 5);
  sc.side(0, 1, ARG[2], 2, (x) => x >= 5 && x < sw - 5).edge(0, 0, INK);
  sc.put((xv - 6) * 3, (yv + 33) * 3, 3, F, 8);
  el(`left:${(xv - 6) * 3}px;top:${(yv + 33) * 3 + 6}px;width:${sw * 3}px;text-align:center;z-index:9;white-space:nowrap`, `<span class="t20 ink">${h.name}</span>`);
  // skill seal in the point of the shield
  const e = T[ELEM[h.element]];
  const ready = h.skill.left === 0;
  const k = new Px(20, 20);
  k.disc(10, 10, 9, ready ? GOLD[1] : IRON[2]).snap().edge(0, 0, INK);
  k.disc(10, 10, 7, e[1]);
  k.ring(10, 10, 7, e[2]);
  if (ready) k.ring(10, 10, 8, GOLD[0], -1.2, 0.6);
  k.put((xv + CW / 2 - 10) * 3, (yv + 45) * 3, 3, F, 8);
  el(`left:${(xv + CW / 2 - 10) * 3 + 6}px;top:${(yv + 45) * 3 + 6}px;z-index:9;${ready ? '' : 'opacity:.4'}`, glyph(h.skill.glyph));
  if (!ready) el(`left:${(xv + CW / 2 - 10) * 3}px;top:${(yv + 45) * 3 + 18}px;width:60px;text-align:center;z-index:10`, `<span class="b24 cream" style="${OUT(INK, 2)}">${h.skill.left}</span>`);
  else el(`left:${(xv + CW / 2 - 22) * 3}px;top:${(yv + 66) * 3 - 3}px;width:${44 * 3}px;text-align:center;z-index:10`, `<span class="b16" style="color:#ffe08a;${OUT(INK, 2)}">READY</span>`);
}
function glyph(name) {
  const c = iconCanvas(name);
  c.style.cssText = 'width:48px;height:48px;image-rendering:pixelated;display:block';
  return c;
}

// ------------------------------------------------------------------ the road (stage and wave, bottom centre)
{
  const X = 276, Y = 292, W = 196;
  // stage title on a parchment scroll
  const sw = W;
  const sc = new Px(sw, 19);
  sc.poly([[0, 3], [9, 3], [9, 0], [sw - 9, 0], [sw - 9, 3], [sw, 3], [sw - 5, 10], [sw, 18], [9, 18], [0, 18], [5, 10]], ARG[1]).snap();
  sc.fill(ARG[3], (x) => x < 9 || x >= sw - 9);
  sc.side(0, 1, ARG[2], 2, (x) => x >= 9 && x < sw - 9).side(0, -1, ARG[0], 1, (x) => x >= 9 && x < sw - 9).edge(0, 0, INK);
  sc.put(X * 3, Y * 3, 3, F, 6);
  el(`left:${X * 3}px;top:${Y * 3 + 9}px;width:${sw * 3}px;text-align:center;z-index:8;white-space:nowrap`, `<span class="t20 ink" style="vertical-align:9px;opacity:.8">Stage ${STATE.stage.number}&nbsp;&nbsp;</span><span class="bl40 ink">Whisperwood</span><span class="b32 ink" style="vertical-align:3px">&nbsp;II</span><span class="t20 ink" style="vertical-align:9px;opacity:.8">&nbsp;&nbsp;${STATE.stage.light}</span>`);

  // the march: waves 31-50 as posts along a road, the standard at the current wave
  const RY = Y + 36;
  const r = new Px(W, 22);
  r.rect(0, 12, W, 5, '#6b5233').snap();
  r.side(0, -1, '#8a6c44', 1).side(0, 1, '#3b2c1a', 1);
  r.dither(0, 12, W, 5, '#7a5f3c', 0.3, (x, y) => r.in(x, y));
  const first = 31, last = 50, step = (W - 16) / (last - first);
  const wx = (n) => Math.round(8 + (n - first) * step);
  r.rect(0, 13, wx(STATE.wave.n), 3, '#c49a52');
  for (let n = first; n <= last; n++) {
    if (n === 40 || n === 50) continue;
    const x = wx(n);
    const done = n < STATE.wave.n;
    r.rect(x - 1, 8, 2, 5, done ? GOLD[2] : '#4a3822');
    r.hline(x - 1, 8, 2, done ? GOLD[0] : '#6b5233');
  }
  const flag = (n, t) => {
    const x = wx(n);
    r.rect(x, 1, 1, 13, WOOD[3]);
    r.poly([[x + 1, 1], [x + 10, 1], [x + 8, 4], [x + 10, 7], [x + 1, 7]], t[1]);
    r.hline(x + 1, 1, 9, t[0]);
  };
  flag(40, T.purpure);
  flag(50, T.sable);
  r.put(X * 3, RY * 3, 3, F, 6);
  // the marching standard on the current wave
  const m = new Px(14, 22);
  const mx = wx(STATE.wave.n);
  m.rect(2, 0, 1, 22, WOOD[3]);
  m.poly([[3, 1], [13, 1], [13, 9], [8, 7], [3, 9]], T.gules[1]).snap().edge(0, 0, INK);
  m.disc(8, 4, 1, GOLD[1]);
  m.put((X + mx - 2) * 3, (RY - 7) * 3, 3, F, 7);
  el(`left:${X * 3}px;top:${(RY + 20) * 3}px;z-index:8;white-space:nowrap`, `<span class="b24 cream" style="text-shadow:0 3px 0 #000">Wave ${STATE.wave.n}</span><span class="t20 dim"> of ${STATE.wave.total}</span>`);
  el(`left:${(X + wx(40) - 30) * 3}px;top:${(RY + 20) * 3 + 3}px;width:${60 * 3}px;text-align:center;z-index:8;white-space:nowrap`, `<span class="t20" style="color:#d2b8ff;text-shadow:0 2px 0 #000">Elite 40</span>`);
  el(`left:${(X + W) * 3 - 180}px;top:${(RY + 20) * 3 + 3}px;width:180px;text-align:right;z-index:8;white-space:nowrap`, `<span class="t20" style="color:#ff9f8f;text-shadow:0 2px 0 #000">Boss 50</span>`);
}

// ------------------------------------------------------------------ battle orders (bottom right)
{
  const W = 152, H = 44, X = 634 - W, Y = 304;
  const b = new Px(W, H);
  b.rect(0, 0, W, H, WOOD[1]).snap();
  for (let y = 3; y < H; y += 10) b.fill(WOOD[2], (x, yy) => yy === y);
  b.side(0, -1, WOOD[0], 1).side(0, 1, WOOD[3], 2).edge(0, 0, INK);
  for (const [x, y] of [[3, 3], [W - 4, 3], [3, H - 4], [W - 4, H - 4]]) b.rect(x - 1, y - 1, 2, 2, IRON[1]);
  b.put(X * 3, Y * 3, 3, F, 6);
  const lab = (x, txt) => el(`left:${x}px;top:${Y * 3 + 12}px;z-index:8`, `<span class="t20 cream" style="text-shadow:0 2px 0 ${WOOD[3]}">${txt}</span>`);
  const tab = (xv, wv, on, t, html) => {
    const q = new Px(wv, 18);
    q.rect(0, 0, wv, 18, on ? t[1] : T.sable[1]).snap();
    q.side(0, 1, on ? t[3] : T.sable[3], 2).side(0, -1, on ? t[0] : T.sable[0], 1).edge(0, 0, INK);
    q.put(xv * 3, (Y + 17) * 3, 3, F, 7);
    el(`left:${xv * 3}px;top:${(Y + 17) * 3 + 12}px;width:${wv * 3}px;display:flex;justify-content:center;align-items:center;gap:6px;z-index:8`, html);
  };
  lab(X * 3 + 21, 'Speed');
  STATE.speeds.forEach((s, i) => tab(X + 7 + i * 27, 25, s === STATE.speed, T.gules, `<span class="b24 ${s === STATE.speed ? 'cream' : 'dim'}">×${s}</span>`));
  lab((X + 92) * 3, 'Skills');
  tab(X + 92, 34, true, T.vert, `<span class="b24 cream">Auto</span>`);
  tab(X + 130, 16, false, T.sable, icon('pause', 2).outerHTML);
}

window.READY = true;
