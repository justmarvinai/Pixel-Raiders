import type { ChampionDef } from '../types';
import { BASIC_UPGRADES } from './upgrades';

/** Common champions: basic attack only (a tiny rider at most), base 1 star. */
export const COMMON: ChampionDef[] = [
  // --------------------------------------------------------------- flint
  {
    id: 'flint',
    name: 'Flint',
    title: 'the Granite Mason',
    rarity: 'common',
    affinity: 'might',
    element: 'nature',
    role: 'defender',
    sprite: 'flint',
    lore: 'Woke up in a quarry one morning, already wearing the apron. He has been building walls ever since.',
    basic: {
      id: 'flint_basic',
      name: 'Mallet Thump',
      desc: 'Thumps one enemy with DEF-scaling damage.',
      icon: 'gl_smash',
      cooldown: 0,
      target: 'enemy',
      effects: [{ type: 'damage', mult: 0.85, stat: 'def' }],
      fx: { kind: 'melee', impact: 'melee/hammer-smash', sfxCast: 'sword_attack', sfxHit: 'mine', shake: 0.3 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // ---------------------------------------------------------------- runa
  {
    id: 'runa',
    name: 'Runa',
    title: 'the Hill Shepherd',
    rarity: 'common',
    affinity: 'guile',
    element: 'nature',
    role: 'attacker',
    sprite: 'runa',
    lore: 'Kept the wolves off her flock with a sling for nine winters. Rift beasts are bigger. So are her stones.',
    basic: {
      id: 'runa_basic',
      name: 'Sling Stone',
      desc: 'Slings a stone at one enemy.',
      icon: 'gl_arrow',
      cooldown: 0,
      target: 'enemy',
      effects: [{ type: 'damage', mult: 1 }],
      fx: { kind: 'ranged', projectile: 'projectiles/shuriken-flight', impact: 'impacts/hit-spark', sfxCast: 'bow_attack', sfxHit: 'stone_land', shake: 0.15 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // ---------------------------------------------------------------- nemi
  {
    id: 'nemi',
    name: 'Nemi',
    title: 'the Candle Witch',
    rarity: 'common',
    affinity: 'arcana',
    element: 'fire',
    role: 'attacker',
    sprite: 'nemi',
    lore: 'Her teacher said the candle was for reading. Nemi found a better use for it on the first day.',
    basic: {
      id: 'nemi_basic',
      name: 'Wick Hex',
      desc: 'Flicks candle-fire at one enemy. 15% chance to Burn for 2 turns.',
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

  // --------------------------------------------------------------- borik
  {
    id: 'borik',
    name: 'Borik',
    title: 'the Tavern Brawler',
    rarity: 'common',
    affinity: 'might',
    element: 'storm',
    role: 'attacker',
    sprite: 'borik',
    lore: 'Banned from every tavern on the coast road. The rift had no door policy.',
    basic: {
      id: 'borik_basic',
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

  // -------------------------------------------------------------- aldric
  {
    id: 'aldric',
    name: 'Aldric',
    title: 'the Old Standard',
    rarity: 'common',
    affinity: 'arcana',
    element: 'light',
    role: 'support',
    sprite: 'aldric',
    lore: 'Thirty years in the line and the banner never fell. He carries it into the rift so the young ones know where to stand.',
    basic: {
      id: 'aldric_basic',
      name: 'Hold the Line',
      desc: 'Spears one enemy, then binds the wounds of the most wounded ally for 4% of their max HP.',
      icon: 'gl_stab',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.7 },
        { type: 'heal', pctMaxHp: 0.04, target: 'allyLowestHp' },
      ],
      fx: { kind: 'melee', impact: 'melee/spear-thrust', ally: 'holy/holy-heal', sfxCast: 'sword_attack', sfxHit: 'sword_impact_hit', shake: 0.15 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // ---------------------------------------------------------------- tink
  {
    id: 'tink',
    name: 'Tink',
    title: 'the Scrap Goblin',
    rarity: 'common',
    affinity: 'guile',
    element: 'shadow',
    role: 'attacker',
    sprite: 'tink',
    lore: 'Everything he owns belonged to somebody else first. The pot on his head still smells of soup.',
    statBias: { spd: 1.06 },
    basic: {
      id: 'tink_basic',
      name: 'Cleaver Chop',
      desc: 'Two quick chops at one enemy.',
      icon: 'gl_slash',
      cooldown: 0,
      target: 'enemy',
      effects: [{ type: 'damage', mult: 0.5, hits: 2 }],
      fx: { kind: 'melee', impact: 'melee/axe-smear', sfxCast: 'sword_attack', sfxHit: 'chop', shake: 0.15 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // -------------------------------------------------------------- murruk
  {
    id: 'murruk',
    name: 'Murruk',
    title: 'the Bog Spear',
    rarity: 'common',
    affinity: 'rift',
    element: 'nature',
    role: 'attacker',
    sprite: 'murruk',
    lore: 'Fishes the black rift-pools of the marsh for things that bite back. To him the rift is a very large pool.',
    basic: {
      id: 'murruk_basic',
      name: 'Barbed Jab',
      desc: 'Jabs one enemy with a bone-tipped spear. 15% chance to Poison for 2 turns.',
      icon: 'gl_trident',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.95 },
        { type: 'status', status: 'poison', turns: 2, chance: 0.15 },
      ],
      fx: { kind: 'melee', impact: 'melee/spear-thrust', sfxCast: 'sword_attack', sfxHit: 'sword_impact_hit', shake: 0.2 },
      upgrades: BASIC_UPGRADES,
    },
  },
];
