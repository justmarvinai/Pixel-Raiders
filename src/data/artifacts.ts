/**
 * Artifacts: a champion wears one, from 3 blue stars on. They come only from
 * raid chests and never level: each gives one or two strong boons and takes
 * something back with one or two banes, so the right artifact depends on the
 * champion, its gear and the rest of the squad. Rules: src/engine/artifacts.ts
 * (the items) and src/engine/account.ts (wearing and selling them).
 */
import type { GearRarity, GearStat, PassiveDef } from './types';

export type ArtifactRarity = Exclude<GearRarity, 'common'>;
export const ARTIFACT_RARITIES: ArtifactRarity[] = ['rare', 'epic', 'legendary', 'mythical'];

export type ArtifactId =
  | 'ledger'
  | 'lens'
  | 'thorns'
  | 'hexdoll'
  | 'glassheart'
  | 'bloodfang'
  | 'hourglass'
  | 'brand'
  | 'bell'
  | 'banner'
  | 'phoenix'
  | 'echo'
  | 'locket'
  | 'storm'
  | 'voidcrown'
  | 'worldheart';

export interface ArtifactDef {
  id: ArtifactId;
  name: string;
  rarity: ArtifactRarity;
  /** UI icon (tools/art/ui/icons-artifacts.ts). */
  icon: string;
  lore: string;
  /** A word on who wears it well, for building around it. */
  hint: string;
  /** What it gives and what it takes, in the player's words (one or two of each). */
  boons: string[];
  banes: string[];
  /** Added to the wearer's stats the way gear stats are (`*Pct` are fractions). */
  stats?: Partial<Record<GearStat, number>>;
  /** In battle, on the march and in raids. */
  passive?: PassiveDef;
  /** In battle, only on the march. */
  march?: PassiveDef;
  /** In battle, only in raids. */
  raid?: PassiveDef;
  /** Places the wearer fills in the squad and in raid formations (1 when not set). */
  places?: number;
  /** Extra wave gold (fraction) while the wearer marches in the squad; several wearers add up. */
  gold?: number;
  /** The wearer's champion XP is multiplied by this. */
  xp?: number;
  /** Power bonus (fraction) for what the stats do not show. */
  power: number;
}

export const ARTIFACT_RULES = {
  /** Blue stars a champion needs before it can wear an artifact. */
  awaken: 3,
  /** Gold for selling one. */
  sell: { rare: 3000, epic: 10000, legendary: 30000, mythical: 100000 } as Record<ArtifactRarity, number>,
  /** Chance that a raid chest holds an artifact, by chest tier (1 = the smallest chest, 5 = the kill). */
  chance: [0.05, 0.08, 0.12, 0.2, 0.35],
  /** Which rarity it is, by chest tier: the artifact is then any one of that rarity. */
  rarity: [
    { rare: 70, epic: 25, legendary: 5, mythical: 0 },
    { rare: 62, epic: 28, legendary: 9, mythical: 1 },
    { rare: 54, epic: 31, legendary: 12, mythical: 3 },
    { rare: 45, epic: 33, legendary: 17, mythical: 5 },
    { rare: 36, epic: 34, legendary: 22, mythical: 8 },
  ] as Record<ArtifactRarity, number>[],
};

const aura = (id: ArtifactId, name: string, desc: string, mods: NonNullable<PassiveDef['aura']>['mods']): PassiveDef => ({ id: `ar_${id}`, name, desc, icon: `ar_${id}`, aura: { scope: 'self', mods } });

const list: ArtifactDef[] = [
  // ------------------------------------------------------------------ rare
  {
    id: 'ledger',
    name: "Merchant's Ledger",
    rarity: 'rare',
    icon: 'ar_ledger',
    lore: 'Every coin the squad earns is written down twice.',
    hint: 'On a support that deals little damage anyway: the squad earns more and loses little. Several Ledgers add up.',
    boons: ['+25% gold from waves, training and time away while the wearer is in the squad (several Ledgers add up)'],
    banes: ['The wearer deals 20% less damage'],
    gold: 0.25,
    passive: aura('ledger', "Merchant's Ledger", 'Deals 20% less damage.', { dmgDealtPct: -0.2 }),
    power: -0.12,
  },
  {
    id: 'lens',
    name: "Scholar's Lens",
    rarity: 'rare',
    icon: 'ar_lens',
    lore: 'Through it, every fight reads like a lesson.',
    hint: 'For a champion just ascended back to level 1, or a new one catching up. Swap it for something stronger at the level cap.',
    boons: ['The wearer earns double champion XP: back to its level cap fast after ascending'],
    banes: ['ATK and DEF -15%'],
    stats: { atkPct: -0.15, defPct: -0.15 },
    xp: 2,
    power: 0,
  },
  {
    id: 'thorns',
    name: 'Thornhide Idol',
    rarity: 'rare',
    icon: 'ar_thorns',
    lore: 'Carved from a bramble that bit back.',
    hint: 'On a sturdy front-liner that is hit often. With a provoker or the Warden\'s Bell, every strike can be answered.',
    boons: ['30% chance to strike back when hit', 'DEF +20%'],
    banes: ['SPD -20%'],
    stats: { defPct: 0.2, spdPct: -0.2 },
    passive: aura('thorns', 'Thornhide Idol', '30% chance to strike back when hit.', { counter: 0.3 }),
    power: 0.08,
  },
  {
    id: 'hexdoll',
    name: 'Hex Doll',
    rarity: 'rare',
    icon: 'ar_hexdoll',
    lore: 'Whoever strikes its bearer feels the pins.',
    hint: 'On whoever takes the most hits: the front line, or a provoker. Every enemy that strikes it hits softer for a while.',
    boons: ['Enemies that hit the wearer are Weakened for 2 turns (ATK -30%)'],
    banes: ['The wearer takes 20% more damage'],
    passive: {
      id: 'ar_hexdoll',
      name: 'Hex Doll',
      desc: 'Enemies that hit it are Weakened for 2 turns. Takes 20% more damage.',
      icon: 'ar_hexdoll',
      triggers: [{ on: 'onDamaged', quiet: true, effects: [{ type: 'status', status: 'weaken', turns: 2, target: 'source' }] }],
      aura: { scope: 'self', mods: { dmgTakenPct: 0.2 } },
    },
    power: 0.03,
  },

  // ------------------------------------------------------------------ epic
  {
    id: 'glassheart',
    name: 'Glass Heart',
    rarity: 'epic',
    icon: 'ar_glassheart',
    lore: 'Beats fast, hits hard, breaks easily.',
    hint: 'On a damage dealer in the back row, with crit gear. A shield-giver or a healer keeps the glass in one piece.',
    boons: ['ATK +40%', 'Crit Damage +40%'],
    banes: ['HP -35%'],
    stats: { atkPct: 0.4, critDmg: 40, hpPct: -0.35 },
    power: 0,
  },
  {
    id: 'bloodfang',
    name: 'Bloodfang Charm',
    rarity: 'epic',
    icon: 'ar_bloodfang',
    lore: "A wolf's tooth that is never quite clean.",
    hint: 'On a fast attacker that hits many enemies at once: more hits mean more healing and more Bleed.',
    boons: ['Heals for 20% of the damage it deals', 'Its attacks have a 30% chance to cause Bleed for 2 turns'],
    banes: ['The wearer takes 15% more damage'],
    passive: {
      id: 'ar_bloodfang',
      name: 'Bloodfang Charm',
      desc: 'Heals for 20% of the damage it deals; 30% chance to cause Bleed. Takes 15% more damage.',
      icon: 'ar_bloodfang',
      triggers: [{ on: 'afterAction', chance: 0.3, quiet: true, effects: [{ type: 'status', status: 'bleed', turns: 2, target: 'hitTargets' }] }],
      aura: { scope: 'self', mods: { lifesteal: 0.2, dmgTakenPct: 0.15 } },
    },
    power: 0.05,
  },
  {
    id: 'hourglass',
    name: 'Hourglass of Haste',
    rarity: 'epic',
    icon: 'ar_hourglass',
    lore: 'The sand runs up for whoever holds it.',
    hint: 'On the champion whose skill should come first: an opening blow to all, a buff or a shield before the enemy moves.',
    boons: ['Starts every fight with a full turn meter', 'SPD +15%'],
    banes: ['DEF -25%'],
    stats: { spdPct: 0.15, defPct: -0.25 },
    passive: {
      id: 'ar_hourglass',
      name: 'Hourglass of Haste',
      desc: 'Starts every fight with a full turn meter.',
      icon: 'ar_hourglass',
      triggers: [{ on: 'waveStart', fx: 'status/haste', effects: [{ type: 'turnMeter', amount: 100, target: 'self' }] }],
    },
    power: 0.05,
  },
  {
    id: 'brand',
    name: "Executioner's Brand",
    rarity: 'epic',
    icon: 'ar_brand',
    lore: 'It glows when something is about to die.',
    hint: 'On a hard hitter in a squad that wears enemies down: it finishes them and is soon ready to act again.',
    boons: ['+60% damage against enemies below 30% HP', 'A kill fills half of its turn meter'],
    banes: ['All its damage -15%'],
    passive: {
      id: 'ar_brand',
      name: "Executioner's Brand",
      desc: '+60% damage against enemies below 30% HP; a kill fills half its turn meter. All its damage -15%.',
      icon: 'ar_brand',
      triggers: [{ on: 'onKill', quiet: true, effects: [{ type: 'turnMeter', amount: 50, target: 'self' }] }],
      aura: { scope: 'self', mods: { executeDmgPct: 0.6, dmgDealtPct: -0.15 } },
    },
    power: 0.03,
  },
  {
    id: 'bell',
    name: "Warden's Bell",
    rarity: 'epic',
    icon: 'ar_bell',
    lore: 'One toll, and every eye turns to the bearer.',
    hint: 'On the toughest Defender, with DEF and HP gear: it takes the first blows while the rest act. Bosses ignore it.',
    boons: ['Every fight starts with all enemies Provoked for 2 turns: they must attack the wearer (bosses ignore it)', 'DEF +30%'],
    banes: ['ATK -40%'],
    stats: { defPct: 0.3, atkPct: -0.4 },
    passive: {
      id: 'ar_bell',
      name: "Warden's Bell",
      desc: 'Provokes all enemies for 2 turns at the start of every fight.',
      icon: 'ar_bell',
      triggers: [{ on: 'waveStart', fx: 'impacts/shockwave-ring', effects: [{ type: 'status', status: 'provoke', turns: 2, target: 'allEnemies' }] }],
    },
    power: 0.05,
  },

  // ------------------------------------------------------------- legendary
  {
    id: 'banner',
    name: "Warlord's Banner",
    rarity: 'legendary',
    icon: 'ar_banner',
    lore: 'Raise it, and the whole line stands taller.',
    hint: 'Four champions 20% stronger, or five as they are? In a raid formation it lifts seven others.',
    boons: ['All allies, the wearer too: HP, ATK, DEF and SPD +20%'],
    banes: ['The wearer fills 2 places in the squad and in raid formations'],
    places: 2,
    passive: {
      id: 'ar_banner',
      name: "Warlord's Banner",
      desc: 'All allies: HP, ATK, DEF and SPD +20%.',
      icon: 'ar_banner',
      aura: { scope: 'allies', mods: { hpPct: 0.2, atkPct: 0.2, defPct: 0.2, spdPct: 0.2 } },
    },
    power: 1,
  },
  {
    id: 'phoenix',
    name: 'Phoenix Feather',
    rarity: 'legendary',
    icon: 'ar_phoenix',
    lore: 'It has burned before. It will burn again.',
    hint: 'On the champion that falls first. HP and DEF gear make the second life last.',
    boons: ['Once per fight, when it drops below 25% HP: heals half its HP and cannot fall below 1 HP for 2 turns'],
    banes: ['HP -20%', 'DEF -15%'],
    stats: { hpPct: -0.2, defPct: -0.15 },
    passive: {
      id: 'ar_phoenix',
      name: 'Phoenix Feather',
      desc: 'Once per fight below 25% HP: heals 50% of its HP and gains Fortify for 2 turns.',
      icon: 'ar_phoenix',
      triggers: [
        {
          on: 'onHpBelow',
          hpBelow: 0.25,
          perWave: 1,
          fx: 'fire/phoenix-burst',
          effects: [
            { type: 'heal', pctMaxHp: 0.5, target: 'self' },
            { type: 'status', status: 'fortify', turns: 2, target: 'self' },
          ],
        },
      ],
    },
    power: 0.12,
  },
  {
    id: 'echo',
    name: 'Echo Mirror',
    rarity: 'legendary',
    icon: 'ar_echo',
    lore: 'What it sees, it does again.',
    hint: 'On a champion with a strong basic attack or a short skill cooldown. Its debuffs land less often, so build it for damage.',
    boons: ['After its own turn: 30% chance to take another turn at once'],
    banes: ['ACC -40: its debuffs are resisted more often'],
    stats: { acc: -40 },
    passive: {
      id: 'ar_echo',
      name: 'Echo Mirror',
      desc: 'After its own turn: 30% chance to take another turn.',
      icon: 'ar_echo',
      triggers: [{ on: 'afterAction', chance: 0.3, fx: 'arcane/time-stop', effects: [{ type: 'extraTurn', target: 'self' }] }],
    },
    power: 0.2,
  },
  {
    id: 'locket',
    name: 'Locket of the Lost',
    rarity: 'legendary',
    icon: 'ar_locket',
    lore: 'Holds a lock of hair from everyone it has saved.',
    hint: 'On a sturdy support that lives to the end of the fight: the first ally to fall comes back.',
    boons: ['Once per fight, when an ally falls: brings them back with 40% HP'],
    banes: ['HP -15%', 'ATK -25%'],
    stats: { hpPct: -0.15, atkPct: -0.25 },
    passive: {
      id: 'ar_locket',
      name: 'Locket of the Lost',
      desc: 'Once per fight, when an ally falls: revives them with 40% HP.',
      icon: 'ar_locket',
      triggers: [{ on: 'onAllyDeath', perWave: 1, fx: 'holy/resurrect', effects: [{ type: 'revive', pctHp: 0.4, target: 'source' }] }],
    },
    power: 0.15,
  },
  {
    id: 'storm',
    name: 'Stormcaller Totem',
    rarity: 'legendary',
    icon: 'ar_storm',
    lore: 'Every third heartbeat, the sky answers.',
    hint: 'On a fast champion: more turns, more lightning. Strongest against the packs of normal waves.',
    boons: ['Every 3rd turn: lightning hits all enemies for 150% ATK, with a 50% chance to Shock them (40% chance to lose a turn)'],
    banes: ['HP -20%'],
    stats: { hpPct: -0.2 },
    passive: {
      id: 'ar_storm',
      name: 'Stormcaller Totem',
      desc: 'Every 3rd turn: lightning hits all enemies for 150% ATK and may Shock them.',
      icon: 'ar_storm',
      triggers: [
        {
          on: 'turnStart',
          every: 3,
          fx: 'lightning/thunderclap',
          effects: [
            { type: 'damage', mult: 1.5, target: 'allEnemies' },
            { type: 'status', status: 'shock', turns: 1, chance: 0.5, target: 'hitTargets' },
          ],
        },
      ],
    },
    power: 0.15,
  },

  // -------------------------------------------------------------- mythical
  {
    id: 'voidcrown',
    name: 'Crown of the Void',
    rarity: 'mythical',
    icon: 'ar_voidcrown',
    lore: "It whispers every enemy's weakness, and drinks its bearer's warmth to do it.",
    hint: 'On a fast champion behind a shield-giver: it cannot be healed, but every enemy is weakened and marked, turn after turn.',
    boons: ['At the start of each of its turns: every enemy is Weakened (ATK -30%) and Marked (takes 25% more damage) for 2 turns'],
    banes: ['The wearer cannot be healed (shields still work)', 'HP -25%'],
    stats: { hpPct: -0.25 },
    passive: {
      id: 'ar_voidcrown',
      name: 'Crown of the Void',
      desc: 'Each turn: Weakens and Marks every enemy for 2 turns. Cannot be healed.',
      icon: 'ar_voidcrown',
      triggers: [
        {
          on: 'turnStart',
          quiet: true,
          effects: [
            { type: 'status', status: 'weaken', turns: 2, target: 'allEnemies' },
            { type: 'status', status: 'mark', turns: 2, target: 'allEnemies' },
          ],
        },
      ],
      aura: { scope: 'self', mods: { healReceivedPct: -1 } },
    },
    power: 0.35,
  },
  {
    id: 'worldheart',
    name: 'Worldheart Shard',
    rarity: 'mythical',
    icon: 'ar_worldheart',
    lore: 'A splinter of the thing the raid bosses guard. Out there, it only hums.',
    hint: 'For raids only: give it to the formation\'s top damage dealer before a raid, and take it off for the march.',
    boons: ['In raids: damage +50% and Crit Rate +25%'],
    banes: ['On the march: damage -30%'],
    raid: aura('worldheart', 'Worldheart Shard', 'In raids: damage +50%, Crit Rate +25%.', { dmgDealtPct: 0.5, critRate: 25 }),
    march: aura('worldheart', 'Worldheart Shard', 'On the march: damage -30%.', { dmgDealtPct: -0.3 }),
    power: -0.2,
  },
];

export const ARTIFACTS = Object.fromEntries(list.map((a) => [a.id, a])) as Record<ArtifactId, ArtifactDef>;
/** In the order the menus show them: by rarity, then as listed. */
export const ARTIFACT_ORDER: ArtifactId[] = list.map((a) => a.id);
