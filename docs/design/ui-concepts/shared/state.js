// The one game moment every concept shows, so they can be compared fairly.
// A mid-game account: Stage 12 (Whisperwood in the Dusk cycle), wave 37 of 100.

export const STATE = {
  commander: { name: 'Kestrel', level: 47, xp: 0.64, xpText: '6,420 / 10,000' },
  currencies: [
    { id: 'gold', icon: 'gold', name: 'Gold', value: '48.2K', rate: '+1.9K/min' },
    { id: 'gem', icon: 'gem', name: 'Gems', value: '1,240' },
    { id: 'starstone', icon: 'starstone', name: 'Starstones', value: '386' },
    { id: 'soulfire', icon: 'soulfire', name: 'Soulfire', value: '912' },
  ],
  stage: { number: 12, name: 'Whisperwood II', theme: 'forest', light: 'Dusk', look: 'dusk' },
  wave: { n: 37, total: 100, elite: [10, 20, 30, 40, 60, 70, 80, 90], boss: [50, 100], kills: 3, enemies: 5 },
  goal: { label: 'Clear Wave 40', progress: 37, of: 40, reward: { icon: 'gem', value: '50' } },
  speed: 2,
  speeds: [1, 2, 3],
  auto: true,
  squad: [
    { id: 'mordrakk', name: 'Mordrakk', rarity: 'legendary', level: 48, stars: 5, affinity: 'might', role: 'defender', element: 'fire', hp: 0.82, hpText: '9,840', skill: { name: 'Eruption', glyph: 'gl_smash', cd: 4, left: 0 } },
    { id: 'seraphine', name: 'Seraphine', rarity: 'epic', level: 45, stars: 4, affinity: 'rift', role: 'defender', element: 'light', hp: 0.64, hpText: '6,210', skill: { name: 'Hall of Mirrors', glyph: 'gl_crystal', cd: 4, left: 2 } },
    { id: 'raijaku', name: 'Raijaku', rarity: 'legendary', level: 50, stars: 5, affinity: 'might', role: 'attacker', element: 'storm', hp: 0.91, hpText: '7,380', skill: { name: "Heaven's Roll", glyph: 'gl_burst', cd: 4, left: 0, casting: true } },
    { id: 'kharzul', name: "Khar'Zul", rarity: 'legendary', level: 44, stars: 4, affinity: 'rift', role: 'attacker', element: 'shadow', hp: 0.31, hpText: '2,140', skill: { name: 'Prismatic Cataclysm', glyph: 'gl_burst', cd: 5, left: 3 } },
    { id: 'solmara', name: 'Solmara', rarity: 'legendary', level: 46, stars: 5, affinity: 'arcana', role: 'support', element: 'fire', hp: 1, hpText: '6,900', skill: { name: 'Dawnfire Nova', glyph: 'gl_sun', cd: 4, left: 1 } },
  ],
  enemies: [
    { id: 'chainwretch', name: 'Chain Wretch', hp: 0.18 },
    { id: 'bloodfangmarauder', name: 'Bloodfang Marauder', hp: 0.72 },
    { id: 'mirelurker', name: 'Mire Lurker', hp: 0.55 },
    { id: 'skitterfang', name: 'Skitterfang', hp: 1 },
    { id: 'ashencultist', name: 'Ashen Cultist', hp: 0.86 },
  ],
  // The side menu of today's game, in the same order. Raids open at Commander level 50.
  menu: [
    { id: 'raiders', icon: 'menu_heroes', label: 'Raiders' },
    { id: 'summon', icon: 'menu_summon', label: 'Summon', badge: '1', hint: 'Free summon ready' },
    { id: 'inventory', icon: 'menu_inventory', label: 'Inventory', badge: 'new', hint: '3 new items' },
    { id: 'quests', icon: 'menu_quests', label: 'Quests', badge: '2', hint: '2 rewards to claim' },
    { id: 'challenges', icon: 'menu_challenges', label: 'Challenges' },
    { id: 'merchant', icon: 'menu_merchant', label: 'Merchant', hint: 'Shelf restocks in 4 waves' },
    { id: 'events', icon: 'menu_events', label: 'Events', hint: 'Ember Moon · 2d left' },
    { id: 'skilltree', icon: 'menu_skilltree', label: 'Skill Tree', badge: '3', hint: '3 points to spend' },
    { id: 'raids', icon: 'menu_raids', label: 'Raids', locked: 'Lv 50', hint: 'Opens at Commander level 50' },
  ],
  loot: { icon: 'slot_helmet', name: 'Bulwark Helm', rarity: 'Legendary' },
  floats: [
    { on: 'enemy', i: 0, text: '1,284', kind: 'crit' },
    { on: 'enemy', i: 1, text: '312', kind: 'hit' },
    { on: 'hero', i: 3, text: '+486', kind: 'heal' },
  ],
};

/**
 * What today's game shows for the same moment, for concepts that keep its squad cards
 * and overhead bars: each champion's real basic attack, skill and passive (glyph and
 * element plate), turns until the skill is ready, HP numbers, turn meter and statuses.
 */
export const LIVE_SQUAD = {
  mordrakk: { hp: 9840, maxHp: 12000, tm: 0.35, shield: 0.22, statuses: ['st_def_up'], kit: [{ glyph: 'gl_fist', name: 'Magma Fist' }, { glyph: 'gl_smash', name: 'Eruption', wait: 0 }, { glyph: 'gl_flame', name: 'Molten Core', passive: true }] },
  seraphine: { hp: 6210, maxHp: 9703, tm: 0.62, statuses: ['st_provoke'], kit: [{ glyph: 'gl_stab', name: 'Glass Riposte' }, { glyph: 'gl_crystal', name: 'Hall of Mirrors', wait: 2 }] },
  raijaku: { hp: 7380, maxHp: 8110, tm: 0.9, statuses: ['st_atk_up'], kit: [{ glyph: 'gl_bolt', name: 'Thunder Drum' }, { glyph: 'gl_burst', name: "Heaven's Roll", wait: 0 }, { glyph: 'gl_bolt', name: 'Static Charge', passive: true }] },
  kharzul: { hp: 2140, maxHp: 6903, tm: 0.24, statuses: ['st_regen', 'st_bleed'], kit: [{ glyph: 'gl_crystal', name: 'Shard Volley' }, { glyph: 'gl_burst', name: 'Prismatic Cataclysm', wait: 3 }, { glyph: 'gl_crystal', name: 'Crystalline Growth', passive: true }] },
  solmara: { hp: 6900, maxHp: 6900, tm: 0.48, statuses: [], kit: [{ glyph: 'gl_flame', name: 'Solar Lash' }, { glyph: 'gl_sun', name: 'Dawnfire Nova', wait: 1 }, { glyph: 'gl_heart', name: 'Radiant Halo', passive: true }] },
};
export const LIVE_ENEMIES = [
  { affinity: 'guile', tm: 0.3, statuses: ['st_shock'] },
  { affinity: 'might', tm: 0.55, statuses: ['st_burn'] },
  { affinity: 'guile', tm: 0.7, statuses: [] },
  { affinity: 'arcana', tm: 0.15, statuses: [] },
  { affinity: 'rift', tm: 0.85, statuses: ['st_atk_up'] },
];

export const RARITY = { common: '#b8b8b8', uncommon: '#6cc35b', rare: '#4d9be6', epic: '#b45be6', legendary: '#f2a93b', mythical: '#ff5a6e' };

/** The moment of the battle: who stands where is up to each concept (see kit.formation). */
export function battleUnits(f) {
  const heroes = STATE.squad.map((h, i) => ({ id: h.id, dir: 'south-east', x: f.heroes[i][0], y: f.heroes[i][1] }));
  const enemies = STATE.enemies.map((e, i) => ({ id: e.id, dir: 'south-west', x: f.enemies[i][0], y: f.enemies[i][1], }));
  return [...heroes, ...enemies];
}

/** Effects of the moment: Raijaku's lightning, a fire impact, a heal on Khar'Zul, leaves. */
export function battleFx(f) {
  const [e0, e1] = f.enemies;
  const hk = f.heroes[3];
  const hm = f.heroes[0];
  return [
    { id: 'lightning/lightning-strike', frame: 8, x: e0[0] - 6, y: e0[1] + 4 },
    { id: 'status/electrified', frame: 8, x: e0[0], y: e0[1] - 90, scale: 3 },
    { id: 'fire/fireball-impact', frame: 7, x: e1[0] + 30, y: e1[1] - 96, scale: 3 },
    { id: 'holy/holy-heal', frame: 13, x: hk[0], y: hk[1] + 6 },
    { id: 'holy/shield-bubble', frame: 6, x: hm[0], y: hm[1] + 12, alpha: 0.75 },
  ];
}

export function leaves(w, h, seed = 3) {
  const out = [];
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 4; i++) out.push({ id: 'ambient/falling-leaves', frame: Math.floor(rnd() * 96), x: Math.round(((i + 0.3 + rnd() * 0.4) * w) / 4), y: Math.round(h * (0.25 + rnd() * 0.3)), scale: 3, alpha: 0.85 });
  return out;
}
