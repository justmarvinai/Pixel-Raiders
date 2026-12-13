import type { ChampionDef } from '../types';
import { BASIC_UPGRADES } from './upgrades';

/** Rare champions: basic attack only (with one small rider), base 2 stars. */
export const RARE: ChampionDef[] = [
  // -------------------------------------------------------------- rikkit
  {
    id: 'rikkit',
    name: 'Rikkit',
    title: 'the Powder Rat',
    rarity: 'rare',
    affinity: 'guile',
    element: 'fire',
    role: 'attacker',
    sprite: 'rikkit',
    lore: 'Built his launcher from three stolen pots and a gate hinge. Nobody has asked for the hinge back.',
    basic: {
      id: 'rikkit_basic',
      name: 'Powder Lob',
      desc: 'Lobs a bomb at one enemy. 20% chance to Burn for 2 turns.',
      icon: 'gl_burst',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 1 },
        { type: 'status', status: 'burn', turns: 2, chance: 0.2 },
      ],
      fx: { kind: 'ranged', projectile: 'projectiles/fireball-flight', impact: 'explosions/small-explosion', sfxCast: 'rock_meteor_throw', sfxHit: 'fireball', shake: 0.25 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // --------------------------------------------------------------- kaida
  {
    id: 'kaida',
    name: 'Kaida',
    title: 'the Wandering Fist',
    rarity: 'rare',
    affinity: 'might',
    element: 'storm',
    role: 'attacker',
    sprite: 'kaida',
    lore: 'Walked from monastery to monastery, challenging every master. The rings on her wrists are theirs.',
    statBias: { spd: 1.04 },
    basic: {
      id: 'kaida_basic',
      name: 'Ringing Palm',
      desc: 'A palm strike that ignores 20% of DEF.',
      icon: 'gl_fist',
      cooldown: 0,
      target: 'enemy',
      effects: [{ type: 'damage', mult: 0.95, ignoreDef: 0.2 }],
      fx: { kind: 'melee', impact: 'impacts/punch-hit', sfxCast: 'torch_attack_strike', sfxHit: 'torch_impact', shake: 0.25 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // -------------------------------------------------------------- corvin
  {
    id: 'corvin',
    name: 'Corvin',
    title: 'the Gravekeeper',
    rarity: 'rare',
    affinity: 'arcana',
    element: 'shadow',
    role: 'attacker',
    sprite: 'corvin',
    lore: 'Digs the graves, fills the graves, and makes very sure they stay filled. Business has picked up lately.',
    statBias: { critRate: 1.3 },
    basic: {
      id: 'corvin_basic',
      name: 'Grave Shovel',
      desc: 'Brains one enemy with a heavy shovel. 25% chance to Slow for 2 turns.',
      icon: 'gl_smash',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.95 },
        { type: 'status', status: 'slow', turns: 2, chance: 0.25 },
      ],
      fx: { kind: 'melee', impact: 'impacts/crater-impact', sfxCast: 'sword_attack', sfxHit: 'stone_land', shake: 0.25 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // -------------------------------------------------------------- fenrik
  {
    id: 'fenrik',
    name: 'Fenrik',
    title: 'the Ashpelt Tracker',
    rarity: 'rare',
    affinity: 'guile',
    element: 'nature',
    role: 'attacker',
    sprite: 'fenrik',
    lore: 'Left his pack to hunt alone. Every bone on his belt is a hunt that went the other way first.',
    basic: {
      id: 'fenrik_basic',
      name: 'Double Bolt',
      desc: 'Two crossbow bolts at one enemy. 20% chance to Bleed for 2 turns.',
      icon: 'gl_arrow',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.5, hits: 2 },
        { type: 'status', status: 'bleed', turns: 2, chance: 0.2 },
      ],
      fx: { kind: 'ranged', projectile: 'projectiles/arrow-flight', impact: 'projectiles/arrow-impact', sfxCast: 'bow_attack', sfxHit: 'bow_impact_hit', shake: 0.15 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // ---------------------------------------------------------------- myrr
  {
    id: 'myrr',
    name: 'Myrr',
    title: 'the Spore Sage',
    rarity: 'rare',
    affinity: 'rift',
    element: 'nature',
    role: 'controller',
    sprite: 'myrr',
    lore: 'Older than the forest around it. Myrr speaks rarely, and only to say what you should not eat.',
    basic: {
      id: 'myrr_basic',
      name: 'Spore Puff',
      desc: 'Shakes a cloud of spores over one enemy. 30% chance to Weaken for 2 turns.',
      icon: 'gl_leaf',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.85 },
        { type: 'status', status: 'weaken', turns: 2, chance: 0.3 },
      ],
      fx: { kind: 'ranged', cast: 'nature/nature-cast', projectile: 'projectiles/acid-glob-flight', impact: 'nature/spore-burst', sfxCast: 'waterspray', sfxHit: 'spell_impact', shake: 0.15 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // -------------------------------------------------------------- elowen
  {
    id: 'elowen',
    name: 'Elowen',
    title: 'the Lantern Medic',
    rarity: 'rare',
    affinity: 'arcana',
    element: 'light',
    role: 'support',
    sprite: 'elowen',
    lore: 'Has patched up raiders on every front of the rift. She has never lost a patient who did as they were told.',
    basic: {
      id: 'elowen_basic',
      name: 'Lantern Mend',
      desc: 'Strikes one enemy with her staff and heals the most wounded ally for 6% of their max HP.',
      icon: 'gl_heart',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.8 },
        { type: 'heal', pctMaxHp: 0.06, target: 'allyLowestHp' },
      ],
      fx: { kind: 'melee', impact: 'holy/holy-smite', ally: 'holy/holy-heal', sfxCast: 'sword_attack', sfxHit: 'spell_impact', shake: 0.15 },
      upgrades: BASIC_UPGRADES,
    },
  },

  // -------------------------------------------------------------- darius
  {
    id: 'darius',
    name: 'Darius',
    title: 'the Unchained',
    rarity: 'rare',
    affinity: 'might',
    element: 'shadow',
    role: 'defender',
    sprite: 'darius',
    lore: 'Broke out of the deepest cell in the realm and carried the door with him. He has kept it ever since.',
    basic: {
      id: 'darius_basic',
      name: 'Cell Door Bash',
      desc: 'Slams one enemy with his door-shield for DEF-scaling damage. 25% chance to Provoke for 1 turn.',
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

  // ------------------------------------------------------------- sashira
  {
    id: 'sashira',
    name: 'Sashira',
    title: 'the Dune Dancer',
    rarity: 'rare',
    affinity: 'rift',
    element: 'storm',
    role: 'attacker',
    sprite: 'sashira',
    lore: 'Dances at caravan fires for coins. The chakrams on her hips are for the caravans that do not pay.',
    statBias: { critRate: 1.6 },
    basic: {
      id: 'sashira_basic',
      name: 'Twin Chakrams',
      desc: 'Throws a spinning chakram at one enemy. On a crit, gains 20% turn meter.',
      icon: 'gl_vortex',
      cooldown: 0,
      target: 'enemy',
      effects: [
        { type: 'damage', mult: 0.95 },
        { type: 'turnMeter', amount: 20, target: 'self', when: 'onCrit' },
      ],
      fx: { kind: 'ranged', projectile: 'projectiles/shuriken-flight', impact: 'projectiles/shuriken-impact', sfxCast: 'bow_attack', sfxHit: 'sword_impact_hit', shake: 0.15 },
      upgrades: BASIC_UPGRADES,
    },
  },
];
