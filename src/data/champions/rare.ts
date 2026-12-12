import type { ChampionDef } from '../types';
import { BASIC_UPGRADES } from './upgrades';

/** Shared sprite until each champion gets its own art; `tint` tells them apart. */
const SPRITE = 'placeholderchampion';

/** Rare champions: basic attack only (with one small rider), base 2 stars. */
export const RARE: ChampionDef[] = [
  // -------------------------------------------------------------- tobin
  {
    id: 'tobin',
    name: 'Tobin',
    title: 'Ember Squire',
    rarity: 'rare',
    affinity: 'might',
    element: 'fire',
    role: 'attacker',
    sprite: SPRITE,
    tint: 0xffa07a,
    lore: 'His knight never came back from the rift. The sword did, and it was still warm.',
    basic: {
      id: 'tobin_basic',
      name: "Squire's Brand",
      desc: 'Slashes one enemy. 20% chance to Burn for 2 turns.',
      icon: 'gl_slash',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 1 },
        { type: 'status', status: 'burn', turns: 2, chance: 0.2 },
      ],
      fx: { kind: 'melee', impact: 'melee/greatsword-sweep@ember', sfxCast: 'sword_attack', sfxHit: 'torch_impact', shake: 0.25 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // -------------------------------------------------------------- sahir
  {
    id: 'sahir',
    name: 'Sahir',
    title: 'Dune Lancer',
    rarity: 'rare',
    affinity: 'guile',
    element: 'fire',
    role: 'attacker',
    sprite: SPRITE,
    tint: 0xf2c57a,
    lore: 'Rode out of the deep desert on a borrowed mount. He has not offered to return it.',
    statBias: { spd: 1.04 },
    basic: {
      id: 'sahir_basic',
      name: 'Sunspear',
      desc: 'A lance thrust that ignores 20% of DEF.',
      icon: 'gl_stab',
      cooldown: 0,
      target: 'enemy',
      effects: [{ type: 'damage', mult: 0.95, ignoreDef: 0.2 }],
      fx: { kind: 'melee', impact: 'melee/spear-thrust', sfxCast: 'sword_attack', sfxHit: 'sword_impact_hit', shake: 0.25 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // -------------------------------------------------------------- rilka
  {
    id: 'rilka',
    name: 'Rilka',
    title: 'Icefang Hunter',
    rarity: 'rare',
    affinity: 'arcana',
    element: 'frost',
    role: 'attacker',
    sprite: SPRITE,
    tint: 0xa6c8ff,
    lore: 'Tracks anything across any snow. Charges extra if it tracks her back.',
    statBias: { critRate: 1.3 },
    basic: {
      id: 'rilka_basic',
      name: 'Icefang Arrow',
      desc: 'Shoots one enemy. 25% chance to Slow for 2 turns.',
      icon: 'gl_arrow',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.95 },
        { type: 'status', status: 'slow', turns: 2, chance: 0.25 },
      ],
      fx: { kind: 'ranged', projectile: 'projectiles/ice-shard-flight', impact: 'projectiles/ice-shard-impact', sfxCast: 'bow_attack', sfxHit: 'ice_barrage', shake: 0.15 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // --------------------------------------------------------------- fenn
  {
    id: 'fenn',
    name: 'Fenn',
    title: 'Mosscloak Ranger',
    rarity: 'rare',
    affinity: 'guile',
    element: 'nature',
    role: 'attacker',
    sprite: SPRITE,
    tint: 0x8fc97a,
    lore: 'You will not see him in the forest. That is the last thing several people did not see.',
    basic: {
      id: 'fenn_basic',
      name: 'Twin Shot',
      desc: 'Two arrows at one enemy. 20% chance to Poison for 2 turns.',
      icon: 'gl_arrow',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.5, hits: 2 },
        { type: 'status', status: 'poison', turns: 2, chance: 0.2 },
      ],
      fx: { kind: 'ranged', projectile: 'projectiles/arrow-flight', impact: 'projectiles/arrow-impact', sfxCast: 'bow_attack', sfxHit: 'bow_impact_hit', shake: 0.15 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // --------------------------------------------------------------- orla
  {
    id: 'orla',
    name: 'Orla',
    title: 'Bog Witch',
    rarity: 'rare',
    affinity: 'arcana',
    element: 'nature',
    role: 'controller',
    sprite: SPRITE,
    tint: 0x7fbfa8,
    lore: 'Her remedies cure most things. She is cagey about which things.',
    basic: {
      id: 'orla_basic',
      name: 'Bog Hex',
      desc: 'Flings bog water at one enemy. 30% chance to Weaken for 2 turns.',
      icon: 'gl_eye',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.85 },
        { type: 'status', status: 'weaken', turns: 2, chance: 0.3 },
      ],
      fx: { kind: 'ranged', cast: 'nature/nature-cast', projectile: 'projectiles/acid-glob-flight', impact: 'nature/mud-splash', sfxCast: 'ice_throw', sfxHit: 'waterspray', shake: 0.15 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // ---------------------------------------------------------------- pim
  {
    id: 'pim',
    name: 'Pim',
    title: 'Sparkwright',
    rarity: 'rare',
    affinity: 'rift',
    element: 'storm',
    role: 'support',
    sprite: SPRITE,
    tint: 0xffd76a,
    lore: 'Fixes anything with wire and optimism. The wire usually holds.',
    basic: {
      id: 'pim_basic',
      name: 'Jumpstart',
      desc: 'Zaps one enemy and fills the turn meter of the most wounded ally by 12%.',
      icon: 'gl_gear',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.85 },
        { type: 'turnMeter', amount: 12, target: 'allyLowestHp' },
      ],
      fx: { kind: 'ranged', cast: 'lightning/lightning-cast', projectile: 'scifi/plasma-bolt-flight@solar', impact: 'scifi/plasma-impact@solar', sfxCast: 'torch_attack_strike', sfxHit: 'spell_impact', shake: 0.15 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // -------------------------------------------------------------- alden
  {
    id: 'alden',
    name: 'Alden',
    title: 'Temple Guard',
    rarity: 'rare',
    affinity: 'might',
    element: 'light',
    role: 'defender',
    sprite: SPRITE,
    tint: 0xf0f0ff,
    lore: 'The temple fell years ago. He still checks the door every night.',
    basic: {
      id: 'alden_basic',
      name: 'Shield Bash',
      desc: 'Strikes with DEF-scaling damage. 25% chance to Provoke for 1 turn.',
      icon: 'gl_shield',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.8, stat: 'def' },
        { type: 'status', status: 'provoke', turns: 1, chance: 0.25 },
      ],
      fx: { kind: 'melee', impact: 'melee/shield-bash', sfxCast: 'sword_attack', sfxHit: 'sword_blocked', shake: 0.3 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // ---------------------------------------------------------------- vex
  {
    id: 'vex',
    name: 'Vex',
    title: 'Cutpurse',
    rarity: 'rare',
    affinity: 'rift',
    element: 'shadow',
    role: 'attacker',
    sprite: SPRITE,
    tint: 0x9a8fb8,
    lore: 'Joined the company for the pay. Stays for the pockets.',
    statBias: { critRate: 1.6 },
    basic: {
      id: 'vex_basic',
      name: 'Cheap Shot',
      desc: 'Stabs one enemy. On a crit, gains 20% turn meter.',
      icon: 'gl_stab',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.95 },
        { type: 'turnMeter', amount: 20, target: 'self', when: 'onCrit' },
      ],
      fx: { kind: 'melee', impact: 'melee/shadow-claw', sfxCast: 'sword_attack', sfxHit: 'sword_impact_hit', shake: 0.15 },
      upgrades: BASIC_UPGRADES,
    },
  },
];
