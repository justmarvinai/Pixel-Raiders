import type { ChampionDef } from '../types';
import { BASIC_UPGRADES } from './upgrades';

/** Shared sprite until each champion gets its own art; `tint` tells them apart. */
const SPRITE = 'placeholderchampion';

/** Common champions: basic attack only (a tiny rider at most), base 1 star. */
export const COMMON: ChampionDef[] = [
  // ------------------------------------------------------------ garrick
  {
    id: 'garrick',
    name: 'Garrick',
    title: 'Militia Recruit',
    rarity: 'common',
    affinity: 'might',
    element: 'light',
    role: 'defender',
    sprite: SPRITE,
    tint: 0xe6d8b8,
    lore: 'Volunteered because his brother dared him. His brother stayed home.',
    basic: {
      id: 'garrick_basic',
      name: 'Shield Shove',
      desc: 'Shoves one enemy with DEF-scaling damage.',
      icon: 'gl_shield',
      cooldown: 0,
      target: 'enemy',
      effects: [{ type: 'damage', mult: 0.85, stat: 'def' }],
      fx: { kind: 'melee', impact: 'impacts/metal-clang', sfxCast: 'sword_attack', sfxHit: 'sword_blocked', shake: 0.25 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // --------------------------------------------------------------- wren
  {
    id: 'wren',
    name: 'Wren',
    title: 'Village Archer',
    rarity: 'common',
    affinity: 'guile',
    element: 'nature',
    role: 'attacker',
    sprite: SPRITE,
    tint: 0xc8e0a0,
    lore: 'Best shot in a village of forty people. Three of them had bows.',
    basic: {
      id: 'wren_basic',
      name: 'Hunting Arrow',
      desc: 'Shoots one enemy.',
      icon: 'gl_arrow',
      cooldown: 0,
      target: 'enemy',
      effects: [{ type: 'damage', mult: 1 }],
      fx: { kind: 'ranged', projectile: 'projectiles/arrow-flight', impact: 'impacts/wood-splinter', sfxCast: 'bow_attack', sfxHit: 'bow_impact_hit', shake: 0.15 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // ---------------------------------------------------------------- odo
  {
    id: 'odo',
    name: 'Odo',
    title: 'Apprentice Mage',
    rarity: 'common',
    affinity: 'arcana',
    element: 'fire',
    role: 'attacker',
    sprite: SPRITE,
    tint: 0xffb899,
    lore: 'Two years into a seven-year course. He skipped ahead to the fire chapter.',
    basic: {
      id: 'odo_basic',
      name: 'Spark of Flame',
      desc: 'Throws a small fireball at one enemy. 15% chance to Burn for 2 turns.',
      icon: 'gl_flame',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.95 },
        { type: 'status', status: 'burn', turns: 2, chance: 0.15 },
      ],
      fx: { kind: 'ranged', cast: 'fire/fire-cast', projectile: 'projectiles/fireball-flight', impact: 'projectiles/fireball-impact', sfxCast: 'fireball', sfxHit: 'torch_impact', shake: 0.15 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // --------------------------------------------------------------- hobb
  {
    id: 'hobb',
    name: 'Hobb',
    title: 'Tavern Brawler',
    rarity: 'common',
    affinity: 'might',
    element: 'storm',
    role: 'attacker',
    sprite: SPRITE,
    tint: 0xd8b888,
    lore: 'Banned from every tavern on the coast road. The rift had no door policy.',
    basic: {
      id: 'hobb_basic',
      name: 'Haymaker',
      desc: 'Punches one enemy. 10% chance to Stun for 1 turn.',
      icon: 'gl_fist',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 1 },
        { type: 'status', status: 'stun', turns: 1, chance: 0.1 },
      ],
      fx: { kind: 'melee', impact: 'impacts/punch-hit', sfxCast: 'torch_attack_strike', sfxHit: 'torch_impact', shake: 0.3 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // --------------------------------------------------------------- lysa
  {
    id: 'lysa',
    name: 'Lysa',
    title: 'Novice Acolyte',
    rarity: 'common',
    affinity: 'arcana',
    element: 'frost',
    role: 'support',
    sprite: SPRITE,
    tint: 0xcfe8ff,
    lore: 'Knows one healing prayer and half of another. She says the first one twice.',
    basic: {
      id: 'lysa_basic',
      name: 'Mending Snowball',
      desc: 'Throws a snowball at one enemy and heals the most wounded ally for 4% of their max HP.',
      icon: 'gl_snow',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.7 },
        { type: 'heal', pctMaxHp: 0.04, target: 'allyLowestHp' },
      ],
      fx: { kind: 'ranged', cast: 'ice/ice-cast', projectile: 'projectiles/ice-shard-flight', impact: 'ice/snowball-impact', sfxCast: 'ice_throw', sfxHit: 'ice_barrage', shake: 0.1 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // ---------------------------------------------------------------- nib
  {
    id: 'nib',
    name: 'Nib',
    title: 'Street Urchin',
    rarity: 'common',
    affinity: 'guile',
    element: 'shadow',
    role: 'attacker',
    sprite: SPRITE,
    tint: 0xa8a8b8,
    lore: 'Nobody recruited Nib. Nib was simply there when the head count was taken.',
    statBias: { spd: 1.06 },
    basic: {
      id: 'nib_basic',
      name: 'Shiv',
      desc: 'Two quick jabs at one enemy.',
      icon: 'gl_stab',
      cooldown: 0,
      target: 'enemy',
      effects: [{ type: 'damage', mult: 0.5, hits: 2 }],
      fx: { kind: 'melee', impact: 'melee/dagger-slash', sfxCast: 'sword_attack', sfxHit: 'sword_impact_hit', shake: 0.15 },
      upgrades: BASIC_UPGRADES,
    },
  },
];
