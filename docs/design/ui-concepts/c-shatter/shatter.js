// Concept C · Shatter: the Gate broke, and the UI is made of its shards. Bold black
// and bone-white blades cut at one angle, one rift-magenta accent for whatever needs
// you, huge numbers. Navigation is a stack of blades on the right edge.
import { battle, formation, loadIcons, icon, iconCanvas, sprite, el, canvas } from '../shared/kit.js';
import { Px, bayer } from '../shared/px.js';
import { STATE, battleUnits, battleFx, leaves } from '../shared/state.js';

const F = document.getElementById('frame');
await loadIcons();

const K = '#0b0b10', K2 = '#1a1922', K3 = '#2a2833';
const BONE = '#f2ede2', BONE2 = '#c9c2b2';
const MAG = '#ff2e6e', MAG2 = '#a8124a', MAGL = '#ff8db0';
const GREY = '#8a8796';
const SK = 3; // rows per pixel of slant: every edge is cut at the same angle

const put = (p, x, y, z = 5) => p.put(x, y, 3, F, z);
/** A parallelogram w x h (art pixels) whose left and right edges lean right by h/SK. */
const blade = (p, x, y, w, h, c, lean = true) => {
  const d = lean ? h / SK : 0;
  return p.poly([[x + d, y], [x + w, y], [x + w - d, y + h], [x, y + h]], c);
};

// ------------------------------------------------------------------ battle (full bleed, fighters left of the blades)
const HZ = 480;
const f = formation(0, 1600, HZ);
const { canvas: field, boxes } = await battle({ w: 1920, h: 1080, top: HZ - 510, scroll: 140, look: 'dusk', units: battleUnits(f), fx: battleFx(f), ambient: leaves(1920, 1080) });
field.style.cssText = 'position:absolute;left:0;top:0';
F.appendChild(field);
el('left:0;top:860px;width:1920px;height:220px;z-index:1;background:linear-gradient(rgba(8,8,12,0),rgba(8,8,12,.75) 70%)');
el('left:1500px;top:0;width:420px;height:1080px;z-index:1;background:linear-gradient(90deg,rgba(8,8,12,0),rgba(8,8,12,.55))');

// overhead bars: five slanted cells
boxes.forEach((b, i) => {
  const foe = i >= 5;
  const hp = foe ? STATE.enemies[i - 5].hp : STATE.squad[i].hp;
  const p = new Px(30, 5);
  for (let k = 0; k < 5; k++) {
    const on = hp > k / 5 + 0.02;
    blade(p, k * 6, 0, 6, 5, K);
    blade(p, k * 6 + 1, 1, 4, 3, on ? (foe ? MAG : hp < 0.35 ? MAG : BONE) : K3);
  }
  put(p, Math.round((b.cx - 45) / 3) * 3, b.y - 27, 2);
});
const OUT = `text-shadow:3px 0 0 ${K},-3px 0 0 ${K},0 3px 0 ${K},0 -3px 0 ${K},3px 3px 0 ${K},-3px 3px 0 ${K},3px -3px 0 ${K},-3px -3px 0 ${K}`;
for (const fl of STATE.floats) {
  const b = boxes[fl.on === 'enemy' ? 5 + fl.i : fl.i];
  const big = fl.kind === 'crit';
  const col = fl.kind === 'heal' ? '#9dffb4' : big ? MAG : BONE;
  el(`left:${b.cx - 150 + (fl.kind === 'hit' ? 70 : 0)}px;top:${b.y - (big ? 100 : 70)}px;width:300px;text-align:center;z-index:3;color:${col};${OUT}`, `${big ? '<span class="k16" style="vertical-align:16px;margin-right:6px;color:' + BONE + '">CRIT!</span>' : ''}<span class="${big ? 'j50' : 'j50'}" style="${big ? 'font-size:75px;line-height:75px' : ''}">${fl.text}</span>`);
}

// ------------------------------------------------------------------ the stage shard (top left)
{
  const p = new Px(212, 70);
  blade(p, -30, 0, 226, 64, K);
  blade(p, 190, 0, 10, 64, MAG);
  blade(p, -30, 64, 196, 4, MAG2);
  put(p, 0, 0);
  el('left:27px;top:18px;z-index:6', `<span class="k16 mag">STAGE</span>`);
  el('left:21px;top:42px;z-index:6', `<span class="j100 bone">${STATE.stage.number}</span>`);
  el('left:150px;top:24px;z-index:6;white-space:nowrap', `<div class="k24 bone">${STATE.stage.name.toUpperCase()}</div><div class="r16 grey" style="margin-top:12px">DUSK · CYCLE II</div>`);
  // waves 31-40 as ten slanted cells, the elite at 40
  const w = new Px(130, 12);
  for (let k = 0; k < 10; k++) {
    const n = 31 + k;
    const x = k * 13;
    const done = n < STATE.wave.n, cur = n === STATE.wave.n, elite = n === 40;
    blade(w, x, 0, 12, 12, elite ? MAG : done ? BONE : cur ? MAG : K3);
    if (!done && !cur) blade(w, x + 1, 1, 10, 10, elite ? K : K2);
    if (elite) {
      w.rect(x + 6, 4, 2, 4, MAG).rect(x + 5, 5, 4, 2, MAG);
    }
  }
  put(w, 150, 120, 6);
  el('left:150px;top:94px;z-index:6;white-space:nowrap', `<span class="r16 grey">WAVES 31–40</span>`);
  el('left:470px;top:94px;z-index:6;white-space:nowrap', `<span class="k16 mag">ELITE 40</span>`);
  el('left:150px;top:160px;z-index:6;white-space:nowrap', `<span class="k16 bone">WAVE&nbsp;</span><span class="j50 bone" style="vertical-align:-12px">${STATE.wave.n}</span><span class="j25 grey">&nbsp;/ ${STATE.wave.total}</span><span class="r16 grey">&nbsp;&nbsp;·&nbsp;&nbsp;BOSS AT 50</span>`);

  // next goal: a bone tag under the shard
  const g = new Px(150, 15);
  blade(g, 0, 0, 150, 15, BONE);
  blade(g, 0, 0, 30, 15, MAG);
  put(g, 0, 222);
  el('left:12px;top:233px;z-index:6', `<span class="k16 bone">NEXT</span>`);
  const prog = STATE.goal.progress / STATE.goal.of;
  el('left:108px;top:233px;z-index:6;white-space:nowrap;display:flex;align-items:center;gap:12px', `<span class="k16 ink">${STATE.goal.label.toUpperCase()}</span><span class="j25 ink" style="margin-top:-6px">${STATE.goal.progress}/${STATE.goal.of}</span>${icon('gem', 2).outerHTML}<span class="j25 ink" style="margin-left:-6px;margin-top:-6px">${STATE.goal.reward.value}</span>`);
  const pb = new Px(150, 2);
  pb.rect(0, 0, 150, 2, K3).rect(0, 0, Math.round(150 * prog), 2, MAG);
  put(pb, 0, 267);
}

// ------------------------------------------------------------------ commander and treasury (top right, a bone strip)
{
  const W = 262, X = 1920 - W * 3;
  const p = new Px(W, 24);
  blade(p, 0, 0, W + 10, 24, BONE);
  blade(p, 6, 21, W, 3, MAG);
  put(p, X, 0);
  // level diamond
  const d = new Px(22, 22);
  d.poly([[11, 0], [22, 11], [11, 22], [0, 11]], K).poly([[11, 2], [20, 11], [11, 20], [2, 11]], MAG);
  put(d, X + 30, 3, 6);
  el(`left:${X + 30}px;top:${3 + 20}px;width:66px;text-align:center;z-index:7`, `<span class="j25 bone">${STATE.commander.level}</span>`);
  el(`left:${X + 108}px;top:12px;z-index:6`, `<span class="k16 ink">${STATE.commander.name.toUpperCase()}</span>`);
  const xp = new Px(42, 3);
  xp.rect(0, 0, 42, 3, BONE2).rect(0, 0, Math.round(42 * STATE.commander.xp), 3, K);
  put(xp, X + 108, 39, 6);
  const cells = STATE.currencies.map((c) => `<div style="display:flex;align-items:center;gap:6px">${icon(c.icon, 2).outerHTML}<span class="j25 ink">${c.value}</span></div>`);
  el(`left:${X + 270}px;top:16px;display:flex;gap:22px;z-index:6`, cells.join(''));
  // gold income tag
  const t = new Px(40, 9);
  blade(t, 0, 0, 40, 9, K);
  put(t, X + 252, 72);
  el(`left:${X + 270}px;top:78px;z-index:6`, `<span class="r16 bone">${STATE.currencies[0].rate.toUpperCase()}</span>`);
  // settings
  el(`left:${1920 - 54}px;top:14px;z-index:7`, icon('cog', 2));
}

// ------------------------------------------------------------------ navigation blades (right edge)
{
  const groups = [['raiders', 'summon', 'inventory', 'skilltree'], ['quests', 'challenges', 'events'], ['merchant', 'raids']];
  const W = 104, H = 18, X = 1920 - W * 3 + 12;
  let y = 150;
  for (const g of groups) {
    for (const id of g) {
      const m = STATE.menu.find((q) => q.id === id);
      const p = new Px(W, H);
      blade(p, 0, 0, W + 8, H, m.locked ? K2 : K);
      if (m.locked) p.snap().fill(K3, (x, yy) => (x + yy) % 6 < 2);
      else {
        blade(p, 0, 0, 4, H, m.badge ? MAG : BONE2);
        p.hline(7, 0, W, K3);
      }
      put(p, X, y);
      const ic = icon(m.icon, 2, m.locked ? 'filter:grayscale(1) brightness(.5)' : '');
      el(`left:${X + 30}px;top:${y + 3}px;z-index:7`, ic);
      el(`left:${X + 96}px;top:${y + (m.locked ? 8 : 19)}px;z-index:7;white-space:nowrap`, `<span class="k24 ${m.locked ? 'grey' : 'bone'}">${m.label.toUpperCase()}</span>`);
      if (m.locked) {
        el(`left:${X + 96}px;top:${y + 36}px;z-index:7;white-space:nowrap`, `<span class="r16 mag">OPENS AT LV 50</span>`);
        el(`left:${X + 58}px;top:${y + 27}px;z-index:8`, icon('lock', 2));
      }
      if (m.badge) {
        // a starburst sticker on the blade's tip
        const s = new Px(18, 18);
        const pts = [];
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const r = k % 2 ? 5 : 9;
          pts.push([9 + Math.sin(a) * r, 9 - Math.cos(a) * r]);
        }
        s.poly(pts, MAG).snap().edge(0, 0, K);
        put(s, X - 30, y + 3, 8);
        el(`left:${X - 30}px;top:${y + 3 + 14}px;width:54px;text-align:center;z-index:9`, `<span class="j25 bone">${m.badge === 'new' ? '3' : m.badge}</span>`);
      }
      y += 66;
    }
    y += 18;
  }
}

// ------------------------------------------------------------------ squad cards (bottom left)
for (const [i, h] of STATE.squad.entries()) {
  const x = 24 + i * 250, y = 924;
  const W = 78, H = 42;
  const ready = h.skill.left === 0;
  const low = h.hp < 0.35;
  const p = new Px(W + 2, H);
  blade(p, 0, 0, W, H, K);
  blade(p, 0, 0, W, 2, low ? MAG : K3);
  put(p, x, y);
  // portrait breaks out of the card
  const s = await sprite(h.id, 'south');
  const [pc, pg] = canvas(32, 22);
  pg.drawImage(s.img, 0, s.y0, 32, 22, 0, 0, 32, 22);
  pc.style.cssText = `position:absolute;left:${x + 6}px;top:${y - 36}px;width:96px;height:66px;image-rendering:pixelated;z-index:6`;
  F.appendChild(pc);
  el(`left:${x + 108}px;top:${y + 12}px;z-index:7;white-space:nowrap`, `<span class="k16 bone">${h.name.toUpperCase()}</span>`);
  el(`left:${x + 108}px;top:${y + 32}px;z-index:7;white-space:nowrap`, `<span class="r16 grey">LV</span><span class="j25 bone">&nbsp;${h.level}</span>${low ? '<span class="r16 mag">&nbsp;&nbsp;LOW HP</span>' : ''}`);
  // hp: ten slanted cells
  const hp = new Px(41, 5);
  for (let k = 0; k < 10; k++) blade(hp, k * 4, 0, 4, 5, h.hp > k / 10 + 0.02 ? (low ? MAG : BONE) : K3);
  put(hp, x + 12, y + 81, 7);
  // skill chip: magenta when ready, dark while it cools down
  const c = new Px(38, 13);
  blade(c, 0, 0, 38, 13, ready ? MAG : K2);
  if (!ready) blade(c, 1, 1, 36, 11, K);
  put(c, x + 135, y + 72, 7);
  const gc = iconCanvas(h.skill.glyph);
  gc.style.cssText = `position:absolute;left:${x + 144}px;top:${y + 76}px;width:32px;height:32px;image-rendering:pixelated;z-index:8;${ready ? '' : 'opacity:.35'}`;
  F.appendChild(gc);
  el(`left:${x + 180}px;top:${y + (ready ? 84 : 78)}px;z-index:8;white-space:nowrap`, ready ? `<span class="k16 bone">READY</span>` : `<span class="j25 bone">${h.skill.left}</span>`);
}

// ------------------------------------------------------------------ battle controls (bottom right)
{
  const Y = 984;
  let x = 1312;
  el(`left:${x + 6}px;top:${Y - 30}px;z-index:7`, `<span class="r16 grey">SPEED</span>`);
  for (const s of STATE.speeds) {
    const on = s === STATE.speed;
    const p = new Px(26, 18);
    blade(p, 0, 0, 26, 18, on ? MAG : K);
    if (!on) blade(p, 1, 1, 24, 16, K2);
    put(p, x, Y);
    el(`left:${x + 6}px;top:${Y + 15}px;width:72px;text-align:center;z-index:7`, `<span class="k24 ${on ? 'bone' : 'grey'}">×${s}</span>`);
    x += 84;
  }
  x += 24;
  el(`left:${x + 6}px;top:${Y - 30}px;z-index:7`, `<span class="r16 grey">SKILLS</span>`);
  const a = new Px(52, 18);
  blade(a, 0, 0, 52, 18, BONE);
  put(a, x, Y);
  el(`left:${x + 12}px;top:${Y + 15}px;width:144px;text-align:center;z-index:7`, `<span class="k24 ink">AUTO</span>`);
  x += 168;
  const q = new Px(26, 18);
  blade(q, 0, 0, 26, 18, K);
  put(q, x, Y);
  el(`left:${x + 18}px;top:${Y + 6}px;z-index:7`, icon('pause', 2));
  el(`left:${x - 6}px;top:${Y - 30}px;z-index:7`, `<span class="r16 grey">PAUSE</span>`);
}

window.READY = true;
