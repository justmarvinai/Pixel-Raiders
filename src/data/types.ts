/** Shared content types. Data files hold records of these; the engine interprets them. */

/**
 * Visual school of a champion's skills: tile colour and effects. No gameplay effect
 * (a poison alchemist can sit on the nature tile). Advantage comes from Affinity.
 */
export type Element = 'fire' | 'frost' | 'nature' | 'storm' | 'light' | 'shadow';
/** Combat alignment. Might beats Guile, Guile beats Arcana, Arcana beats Might; Rift is neutral. */
export type Affinity = 'might' | 'guile' | 'arcana' | 'rift';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
/** Gear goes one step further than champions: Mythical (red) drops only from Raids. */
export type GearRarity = Rarity | 'mythical';
export type Role = 'attacker' | 'defender' | 'support' | 'controller';

export type StatKey = 'hp' | 'atk' | 'def' | 'spd' | 'critRate' | 'critDmg' | 'acc' | 'res';
export type Stats = Record<StatKey, number>;

/**
 * Modifiers contributed by statuses, auras, gear and the skill tree.
 * `*Pct` values are fractions (0.25 = +25%) and add up within the battle.
 */
export interface Mods {
  hpPct: number;
  atkPct: number;
  defPct: number;
  spdPct: number;
  /** Flat percentage points. */
  critRate: number;
  critDmg: number;
  acc: number;
  res: number;
  dmgDealtPct: number;
  dmgTakenPct: number;
  healReceivedPct: number;
  /** Fraction of the damage an action deals that heals the attacker. */
  lifesteal: number;
  /** Chance to counterattack when hit (the best of this and any Counter status applies). */
  counter: number;
  /** Extra damage against elites and bosses. */
  bossDmgPct: number;
  /** Extra damage against enemies the attacker's affinity beats. */
  advDmgPct: number;
  /** Extra damage against enemies below `BALANCE.combat.executeBelow` of their HP. */
  executeDmgPct: number;
  /** Heals and shields the unit casts are this much stronger. */
  healDonePct: number;
}

export type StatusId =
  // debuffs
  | 'burn'
  | 'poison'
  | 'bleed'
  | 'freeze'
  | 'stun'
  | 'shock'
  | 'slow'
  | 'weaken'
  | 'armorBreak'
  | 'mark'
  | 'curse'
  | 'silence'
  | 'provoke'
  // buffs
  | 'atkUp'
  | 'defUp'
  | 'haste'
  | 'critUp'
  | 'shield'
  | 'regen'
  | 'counter'
  | 'reflect'
  | 'immunity'
  | 'fortify'
  | 'veil'
  // champion-specific stacking buffs
  | 'crystalMight'
  | 'plating'
  | 'enrage'
  // raid bosses
  | 'raidEnrage'
  | 'souls';

export interface StatusDef {
  id: StatusId;
  name: string;
  kind: 'buff' | 'debuff';
  desc: string;
  /** Icon name in the UI atlas. */
  icon: string;
  color: string;
  /** Defaults to 1. Re-applying adds a stack up to this and refreshes duration. */
  maxStacks?: number;
  /** Stat modifiers, per stack. */
  mods?: Partial<Mods>;
  /** Bearer loses its turn. */
  skipTurn?: boolean;
  /** Chance per turn to lose the turn (Shock). */
  skipChance?: number;
  /** Damage at the start of the bearer's turn, per stack. */
  dot?: { pctMaxHp?: number; atkMult?: number };
  /** Healing at the start of the bearer's turn. */
  hot?: { pctMaxHp: number };
  /** Bearer must target the applier with single-target attacks. */
  provoke?: boolean;
  /** Bearer can only use its basic attack. */
  silence?: boolean;
  /** New debuffs are blocked. */
  immunity?: boolean;
  /** HP cannot drop below 1. */
  fortify?: boolean;
  /** Cannot be chosen by single-target attacks while other targets exist. */
  veil?: boolean;
  /** Chance to counterattack with the basic attack when hit. */
  counterChance?: number;
  /** Fraction of damage taken returned to the attacker. */
  reflectPct?: number;
  /** Damage dealt x this for every stack, multiplying (a raid boss's Fury grows faster and faster). */
  dmgMult?: number;
  /** Cannot be cleansed or dispelled, and does not expire (stacking passives). */
  permanent?: boolean;
  /** Looping VFX on the bearer. */
  aura?: string;
  /** One-shot VFX when applied. */
  applyFx?: string;
}

/** Who an effect lands on. */
export type TargetRule =
  /** Single enemy: marked > provoker > random. */
  | 'enemy'
  | 'enemyLowestHp'
  | 'enemyHighestAtk'
  | 'allEnemies'
  /** `count` picks with repetition spread over living enemies. */
  | 'randomEnemies'
  /** A random enemy other than the primary target. */
  | 'otherEnemy'
  | 'self'
  | 'allAllies'
  | 'allyLowestHp'
  /** The units hit by this action's damage so far. Default for riders. */
  | 'hitTargets'
  /** Passive context: the unit that caused the trigger (attacker, dead ally, crit ally...). */
  | 'source'
  /**
   * Raid formations stand in rows (front, middle, back). A single enemy from the
   * foremost row that still stands; without rows, like 'enemy'.
   */
  | 'enemyFront'
  /** Every enemy in the foremost row that still stands; without rows, all enemies. */
  | 'frontRow'
  /** Every enemy in the rearmost row that still stands; without rows, all enemies. */
  | 'backRow';

export type EffectCondition =
  /** This action killed at least one target. */
  | 'onKill'
  /** This action landed at least one crit. */
  | 'onCrit';

interface EffectCommon {
  target?: TargetRule;
  /** 0..1, defaults to 1. For statuses this is the base chance before resistance. */
  chance?: number;
  when?: EffectCondition;
}

export type Effect =
  | (EffectCommon & {
      type: 'damage';
      mult: number;
      /** Scaling stat, default 'atk'. */
      stat?: 'atk' | 'def' | 'hp';
      hits?: number;
      /** For 'randomEnemies'. */
      count?: number;
      /** Fraction of target DEF ignored. */
      ignoreDef?: number;
      /** Extra multiplier when the target is below a HP fraction. */
      execute?: { below: number; mult: number };
    })
  | (EffectCommon & {
      type: 'heal';
      /** Fraction of the *target's* max HP. */
      pctMaxHp?: number;
      /** Multiple of the caster's ATK. */
      atkMult?: number;
      /** Fraction of the damage dealt by this action, split across targets. */
      ofDamage?: number;
    })
  | (EffectCommon & { type: 'status'; status: StatusId | '$signature'; turns: number; stacks?: number })
  | (EffectCommon & { type: 'shield'; /** Fraction of the caster's max HP. */ pctMaxHp: number; turns: number })
  | (EffectCommon & { type: 'turnMeter'; /** Percentage points, may be negative. */ amount: number })
  | (EffectCommon & { type: 'cleanse'; count: number })
  | (EffectCommon & { type: 'revive'; pctHp: number })
  | (EffectCommon & { type: 'extraTurn' });

/** How the renderer stages a skill. All ids are VFX ids (`family/effect[@variant]`) or SFX ids. */
export interface SkillFx {
  /** melee: dash to the target. ranged: fire a projectile. cast: stay put, effect appears. */
  kind: 'melee' | 'ranged' | 'cast';
  /** On the caster as it winds up. */
  cast?: string;
  /** Flight loop for ranged skills. */
  projectile?: string;
  /** On each target per hit. */
  impact?: string;
  /** Once, centred on the target group (AoE). */
  area?: string;
  /** On each ally affected by a heal/buff/shield effect. */
  ally?: string;
  sfxCast?: string;
  sfxHit?: string;
  /** 0..1 camera shake on impact. */
  shake?: number;
  /** Signature moment: backdrop dims, name banner, small camera punch. */
  cutIn?: boolean;
}

export interface SkillUpgrade {
  /** Shown in UI, e.g. "Damage +10%". */
  label: string;
  dmgPct?: number;
  chancePct?: number;
  healPct?: number;
  cooldown?: number;
}

export interface SkillDef {
  id: string;
  name: string;
  desc: string;
  /** UI: glyph icon name (gl_*). */
  icon: string;
  /** Turns between uses. 0 = basic attack. */
  cooldown: number;
  /** Primary target rule used to pick who the animation aims at. */
  target: TargetRule;
  effects: Effect[];
  /** AI: only use when true. */
  useWhen?: { allyBelowHp?: number; enemiesAtLeast?: number };
  fx: SkillFx;
  upgrades?: SkillUpgrade[];
}

export type PassiveTrigger =
  | 'waveStart'
  | 'turnStart'
  | 'onKill'
  | 'onCrit'
  | 'onDamaged'
  | 'onAllyCrit'
  | 'onAllyDeath'
  | 'onEnemyDeath'
  | 'onHpBelow'
  /** After the owner's own action on its turn (not counterattacks). `hitTargets` are the units it hit. */
  | 'afterAction';

export interface PassiveDef {
  id: string;
  name: string;
  desc: string;
  icon: string;
  triggers?: {
    on: PassiveTrigger;
    effects: Effect[];
    chance?: number;
    /** Max activations per wave. */
    perWave?: number;
    /** For 'onHpBelow'. */
    hpBelow?: number;
    /** For 'onEnemyDeath': only if the dead unit carried this status. */
    deadHad?: StatusId;
    fx?: string;
    /** No name banner when it fires (frequent, small effects such as a heal every turn). */
    quiet?: boolean;
    /** For 'turnStart': only on every n-th turn of the owner (raid enrage). */
    every?: number;
  }[];
  /** Always-on modifiers while the owner is alive. */
  aura?: { scope: 'self' | 'allies'; mods: Partial<Mods> };
  immune?: StatusId[];
  /** Turn meter cannot be pushed back (raid bosses). */
  immuneTm?: boolean;
  /** Damage taken from enemies that carry `status` changes by `dmgTakenPct` (-0.15 = 15% less). */
  guard?: { status: StatusId; dmgTakenPct: number };
}

export interface ChampionDef {
  id: string;
  name: string;
  title: string;
  rarity: Rarity;
  affinity: Affinity;
  element: Element;
  role: Role;
  lore: string;
  /** Sprite folder id in public/assets/units. */
  sprite: string;
  /** Multiplies the sprite colour (0xRRGGBB). Tells champions apart while they share the placeholder sprite. */
  tint?: number;
  /** Per-champion multipliers on the role template. Use sparingly, with a comment. */
  statBias?: Partial<Record<StatKey, number>>;
  /** Answers no shard: joins only as a questline reward (src/data/quests.ts). */
  questOnly?: boolean;
  basic: SkillDef;
  skill?: SkillDef;
  passive?: PassiveDef;
}

export type EnemyRank = 'normal' | 'elite' | 'midboss' | 'boss' | 'dummy' | 'raid';

export interface EnemyDef {
  id: string;
  name: string;
  rank: EnemyRank;
  sprite: string;
  /** Visual scale relative to a hero. */
  scale: number;
  /** Multiplies the sprite colour (0xRRGGBB); stage themes may override. */
  tint?: number;
  /** Overrides the stage's affinity (bosses). */
  affinity?: Affinity;
  /** Multipliers on the enemy base stats for the wave. */
  stat: Record<'hp' | 'atk' | 'def' | 'spd', number> & Partial<Record<'critRate' | 'critDmg' | 'acc' | 'res', number>>;
  basic: SkillDef;
  skills?: SkillDef[];
  passive?: PassiveDef;
}

export interface StageDef {
  id: string;
  name: string;
  /** Backdrop theme id in public/assets/backdrops. */
  backdrop: string;
  /** Affinity of this stage's enemies. */
  affinity: Affinity;
  /** Debuff used by this stage's Hexers and bosses. */
  signature: StatusId;
  /** How long the stage debuff lasts, when not what the skill says (Freeze lasts one turn). */
  signatureTurns?: number;
  ambience: string;
  /** Audio id of the stage's battle music (the bosses share one theme). */
  music: string;
  pool: string[];
  /** The enemy at the boss's side in the wave-50 and wave-100 fights. */
  escort: string;
  /** Leads every 10th wave. */
  elite: string;
  /** Wave 50. */
  midboss: string;
  /** Wave 100. */
  boss: string;
  /** Gear sets that drop more often on this stage (three). */
  gearSets: GearSetId[];
}

// -------------------------------------------------------------------- gear

export type GearSlot = 'weapon' | 'helmet' | 'chestplate' | 'gauntlets' | 'boots' | 'shield';

/**
 * What gear adds to a champion. Flat `hp`/`atk`/`def` add to the stat, the `*Pct`
 * keys multiply the champion's own stat, the rest add points.
 */
export type GearStat = 'hp' | 'atk' | 'def' | 'hpPct' | 'atkPct' | 'defPct' | 'spdPct' | 'spd' | 'critRate' | 'critDmg' | 'acc' | 'res';

/** Which bag items Mass Sell or Mass Salvage takes. Worn and locked items are never taken. */
export interface GearFilter {
  rarities: GearRarity[];
  /** Items with at most this many stars. */
  maxStars: number;
  /** Items upgraded at most this far (+0..+20). */
  maxLevel: number;
  slots: GearSlot[];
  sets: GearSetId[];
  /** Main stats that may go. */
  mains: GearStat[];
  /** An item with any of these substats is kept. */
  keepSubs: GearStat[];
}

export type GearSetId =
  | 'warcry'
  | 'ironhide'
  | 'immortal'
  | 'swiftfoot'
  | 'keen_eye'
  | 'executioner'
  | 'truesight'
  | 'warding'
  | 'bulwark'
  | 'ember_guard'
  | 'lifedrinker'
  | 'relentless'
  | 'retaliation'
  | 'stunlock';

export interface GearStatDef {
  /** Short label: ATK, ATK%, C.RATE. */
  label: string;
  /** Stat icon in the UI atlas. */
  icon: string;
  /** Fractions shown as percent (0.1 = 10%). */
  pct: boolean;
  /** Which star curve the stat follows (GEAR.starScale). */
  curve: 'flat' | 'rel';
  /** Main stat at 6 stars and +20, for stats a slot can have as its main stat. */
  main?: number;
  /** One substat roll at 6 stars and average quality, for stats that roll as substats. */
  sub?: number;
}

export interface GearSetDef {
  id: GearSetId;
  name: string;
  /** Pieces for the bonus. Two-piece bonuses stack: three pairs give it three times. */
  pieces: 2 | 4;
  /** One line for tooltips and item cards. */
  desc: string;
  /** Stat bonus per completed set. */
  stats?: Partial<Record<GearStat, number>>;
  /** In-battle effect while at least one set is complete (it does not stack). */
  passive?: PassiveDef;
  /** Rough worth of the passive, as a fraction of the wearer's power (squad power, auto-equip). */
  power?: number;
}
