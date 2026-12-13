// Concept C1 · Shatter Crimson: concept C re-forged for a fantasy war. The same black
// and bone blades, cut at one angle, with huge numbers; the accent is now blood
// crimson and old gold. The squad cards, overhead bars and skill tiles are today's.
import { battle, formation, loadIcons, icon, el } from '../shared/kit.js';
import { Px } from '../shared/px.js';
import { STATE, battleUnits, battleFx, leaves } from '../shared/state.js';
import { overheads } from '../shared/live.js';
import { blade, cardContent, floats } from '../shared/shards.js';

const F = document.getElementById('frame');
await loadIcons();

const K = '#0d0b0b', K2 = '#1d1918', K3 = '#2f2926', K4 = '#453c37';
const BONE = '#efe5d2', BONE2 = '#c4b8a2';
const RED = '#c3242c', RED2 = '#7a1117';
const GOLD = '#e9b44c', GOLD2 = '#9a6a1c';
const put = (p, x, y, z = 5) => p.put(x, y, 3, F, z);

// ------------------------------------------------------------------ battle (full bleed, fighters left of the blades)
const HZ = 470;
const f = formation(0, 1600, HZ);
const { canvas: field, boxes } = await battle({ w: 1920, h: 1080, top: HZ - 510, scroll: 140, look: 'dusk', units: battleUnits(f), fx: battleFx(f), ambient: leaves(1920, 1080) });
field.style.cssText = 'position:absolute;left:0;top:0';
F.appendChild(field);
el('left:0;top:840px;width:1920px;height:240px;z-index:1;background:linear-gradient(rgba(10,8,8,0),rgba(10,8,8,.8) 62%)');
el('left:1500px;top:0;width:420px;height:1080px;z-index:1;background:linear-gradient(90deg,rgba(10,8,8,0),rgba(10,8,8,.55))');
overheads(F, boxes, STATE.squad, STATE.enemies);
floats(boxes, { ink: K, heal: '#9df07a', crit: '#ffd45a', hit: BONE, critCls: 'k16', critLabel: BONE, numCls: 'j50', bigCss: 'font-size:75px;line-height:75px' });

// ------------------------------------------------------------------ the stage shard (top left)
{
  const p = new Px(212, 70);
  blade(p, -30, 0, 226, 64, K);
  blade(p, 190, 0, 10, 64, RED);
  blade(p, -30, 64, 196, 4, RED2);
  put(p, 0, 0);
  el('left:27px;top:18px;z-index:6', `<span class="k16 red">STAGE</span>`);
  el('left:21px;top:42px;z-index:6', `<span class="j100 bone">${STATE.stage.number}</span>`);
  el('left:150px;top:24px;z-index:6;white-space:nowrap', `<div class="k24 bone">${STATE.stage.name.toUpperCase()}</div><div class="k16 grey" style="margin-top:12px">DUSK · CYCLE II</div>`);
  // waves 31-40 on one blade: filled to the current wave, a notch per wave, the elite at the end
  const W = 120;
  const w = new Px(W + 8, 12);
  blade(w, 0, 0, W, 12, K4);
  blade(w, 1, 1, W - 2, 10, K2);
  const at = (n) => Math.round(((n - 31) / 9) * (W - 14)) + 4;
  const cur = at(STATE.wave.n);
  blade(w, 1, 1, cur + 2, 10, BONE2);
  blade(w, 1, 1, cur + 2, 4, BONE);
  for (let n = 32; n <= 39; n++) w.rect(at(n) + 3 - 1, 9, 1, 2, n <= STATE.wave.n ? '#8f857b' : K4);
  // current wave: a crimson diamond; elite 40: a gold crown at the tip
  w.poly([[cur + 4, 1], [cur + 8, 6], [cur + 4, 11], [cur, 6]], RED);
  const ex = at(40) + 2;
  w.rect(ex, 3, 7, 5, GOLD).set(ex, 2, GOLD).set(ex + 3, 2, GOLD).set(ex + 6, 2, GOLD).rect(ex, 7, 7, 1, GOLD2);
  put(w, 150, 120, 6);
  el('left:150px;top:94px;z-index:6;white-space:nowrap', `<span class="k16 grey">WAVES 31–40</span>`);
  el('left:430px;top:94px;width:90px;text-align:right;z-index:6;white-space:nowrap', `<span class="k16 gold">ELITE 40</span>`);
  el('left:150px;top:160px;z-index:6;white-space:nowrap', `<span class="k16 bone">WAVE&nbsp;</span><span class="j50 bone" style="vertical-align:-12px">${STATE.wave.n}</span><span class="j25 grey">&nbsp;/ ${STATE.wave.total}</span><span class="k16 red">&nbsp;&nbsp;·&nbsp;&nbsp;BOSS AT 50</span>`);

  // next goal: a bone tag under the shard
  const g = new Px(150, 15);
  blade(g, 0, 0, 150, 15, BONE);
  blade(g, 0, 0, 30, 15, RED);
  put(g, 0, 222);
  el('left:12px;top:233px;z-index:6', `<span class="k16 bone">NEXT</span>`);
  const prog = STATE.goal.progress / STATE.goal.of;
  el('left:108px;top:233px;z-index:6;white-space:nowrap;display:flex;align-items:center;gap:12px', `<span class="k16 ink">${STATE.goal.label.toUpperCase()}</span><span class="j25 ink" style="margin-top:-6px">${STATE.goal.progress}/${STATE.goal.of}</span>${icon('gem', 2).outerHTML}<span class="j25 ink" style="margin-left:-6px;margin-top:-6px">${STATE.goal.reward.value}</span>`);
  const pb = new Px(150, 2);
  pb.rect(0, 0, 150, 2, K3).rect(0, 0, Math.round(150 * prog), 2, RED);
  put(pb, 0, 267);
}

// ------------------------------------------------------------------ commander and treasury (top right, a bone strip)
{
  const W = 262, X = 1920 - W * 3;
  const p = new Px(W, 24);
  blade(p, 0, 0, W + 10, 24, BONE);
  blade(p, 6, 21, W, 3, RED);
  put(p, X, 0);
  // level: a crimson gem with a gold rim
  const d = new Px(22, 22);
  d.poly([[11, 0], [22, 11], [11, 22], [0, 11]], K).poly([[11, 1], [21, 11], [11, 21], [1, 11]], GOLD).poly([[11, 3], [19, 11], [11, 19], [3, 11]], RED).poly([[11, 3], [19, 11], [11, 11], [3, 11]], '#d8363c');
  put(d, X + 30, 3, 6);
  el(`left:${X + 30}px;top:${3 + 20}px;width:66px;text-align:center;z-index:7`, `<span class="j25 bone" style="text-shadow:0 3px 0 ${RED2}">${STATE.commander.level}</span>`);
  el(`left:${X + 108}px;top:12px;z-index:6`, `<span class="k16 ink">${STATE.commander.name.toUpperCase()}</span>`);
  const xp = new Px(42, 3);
  xp.rect(0, 0, 42, 3, BONE2).rect(0, 0, Math.round(42 * STATE.commander.xp), 3, RED2);
  put(xp, X + 108, 39, 6);
  const cells = STATE.currencies.map((c) => `<div style="display:flex;align-items:center;gap:6px">${icon(c.icon, 2).outerHTML}<span class="j25 ink">${c.value}</span></div>`);
  el(`left:${X + 270}px;top:16px;display:flex;gap:22px;z-index:6`, cells.join(''));
  const t = new Px(40, 9);
  blade(t, 0, 0, 40, 9, K);
  put(t, X + 252, 72);
  el(`left:${X + 270}px;top:78px;z-index:6`, `<span class="k16 gold">${STATE.currencies[0].rate.toUpperCase()}</span>`);
  el(`left:${1920 - 54}px;top:14px;z-index:7`, icon('cog', 2));
}

// ------------------------------------------------------------------ navigation blades (right edge)
{
  const groups = [['raiders', 'summon', 'inventory', 'skilltree'], ['quests', 'challenges', 'events'], ['merchant', 'raids']];
  const W = 104, H = 18, X = 1920 - W * 3 + 12;
  let y = 132;
  for (const g of groups) {
    for (const id of g) {
      const m = STATE.menu.find((q) => q.id === id);
      const p = new Px(W, H);
      blade(p, 0, 0, W + 8, H, m.locked ? K2 : K);
      if (m.locked) p.snap().fill(K3, (x, yy) => (x + yy) % 6 < 2);
      else {
        blade(p, 0, 0, 4, H, m.badge ? RED : BONE2);
        p.hline(7, 0, W, K3);
      }
      put(p, X, y);
      el(`left:${X + 30}px;top:${y + 3}px;z-index:7`, icon(m.icon, 2, m.locked ? 'filter:grayscale(1) brightness(.5)' : ''));
      el(`left:${X + 96}px;top:${y + (m.locked ? 8 : 19)}px;z-index:7;white-space:nowrap`, `<span class="k24 ${m.locked ? 'grey' : 'bone'}">${m.label.toUpperCase()}</span>`);
      if (m.locked) {
        el(`left:${X + 96}px;top:${y + 36}px;z-index:7;white-space:nowrap`, `<span class="k16 red">OPENS AT LV 50</span>`);
        el(`left:${X + 58}px;top:${y + 27}px;z-index:8`, icon('lock', 2));
      }
      if (m.badge) {
        // a crimson gem on the blade's tip
        const s = new Px(16, 16);
        s.poly([[8, 0], [16, 8], [8, 16], [0, 8]], K).poly([[8, 1], [15, 8], [8, 15], [1, 8]], RED).poly([[8, 1], [15, 8], [8, 8], [1, 8]], '#d8363c');
        put(s, X - 24, y + 3, 8);
        el(`left:${X - 24}px;top:${y + 3 + 12}px;width:48px;text-align:center;z-index:9`, `<span class="j25 bone">${m.badge === 'new' ? '3' : m.badge}</span>`);
      }
      y += 66;
    }
    y += 18;
  }
}

// ------------------------------------------------------------------ squad cards (bottom): today's content on a black blade
const theme = {
  nameCls: 'k16', labelCls: 'k16 grey', levelCls: 'j25 bone', upper: true, nameTop: 10, levelTop: 30, xpGap: 30,
  xpBack: K3, xpFill: '#4fb8ff', hpTextCss: "font-family:'Jersey25';font-size:25px", cdCss: "font-family:'Jersey25';font-size:30px",
  xp: { mordrakk: 0.55, seraphine: 0.3, raijaku: 0.8, kharzul: 0.62, solmara: 0.18 },
};
for (const [i, h] of STATE.squad.entries()) {
  const x = 24 + i * 312, y = 918;
  const low = h.hp < 0.35;
  const p = new Px(102, 50);
  blade(p, 0, 0, 100, 50, K);
  blade(p, 0, 0, 100, 2, low ? RED : h.rarity === 'legendary' ? GOLD2 : K4);
  put(p, x, y);
  await cardContent(F, x, y, h, theme);
  if (low) el(`left:${x + 210}px;top:${y + 34}px;z-index:7;white-space:nowrap`, `<span class="k16 red">LOW HP</span>`);
}

// ------------------------------------------------------------------ battle controls (bottom right, under the blades)
{
  const X = 1632;
  let x = X, Y = 884;
  el(`left:${x + 6}px;top:${Y - 26}px;z-index:7`, `<span class="k16 grey">SPEED</span>`);
  for (const s of STATE.speeds) {
    const on = s === STATE.speed;
    const p = new Px(26, 18);
    blade(p, 0, 0, 26, 18, on ? RED : K);
    if (!on) blade(p, 1, 1, 24, 16, K2);
    put(p, x, Y);
    el(`left:${x + 6}px;top:${Y + 15}px;width:72px;text-align:center;z-index:7`, `<span class="k24 ${on ? 'bone' : 'grey'}">×${s}</span>`);
    x += 84;
  }
  x = X - 18;
  Y = 990;
  el(`left:${x + 6}px;top:${Y - 26}px;z-index:7`, `<span class="k16 grey">SKILLS</span>`);
  const a = new Px(52, 18);
  blade(a, 0, 0, 52, 18, BONE);
  put(a, x, Y);
  el(`left:${x + 12}px;top:${Y + 15}px;width:144px;text-align:center;z-index:7`, `<span class="k24 ink">AUTO</span>`);
  x += 174;
  const q = new Px(26, 18);
  blade(q, 0, 0, 26, 18, K);
  blade(q, 1, 1, 24, 16, K2);
  put(q, x, Y);
  el(`left:${x + 24}px;top:${Y + 11}px;z-index:7`, icon('pause', 2));
  el(`left:${x + 6}px;top:${Y - 26}px;z-index:7`, `<span class="k16 grey">PAUSE</span>`);
}

window.READY = true;
