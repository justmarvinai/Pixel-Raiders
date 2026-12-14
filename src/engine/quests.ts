/**
 * Goals and what they pay: daily and weekly quests, challenge tiers, the Path
 * of the Raider and event points. Pure functions over the account, shared by
 * the game store and the simulator. Like account.ts, functions that change
 * the account do so in place; callers pass a copy.
 */
import type { Drops } from '@/data/currencies';
import { CHAMPION_BY_ID } from '@/data/champions';
import { addDrops } from '@/data/economy';
import { EVENTS, type EventDef, type EventId } from '@/data/events';
import { CHALLENGES, DAILY, PATH_STEPS, QUEST_TRAINING_TALLY, WEEKLY, type ChallengeTier, type Goal, type MeasureId, type PathStep, type QuestDef, type QuestSet, type Tally, type TallyId } from '@/data/quests';
import { NO_MODS, type RuleMods } from '@/data/rules';
import type { Rarity } from '@/data/types';
import { addCurrencies, heroPower, joinChampion, tally, type Account } from './account';
export { zeroTally } from './account';
import { gainArtifact, squadGold, type ArtifactItem } from './artifacts';
import { eventAt, type Clock } from './calendar';
import { treeRules, treeTotals } from './skilltree';

const ownedOf = (acc: Account, rarity: Rarity) => Object.keys(acc.heroes).filter((id) => CHAMPION_BY_ID[id]?.rarity === rarity).length;
const best = (values: number[]) => values.reduce((a, b) => Math.max(a, b), 0);

/** The squad's power, gear and Skill Tree included. */
export const squadPower = (acc: Pick<Account, 'team' | 'heroes' | 'gear' | 'tree' | 'artifacts'>) => acc.team.reduce((n, id) => n + (acc.heroes[id] ? heroPower(acc, id) : 0), 0);

/** The number a goal compares with its target. */
export function measure(acc: Account, id: MeasureId): number {
  const heroes = Object.values(acc.heroes);
  switch (id) {
    case 'cleared':
      return acc.cleared;
    case 'commander':
      return acc.player.level;
    case 'owned':
      return heroes.length;
    case 'ownedEpic':
      return ownedOf(acc, 'epic');
    case 'ownedLegendary':
      return ownedOf(acc, 'legendary');
    case 'squadSize':
      return acc.team.filter((id) => acc.heroes[id]).length;
    case 'squadPower':
      return squadPower(acc);
    case 'heroLevel':
      return best(heroes.map((h) => h.level));
    case 'heroStars':
      return best(heroes.map((h) => h.stars));
    case 'heroAwaken':
      return best(heroes.map((h) => h.awaken));
    case 'gearWorn':
      return acc.gear.filter((g) => g.owner && acc.team.includes(g.owner)).length;
    case 'gearLevel':
      return best(acc.gear.map((g) => g.level));
    case 'gearStars':
      return best(acc.gear.map((g) => g.stars));
    case 'gearAwaken':
      return best(acc.gear.map((g) => g.awaken));
    case 'artifactsWorn':
      return acc.artifacts.filter((a) => a.owner && acc.team.includes(a.owner)).length;
    case 'artifactKinds':
      return new Set(acc.artifacts.map((a) => a.def)).size;
    default:
      return acc.stats[id] ?? 0;
  }
}

export const goalMet = (acc: Account, goal: Goal) => measure(acc, goal.measure) >= goal.target;

// ------------------------------------------------------------ daily, weekly

export type Period = 'day' | 'week';
export const QUEST_SETS: Record<Period, QuestSet> = { day: DAILY, week: WEEKLY };

/** What a tally counted since the account's day or week began. */
const sincePeriod = (acc: Account, period: Period, id: TallyId) => Math.max(0, (acc.stats[id] ?? 0) - (acc.quests[period].base[id] ?? 0));

/** How far a daily or weekly quest is: what was counted since its day or week began, training included. */
export function questValue(acc: Account, period: Period, q: QuestDef): number {
  const training = QUEST_TRAINING_TALLY[q.tally];
  return sincePeriod(acc, period, q.tally) + (training ? sincePeriod(acc, period, training) : 0);
}
export const questClaimed = (acc: Account, period: Period, id: string) => acc.quests[period].done.includes(id);
export const questReady = (acc: Account, period: Period, q: QuestDef) => !questClaimed(acc, period, q.id) && questValue(acc, period, q) >= q.target;

export function claimQuest(acc: Account, period: Period, id: string): Drops | null {
  const q = QUEST_SETS[period].quests.find((x) => x.id === id);
  if (!q || !questReady(acc, period, q)) return null;
  acc.quests[period].done.push(id);
  addCurrencies(acc, q.reward);
  return q.reward;
}

/** Quests of a day or week claimed so far. */
export const questsClaimed = (acc: Account, period: Period) => QUEST_SETS[period].quests.filter((q) => questClaimed(acc, period, q.id)).length;

/** The chest of a day or week opens once enough of its quests (`need`) have been claimed. */
export const chestReady = (acc: Account, period: Period) => !acc.quests[period].chest && questsClaimed(acc, period) >= QUEST_SETS[period].need;

export function claimChest(acc: Account, period: Period): Drops | null {
  if (!chestReady(acc, period)) return null;
  const chest = QUEST_SETS[period].chest;
  acc.quests[period].chest = true;
  addCurrencies(acc, chest);
  tally(acc, period === 'day' ? 'dailyChests' : 'weeklyChests');
  return chest;
}

/** Claim every quest of a day or week that is ready, then its chest if it opens. */
export function claimPeriod(acc: Account, period: Period): Drops {
  const out: Drops = {};
  for (const q of QUEST_SETS[period].quests) {
    const r = claimQuest(acc, period, q.id);
    if (r) addDrops(out, r);
  }
  const chest = claimChest(acc, period);
  if (chest) addDrops(out, chest);
  return out;
}

// ------------------------------------------------------------------- events

/** The event the account is counting points for, or null before Events open. */
export function accountEvent(acc: Account): EventDef | null {
  const id = acc.quests.event.key.split('@')[0] as EventId;
  return EVENTS[id] ?? null;
}

/** What the running event changes about the rules (nothing before Events open). */
export function eventMods(acc: Account): RuleMods {
  const def = accountEvent(acc);
  return def?.mods ? { ...NO_MODS, ...def.mods } : NO_MODS;
}

/** The rules as they stand: the running event, the Skill Tree and the squad's artifacts (Merchant's Ledger) together. */
export function ruleMods(acc: Account): RuleMods {
  const e = eventMods(acc);
  const t = treeRules(treeTotals(acc.tree));
  return { ...t, gold: e.gold * t.gold * (1 + squadGold(acc)), summon: e.summon, upgradeGold: e.upgradeGold, gearRolls: e.gearRolls };
}

export function eventPoints(acc: Account): number {
  const def = accountEvent(acc);
  if (!def) return 0;
  const base = acc.quests.event.base;
  let points = 0;
  for (const [id, per] of Object.entries(def.points) as [keyof Tally, number][]) points += per * Math.max(0, (acc.stats[id] ?? 0) - (base[id] ?? 0));
  return points;
}

/** Reward tiers reached but not yet claimed. */
export function eventTiersReady(acc: Account): number {
  const def = accountEvent(acc);
  if (!def) return 0;
  const points = eventPoints(acc);
  return def.track.filter((t, i) => i >= acc.quests.event.claimed && points >= t.points).length;
}

/** Claim every reward tier reached. */
export function claimEvent(acc: Account): Drops {
  const def = accountEvent(acc);
  const out: Drops = {};
  if (!def) return out;
  const points = eventPoints(acc);
  while (acc.quests.event.claimed < def.track.length && points >= def.track[acc.quests.event.claimed].points) {
    addDrops(out, def.track[acc.quests.event.claimed].reward);
    acc.quests.event.claimed++;
  }
  addCurrencies(acc, out);
  return out;
}

// ----------------------------------------------------------------- rollover

export interface Rollover {
  /** Rewards that were ready when their day, week or event ended, paid out rather than lost. */
  drops: Drops;
  day: boolean;
  week: boolean;
  event: boolean;
}

/**
 * Start a new day, week or event when the clock has moved on. Quests count
 * from the moment their day or week starts for the account; an event counts
 * only once Events are open (`eventsOpen`).
 */
export function rollPeriods(acc: Account, clock: Clock, eventsOpen: boolean): Rollover {
  const out: Rollover = { drops: {}, day: false, week: false, event: false };
  const roll = (period: Period, key: number) => {
    const p = acc.quests[period];
    if (p.key === key) return false;
    // Key 0: the account never had a day or week yet (a new game, or a save from before quests).
    if (p.key !== 0) addDrops(out.drops, claimPeriod(acc, period));
    acc.quests[period] = { key, base: { ...acc.stats }, done: [], chest: false };
    return true;
  };
  out.day = roll('day', clock.day);
  out.week = roll('week', clock.week);
  const key = eventsOpen ? eventAt(clock.day).key : '';
  if (acc.quests.event.key !== key) {
    addDrops(out.drops, claimEvent(acc));
    acc.quests.event = { key, base: { ...acc.stats }, claimed: 0 };
    out.event = true;
  }
  return out;
}

// --------------------------------------------------------------- challenges

export const CHALLENGE_TIERS: ChallengeTier[] = CHALLENGES.flatMap((c) => c.tiers);
export const challengeClaimed = (acc: Account, id: string) => acc.quests.challenges.includes(id);
export const challengeReady = (acc: Account, t: ChallengeTier) => !challengeClaimed(acc, t.id) && goalMet(acc, t.goal);

export function claimChallenge(acc: Account, id: string): Drops | null {
  const t = CHALLENGE_TIERS.find((x) => x.id === id);
  if (!t || !challengeReady(acc, t)) return null;
  acc.quests.challenges.push(id);
  addCurrencies(acc, t.reward);
  return t.reward;
}

// ------------------------------------------------------- Path of the Raider

/** The step the questline is on, or null once every chapter is done. */
export const pathCurrent = (acc: Account) => PATH_STEPS[acc.quests.path] ?? null;
export const pathReady = (acc: Account) => {
  const cur = pathCurrent(acc);
  return !!cur && goalMet(acc, cur.step.goal);
};

export interface PathClaim {
  step: PathStep;
  reward: Drops;
  /** The champion who joined, if the step brings one. */
  joined?: { id: string; isNew: boolean; soulfire: number };
  /** The artifact the step brought, if any. */
  artifact?: ArtifactItem;
}

export function claimPath(acc: Account): PathClaim | null {
  const cur = pathCurrent(acc);
  if (!cur || !goalMet(acc, cur.step.goal)) return null;
  addCurrencies(acc, cur.step.reward);
  const res: PathClaim = { step: cur.step, reward: cur.step.reward };
  if (cur.step.champion) res.joined = { id: cur.step.champion, ...joinChampion(acc, cur.step.champion, ruleMods(acc)) };
  if (cur.step.artifact) res.artifact = gainArtifact(acc, cur.step.artifact);
  acc.quests.path += 1;
  return res;
}

// ------------------------------------------------------------------- badges

/** Quests, chests and the questline step ready to claim. */
export function questsReady(acc: Account, questsOpen: boolean): number {
  let n = pathReady(acc) ? 1 : 0;
  if (!questsOpen) return n;
  for (const period of ['day', 'week'] as const) {
    n += QUEST_SETS[period].quests.filter((q) => questReady(acc, period, q)).length;
    if (chestReady(acc, period)) n++;
  }
  return n;
}

export const challengesReady = (acc: Account) => CHALLENGE_TIERS.filter((t) => challengeReady(acc, t)).length;
