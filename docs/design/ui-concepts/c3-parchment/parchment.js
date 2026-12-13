// Concept C3 · Shatter Parchment: concept C cut from paper instead of steel. Every blade
// is a sheet of parchment with an inked edge and the hard shadow of a paper cut-out; red
// wax seals carry the counts; the stage name is lettered like a map. The squad cards,
// overhead bars and skill tiles are today's.
import { battle, formation, loadIcons, icon, el } from '../shared/kit.js';
import { Px } from '../shared/px.js';
import { STATE, battleUnits, battleFx, leaves } from '../shared/state.js';
import { overheads } from '../shared/live.js';
import { blade, cardContent, floats } from '../shared/shards.js';

const F = document.getElementById('frame');
await loadIcons();

const P = '#efe2c2', P2 = '#e2cfa5', P3 = '#c9ae7e', PH = '#fbf3dd';
const INK = '#1c140f', INK2 = '#5a4634';
const V = '#b8322a', V2 = '#7f1d17', VL = '#d6553f';
const G = '#d6a63c', G2 = '#94701f', GL = '#f3d77f';
const SH = '#0b0806a8';
const put = (p, x, y, z = 5) => p.put(x, y, 3, F, z);

const hash = (x, y) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Finishes a painter: grain, a lit top and a shaded foot on the paper, an ink outline round everything, a cut-out shadow. */
function sheet(p, { shadow = 2 } = {}) {
  p.snap();
  const paper = new Uint8Array(p.w * p.h);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const [r, g, b, a] = p.get(x, y);
      paper[y * p.w + x] = a && r === 0xef && g === 0xe2 && b === 0xc2 ? 1 : 0;
    }
  const on = (x, y) => paper[y * p.w + x] === 1;
  p.side(0, 1, P3, 2, on);
  p.side(0, -1, PH, 1, on);
  p.fill(P2, (x, y, d) => on(x, y) && d >= 2 && (hash(x, y) < 0.05 || (hash(x - 1, y) < 0.02 && on(x - 1, y))));
  p.outline(INK);
  if (shadow) p.shadow(shadow, shadow, SH);
  return p;
}

/** A red wax seal d pixels across: a blobby rim, a pressed ring on big ones, a lit lip. */
function seal(d) {
  const p = new Px(d + 5, d + 5);
  const c = Math.floor(d / 2) + 1, r = Math.floor(d / 2) - 1;
  p.disc(c, c, r, V);
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.4;
    p.disc(Math.round(c + Math.sin(a) * r), Math.round(c - Math.cos(a) * r), 1, V);
  }
  if (d >= 20) p.ring(c, c, r - 3, V2);
  p.ring(c, c, r - 1, VL, -1.5, -0.25);
  p.outline(INK);
  p.shadow(1, 1, SH);
  return p;
}

// ------------------------------------------------------------------ battle (full bleed, fighters left of the menu)
const HZ = 470;
const f = formation(0, 1600, HZ);
const { canvas: field, boxes } = await battle({ w: 1920, h: 1080, top: HZ - 510, scroll: 140, look: 'dusk', units: battleUnits(f), fx: battleFx(f), ambient: leaves(1920, 1080) });
field.style.cssText = 'position:absolute;left:0;top:0';
F.appendChild(field);
el('left:0;top:840px;width:1920px;height:240px;z-index:1;background:linear-gradient(rgba(12,9,7,0),rgba(12,9,7,.72) 62%)');
el('left:1500px;top:0;width:420px;height:1080px;z-index:1;background:linear-gradient(90deg,rgba(12,9,7,0),rgba(12,9,7,.42))');
overheads(F, boxes, STATE.squad, STATE.enemies);
floats(boxes, { ink: INK, heal: '#9df07a', crit: GL, hit: P, critCls: 'pb24', critLift: 14, critLabel: GL, critWord: 'Crit!', numCls: 'j50', bigCss: 'font-size:75px;line-height:75px' });

// ------------------------------------------------------------------ the stage: a parchment label hanging from the top left
{
  const p = new Px(220, 83);
  blade(p, -30, 0, 230, 74, P);
  blade(p, 190, 0, 12, 74, V);
  blade(p, 190, 0, 12, 2, VL);
  blade(p, -30, 77, 200, 3, G);
  blade(p, -30, 77, 200, 1, GL);
  put(sheet(p), 0, 0);
  el('left:27px;top:18px;z-index:6', `<span class="p20 verm">Stage</span>`);
  el('left:21px;top:42px;z-index:6', `<span class="j100 ink">${STATE.stage.number}</span>`);
  el('left:150px;top:14px;z-index:6;white-space:nowrap', `<span class="bl40 ink">Whisperwood</span><span class="pb32 ink" style="vertical-align:2px">&nbsp;II</span><div class="p20 ink2" style="margin-top:4px">Dusk · Cycle II</div>`);
  // waves 31-40 on one inked bar: filled to the current wave, a notch per wave, the elite at the end
  const W = 120;
  const w = new Px(W + 10, 14);
  blade(w, 1, 1, W, 11, P3);
  const at = (n) => Math.round(((n - 31) / 9) * (W - 16)) + 5;
  const cur = at(STATE.wave.n);
  blade(w, 1, 1, cur + 2, 11, V);
  blade(w, 1, 1, cur + 2, 3, VL);
  for (let n = 32; n <= 39; n++) w.rect(at(n) + 2, 9, 1, 3, n <= STATE.wave.n ? V2 : '#b0956a');
  w.outline(INK);
  w.poly([[cur + 4, 0], [cur + 9, 6], [cur + 4, 12], [cur - 1, 6]], INK).poly([[cur + 4, 2], [cur + 7, 6], [cur + 4, 10], [cur + 1, 6]], G).poly([[cur + 4, 2], [cur + 7, 6], [cur + 1, 6]], GL);
  const ex = at(40) + 2;
  w.rect(ex - 1, 2, 9, 8, INK).rect(ex, 4, 7, 5, G).set(ex, 3, G).set(ex + 3, 3, G).set(ex + 6, 3, G).rect(ex, 8, 7, 1, G2).rect(ex + 1, 5, 1, 1, GL).rect(ex + 3, 5, 1, 1, GL).rect(ex + 5, 5, 1, 1, GL);
  put(w, 147, 123, 6);
  el('left:150px;top:98px;z-index:6;white-space:nowrap', `<span class="p20 ink2">Waves 31–40</span>`);
  el('left:400px;top:98px;width:120px;text-align:right;z-index:6;white-space:nowrap', `<span class="p20 gold">Elite 40</span>`);
  el('left:150px;top:176px;z-index:6;white-space:nowrap', `<span class="pb24 ink">Wave&nbsp;</span><span class="j50 ink" style="vertical-align:-12px">${STATE.wave.n}</span><span class="j25 ink2">&nbsp;/ ${STATE.wave.total}</span><span class="p20 verm">&nbsp;&nbsp;·&nbsp;&nbsp;Boss at 50</span>`);

  // next goal: a parchment slip pinned under the label
  const GY = 258;
  const g = new Px(186, 20);
  blade(g, 0, 0, 180, 15, P);
  blade(g, 0, 0, 30, 15, V);
  blade(g, 0, 0, 30, 2, VL);
  put(sheet(g), 0, GY);
  el(`left:14px;top:${GY + 12}px;z-index:6`, `<span class="pb24 paper">Next</span>`);
  const prog = STATE.goal.progress / STATE.goal.of;
  el(`left:108px;top:${GY + 10}px;z-index:6;white-space:nowrap;display:flex;align-items:center;gap:12px`, `<span class="pb24 ink">${STATE.goal.label}</span><span style="width:84px;height:12px;background:${INK};padding:3px;display:inline-block"><span style="display:block;width:78px;height:6px;background:${P3}"><span style="display:block;width:${Math.round(78 * prog)}px;height:6px;background:${V}"></span></span></span><span class="j25 ink" style="margin-top:-4px">${STATE.goal.progress}/${STATE.goal.of}</span>${icon('gem', 2).outerHTML}<span class="j25 ink" style="margin-left:-6px;margin-top:-4px">${STATE.goal.reward.value}</span>`);
}

// ------------------------------------------------------------------ commander and treasury (top right): one parchment strip
{
  const W = 262, X = 1920 - W * 3;
  const p = new Px(W + 4, 27);
  blade(p, 0, 0, W + 10, 23, P);
  blade(p, 4, 21, W, 2, V);
  put(sheet(p), X, 0);
  // level: a wax seal
  const s = seal(24);
  put(s, X + 24, 3, 6);
  el(`left:${X + 24}px;top:${3 + 27}px;width:75px;text-align:center;z-index:7`, `<span class="j25 paper" style="text-shadow:0 3px 0 ${V2}">${STATE.commander.level}</span>`);
  el(`left:${X + 108}px;top:12px;z-index:6;white-space:nowrap`, `<span class="pb24 ink">${STATE.commander.name}</span>`);
  const xp = new Px(36, 3);
  xp.rect(0, 0, 36, 3, P3).rect(0, 0, Math.round(36 * STATE.commander.xp), 3, V);
  put(xp, X + 108, 42, 6);
  const cells = STATE.currencies.map((c) => `<div style="display:flex;align-items:center;gap:6px">${icon(c.icon, 2).outerHTML}<span class="j25 ink">${c.value}</span></div>`);
  el(`left:${X + 250}px;top:16px;display:flex;gap:22px;z-index:6`, cells.join(''));
  const t = new Px(42, 12);
  blade(t, 0, 0, 40, 9, INK);
  put(t, X + 240, 72);
  el(`left:${X + 262}px;top:78px;z-index:6`, `<span class="p20 goldl">${STATE.currencies[0].rate}</span>`);
  el(`left:${1920 - 54}px;top:14px;z-index:7`, icon('cog', 2, 'filter:brightness(0) opacity(.8)'));
}

// ------------------------------------------------------------------ navigation: parchment slips along the right edge
{
  const groups = [['raiders', 'summon', 'inventory', 'skilltree'], ['quests', 'challenges', 'events'], ['merchant', 'raids']];
  const W = 104, H = 18, X = 1920 - W * 3 + 12;
  let y = 132;
  for (const g of groups) {
    for (const id of g) {
      const m = STATE.menu.find((q) => q.id === id);
      const p = new Px(W + 4, H + 3);
      if (m.locked) {
        blade(p, 0, 0, W + 8, H, P3);
        p.snap().fill('#b79b6b', (x, yy) => (x + yy) % 6 < 2);
        p.outline(INK).shadow(2, 2, SH);
      } else {
        blade(p, 0, 0, W + 8, H, P);
        if (m.badge) blade(p, 0, 0, 4, H, V);
        sheet(p);
      }
      put(p, X, y);
      el(`left:${X + 30}px;top:${y + 3}px;z-index:7`, icon(m.icon, 2, m.locked ? 'filter:grayscale(1) brightness(.55)' : ''));
      el(`left:${X + 96}px;top:${y + (m.locked ? 6 : 16)}px;z-index:7;white-space:nowrap`, `<span class="pb24 ${m.locked ? 'ink2' : 'ink'}">${m.label}</span>`);
      if (m.locked) {
        el(`left:${X + 96}px;top:${y + 32}px;z-index:7;white-space:nowrap`, `<span class="p20 verm">Opens at Lv 50</span>`);
        el(`left:${X + 58}px;top:${y + 27}px;z-index:8`, icon('lock', 2));
      }
      if (m.badge) {
        const s = seal(16);
        put(s, X - 27, y, 8);
        el(`left:${X - 27}px;top:${y + 15}px;width:57px;text-align:center;z-index:9`, `<span class="j25 paper">${m.badge === 'new' ? '3' : m.badge}</span>`);
      }
      y += 66;
    }
    y += 18;
  }
}

// ------------------------------------------------------------------ squad cards (bottom): today's content on parchment
const theme = {
  nameCls: 'pb24', labelCls: 'p20 ink2', levelCls: 'j25 ink', upper: false, nameTop: 9, levelTop: 34, xpGap: 26,
  xpBack: P3, xpFill: '#3d8fd6', hpTextCss: "font-family:'Jersey25';font-size:25px", cdCss: "font-family:'Jersey25';font-size:30px",
  rarity: { common: '#5c6370', rare: '#2b6cb3', epic: '#7140c0', legendary: '#9a610a', mythical: '#b3261e' },
  xp: { mordrakk: 0.55, seraphine: 0.3, raijaku: 0.8, kharzul: 0.62, solmara: 0.18 },
};
for (const [i, h] of STATE.squad.entries()) {
  const x = 24 + i * 312, y = 918;
  const low = h.hp < 0.35;
  const p = new Px(104, 53);
  blade(p, 0, 0, 100, 50, P);
  if (low) blade(p, 0, 0, 100, 2, V);
  else if (h.rarity === 'legendary') blade(p, 0, 0, 100, 2, G), blade(p, 0, 0, 100, 1, GL);
  put(sheet(p), x, y);
  await cardContent(F, x, y, h, theme);
  if (low) el(`left:${x + 214}px;top:${y + 38}px;z-index:7;white-space:nowrap`, `<span class="p20 verm">Low HP</span>`);
}

// ------------------------------------------------------------------ battle controls (bottom right, under the menu)
{
  const X = 1632;
  let x = X, Y = 884;
  el(`left:${x + 6}px;top:${Y - 28}px;z-index:7`, `<span class="p20 paper lift">Speed</span>`);
  for (const s of STATE.speeds) {
    const on = s === STATE.speed;
    const p = new Px(29, 21);
    blade(p, 0, 0, 26, 18, on ? V : P);
    if (on) blade(p, 0, 0, 26, 2, VL);
    put(sheet(p), x, Y);
    el(`left:${x + 6}px;top:${Y + 15}px;width:72px;text-align:center;z-index:7`, `<span class="pb24 ${on ? 'paper' : 'ink'}">×${s}</span>`);
    x += 84;
  }
  x = X - 18;
  Y = 990;
  el(`left:${x + 6}px;top:${Y - 28}px;z-index:7`, `<span class="p20 paper lift">Skills</span>`);
  const a = new Px(55, 21);
  blade(a, 0, 0, 52, 18, V);
  blade(a, 0, 0, 52, 2, VL);
  put(sheet(a), x, Y);
  el(`left:${x + 12}px;top:${Y + 15}px;width:144px;text-align:center;z-index:7`, `<span class="pb24 paper">Auto</span>`);
  x += 174;
  const q = new Px(29, 21);
  blade(q, 0, 0, 26, 18, P);
  put(sheet(q), x, Y);
  el(`left:${x + 24}px;top:${Y + 11}px;z-index:7`, icon('pause', 2, 'filter:brightness(0) opacity(.8)'));
  el(`left:${x + 6}px;top:${Y - 28}px;z-index:7`, `<span class="p20 paper lift">Pause</span>`);
}

window.READY = true;
