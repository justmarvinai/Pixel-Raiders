// Concept B · Echolight: the battle fills the whole screen and the UI is drawn in
// starlight over it: thin luminous lines, dot-matrix numbers, no panels. The squad
// sits on the left as party frames, every menu lives in one dock at the bottom.
import { battle, formation, loadIcons, icon, iconCanvas, sprite, el, canvas, recolour } from '../shared/kit.js';
import { Px } from '../shared/px.js';
import { STATE, RARITY, battleUnits, battleFx, leaves } from '../shared/state.js';

const F = document.getElementById('frame');
await loadIcons();

const C = {
  cyan: '#8ff3ff', cyanD: '#3fb8c8', track: '#173a44', trackD: '#0e242c',
  white: '#f2feff', gold: '#ffd37a', goldD: '#b88a2e', mint: '#7dffb6', mintD: '#2f9e6a',
  coral: '#ff7a86', coralD: '#a33a4a', violet: '#c4a2ff', violetD: '#6a4aa8', ink: '#04070d',
};
const ROLE = { defender: '#86d4ff', attacker: '#ffab7a', support: '#8dffb4' };
const STAR = ['#0c2a33', '#3fb8c8', '#bff8ff', '#ffffff']; // duotone ramp for glyphs

// ------------------------------------------------------------------ battle (full bleed)
const HZ = 480;
const f = formation(220, 1900, HZ);
const { canvas: field, boxes } = await battle({ w: 1920, h: 1080, top: HZ - 510, scroll: 140, look: 'dusk', units: battleUnits(f), fx: battleFx(f), ambient: leaves(1920, 1080) });
field.style.cssText = 'position:absolute;left:0;top:0';
F.appendChild(field);
// the night closes in at the edges so the light reads
el('left:0;top:0;width:1920px;height:230px;z-index:1;background:linear-gradient(rgba(3,6,13,.82),rgba(3,6,13,0))');
el('left:0;top:0;width:460px;height:1080px;z-index:1;background:linear-gradient(90deg,rgba(3,6,13,.78),rgba(3,6,13,.45) 70%,rgba(3,6,13,0))');
el('left:0;top:860px;width:1920px;height:220px;z-index:1;background:linear-gradient(rgba(3,6,13,0),rgba(3,6,13,.88) 60%)');

const lit = 'filter:drop-shadow(0 0 5px rgba(127,243,255,.6))';
const put = (p, x, y, z = 5, glow = true) => {
  const c = p.put(x, y, 2, F, z);
  if (glow) c.style.filter = 'drop-shadow(0 0 5px rgba(127,243,255,.55))';
  return c;
};
function glyph(name, ramp = STAR, scale = 2) {
  const c = iconCanvas(name);
  recolour(c, ramp);
  c.style.cssText = `width:${c.width * scale}px;height:${c.height * scale}px;image-rendering:pixelated;display:block`;
  return c;
}

// overhead light bars
boxes.forEach((b, i) => {
  const foe = i >= 5;
  const hp = foe ? STATE.enemies[i - 5].hp : STATE.squad[i].hp;
  const p = new Px(36, 3);
  p.rect(0, 0, 36, 3, '#04070daa');
  p.rect(0, 1, Math.max(1, Math.round(36 * hp)), 1, foe ? C.coral : C.mint);
  p.rect(0, 0, Math.max(1, Math.round(36 * hp)), 1, foe ? '#ffc0c6' : '#d6ffe8');
  const c = p.put(Math.round(b.cx - 36), b.y - 21, 2, F, 2);
  c.style.filter = `drop-shadow(0 0 4px ${foe ? 'rgba(255,122,134,.7)' : 'rgba(125,255,182,.6)'})`;
});
for (const fl of STATE.floats) {
  const b = boxes[fl.on === 'enemy' ? 5 + fl.i : fl.i];
  const big = fl.kind === 'crit';
  const col = fl.kind === 'heal' ? C.mint : big ? C.gold : C.white;
  el(`left:${b.cx - 150 + (fl.kind === 'hit' ? 70 : 0)}px;top:${b.y - (big ? 96 : 70)}px;width:300px;text-align:center;z-index:3;color:${col};text-shadow:2px 0 0 #04070d,-2px 0 0 #04070d,0 2px 0 #04070d,0 -2px 0 #04070d,2px 2px 0 #04070d,-2px 2px 0 #04070d,2px -2px 0 #04070d,-2px -2px 0 #04070d,0 0 14px ${col}`, `${big ? '<span class="s16" style="vertical-align:14px;margin-right:6px">CRIT</span>' : ''}<span class="${big ? 'd44' : 'd33'}">${fl.text}</span>`);
}

// ------------------------------------------------------------------ commander (top left)
{
  const p = new Px(52, 52);
  const cx = 26, cy = 26;
  p.ring(cx, cy, 24, C.track).ring(cx, cy, 23, C.track);
  const a1 = Math.PI * 2 * STATE.commander.xp;
  p.ring(cx, cy, 24, C.cyan, 0, a1).ring(cx, cy, 23, C.cyan, 0, a1);
  p.ring(cx, cy, 20, C.cyanD + '88');
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    p.set(Math.round(cx + Math.sin(a) * 26), Math.round(cy - Math.cos(a) * 26), k / 12 < STATE.commander.xp ? C.cyan : C.track);
  }
  p.disc(Math.round(cx + Math.sin(a1) * 23.5), Math.round(cy - Math.cos(a1) * 23.5), 2, C.white);
  put(p, 24, 22);
  el(`left:24px;top:${22 + 32}px;width:104px;text-align:center;z-index:6`, `<span class="d33 white glow">${STATE.commander.level}</span>`);
  el(`left:146px;top:44px;z-index:6`, `<div class="s24 white glow">${STATE.commander.name.toUpperCase()}</div><div class="s16 dimc" style="margin-top:12px">COMMANDER · XP ${Math.round(STATE.commander.xp * 100)}%</div>`);
}

// ------------------------------------------------------------------ party frames (left)
for (const [i, h] of STATE.squad.entries()) {
  const x = 24, y = 172 + i * 112;
  const role = ROLE[h.role];
  // portrait in a ring
  const s = await sprite(h.id, 'south');
  const p = new Px(36, 36);
  p.disc(18, 18, 16, '#06101acc');
  p.image(s.img, 0, s.y0, 32, 26, 2, 5);
  for (let yy = 0; yy < 36; yy++) for (let xx = 0; xx < 36; xx++) if ((xx - 18) ** 2 + (yy - 18) ** 2 > 16.5 ** 2) p.erase(xx, yy);
  p.ring(18, 18, 17, role).ring(18, 18, 16, role + '55');
  put(p, x, y, 5, false).style.filter = `drop-shadow(0 0 5px ${role}88)`;
  // name, level, role
  el(`left:${x + 88}px;top:${y + 8}px;z-index:6;white-space:nowrap`, `<span class="s16 white">${h.name.toUpperCase()}</span>&nbsp;&nbsp;<span class="s16 dimc">LV</span><span class="d22 dimc"> ${h.level}</span>`);
  // hp line
  const low = h.hp < 0.35;
  const hp = new Px(100, 4);
  hp.rect(0, 1, 100, 2, C.trackD);
  const n = Math.round(100 * h.hp);
  hp.rect(0, 1, n, 2, low ? C.coral : C.mint).rect(0, 1, n, 1, low ? '#ffc0c6' : '#d6ffe8');
  hp.set(n - 1, 0, low ? C.coral : C.mint).set(n - 1, 3, low ? C.coral : C.mint);
  put(hp, x + 88, y + 40, 5, false).style.filter = `drop-shadow(0 0 4px ${low ? 'rgba(255,122,134,.8)' : 'rgba(125,255,182,.55)'})`;
  el(`left:${x + 88}px;top:${y + 54}px;z-index:6;white-space:nowrap`, `<span class="d22 ${low ? 'coral' : 'mint'}">${h.hpText}</span><span class="s16 dimc">&nbsp;HP</span>${low ? '<span class="s16 coral">&nbsp;&nbsp;LOW</span>' : ''}`);
  // skill: glyph in a ring, the arc fills as it cools down
  const ready = h.skill.left === 0;
  const k = new Px(30, 30);
  k.disc(15, 15, 13, '#06101acc');
  k.ring(15, 15, 13, ready ? C.gold : C.track).ring(15, 15, 14, ready ? C.gold : C.track);
  if (!ready) {
    const a = Math.PI * 2 * (1 - h.skill.left / h.skill.cd);
    k.ring(15, 15, 13, C.cyan, 0, a).ring(15, 15, 14, C.cyan, 0, a);
  }
  const kc = put(k, x + 304, y + 4, 5, false);
  kc.style.filter = ready ? 'drop-shadow(0 0 7px rgba(255,211,122,.85))' : 'drop-shadow(0 0 4px rgba(127,243,255,.4))';
  el(`left:${x + 304 + 14}px;top:${y + 4 + 14}px;z-index:6;${ready ? '' : 'opacity:.45'}`, glyph(h.skill.glyph, ready ? ['#3a2a08', '#b88a2e', '#ffd37a', '#fff4d0'] : STAR));
  el(`left:${x + 284}px;top:${y + 70}px;width:100px;text-align:center;z-index:6`, ready ? `<span class="s16 gold glow-gold">READY</span>` : `<span class="d22 cy">${h.skill.left}</span><span class="s16 dimc"> ${h.skill.left === 1 ? 'TURN' : 'TURNS'}</span>`);
}

// ------------------------------------------------------------------ stage and wave (top centre)
{
  el(`left:560px;top:22px;width:800px;text-align:center;z-index:6`, `<span class="s16 dimc">STAGE ${STATE.stage.number} · ${STATE.stage.light.toUpperCase()}</span>`);
  el(`left:560px;top:48px;width:800px;text-align:center;z-index:6`, `<span class="d44 white glow">${STATE.stage.name.toUpperCase()}</span>`);
  const W = 330, H = 16, X = 960 - W, Y = 128;
  const first = 31, last = 50;
  const nx = (n) => Math.round(6 + ((n - first) / (last - first)) * (W - 12));
  const p = new Px(W, H);
  const cy = 8;
  for (let n = first; n < last; n++) {
    const a = nx(n), b = nx(n + 1);
    const done = n < STATE.wave.n;
    for (let xx = a + 3; xx <= b - 3; xx++) if (done || xx % 2 === 0) p.set(xx, cy, done ? C.cyan : C.track);
  }
  for (let n = first; n <= last; n++) {
    const x = nx(n);
    if (n === 40) {
      p.poly([[x, cy - 5], [x + 5, cy], [x, cy + 5], [x - 5, cy]], C.violetD).poly([[x, cy - 3], [x + 3, cy], [x, cy + 3], [x - 3, cy]], C.violet);
    } else if (n === 50) {
      p.disc(x, cy, 5, C.coralD).disc(x, cy, 3, C.coral).rect(x - 1, cy - 1, 1, 1, C.ink).rect(x + 1, cy - 1, 1, 1, C.ink);
    } else if (n === STATE.wave.n) {
      p.ring(x, cy, 5, C.white).ring(x, cy, 4, C.cyan).disc(x, cy, 2, C.white);
    } else if (n < STATE.wave.n) p.disc(x, cy, 1, C.cyan);
    else p.ring(x, cy, 1, C.track);
  }
  put(p, X, Y);
  el(`left:${X + nx(STATE.wave.n) * 2 - 100}px;top:${Y - 26}px;width:200px;text-align:center;z-index:6`, `<span class="s16 cy">WAVE</span> <span class="d22 white glow">${STATE.wave.n}</span><span class="s16 dimc"> / ${STATE.wave.total}</span>`);
  el(`left:${X + nx(40) * 2 - 60}px;top:${Y + 36}px;width:120px;text-align:center;z-index:6`, `<span class="s16 violet">ELITE</span>`);
  el(`left:${X + nx(50) * 2 - 60}px;top:${Y + 36}px;width:120px;text-align:center;z-index:6`, `<span class="s16 coral">BOSS</span>`);
  el(`left:${X - 70}px;top:${Y + 8}px;width:60px;text-align:right;z-index:6`, `<span class="d22 dimc">${first}</span>`);
}

// ------------------------------------------------------------------ treasury and goal (top right)
{
  const cells = STATE.currencies.map((c) => `<div style="display:flex;align-items:center;gap:9px">${icon(c.icon, 2).outerHTML}<span class="d33 white glow">${c.value}</span></div>`);
  el(`right:84px;top:30px;display:flex;gap:30px;z-index:6`, cells.join(''));
  el(`right:84px;top:76px;width:520px;text-align:left;z-index:6`, `<span class="s16 gold" style="margin-left:40px">${STATE.currencies[0].rate.toUpperCase()}</span>`);
  // settings
  const g = new Px(20, 20);
  g.ring(10, 10, 9, C.cyanD);
  put(g, 1856, 26);
  el('left:1864px;top:34px;z-index:6', glyph('cog', STAR, 2));
  // next goal
  const prog = STATE.goal.progress / STATE.goal.of;
  el(`right:24px;top:118px;width:380px;z-index:6;text-align:right`, `<div class="s16 dimc">NEXT GOAL</div><div style="margin-top:9px"><span class="s16 white">${STATE.goal.label.toUpperCase()}</span></div>`);
  const p = new Px(120, 3);
  p.rect(0, 1, 120, 1, C.track).rect(0, 0, Math.round(120 * prog), 3, C.cyan);
  put(p, 1896 - 240, 172);
  el(`right:24px;top:186px;z-index:6;display:flex;align-items:center;gap:8px`, `<span class="d22 cy">${STATE.goal.progress}/${STATE.goal.of}</span><span class="s16 dimc">&nbsp;REWARD</span>${icon('gem', 2).outerHTML}<span class="d22 white">${STATE.goal.reward.value}</span>`);
}

// ------------------------------------------------------------------ the dock (bottom centre): every menu, one place
{
  const order = ['raiders', 'summon', 'inventory', 'skilltree', '|', 'quests', 'challenges', 'events', '|', 'merchant', 'raids'];
  const IW = 100, SEP = 20;
  const total = order.reduce((s, id) => s + (id === '|' ? SEP : IW), 0);
  let x = 960 - total / 2;
  const Y = 968;
  // the light line the dock stands on
  const line = new Px(Math.round(total / 2) + 40, 3);
  for (let xx = 0; xx < line.w; xx++) {
    const t = 1 - Math.abs(xx / line.w - 0.5) * 2;
    if (t > 0.08) line.set(xx, 1, t > 0.35 ? C.cyanD : C.track);
  }
  put(line, x - 40, Y - 22);
  for (const id of order) {
    if (id === '|') {
      const d = new Px(2, 2);
      d.rect(0, 0, 2, 2, C.cyanD);
      put(d, x + SEP / 2 - 2, Y + 26);
      x += SEP;
      continue;
    }
    const m = STATE.menu.find((q) => q.id === id);
    const ic = glyph(m.icon, m.locked ? ['#0a1418', '#1d3640', '#3c5a64', '#5a7a84'] : STAR, 2);
    el(`left:${x + (IW - 48) / 2}px;top:${Y - 6}px;z-index:6;${m.locked ? '' : lit}`, ic);
    el(`left:${x - 8}px;top:${Y + 52}px;width:${IW + 16}px;text-align:center;z-index:6;white-space:nowrap`, `<span class="s16 ${m.locked ? 'dimc' : 'white'}">${m.label.toUpperCase()}</span>`);
    if (m.locked) el(`left:${x + IW / 2 + 12}px;top:${Y - 12}px;z-index:7;display:flex;align-items:center;gap:4px`, `${glyph('lock', ['#1d3640', '#6fa7b4', '#bff8ff', '#ffffff'], 1).outerHTML}<span class="s16 dimc">LV 50</span>`);
    if (m.badge) {
      const b = new Px(13, 13);
      b.disc(6, 6, 6, C.gold).disc(6, 6, 5, '#ffe7a8');
      const bc = b.put(x + IW / 2 + 12, Y - 16, 2, F, 7);
      bc.style.filter = 'drop-shadow(0 0 6px rgba(255,211,122,.9))';
      el(`left:${x + IW / 2 + 12}px;top:${Y - 16 + 3}px;width:26px;text-align:center;z-index:8`, `<span class="d22" style="color:#2a1a00">${m.badge === 'new' ? '3' : m.badge}</span>`);
    }
    x += IW;
  }
}

// ------------------------------------------------------------------ battle controls (bottom right)
{
  const X = 1640, Y = 978;
  // speed capsule
  const p = new Px(84, 22);
  p.rect(1, 0, 82, 1, C.cyanD).rect(1, 21, 82, 1, C.cyanD).rect(0, 1, 1, 20, C.cyanD).rect(83, 1, 1, 20, C.cyanD);
  const i = STATE.speeds.indexOf(STATE.speed);
  p.rect(2 + i * 27, 2, 26, 18, C.cyan);
  put(p, X - 184, Y);
  STATE.speeds.forEach((s, k) => el(`left:${X - 184 + 4 + k * 54}px;top:${Y + 6}px;width:52px;text-align:center;z-index:6`, `<span class="s24" style="color:${s === STATE.speed ? C.ink : C.cyan}">×${s}</span>`));
  el(`left:${X - 184}px;top:${Y + 54}px;width:168px;text-align:center;z-index:6`, `<span class="s16 dimc">SPEED</span>`);
  // auto switch
  const a = new Px(40, 22);
  a.rect(1, 0, 38, 22, '#1d4a36').disc(29, 11, 8, C.mint);
  a.rect(0, 1, 1, 20, C.mintD).rect(39, 1, 1, 20, C.mintD).rect(1, 0, 38, 1, C.mintD).rect(1, 21, 38, 1, C.mintD);
  put(a, X + 8, Y, 5, false).style.filter = 'drop-shadow(0 0 6px rgba(125,255,182,.6))';
  el(`left:${X - 12}px;top:${Y + 54}px;width:120px;text-align:center;z-index:6;white-space:nowrap`, `<span class="s16 mint">AUTO SKILLS</span>`);
  // pause
  const q = new Px(22, 22);
  q.ring(11, 11, 10, C.cyanD).rect(7, 6, 3, 10, C.cyan).rect(12, 6, 3, 10, C.cyan);
  put(q, X + 112, Y);
  el(`left:${X + 102}px;top:${Y + 54}px;width:64px;text-align:center;z-index:6`, `<span class="s16 dimc">PAUSE</span>`);
  // affinity help
  const h = new Px(22, 22);
  h.ring(11, 11, 10, C.cyanD);
  put(h, X + 196, Y);
  el(`left:${X + 196}px;top:${Y + 6}px;width:44px;text-align:center;z-index:6`, `<span class="s24 cy">?</span>`);
  el(`left:${X + 178}px;top:${Y + 54}px;width:80px;text-align:center;z-index:6`, `<span class="s16 dimc">HELP</span>`);
}

// ------------------------------------------------------------------ loot feed (bottom left)
el(`left:24px;top:900px;z-index:6;display:flex;align-items:center;gap:12px`, `${icon(STATE.loot.icon, 2).outerHTML}<div><div class="s16 dimc">LOOT · JUST NOW</div><div style="margin-top:8px"><span class="s16" style="color:${RARITY.legendary};text-shadow:0 0 8px ${RARITY.legendary}99">${STATE.loot.name.toUpperCase()}</span><span class="s16 dimc"> · LEGENDARY</span></div></div>`);

window.READY = true;
