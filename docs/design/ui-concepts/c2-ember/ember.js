// Concept C2 · Shatter Ember: the blades are forged iron with a glowing ember edge,
// words are set in a friendly pixel serif-less face, numbers stay huge. The menu
// moves to the left edge, where today's game has it; the stage hangs top centre.
// The squad cards, overhead bars and skill tiles are today's.
import { battle, formation, loadIcons, icon, el } from '../shared/kit.js';
import { Px, bayer } from '../shared/px.js';
import { STATE, battleUnits, battleFx, leaves } from '../shared/state.js';
import { overheads } from '../shared/live.js';
import { blade, cardContent, floats } from '../shared/shards.js';

const F = document.getElementById('frame');
await loadIcons();

const I0 = '#110e0c', I1 = '#1d1814', I2 = '#2a221c', I3 = '#3d3229', I4 = '#5a4a3b';
const ASH = '#eadfcb', ASH2 = '#a8987f';
const EMBER = '#f0712c', EMBER2 = '#9c3a12', EMBERL = '#ffb067';
const GOLD = '#ffc44d';
const put = (p, x, y, z = 5) => p.put(x, y, 3, F, z);

/** Forged iron: a hammered face, a lit top edge, a dark lower edge, and an ember line along the bottom. */
function iron(p, x, y, w, h, o = {}) {
  blade(p, x, y, w, h, I1);
  const d = h / 3;
  // hammered: a sparse second tone
  for (let yy = y + 1; yy < y + h - 1; yy++)
    for (let xx = Math.floor(x + d * (1 - (yy - y) / h)) + 1; xx < x + w - d * ((yy - y) / h) - 1; xx++) if (bayer(xx * 3 + yy, yy * 5 + xx) < 0.16) p.set(xx, yy, I2);
  blade(p, x + d, y, w - d, 1, o.top ?? I3, false);
  if (o.ember !== false) {
    blade(p, x, y + h - 2, w - d + 2, 1, o.emberColor ?? EMBER2, false);
    blade(p, x, y + h - 1, w - d + 1, 1, o.emberColor2 ?? EMBER, false);
  }
  return p;
}
const glow = (c, a = 0.55) => (c.style.filter = `drop-shadow(0 0 5px rgba(240,113,44,${a}))`);

// ------------------------------------------------------------------ battle: fighters right of the menu
const HZ = 470;
const f = formation(300, 1920, HZ);
const { canvas: field, boxes } = await battle({ w: 1920, h: 1080, top: HZ - 510, scroll: 140, look: 'dusk', units: battleUnits(f), fx: battleFx(f), ambient: leaves(1920, 1080) });
field.style.cssText = 'position:absolute;left:0;top:0';
F.appendChild(field);
el('left:0;top:840px;width:1920px;height:240px;z-index:1;background:linear-gradient(rgba(14,10,8,0),rgba(14,10,8,.82) 62%)');
el('left:0;top:0;width:420px;height:1080px;z-index:1;background:linear-gradient(270deg,rgba(14,10,8,0),rgba(14,10,8,.6))');
overheads(F, boxes, STATE.squad, STATE.enemies);
floats(boxes, { ink: I0, heal: '#9df07a', crit: GOLD, hit: ASH, critCls: 'pb24', critLift: 14, critLabel: EMBERL, critWord: 'Crit!', numCls: 'j50', bigCss: 'font-size:75px;line-height:75px' });

// ------------------------------------------------------------------ commander (top left, above the menu)
{
  const p = new Px(112, 26);
  iron(p, -20, 0, 130, 24);
  put(p, 0, 0);
  // level: an ember hex nut
  const n = new Px(22, 22);
  n.poly([[6, 0], [16, 0], [22, 11], [16, 22], [6, 22], [0, 11]], I0).poly([[7, 1], [15, 1], [20, 11], [15, 21], [7, 21], [2, 11]], EMBER2).poly([[7, 1], [15, 1], [20, 11], [2, 11]], EMBER);
  put(n, 18, 3, 6);
  el(`left:18px;top:${3 + 20}px;width:66px;text-align:center;z-index:7`, `<span class="j25 ash" style="text-shadow:0 3px 0 ${EMBER2}">${STATE.commander.level}</span>`);
  el('left:96px;top:14px;z-index:6;white-space:nowrap', `<span class="pb24 ash">${STATE.commander.name}</span><span class="p20 dim">&nbsp;&nbsp;Commander</span>`);
  const xp = new Px(70, 3);
  xp.rect(0, 0, 70, 3, I3).rect(0, 0, Math.round(70 * STATE.commander.xp), 3, GOLD);
  put(xp, 96, 48, 6);
  el('left:312px;top:42px;z-index:6', `<span class="p20 dim">64%</span>`);
}

// ------------------------------------------------------------------ the stage: a forged banner, top centre
{
  const W = 250, H = 46, X = 960 - (W * 3) / 2 + 20;
  const p = new Px(W + 4, H + 2);
  iron(p, 0, 0, W, H);
  glow(put(p, X, 0), 0.35);
  el(`left:${X + 48}px;top:14px;z-index:6`, `<span class="p20 ember">Stage</span>`);
  el(`left:${X + 40}px;top:36px;z-index:6`, `<span class="j100 ash">${STATE.stage.number}</span>`);
  el(`left:${X + 170}px;top:16px;z-index:6;white-space:nowrap`, `<span class="pb32 ash">${STATE.stage.name}</span><span class="p20 dim">&nbsp;&nbsp;Dusk · Cycle II</span>`);
  // waves 31-40: one long blade filled to the current wave, a notch per wave, the elite at the tip
  const BW = 150;
  const w = new Px(BW + 6, 10);
  blade(w, 0, 0, BW, 10, I0);
  blade(w, 1, 1, BW - 2, 8, I2);
  const at = (n) => Math.round(((n - 31) / 9) * (BW - 16)) + 4;
  const cur = at(STATE.wave.n);
  blade(w, 1, 1, cur + 2, 8, EMBER2);
  blade(w, 1, 1, cur + 2, 3, EMBER);
  for (let n = 32; n <= 39; n++) w.rect(at(n) + 2, 7, 1, 2, n <= STATE.wave.n ? EMBER2 : I3);
  w.poly([[cur + 3, 0], [cur + 7, 5], [cur + 3, 10], [cur - 1, 5]], I0).poly([[cur + 3, 1], [cur + 6, 5], [cur + 3, 9], [cur, 5]], GOLD);
  const ex = at(40) + 1;
  w.rect(ex, 3, 7, 5, GOLD).set(ex, 2, GOLD).set(ex + 3, 2, GOLD).set(ex + 6, 2, GOLD).rect(ex, 7, 7, 1, '#9a6a1c');
  put(w, X + 170, 72, 6);
  el(`left:${X + 170}px;top:110px;z-index:6;white-space:nowrap`, `<span class="p20 dim">Wave&nbsp;</span><span class="j25 ash">${STATE.wave.n}</span><span class="j25 dim">&nbsp;/ ${STATE.wave.total}</span>`);
  el(`left:${X + 170 + BW * 3 - 260}px;top:110px;width:260px;text-align:right;z-index:6;white-space:nowrap`, `<span class="p20 gold">Elite 40</span><span class="p20 dim">&nbsp;·&nbsp;</span><span class="p20 ember">Boss 50</span>`);
}

// ------------------------------------------------------------------ treasury and next goal (top right)
{
  const W = 214, X = 1920 - W * 3;
  const p = new Px(W + 4, 18);
  iron(p, 0, 0, W + 10, 18);
  put(p, X, 0);
  const cells = STATE.currencies.map((c) => `<div style="display:flex;align-items:center;gap:6px">${icon(c.icon, 2).outerHTML}<span class="j25 ash">${c.value}</span></div>`);
  el(`left:${X + 54}px;top:12px;display:flex;gap:24px;z-index:6`, cells.join(''));
  el(`left:${1920 - 54}px;top:11px;z-index:7`, icon('cog', 2));
  el(`left:${X + 60}px;top:62px;z-index:6`, `<span class="p20 gold" style="text-shadow:0 2px 0 #000">${STATE.currencies[0].rate}</span>`);
  // next goal: an ash tag hanging under the treasury, the ember end says what it is
  const GW = 150, GH = 26, GX = 1920 - GW * 3, GY = 96;
  const g = new Px(GW + 4, GH);
  blade(g, 0, 0, GW + 10, GH, ASH);
  blade(g, 0, 0, 36, GH, EMBER);
  blade(g, 0, GH - 3, 34, 3, EMBER2);
  blade(g, 34, GH - 3, GW - 24, 3, '#cfc2a8');
  put(g, GX, GY);
  el(`left:${GX + 30}px;top:${GY + 27}px;z-index:7`, `<span class="pb24 ink">Next</span>`);
  el(`left:${GX + 122}px;top:${GY + 10}px;z-index:7;white-space:nowrap`, `<span class="pb24 ink">${STATE.goal.label}</span>`);
  const prog = STATE.goal.progress / STATE.goal.of;
  el(`left:${GX + 122}px;top:${GY + 42}px;z-index:7;white-space:nowrap;display:flex;align-items:center;gap:10px`, `<div style="width:130px;height:9px;background:#cfc2a8;box-shadow:inset 0 0 0 3px #a8987f"><div style="width:${Math.round(130 * prog)}px;height:9px;background:${EMBER}"></div></div><span class="j25 ink" style="margin-top:-4px">${STATE.goal.progress}/${STATE.goal.of}</span>${icon('gem', 2).outerHTML}<span class="j25 ink" style="margin-left:-4px;margin-top:-4px">${STATE.goal.reward.value}</span>`);
}

// ------------------------------------------------------------------ navigation blades (left edge)
{
  const groups = [['raiders', 'summon', 'inventory', 'skilltree'], ['quests', 'challenges', 'events'], ['merchant', 'raids']];
  const W = 94, H = 18;
  let y = 120;
  for (const g of groups) {
    for (const id of g) {
      const m = STATE.menu.find((q) => q.id === id);
      const p = new Px(W + 2, H);
      if (m.locked) {
        blade(p, -10, 0, W + 10, H, I1);
        p.snap().fill(I2, (x, yy) => (x + yy) % 6 < 2);
      } else iron(p, -10, 0, W + 10, H, { ember: !!m.badge, top: m.badge ? I4 : I3 });
      put(p, 0, y);
      el(`left:24px;top:${y + 3}px;z-index:7`, icon(m.icon, 2, m.locked ? 'filter:grayscale(1) brightness(.5)' : ''));
      el(`left:90px;top:${y + (m.locked ? 6 : 16)}px;z-index:7;white-space:nowrap`, `<span class="pb24 ${m.locked ? 'dim' : 'ash'}">${m.label}</span>`);
      if (m.locked) {
        el(`left:90px;top:${y + 32}px;z-index:7;white-space:nowrap`, `<span class="p20 ember">Opens at Lv 50</span>`);
        el(`left:52px;top:${y + 27}px;z-index:8`, icon('lock', 2));
      }
      if (m.badge) {
        // a glowing coal at the blade's tip
        const s = new Px(16, 16);
        s.poly([[8, 0], [16, 8], [8, 16], [0, 8]], I0).poly([[8, 1], [15, 8], [8, 15], [1, 8]], EMBER).poly([[8, 1], [15, 8], [8, 8], [1, 8]], EMBERL);
        const c = put(s, W * 3 - 30, y + 3, 8);
        glow(c, 0.8);
        el(`left:${W * 3 - 30}px;top:${y + 3 + 12}px;width:48px;text-align:center;z-index:9`, `<span class="j25 ink">${m.badge === 'new' ? '3' : m.badge}</span>`);
      }
      y += 64;
    }
    y += 20;
  }
}

// ------------------------------------------------------------------ squad cards (bottom): today's content on forged iron
const theme = {
  nameCls: 'pb24', labelCls: 'p20 dim', levelCls: 'j25 ash', upper: false, nameTop: 4, levelTop: 31, xpGap: 26,
  xpBack: I3, xpFill: '#4fb8ff', hpTextCss: "font-family:'Jersey25';font-size:25px", cdCss: "font-family:'Jersey25';font-size:30px",
  xp: { mordrakk: 0.55, seraphine: 0.3, raijaku: 0.8, kharzul: 0.62, solmara: 0.18 },
};
for (const [i, h] of STATE.squad.entries()) {
  const x = 24 + i * 312, y = 918;
  const low = h.hp < 0.35;
  const p = new Px(102, 50);
  iron(p, 0, 0, 100, 50, { ember: false, top: low ? '#e0503c' : h.rarity === 'legendary' ? '#b8862e' : I4 });
  put(p, x, y);
  await cardContent(F, x, y, h, theme);
  if (low) el(`left:${x + 214}px;top:${y + 36}px;z-index:7;white-space:nowrap`, `<span class="p20" style="color:#ff7a5c">Low HP</span>`);
}

// ------------------------------------------------------------------ battle controls (bottom right)
{
  const X = 1626;
  let x = X, Y = 884;
  el(`left:${x + 8}px;top:${Y - 28}px;z-index:7`, `<span class="p20 dim">Speed</span>`);
  for (const s of STATE.speeds) {
    const on = s === STATE.speed;
    const p = new Px(26, 18);
    if (on) blade(p, 0, 0, 26, 18, EMBER), blade(p, 0, 0, 26, 2, EMBERL);
    else iron(p, 0, 0, 26, 18, { ember: false });
    const c = put(p, x, Y);
    if (on) glow(c, 0.7);
    el(`left:${x + 6}px;top:${Y + 13}px;width:72px;text-align:center;z-index:7`, `<span class="pb24 ${on ? 'ink' : 'dim'}">×${s}</span>`);
    x += 84;
  }
  x = X - 18;
  Y = 990;
  el(`left:${x + 8}px;top:${Y - 28}px;z-index:7`, `<span class="p20 dim">Skills</span>`);
  const a = new Px(52, 18);
  blade(a, 0, 0, 52, 18, ASH);
  blade(a, 0, 15, 49, 3, '#cfc2a8');
  put(a, x, Y);
  el(`left:${x + 12}px;top:${Y + 13}px;width:144px;text-align:center;z-index:7`, `<span class="pb24 ink">Auto</span>`);
  x += 174;
  const q = new Px(26, 18);
  iron(q, 0, 0, 26, 18, { ember: false });
  put(q, x, Y);
  el(`left:${x + 24}px;top:${Y + 11}px;z-index:7`, icon('pause', 2));
  el(`left:${x + 8}px;top:${Y - 28}px;z-index:7`, `<span class="p20 dim">Pause</span>`);
}

window.READY = true;
