import type { Effect, EnemyDef, PassiveDef, SkillDef, SkillFx, StatusId } from './types';

/**
 * Enemies. `stat` multiplies the wave's enemy base stats (see scaling.ts).
 * '$signature' resolves to the stage's signature debuff.
 *
 * Normal enemies have their own art and come in five roles, which the stage
 * pools mix: baseline melee (Footsoldier, Wretch), slow heavies (Thrall,
 * Marauder), fast critters (Skitterfang, Lurker, Archer), the Cultist, who
 * spreads the stage debuff, and the Husk, who heals. Each stage theme has its
 * own elite, mid-boss and boss (below); they still use the placeholder sprite
 * and tell themselves apart by tint and scale.
 */

/** The enemy art used until an enemy has its own. */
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

// ------------------------------------------------ elites and bosses

/*
 * One elite (every 10th wave), one mid-boss (wave 50) and one stage boss
 * (wave 100) per stage theme. A rank's numbers are the same on every stage,
 * so how hard a stage is stays in the stage curve (scaling.ts); they differ in
 * name, colour (the placeholder sprite multiplied by `tint`) and kit. Every
 * kit has a move that hits the whole squad with the stage's debuff, and every
 * boss a heavy blow for the squad's strongest attacker with a twist of its own.
 */
const ELITE = { rank: 'elite', sprite: SPRITE, scale: 1.4, stat: { hp: 8, atk: 0.85, def: 1.2, spd: 1, res: 30 } } as const;
const MIDBOSS = { rank: 'midboss', sprite: SPRITE, scale: 1.75, stat: { hp: 74, atk: 0.35, def: 1.1, spd: 1, res: 60, acc: 30 } } as const;
const BOSS = { rank: 'boss', sprite: SPRITE, scale: 2.15, stat: { hp: 95, atk: 0.3, def: 1.1, spd: 1, res: 80, acc: 50 } } as const;

/** Hits the whole squad, with a chance of a debuff. */
function sweep(id: string, name: string, desc: string, o: { cooldown: number; mult: number; status: StatusId; chance: number; turns?: number; icon: string; fx: SkillFx }): SkillDef {
  return {
    id,
    name,
    desc,
    icon: o.icon,
    cooldown: o.cooldown,
    target: 'allEnemies',
    effects: [
      { type: 'damage', mult: o.mult, target: 'allEnemies' },
      { type: 'status', status: o.status, turns: o.turns ?? 2, chance: o.chance },
    ],
    fx: o.fx,
  };
}

const elite = (id: string, name: string, tint: number, basic: SkillDef, skill: SkillDef): EnemyDef => ({ ...ELITE, id, name, tint, basic, skills: [skill] });

const midboss = (id: string, name: string, tint: number, basic: SkillDef, skill: SkillDef, passive: Partial<PassiveDef> = {}): EnemyDef => ({
  ...MIDBOSS,
  id,
  name,
  tint,
  basic,
  skills: [skill],
  passive: { id: `${id}_passive`, name: 'Unshakable', desc: 'Immune to Stun, Freeze and Provoke.', icon: 'gl_shield', immune: ['stun', 'freeze', 'provoke'], ...passive },
});

const boss = (id: string, name: string, tint: number, basic: SkillDef, skills: [SkillDef, SkillDef]): EnemyDef => ({
  ...BOSS,
  id,
  name,
  tint,
  basic,
  skills,
  passive: {
    id: `${id}_passive`,
    name: 'Tyrant',
    desc: 'Immune to Stun, Freeze and Provoke. Enrages below 50% HP.',
    icon: 'gl_crown',
    immune: ['stun', 'freeze', 'provoke'],
    triggers: [{ on: 'onHpBelow', hpBelow: 0.5, perWave: 1, effects: [{ type: 'status', status: 'enrage', turns: 99, target: 'self' }], fx: 'telegraphs/boss-roar-wave' }],
  },
});

/** A boss's heavy blow on the squad's strongest attacker, with a rider. */
function blow(id: string, name: string, desc: string, mult: number, rider: Effect[], fx: SkillFx, icon = 'gl_skull'): SkillDef {
  return { id, name, desc, icon, cooldown: 3, target: 'enemyHighestAtk', effects: [{ type: 'damage', mult, target: 'enemyHighestAtk' }, ...rider], fx };
}

const specials: EnemyDef[] = [
  // --------------------------------------------- Greenreach Plains: Shock
  elite(
    'warleader',
    'Warleader',
    0xffe08a,
    strike('warleader_basic', 'Cleave', 1.1, 'melee/sword-combo'),
    sweep('warleader_sweep', 'Rallying Sweep', 'Hits all enemies. 35% chance to Shock for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'shock',
      chance: 0.35,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'telegraphs/attack-glint', area: 'impacts/shockwave-ring', impact: 'impacts/hit-spark', sfxCast: 'sword_unsheath', sfxHit: 'sword_impact_hit', shake: 0.5 },
    }),
  ),
  midboss(
    'garrow',
    'Garrow the Reaver',
    0xff9a9a,
    strike('garrow_basic', 'Reaver’s Axe', 1.15, 'melee/axe-smear'),
    sweep('garrow_arc', 'Reaping Arc', 'Hits all enemies. 45% chance to Shock for 2 turns.', {
      cooldown: 3,
      mult: 0.8,
      status: 'shock',
      chance: 0.45,
      icon: 'gl_smash',
      fx: { kind: 'cast', cast: 'telegraphs/ground-crack-warn', area: 'melee/greatsword-sweep', impact: 'impacts/crater-impact', sfxCast: 'sword_unsheath', sfxHit: 'rock_meteor_swarm', shake: 0.9 },
    }),
  ),
  boss('varn', 'Stormcaller Varn', 0x9ec4ff, strike('varn_basic', 'Storm Mace', 1.2, 'lightning/static-burst', 'spell_impact'), [
    sweep('varn_thunderhead', 'Thunderhead', 'Lightning strikes all enemies. 50% chance to Shock for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'shock',
      chance: 0.5,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'lightning/lightning-cast', area: 'lightning/thunderclap', impact: 'lightning/lightning-strike', sfxCast: 'portcullis_gate', sfxHit: 'rock_meteor_swarm', shake: 1 },
    }),
    blow(
      'varn_skyfall',
      'Skyfall Strike',
      'A crushing blow on the strongest enemy. 70% chance of Armor Break for 2 turns.',
      1.6,
      [{ type: 'status', status: 'armorBreak', turns: 2, chance: 0.7 }],
      { kind: 'melee', cast: 'telegraphs/attack-glint', impact: 'lightning/lightning-strike', area: 'impacts/ground-slam', sfxCast: 'sword_unsheath', sfxHit: 'rock_meteor_throw', shake: 0.9 },
    ),
  ]),

  // -------------------------------------------------- Whisperwood: Poison
  elite(
    'thornback',
    'Thornback Stalker',
    0xb9e6a0,
    { ...strike('thornback_basic', 'Raking Claws', 0.55, 'melee/shadow-claw'), desc: 'Attacks one enemy twice.', icon: 'gl_claw', effects: [{ type: 'damage', mult: 0.55, hits: 2 }] },
    sweep('thornback_volley', 'Thorn Volley', 'Hits all enemies. 35% chance to Poison for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'poison',
      chance: 0.35,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'nature/nature-cast', area: 'nature/thorn-wall', impact: 'projectiles/thorn-shot-impact', sfxCast: 'bow_attack', sfxHit: 'sword_impact_hit', shake: 0.4 },
    }),
  ),
  midboss(
    'thornhide',
    'Thornhide Alpha',
    0xc8b48c,
    { ...strike('thornhide_basic', 'Gore', 1.15, 'melee/uppercut'), icon: 'gl_fist' },
    sweep('thornhide_howl', 'Bramble Howl', 'Hits all enemies. 45% chance to Poison for 2 turns.', {
      cooldown: 3,
      mult: 0.8,
      status: 'poison',
      chance: 0.45,
      icon: 'gl_smash',
      fx: { kind: 'cast', cast: 'telegraphs/boss-roar-wave', area: 'nature/leaf-storm', impact: 'impacts/hit-spark@venom', sfxCast: 'rock_wall', sfxHit: 'sword_impact_hit', shake: 0.7 },
    }),
    { name: 'Thornhide', desc: 'Immune to Stun, Freeze and Provoke. 20% chance to strike back when hit.', aura: { scope: 'self', mods: { counter: 0.2 } } },
  ),
  boss('rootmother', 'The Rootmother', 0x8ee08a, strike('rootmother_basic', 'Lashing Vine', 1.2, 'nature/vine-snare'), [
    sweep('rootmother_roots', 'Strangling Roots', 'Roots burst under all enemies. 50% chance to Poison for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'poison',
      chance: 0.5,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'nature/nature-cast', area: 'nature/earth-spike', impact: 'nature/vine-snare', sfxCast: 'rock_wall', sfxHit: 'rock_meteor_swarm', shake: 1 },
    }),
    blow(
      'rootmother_lance',
      'Thorn Lance',
      'Impales the strongest enemy. 70% chance of 2 stacks of Poison for 2 turns.',
      1.5,
      [{ type: 'status', status: 'poison', turns: 2, stacks: 2, chance: 0.7 }],
      { kind: 'ranged', cast: 'nature/nature-cast', projectile: 'projectiles/thorn-shot-flight', impact: 'projectiles/thorn-shot-impact', sfxCast: 'bow_attack', sfxHit: 'sword_impact_hit', shake: 0.6 },
    ),
  ]),

  // ---------------------------------------------------- Scorched Dunes: Burn
  elite(
    'dune_reaver',
    'Dune Reaver',
    0xffc890,
    strike('dune_reaver_basic', 'Sand Scimitar', 1.1, 'melee/quickdraw-slash@ember'),
    sweep('dune_reaver_gale', 'Scouring Gale', 'Hits all enemies. 35% chance to Burn for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'burn',
      chance: 0.35,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'telegraphs/attack-glint', area: 'wind/wind-slash-wave', impact: 'impacts/hit-spark', sfxCast: 'sword_unsheath', sfxHit: 'firespray', shake: 0.5 },
    }),
  ),
  midboss(
    'khet',
    'Sandscour Khet',
    0xffb070,
    strike('khet_basic', 'Sunblade', 1.15, 'melee/greatsword-sweep@ember'),
    sweep('khet_sandscour', 'Sandscour', 'Hits all enemies. 45% chance to Burn for 2 turns.', {
      cooldown: 3,
      mult: 0.8,
      status: 'burn',
      chance: 0.45,
      icon: 'gl_smash',
      fx: { kind: 'cast', cast: 'telegraphs/ground-crack-warn', area: 'nature/fissure', impact: 'impacts/crater-impact', sfxCast: 'rock_wall', sfxHit: 'rock_meteor_swarm', shake: 0.8 },
    }),
  ),
  boss('sutekh', 'Ashen Pharaoh Sutekh', 0xffd860, strike('sutekh_basic', 'Crook of Ash', 1.2, 'fire/fireball-impact', 'fireball'), [
    sweep('sutekh_decree', 'Sunfire Decree', 'Fire rains on all enemies. 50% chance to Burn for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'burn',
      chance: 0.5,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'fire/fire-cast', area: 'explosions/fire-nova', impact: 'fire/fireball-impact', sfxCast: 'firebuff', sfxHit: 'firespray', shake: 1 },
    }),
    blow(
      'sutekh_curse',
      'Curse of the Sands',
      'Strikes the strongest enemy. 60% chance to Silence for 2 turns.',
      1.5,
      [{ type: 'status', status: 'silence', turns: 2, chance: 0.6 }],
      { kind: 'cast', cast: 'shadow/hex-sigil', impact: 'shadow/curse', sfxCast: 'ice_throw', sfxHit: 'spell_impact', shake: 0.6 },
      'gl_eye',
    ),
  ]),

  // --------------------------------------------- Hollowdeep Caverns: Weaken
  elite(
    'gloomcaller',
    'Gloomcaller',
    0xb0a0ff,
    {
      id: 'gloomcaller_basic',
      name: 'Gloom Bolt',
      desc: 'Shoots one enemy.',
      icon: 'gl_eye',
      cooldown: 0,
      target: 'enemy',
      effects: [{ type: 'damage', mult: 1.1 }],
      fx: { kind: 'ranged', projectile: 'projectiles/shadow-bolt-flight', impact: 'projectiles/shadow-bolt-impact', sfxCast: 'ice_throw', sfxHit: 'spell_impact', shake: 0.15 },
    },
    sweep('gloomcaller_gloom', 'Creeping Gloom', 'Hits all enemies. 35% chance to Weaken for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'weaken',
      chance: 0.35,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'shadow/shadow-cast', area: 'shadow/shadow-burst', impact: 'impacts/hit-spark@void', sfxCast: 'ice_throw', sfxHit: 'spell_impact', shake: 0.4 },
    }),
  ),
  midboss(
    'gloom_warden',
    'The Gloom Warden',
    0x9ab0ff,
    { ...strike('gloom_warden_basic', 'Warden’s Maul', 1.15, 'melee/hammer-smash', 'stone_land'), icon: 'gl_smash' },
    sweep('gloom_warden_fall', 'Gloomfall', 'Hits all enemies. 45% chance to Weaken for 2 turns.', {
      cooldown: 3,
      mult: 0.8,
      status: 'weaken',
      chance: 0.45,
      icon: 'gl_smash',
      fx: { kind: 'cast', cast: 'telegraphs/ground-crack-warn', area: 'nature/rockfall', impact: 'impacts/rock-shatter', sfxCast: 'rock_wall', sfxHit: 'rock_meteor_swarm', shake: 0.9 },
    }),
  ),
  boss('devourer', 'Umbral Devourer', 0xc080ff, { ...strike('devourer_basic', 'Maw', 1.2, 'melee/shadow-claw'), icon: 'gl_claw' }, [
    sweep('devourer_dark', 'Swallowing Dark', 'Darkness closes over all enemies. 50% chance to Weaken for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'weaken',
      chance: 0.5,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'telegraphs/boss-roar-wave', area: 'shadow/void-implosion', impact: 'impacts/hit-spark@void', sfxCast: 'portcullis_gate', sfxHit: 'spell_impact', shake: 1 },
    }),
    blow(
      'devourer_devour',
      'Devour',
      'Bites the strongest enemy and heals for half the damage dealt.',
      1.5,
      [{ type: 'heal', ofDamage: 0.5, target: 'self' }],
      { kind: 'melee', cast: 'telegraphs/attack-glint', impact: 'shadow/soul-drain', sfxCast: 'sword_unsheath', sfxHit: 'sword_impact_hit', shake: 0.8 },
      'gl_claw',
    ),
  ]),

  // -------------------------------------------------------- Mirefen: Slow
  elite(
    'bog_brute',
    'Bog Brute',
    0x9ad6c0,
    { ...strike('bog_brute_basic', 'Mud Club', 1.1, 'melee/hammer-smash', 'stone_land'), icon: 'gl_smash' },
    sweep('bog_brute_slam', 'Mire Slam', 'Hits all enemies. 35% chance to Slow for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'slow',
      chance: 0.35,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'telegraphs/attack-glint', area: 'nature/mud-splash', impact: 'impacts/slime-splat', sfxCast: 'sword_unsheath', sfxHit: 'waterspray', shake: 0.5 },
    }),
  ),
  midboss(
    'murl',
    'Bogfather Murl',
    0xa8c890,
    { ...strike('murl_basic', 'Bog Fist', 1.15, 'melee/uppercut', 'waterspray'), icon: 'gl_fist' },
    sweep('murl_mudslide', 'Mudslide', 'Hits all enemies. 45% chance to Slow for 2 turns.', {
      cooldown: 3,
      mult: 0.8,
      status: 'slow',
      chance: 0.45,
      icon: 'gl_smash',
      fx: { kind: 'cast', cast: 'telegraphs/ground-crack-warn', area: 'water/water-geyser', impact: 'impacts/slime-splat', sfxCast: 'wave_attack', sfxHit: 'waterspray', shake: 0.8 },
    }),
  ),
  boss('matron', 'The Drowned Matron', 0x80d0d0, strike('matron_basic', 'Drowning Grasp', 1.2, 'water/water-whip', 'waterspray'), [
    sweep('matron_tide', 'Black Tide', 'A black wave breaks over all enemies. 50% chance to Slow for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'slow',
      chance: 0.5,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'water/water-cast', area: 'water/tidal-wave', impact: 'water/water-splash', sfxCast: 'wave_attack', sfxHit: 'waterspray', shake: 1 },
    }),
    blow(
      'matron_undertow',
      'Undertow',
      'Drags the strongest enemy under: heavy damage and 50% of its turn meter lost.',
      1.5,
      [{ type: 'turnMeter', amount: -50 }],
      { kind: 'cast', cast: 'water/water-cast', impact: 'water/water-jet', sfxCast: 'wave_attack', sfxHit: 'waterspray', shake: 0.7 },
    ),
  ]),

  // --------------------------------------------- Frostspire Tundra: Freeze
  elite(
    'rimeguard',
    'Rimeguard Captain',
    0xc8e8ff,
    strike('rimeguard_basic', 'Frostbitten Blade', 1.1, 'melee/greatsword-sweep@frost'),
    sweep('rimeguard_wind', 'Shatterwind', 'Hits all enemies. 35% chance to Freeze for 1 turn.', {
      cooldown: 4,
      mult: 0.85,
      status: 'freeze',
      chance: 0.35,
      turns: 1,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'ice/ice-cast', area: 'ice/frost-nova', impact: 'impacts/hit-spark@frost', sfxCast: 'ice_throw', sfxHit: 'ice_freeze', shake: 0.5 },
    }),
  ),
  midboss(
    'hrothgar',
    'Hrothgar Icebreaker',
    0xe0f0ff,
    { ...strike('hrothgar_basic', 'Glacier Hammer', 1.15, 'melee/hammer-smash', 'ice_wall'), icon: 'gl_smash' },
    sweep('hrothgar_avalanche', 'Avalanche', 'Hits all enemies. 45% chance to Freeze for 1 turn.', {
      cooldown: 3,
      mult: 0.8,
      status: 'freeze',
      chance: 0.45,
      turns: 1,
      icon: 'gl_smash',
      fx: { kind: 'cast', cast: 'telegraphs/ground-crack-warn', area: 'ice/icicle-rain', impact: 'ice/ice-shatter', sfxCast: 'ice_barrage', sfxHit: 'ice_wall', shake: 0.9 },
    }),
  ),
  boss(
    'ysvara',
    'Ysvara, the Rime Queen',
    0x90e0ff,
    {
      id: 'ysvara_basic',
      name: 'Rime Shard',
      desc: 'Shoots one enemy.',
      icon: 'gl_arrow',
      cooldown: 0,
      target: 'enemy',
      effects: [{ type: 'damage', mult: 1.2 }],
      fx: { kind: 'ranged', projectile: 'projectiles/ice-shard-flight', impact: 'projectiles/ice-shard-impact', sfxCast: 'ice_throw', sfxHit: 'ice_freeze', shake: 0.15 },
    },
    [
      sweep('ysvara_winter', 'Endless Winter', 'A killing frost on all enemies. 50% chance to Freeze for 1 turn.', {
        cooldown: 4,
        mult: 0.85,
        status: 'freeze',
        chance: 0.5,
        turns: 1,
        icon: 'gl_burst',
        fx: { kind: 'cast', cast: 'ice/ice-cast', area: 'explosions/frost-explosion', impact: 'ice/freeze-encase', sfxCast: 'ice_barrage', sfxHit: 'ice_freeze', shake: 1 },
      }),
      blow(
        'ysvara_spear',
        'Glacial Spear',
        'Impales the strongest enemy. 70% chance to Slow for 2 turns.',
        1.5,
        [{ type: 'status', status: 'slow', turns: 2, chance: 0.7 }],
        { kind: 'ranged', cast: 'ice/ice-cast', projectile: 'projectiles/ice-shard-flight', impact: 'ice/ice-spike', sfxCast: 'ice_throw', sfxHit: 'ice_wall', shake: 0.8 },
      ),
    ],
  ),

  // ------------------------------------------------- Emberfall: Armor Break
  elite(
    'ashbound',
    'Ashbound Ravager',
    0xff9060,
    strike('ashbound_basic', 'Searing Axe', 1.1, 'melee/axe-smear', 'torch_impact'),
    sweep('ashbound_storm', 'Cinder Storm', 'Hits all enemies. 35% chance of Armor Break for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'armorBreak',
      chance: 0.35,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'fire/fire-cast', area: 'fire/flame-ring', impact: 'fire/fireball-impact', sfxCast: 'firebuff', sfxHit: 'firespray', shake: 0.5 },
    }),
  ),
  midboss(
    'gorrak',
    'Cinderjaw Gorrak',
    0xff7040,
    { ...strike('gorrak_basic', 'Slag Fist', 1.15, 'melee/uppercut', 'torch_impact'), icon: 'gl_fist' },
    sweep('gorrak_slam', 'Magma Slam', 'Hits all enemies. 45% chance of Armor Break for 2 turns.', {
      cooldown: 3,
      mult: 0.8,
      status: 'armorBreak',
      chance: 0.45,
      icon: 'gl_smash',
      fx: { kind: 'cast', cast: 'telegraphs/ground-crack-warn', area: 'fire/lava-burst', impact: 'impacts/crater-impact', sfxCast: 'rock_wall', sfxHit: 'rock_meteor_swarm', shake: 0.9 },
    }),
  ),
  boss('magmaros', 'Magmaros, the Molten Heart', 0xff5030, strike('magmaros_basic', 'Molten Grip', 1.2, 'fire/incinerate', 'fireball'), [
    sweep('magmaros_caldera', 'Caldera Burst', 'Molten rock falls on all enemies. 50% chance of Armor Break for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'armorBreak',
      chance: 0.5,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'telegraphs/boss-roar-wave', area: 'fire/meteor-strike', impact: 'fire/fireball-impact', sfxCast: 'portcullis_gate', sfxHit: 'rock_meteor_swarm', shake: 1 },
    }),
    blow(
      'magmaros_lance',
      'Lava Lance',
      'A pillar of fire on the strongest enemy. 70% chance to Burn for 2 turns.',
      1.5,
      [{ type: 'status', status: 'burn', turns: 2, chance: 0.7 }],
      { kind: 'cast', cast: 'fire/fire-cast', impact: 'fire/fire-pillar', sfxCast: 'firebuff', sfxHit: 'fireball', shake: 0.8 },
    ),
  ]),

  // ------------------------------------------------- Sunken Coast: Bleed
  elite(
    'corsair',
    'Tidebound Corsair',
    0x90c8e0,
    strike('corsair_basic', 'Barnacle Cutlass', 1.1, 'melee/dagger-slash'),
    sweep('corsair_flurry', 'Cutlass Flurry', 'Hits all enemies. 35% chance to Bleed for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'bleed',
      chance: 0.35,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'telegraphs/attack-glint', area: 'melee/spin-slash', impact: 'impacts/blood-splat', sfxCast: 'sword_unsheath', sfxHit: 'sword_impact_hit', shake: 0.5 },
    }),
  ),
  midboss(
    'saltgrave',
    'Captain Saltgrave',
    0xc0d8c0,
    { ...strike('saltgrave_basic', 'Boarding Hook', 1.15, 'melee/whip-crack'), icon: 'gl_chain' },
    sweep('saltgrave_broadside', 'Broadside', 'Hits all enemies. 45% chance to Bleed for 2 turns.', {
      cooldown: 3,
      mult: 0.8,
      status: 'bleed',
      chance: 0.45,
      icon: 'gl_smash',
      fx: { kind: 'cast', cast: 'telegraphs/aoe-line-warn', area: 'explosions/barrel-explosion', impact: 'impacts/hit-spark', sfxCast: 'portcullis_gate', sfxHit: 'rock_meteor_swarm', shake: 0.9 },
    }),
  ),
  boss('kraag', 'Kraag, Tyrant of the Tides', 0x60b8c0, { ...strike('kraag_basic', 'Coral Maul', 1.2, 'melee/hammer-smash', 'waterspray'), icon: 'gl_smash' }, [
    sweep('kraag_riptide', 'Riptide', 'The sea tears at all enemies. 50% chance to Bleed for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'bleed',
      chance: 0.5,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'water/water-cast', area: 'water/water-geyser', impact: 'water/water-splash', sfxCast: 'wave_attack', sfxHit: 'waterspray', shake: 1 },
    }),
    blow(
      'kraag_depths',
      'Crushing Depths',
      'A crushing blow on the strongest enemy. 35% chance to Stun for 1 turn.',
      1.5,
      [{ type: 'status', status: 'stun', turns: 1, chance: 0.35 }],
      { kind: 'melee', cast: 'telegraphs/attack-glint', impact: 'impacts/ground-slam', area: 'water/water-splash', sfxCast: 'wave_attack', sfxHit: 'rock_meteor_throw', shake: 0.9 },
    ),
  ]),

  // ------------------------------------------------------- Gravemoor: Curse
  elite(
    'bone_knight',
    'Bone Knight',
    0xe8e0c8,
    strike('bone_knight_basic', 'Grave Blade', 1.1, 'melee/sword-combo'),
    sweep('bone_knight_storm', 'Bone Storm', 'Hits all enemies. 35% chance to Curse for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'curse',
      chance: 0.35,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'shadow/shadow-cast', area: 'shadow/bone-spike-erupt', impact: 'shadow/bone-shatter', sfxCast: 'sword_unsheath', sfxHit: 'sword_impact_hit', shake: 0.5 },
    }),
  ),
  midboss(
    'morrow',
    'Sexton Morrow',
    0xa8a8c8,
    { ...strike('morrow_basic', 'Grave Spade', 1.15, 'melee/hammer-smash', 'chop'), icon: 'gl_smash' },
    sweep('morrow_rites', 'Last Rites', 'Hits all enemies. 45% chance to Curse for 2 turns.', {
      cooldown: 3,
      mult: 0.8,
      status: 'curse',
      chance: 0.45,
      icon: 'gl_skull',
      fx: { kind: 'cast', cast: 'shadow/hex-sigil', area: 'shadow/grave-rise', impact: 'shadow/curse', sfxCast: 'gate_close', sfxHit: 'spell_impact', shake: 0.7 },
    }),
  ),
  boss('mortheon', 'Mortheon the Unburied', 0x9070c0, strike('mortheon_basic', 'Death’s Touch', 1.2, 'shadow/soul-drain', 'spell_impact'), [
    sweep('mortheon_requiem', 'Requiem', 'The dead rise against all enemies. 50% chance to Curse for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'curse',
      chance: 0.5,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'shadow/necro-summon-circle', area: 'explosions/shadow-explosion', impact: 'impacts/hit-spark@void', sfxCast: 'portcullis_gate', sfxHit: 'spell_impact', shake: 1 },
    }),
    blow(
      'mortheon_harvest',
      'Soul Harvest',
      'Rips at the strongest enemy’s soul. 70% chance to Mark for 2 turns.',
      1.5,
      [{ type: 'status', status: 'mark', turns: 2, chance: 0.7 }],
      { kind: 'cast', cast: 'shadow/shadow-cast', impact: 'shadow/soul-harvest', sfxCast: 'ice_throw', sfxHit: 'spell_impact', shake: 0.8 },
    ),
  ]),

  // -------------------------------------------------- Skyreach Citadel: Mark
  elite(
    'templar',
    'Sunsworn Templar',
    0xffe8a0,
    strike('templar_basic', 'Gilded Blade', 1.1, 'melee/greatsword-sweep@holy'),
    sweep('templar_arc', 'Radiant Arc', 'Hits all enemies. 35% chance to Mark for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'mark',
      chance: 0.35,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'holy/holy-cast', area: 'holy/holy-nova', impact: 'impacts/hit-spark@spirit', sfxCast: 'sword_unsheath', sfxHit: 'spell_impact', shake: 0.5 },
    }),
  ),
  midboss(
    'aurel',
    'Aurel, the Gilded Sentinel',
    0xfff0c0,
    strike('aurel_basic', 'Sentinel’s Spear', 1.15, 'melee/spear-thrust'),
    sweep('aurel_judgement', 'Gilded Judgement', 'Hits all enemies. 45% chance to Mark for 2 turns.', {
      cooldown: 3,
      mult: 0.8,
      status: 'mark',
      chance: 0.45,
      icon: 'gl_smash',
      fx: { kind: 'cast', cast: 'telegraphs/ground-crack-warn', area: 'holy/holy-sword-fall', impact: 'holy/holy-smite', sfxCast: 'sword_unsheath', sfxHit: 'rock_meteor_swarm', shake: 0.9 },
    }),
  ),
  boss('ithriel', 'Ithriel, the Last Ascendant', 0xfff4d0, strike('ithriel_basic', 'Dawnblade', 1.2, 'melee/spin-slash@holy'), [
    sweep('ithriel_fall', 'Heaven’s Fall', 'Light falls on all enemies. 50% chance to Mark for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'mark',
      chance: 0.5,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'holy/holy-cast', area: 'explosions/holy-explosion', impact: 'holy/holy-smite', sfxCast: 'portcullis_gate', sfxHit: 'rock_meteor_swarm', shake: 1 },
    }),
    blow(
      'ithriel_lance',
      'Divine Lance',
      'A beam of light on the strongest enemy. 70% chance to Weaken for 2 turns.',
      1.6,
      [{ type: 'status', status: 'weaken', turns: 2, chance: 0.7 }],
      { kind: 'cast', cast: 'holy/holy-cast', impact: 'holy/divine-beam', sfxCast: 'firebuff', sfxHit: 'spell_impact', shake: 0.8 },
    ),
  ]),

  // ------------------------------------------------------ the prologue
  boss('echo_warden', 'The Echo Warden', 0x9f607a, strike('echo_warden_basic', 'Ruinous Blow', 1.2, 'melee/axe-smear'), [
    sweep('echo_warden_cataclysm', 'Cataclysm', 'Devastates all enemies. 50% chance to Weaken for 2 turns.', {
      cooldown: 4,
      mult: 0.85,
      status: 'weaken',
      chance: 0.5,
      icon: 'gl_burst',
      fx: { kind: 'cast', cast: 'telegraphs/boss-roar-wave', area: 'explosions/big-explosion', impact: 'impacts/crater-impact', sfxCast: 'portcullis_gate', sfxHit: 'rock_meteor_swarm', shake: 1 },
    }),
    blow(
      'echo_warden_skullsplitter',
      'Skullsplitter',
      'A crushing blow on the strongest enemy. 70% chance of Armor Break for 2 turns.',
      1.6,
      [{ type: 'status', status: 'armorBreak', turns: 2, chance: 0.7 }],
      { kind: 'melee', cast: 'telegraphs/attack-glint', impact: 'melee/hammer-smash', area: 'impacts/ground-slam', sfxCast: 'sword_unsheath', sfxHit: 'rock_meteor_throw', shake: 0.9 },
    ),
  ]),
];

export const ENEMIES = Object.fromEntries([...list, ...specials].map((e) => [e.id, e])) as Record<string, EnemyDef>;
