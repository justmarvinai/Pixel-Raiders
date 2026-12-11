import type { EnemyDef, SkillDef } from './types';

/**
 * Enemy archetypes. `stat` multiplies the wave's enemy base stats (see scaling.ts).
 * '$signature' resolves to the stage's signature debuff.
 * Only one enemy sprite exists so far; types differ by tint, scale and kit.
 */

const SPRITE = 'placeholderenemie';

const strike = (id: string, name: string, mult: number, impact = 'impacts/hit-spark'): SkillDef => ({
  id,
  name,
  desc: 'Attacks one enemy.',
  icon: 'gl_slash',
  cooldown: 0,
  target: 'enemy',
  effects: [{ type: 'damage', mult }],
  fx: { kind: 'melee', impact, sfxCast: 'sword_attack', sfxHit: 'sword_impact_hit', shake: 0.15 },
});

const list: EnemyDef[] = [
  {
    id: 'grunt',
    name: 'Raider',
    rank: 'normal',
    sprite: SPRITE,
    scale: 1,
    stat: { hp: 1, atk: 1, def: 1, spd: 1 },
    basic: strike('grunt_basic', 'Hack', 1),
  },
  {
    id: 'brute',
    name: 'Brute',
    rank: 'normal',
    sprite: SPRITE,
    scale: 1.22,
    tint: 0xffc9a8,
    stat: { hp: 1.9, atk: 1.25, def: 1.2, spd: 0.82 },
    basic: strike('brute_basic', 'Crush', 1.15, 'melee/hammer-smash'),
  },
  {
    id: 'stalker',
    name: 'Stalker',
    rank: 'normal',
    sprite: SPRITE,
    scale: 0.9,
    tint: 0xb8c8ff,
    stat: { hp: 0.7, atk: 1.1, def: 0.7, spd: 1.3, critRate: 25 },
    basic: {
      ...strike('stalker_basic', 'Twin Fangs', 0.55, 'melee/dagger-slash'),
      effects: [{ type: 'damage', mult: 0.55, hits: 2 }],
    },
  },
  {
    id: 'hexer',
    name: 'Hexer',
    rank: 'normal',
    sprite: SPRITE,
    scale: 0.95,
    tint: 0xd9a8ff,
    stat: { hp: 0.8, atk: 0.9, def: 0.8, spd: 1.05, acc: 30 },
    basic: {
      id: 'hexer_basic',
      name: 'Hex Bolt',
      desc: 'Attacks one enemy and may apply the stage debuff.',
      icon: 'gl_eye',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.85 },
        { type: 'status', status: '$signature', turns: 2, chance: 0.4 },
      ],
      fx: { kind: 'ranged', cast: 'shadow/shadow-cast', projectile: 'projectiles/shadow-bolt-flight', impact: 'projectiles/shadow-bolt-impact', sfxCast: 'ice_throw', sfxHit: 'spell_impact', shake: 0.15 },
    },
  },
  {
    id: 'mender',
    name: 'Mender',
    rank: 'normal',
    sprite: SPRITE,
    scale: 0.95,
    tint: 0xa8ffcf,
    stat: { hp: 0.85, atk: 0.7, def: 0.9, spd: 1, res: 20 },
    basic: strike('mender_basic', 'Staff Jab', 0.7),
    skills: [
      {
        id: 'mender_heal',
        name: 'Mend',
        desc: 'Heals the most wounded ally.',
        icon: 'gl_heart',
        cooldown: 3,
        target: 'allyLowestHp',
        useWhen: { allyBelowHp: 0.75 },
        effects: [{ type: 'heal', pctMaxHp: 0.18, target: 'allyLowestHp' }],
        fx: { kind: 'cast', cast: 'nature/nature-cast', ally: 'holy/holy-heal', sfxCast: 'firebuff' },
      },
    ],
  },
  {
    id: 'elite',
    name: 'Warleader',
    rank: 'elite',
    sprite: SPRITE,
    scale: 1.4,
    tint: 0xffe08a,
    stat: { hp: 4, atk: 1.25, def: 1.2, spd: 1, res: 30 },
    basic: strike('elite_basic', 'Cleave', 1.1, 'melee/sword-combo'),
    skills: [
      {
        id: 'elite_sweep',
        name: 'Rallying Sweep',
        desc: 'Hits all enemies and may apply the stage debuff.',
        icon: 'gl_burst',
        cooldown: 4,
        target: 'allEnemies',
        effects: [
          { type: 'damage', mult: 0.85, target: 'allEnemies' },
          { type: 'status', status: '$signature', turns: 2, chance: 0.35 },
        ],
        fx: { kind: 'cast', cast: 'telegraphs/attack-glint', area: 'impacts/shockwave-ring', impact: 'impacts/hit-spark', sfxCast: 'sword_unsheath', sfxHit: 'sword_impact_hit', shake: 0.5 },
      },
    ],
  },
  {
    id: 'midboss',
    name: 'Champion',
    rank: 'midboss',
    sprite: SPRITE,
    scale: 1.75,
    tint: 0xff9a9a,
    stat: { hp: 10, atk: 1.0, def: 1.1, spd: 1, res: 60, acc: 30 },
    basic: strike('midboss_basic', 'Brutal Swing', 1.15, 'melee/axe-smear'),
    skills: [
      {
        id: 'midboss_quake',
        name: 'Quake',
        desc: 'Hits all enemies and may apply the stage debuff.',
        icon: 'gl_smash',
        cooldown: 3,
        target: 'allEnemies',
        effects: [
          { type: 'damage', mult: 0.8, target: 'allEnemies' },
          { type: 'status', status: '$signature', turns: 2, chance: 0.45 },
        ],
        fx: { kind: 'cast', cast: 'telegraphs/ground-crack-warn', area: 'impacts/ground-slam', impact: 'impacts/crater-impact', sfxCast: 'rock_wall', sfxHit: 'rock_meteor_swarm', shake: 0.9 },
      },
    ],
    passive: { id: 'midboss_passive', name: 'Unshakable', desc: 'Immune to Stun, Freeze and Provoke.', icon: 'gl_shield', immune: ['stun', 'freeze', 'provoke'] },
  },
  {
    id: 'boss',
    name: 'Warlord',
    rank: 'boss',
    sprite: SPRITE,
    scale: 2.15,
    tint: 0xff7a7a,
    stat: { hp: 14, atk: 0.95, def: 1.1, spd: 1, res: 80, acc: 50 },
    basic: strike('boss_basic', 'Ruinous Blow', 1.2, 'melee/axe-smear'),
    skills: [
      {
        id: 'boss_cataclysm',
        name: 'Cataclysm',
        desc: 'Devastates all enemies and applies the stage debuff.',
        icon: 'gl_burst',
        cooldown: 4,
        target: 'allEnemies',
        effects: [
          { type: 'damage', mult: 0.85, target: 'allEnemies' },
          { type: 'status', status: '$signature', turns: 2, chance: 0.5 },
        ],
        fx: { kind: 'cast', cast: 'telegraphs/boss-roar-wave', area: 'explosions/big-explosion', impact: 'impacts/crater-impact', sfxCast: 'portcullis_gate', sfxHit: 'rock_meteor_swarm', shake: 1 },
      },
      {
        id: 'boss_execute',
        name: 'Skullsplitter',
        desc: 'A crushing blow on the strongest enemy with Armor Break.',
        icon: 'gl_skull',
        cooldown: 3,
        target: 'enemyHighestAtk',
        effects: [
          { type: 'damage', mult: 1.6, target: 'enemyHighestAtk' },
          { type: 'status', status: 'armorBreak', turns: 2, chance: 0.7 },
        ],
        fx: { kind: 'melee', cast: 'telegraphs/attack-glint', impact: 'melee/hammer-smash', area: 'impacts/ground-slam', sfxCast: 'sword_unsheath', sfxHit: 'rock_meteor_throw', shake: 0.9 },
      },
    ],
    passive: {
      id: 'boss_passive',
      name: 'Tyrant',
      desc: 'Immune to Stun, Freeze and Provoke. Enrages below 50% HP.',
      icon: 'gl_crown',
      immune: ['stun', 'freeze', 'provoke'],
      triggers: [{ on: 'onHpBelow', hpBelow: 0.5, perWave: 1, effects: [{ type: 'status', status: 'enrage', turns: 99, target: 'self' }], fx: 'telegraphs/boss-roar-wave' }],
    },
  },
  {
    id: 'dummy',
    name: 'Training Dummy',
    rank: 'dummy',
    sprite: 'dummy',
    scale: 1,
    // spd 0: never takes a turn.
    stat: { hp: 1, atk: 0, def: 0.6, spd: 0 },
    basic: strike('dummy_basic', 'Wobble', 0),
  },
];

export const ENEMIES = Object.fromEntries(list.map((e) => [e.id, e])) as Record<string, EnemyDef>;
