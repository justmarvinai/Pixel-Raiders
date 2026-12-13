import type { EnemyDef, SkillDef } from './types';

/**
 * Enemies. `stat` multiplies the wave's enemy base stats (see scaling.ts).
 * '$signature' resolves to the stage's signature debuff.
 *
 * Normal enemies have their own art and come in five roles, which the stage
 * pools mix: baseline melee (Footsoldier, Wretch), slow heavies (Thrall,
 * Marauder), fast critters (Skitterfang, Lurker, Archer), the Cultist, who
 * spreads the stage debuff, and the Husk, who heals. Elites and bosses still
 * use the placeholder sprite and tell themselves apart by tint and scale.
 */

/** The enemy art used until an enemy has its own. Only this sprite takes the stage's `enemyTint`. */
export const PLACEHOLDER_ENEMY_SPRITE = 'placeholderenemie';
const SPRITE = PLACEHOLDER_ENEMY_SPRITE;

const strike = (id: string, name: string, mult: number, impact = 'impacts/hit-spark', sfxHit = 'sword_impact_hit'): SkillDef => ({
  id,
  name,
  desc: 'Attacks one enemy.',
  icon: 'gl_slash',
  cooldown: 0,
  target: 'enemy',
  effects: [{ type: 'damage', mult }],
  fx: { kind: 'melee', impact, sfxCast: 'sword_attack', sfxHit, shake: 0.15 },
});

const list: EnemyDef[] = [
  // ------------------------------------------------- baseline melee
  {
    id: 'footsoldier',
    name: 'Forsaken Footsoldier',
    rank: 'normal',
    sprite: 'forsakenfootsoldier',
    scale: 1,
    stat: { hp: 1, atk: 1, def: 1, spd: 1 },
    basic: strike('footsoldier_basic', 'Rusted Blade', 1, 'impacts/hit-spark', 'sword_blocked'),
  },
  {
    id: 'wretch',
    name: 'Chain Wretch',
    rank: 'normal',
    sprite: 'chainwretch',
    scale: 1,
    stat: { hp: 0.95, atk: 1, def: 0.95, spd: 1.05 },
    basic: {
      ...strike('wretch_basic', 'Hook and Chain', 0.95, 'melee/whip-crack'),
      desc: 'Attacks one enemy. 15% chance to Slow for 2 turns.',
      icon: 'gl_chain',
      effects: [
        { type: 'damage', mult: 0.95 },
        { type: 'status', status: 'slow', turns: 2, chance: 0.15 },
      ],
    },
  },
  // ---------------------------------------------------- slow heavies
  {
    id: 'thrall',
    name: 'Ironbound Thrall',
    rank: 'normal',
    sprite: 'ironboundthrall',
    scale: 1.15,
    stat: { hp: 1.9, atk: 1.25, def: 1.2, spd: 0.82 },
    basic: { ...strike('thrall_basic', 'Iron Fist', 1.15, 'melee/hammer-smash', 'stone_land'), icon: 'gl_fist' },
  },
  {
    id: 'marauder',
    name: 'Bloodfang Marauder',
    rank: 'normal',
    sprite: 'bloodfangmarauder',
    scale: 1.15,
    stat: { hp: 1.75, atk: 1.3, def: 1, spd: 0.88 },
    basic: { ...strike('marauder_basic', 'Spiked Club', 1.15, 'melee/hammer-smash'), icon: 'gl_smash' },
  },
  // --------------------------------------------------- fast critters
  {
    id: 'skitterfang',
    name: 'Skitterfang',
    rank: 'normal',
    sprite: 'skitterfang',
    scale: 0.95,
    stat: { hp: 0.7, atk: 1.1, def: 0.7, spd: 1.3, critRate: 25 },
    basic: {
      ...strike('skitterfang_basic', 'Twin Claws', 0.55, 'melee/shadow-claw'),
      desc: 'Attacks one enemy twice.',
      icon: 'gl_claw',
      effects: [{ type: 'damage', mult: 0.55, hits: 2 }],
    },
  },
  {
    id: 'lurker',
    name: 'Mire Lurker',
    rank: 'normal',
    sprite: 'mirelurker',
    scale: 1.05,
    stat: { hp: 0.8, atk: 1, def: 0.75, spd: 1.2, critRate: 20 },
    basic: {
      ...strike('lurker_basic', 'Venom Tongue', 0.95, 'nature/acid-splash', 'waterspray'),
      desc: 'Attacks one enemy. 25% chance to Poison for 2 turns.',
      icon: 'gl_poison',
      effects: [
        { type: 'damage', mult: 0.95 },
        { type: 'status', status: 'poison', turns: 2, chance: 0.25 },
      ],
    },
  },
  {
    id: 'archer',
    name: 'Bonebound Archer',
    rank: 'normal',
    sprite: 'boneboundarcher',
    scale: 1,
    stat: { hp: 0.65, atk: 1.15, def: 0.65, spd: 1.2, critRate: 25 },
    basic: {
      id: 'archer_basic',
      name: 'Bone Bolt',
      desc: 'Shoots one enemy.',
      icon: 'gl_arrow',
      cooldown: 0,
      target: 'enemy',
      effects: [{ type: 'damage', mult: 1 }],
      fx: { kind: 'ranged', projectile: 'projectiles/arrow-flight', impact: 'projectiles/arrow-impact', sfxCast: 'bow_attack', sfxHit: 'sword_impact_hit', shake: 0.12 },
    },
  },
  // ------------------------------------------------- debuff and heal
  {
    id: 'cultist',
    name: 'Ashen Cultist',
    rank: 'normal',
    sprite: 'ashencultist',
    scale: 1,
    stat: { hp: 0.8, atk: 0.9, def: 0.8, spd: 1.05, acc: 30 },
    basic: {
      id: 'cultist_basic',
      name: 'Ashen Hex',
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
    id: 'husk',
    name: 'Rotten Husk',
    rank: 'normal',
    sprite: 'rottenhusk',
    scale: 1,
    stat: { hp: 0.85, atk: 0.7, def: 0.9, spd: 1, res: 20 },
    basic: { ...strike('husk_basic', 'Rotting Claws', 0.7, 'melee/shadow-claw'), icon: 'gl_claw' },
    skills: [
      {
        id: 'husk_heal',
        name: 'Grave Bloom',
        desc: 'Bursts with spores that knit the most wounded ally back together.',
        icon: 'gl_heart',
        cooldown: 3,
        target: 'allyLowestHp',
        useWhen: { allyBelowHp: 0.75 },
        effects: [{ type: 'heal', pctMaxHp: 0.18, target: 'allyLowestHp' }],
        fx: { kind: 'cast', cast: 'nature/spore-burst', ally: 'nature/bloom-heal', sfxCast: 'firebuff' },
      },
    ],
  },
  // ------------------------------------------- elites and bosses
  {
    id: 'elite',
    name: 'Warleader',
    rank: 'elite',
    sprite: SPRITE,
    scale: 1.4,
    tint: 0xffe08a,
    stat: { hp: 8, atk: 0.85, def: 1.2, spd: 1, res: 30 },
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
    stat: { hp: 74, atk: 0.35, def: 1.1, spd: 1, res: 60, acc: 30 },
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
    stat: { hp: 95, atk: 0.3, def: 1.1, spd: 1, res: 80, acc: 50 },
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
