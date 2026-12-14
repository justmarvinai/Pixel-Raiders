/**
 * Raids: Raid Keys, formations, the fight itself and its chests. Pure, like the
 * rest of the engine: the clock comes in as a `Clock`, randomness as an `Rng`.
 * Data: src/data/raids.ts.
 */
import { CHAMPION_BY_ID } from '@/data/champions';
import type { Drops } from '@/data/currencies';
import { RAID_BY_ID, RAID_FURY, RAID_KEYS, RAID_MAX_TURNS, RAID_PLACES, RAID_ROWS, RAID_SQUAD, RAIDS, type RaidChestDef, type RaidDef, type RaidId } from '@/data/raids';
import type { Affinity, PassiveDef } from '@/data/types';
import { addCurrencies, gearOf, heroPower, tally, type Account } from './account';
import { artifactOf, placesFilled, placesOf, rollArtifact, type ArtifactItem } from './artifacts';
import { Battle, type BattleEvent, type UnitSpec } from './battle';
import type { Clock } from './calendar';
import { rollItem, weighted, type GearItem } from './gear';
import type { Rng } from './rng';
import { treeTotals } from './skilltree';
import { heroSpec } from './waves';

/** A formation: champion ids by place (RAID_PLACES), null where nobody stands. */
export type Lineup = (string | null)[];

export interface RaidState {
  /** Keys held when they were last counted (`keyAt`). */
  keys: number;
  /** While not full: when the key now on its way started coming (ms). */
  keyAt: number;
  /** The most damage done in one try, by raid. */
  best: Partial<Record<RaidId, number>>;
  /**
   * German day of the last kill, by raid: the raid is closed for the rest of
   * that day. Never cleared, so it also tells that the boss was beaten once.
   */
  killed: Partial<Record<RaidId, number>>;
  /** The formation last set for each raid. */
  lineups: Partial<Record<RaidId, Lineup>>;
  /** Tries made, in all (seeds the chests). */
  tries: number;
  /**
   * The try being fought, saved when its key is spent: if the game closes
   * mid-fight, the try is fought to its end on the next start and paid
   * (`settleRaid`). The same seed and formation give the same result.
   */
  active: { id: RaidId; seed: number; affinity?: Affinity } | null;
}

export const freshRaids = (now: number): RaidState => ({ keys: RAID_KEYS.max, keyAt: now, best: {}, killed: {}, lineups: {}, tries: 0, active: null });

// ------------------------------------------------------------------- keys

/** Keys at `now`, and when the next one comes (null while full). Does not change the state. */
export function raidKeys(r: Pick<RaidState, 'keys' | 'keyAt'>, now: number): { keys: number; keyAt: number; next: number | null } {
  const { max, everyMs } = RAID_KEYS;
  if (r.keys >= max) return { keys: max, keyAt: now, next: null };
  const gained = Math.floor(Math.max(0, now - r.keyAt) / everyMs);
  const keys = Math.min(max, r.keys + gained);
  if (keys >= max) return { keys, keyAt: now, next: null };
  const keyAt = r.keyAt + gained * everyMs;
  return { keys, keyAt, next: keyAt + everyMs };
}

/** Brings the key count up to `now` (mutates). */
export function refreshKeys(r: RaidState, now: number) {
  const k = raidKeys(r, now);
  r.keys = k.keys;
  r.keyAt = k.keyAt;
}

// ----------------------------------------------------------------- access

/** Killed today (German time): closed until midnight. */
export const raidClosed = (r: Pick<RaidState, 'killed'>, id: RaidId, clock: Pick<Clock, 'berlinDay'>) => r.killed[id] === clock.berlinDay;

/** Killed at least once: Skip and Suggest open for this raid. */
export const raidBeaten = (r: Pick<RaidState, 'killed'>, id: RaidId) => r.killed[id] !== undefined;

/** The boss's affinity on a German day (it changes at midnight, German time). */
export function raidAffinity(raid: RaidDef, berlinDay: number): Affinity {
  const cycle = raid.boss.affinities;
  return cycle[((berlinDay % cycle.length) + cycle.length) % cycle.length];
}

export type RaidBlock = 'level' | 'killed' | 'keys' | 'squad' | 'places';

/** Why a try cannot start now, or null when it can. `places`: the formation fills more places than it has (a Warlord's Banner bearer fills two). */
export function raidBlock(acc: Pick<Account, 'player' | 'artifacts'>, r: RaidState, raid: RaidDef, lineup: Lineup, clock: Clock): RaidBlock | null {
  if (acc.player.level < raid.level) return 'level';
  if (raidClosed(r, raid.id, clock)) return 'killed';
  if (raidKeys(r, clock.now).keys < 1) return 'keys';
  if (!lineup.some(Boolean)) return 'squad';
  if (placesFilled(acc, lineup) > RAID_SQUAD) return 'places';
  return null;
}

/**
 * Spend a key and count the try (mutates). The formation is kept as the raid's
 * and the try is marked active with the seed its fight runs on. False when it cannot start.
 */
export function startRaid(acc: Pick<Account, 'player' | 'stats' | 'artifacts'>, r: RaidState, raid: RaidDef, lineup: Lineup, clock: Clock, seed: number): boolean {
  if (raidBlock(acc, r, raid, lineup, clock)) return false;
  refreshKeys(r, clock.now);
  // Spending from full starts the clock on the next key.
  if (r.keys >= RAID_KEYS.max) r.keyAt = clock.now;
  r.keys -= 1;
  r.tries += 1;
  r.lineups[raid.id] = [...lineup];
  r.active = { id: raid.id, seed, affinity: raidAffinity(raid, clock.berlinDay) };
  tally(acc, 'raids');
  return true;
}

// -------------------------------------------------------------- formation

/** A formation of exactly RAID_SQUAD places, with only champions the player owns, each once. */
export function cleanLineup(heroes: Account['heroes'], lineup: readonly unknown[] | undefined): Lineup {
  const seen = new Set<string>();
  return Array.from({ length: RAID_SQUAD }, (_, i) => {
    const id = lineup?.[i];
    if (typeof id !== 'string' || !heroes[id] || seen.has(id)) return null;
    seen.add(id);
    return id;
  });
}

/**
 * A formation for the player to adjust: the strongest champions (or the ones
 * given), the toughest defenders in front, supports at the back, the rest in
 * the middle. The Suggest button opens once the boss has been beaten
 * (`raidBeaten`); before that a raid starts from the march squad.
 */
export function suggestLineup(acc: Pick<Account, 'heroes' | 'gear' | 'tree' | 'artifacts'>, from?: readonly string[]): Lineup {
  const owned = (from ?? Object.keys(acc.heroes)).filter((id) => acc.heroes[id]).sort((a, b) => heroPower(acc, b) - heroPower(acc, a));
  const squad: string[] = [];
  let places = 0;
  for (const id of owned) {
    const need = placesOf(artifactOf(acc, id));
    if (places + need > RAID_SQUAD) continue;
    squad.push(id);
    places += need;
  }
  const role = (id: string) => CHAMPION_BY_ID[id].role;
  const rows: string[][] = [[], [], []];
  const take = (row: number, pick: (id: string) => boolean) => {
    for (const id of squad) {
      if (rows[row].length >= RAID_ROWS[row].places) return;
      if (!rows.some((r) => r.includes(id)) && pick(id)) rows[row].push(id);
    }
  };
  take(0, (id) => role(id) === 'defender');
  take(2, (id) => role(id) === 'support');
  take(2, (id) => role(id) === 'controller');
  take(1, (id) => role(id) === 'attacker' || role(id) === 'controller');
  for (const row of [1, 0, 2]) take(row, () => true);
  return rows.flatMap((ids, r) => Array.from({ length: RAID_ROWS[r].places }, (_, i) => ids[i] ?? null));
}

// ------------------------------------------------------------------ fight

const rowPassive = (row: number): PassiveDef => {
  const r = RAID_ROWS[row];
  return { id: `raid_row_${r.id}`, name: r.name, desc: r.desc, icon: r.icon, aura: { scope: 'self', mods: r.mods } };
};

/** The formation's champions as battle units, each in its row with the row's bonus. */
export function raidHeroes(acc: Pick<Account, 'heroes' | 'gear' | 'tree' | 'artifacts'>, lineup: Lineup): UnitSpec[] {
  const tree = treeTotals(acc.tree);
  const out: UnitSpec[] = [];
  lineup.forEach((id, place) => {
    if (!id || !acc.heroes[id]) return;
    const row = RAID_PLACES[place];
    const spec = heroSpec(id, acc.heroes[id], place, { gear: gearOf(acc, id), tree, artifact: artifactOf(acc, id), front: 'raid' });
    out.push({ ...spec, row, passives: [...(spec.passives ?? []), rowPassive(row)] });
  });
  return out;
}

export const raidBossUid = (raid: RaidDef) => `r:${raid.id}`;

export function raidBoss(raid: RaidDef, affinity: Affinity): UnitSpec {
  const b = raid.boss;
  return {
    uid: raidBossUid(raid),
    defId: raid.id,
    name: b.name,
    side: 'enemy',
    slot: 0,
    affinity,
    rank: 'raid',
    stats: { ...b.stats },
    skills: [b.basic, ...b.skills],
    passives: [b.passive, RAID_FURY],
    cooldowns: [...b.opening],
    view: { sprite: b.sprite, scale: b.scale },
  };
}

export function raidBattle(raid: RaidDef, heroes: UnitSpec[], seed: number, affinity: Affinity, autoSkills = true): Battle {
  return new Battle({ heroes, enemies: [raidBoss(raid, affinity)], seed, autoSkills, maxTurns: RAID_MAX_TURNS });
}

/**
 * HP the boss lost in these events, to hits, reflected hits and damage over
 * time (shields soak without counting). With `by`, each champion's share is
 * added to it too, by uid (damage over time counts for whoever laid it).
 */
export function bossDamage(events: readonly BattleEvent[], bossUid: string, by?: Record<string, number>): number {
  let d = 0;
  for (const e of events) {
    let source: string;
    if (e.t === 'hit' && e.target === bossUid) source = e.source;
    else if (e.t === 'dot' && e.uid === bossUid) source = e.source;
    else continue;
    d += e.amount;
    if (by) by[source] = (by[source] ?? 0) + e.amount;
  }
  return d;
}

/** Boss turns until its next stack of Fury. */
export const turnsToFury = (bossTurns: number, every: number) => every - (bossTurns % every);

/** Fights a whole try at once (the Skip button, the simulator). */
export function resolveRaid(raid: RaidDef, heroes: UnitSpec[], seed: number, affinity: Affinity): { damage: number; killed: boolean; turns: number; bossTurns: number } {
  const battle = raidBattle(raid, heroes, seed, affinity);
  const uid = raidBossUid(raid);
  let damage = bossDamage(battle.start(), uid);
  while (battle.outcome === 'ongoing') damage += bossDamage(battle.nextTurn(), uid);
  return { damage, killed: battle.outcome === 'win', turns: battle.turnCount, bossTurns: battle.unit(uid).turns };
}

// ----------------------------------------------------------------- chests

/** The chest a try earns: 0 none, 1 to 4 by its damage, 5 for the kill. */
export function chestTier(raid: RaidDef, damage: number, killed: boolean): number {
  if (killed) return raid.chests.length;
  let tier = 0;
  raid.thresholds.forEach((at, i) => {
    if (damage >= at) tier = i + 1;
  });
  return tier;
}

export function rollChest(rng: Rng, chest: RaidChestDef, nextId: () => number): { drops: Drops; gear: GearItem[] } {
  const pieces = rng.int(chest.gear[0], chest.gear[1]);
  const gear = Array.from({ length: pieces }, () => rollItem(rng, nextId(), { rarity: weighted(rng, chest.rarity), stars: rng.pick(chest.stars) }));
  return { drops: { ...chest.drops }, gear };
}

export interface RaidResult {
  raid: RaidId;
  damage: number;
  killed: boolean;
  /** 0 = no chest. */
  tier: number;
  drops: Drops;
  gear: GearItem[];
  /** The artifact the chest held, if any (`ARTIFACT_RULES.chance`). */
  artifact?: ArtifactItem;
  /** A new best for this raid. */
  best: boolean;
}

/**
 * Pay out a finished try (mutates): the chest its damage earned goes to the
 * account (raid gear goes into the bag even when the bag is full), the best
 * damage is kept, and a kill closes the raid for the rest of the German day.
 */
export function finishRaid(acc: Pick<Account, 'currencies' | 'gear' | 'gearSeq' | 'stats' | 'artifacts'>, r: RaidState, raid: RaidDef, damage: number, killed: boolean, clock: Pick<Clock, 'berlinDay'>, rng: Rng): RaidResult {
  r.active = null;
  const tier = chestTier(raid, damage, killed);
  const best = damage > (r.best[raid.id] ?? 0);
  if (best) r.best[raid.id] = Math.round(damage);
  if (killed) {
    r.killed[raid.id] = clock.berlinDay;
    tally(acc, 'raidKills');
  }
  if (tier === 0) return { raid: raid.id, damage, killed, tier, drops: {}, gear: [], best };
  const loot = rollChest(rng, raid.chests[tier - 1], () => ++acc.gearSeq);
  addCurrencies(acc, loot.drops);
  acc.gear.push(...loot.gear);
  const found = rollArtifact(rng, tier);
  const artifact: ArtifactItem | undefined = found ? { id: ++acc.gearSeq, def: found, fresh: true } : undefined;
  if (artifact) {
    acc.artifacts.push(artifact);
    tally(acc, 'artifacts');
  }
  return { raid: raid.id, damage, killed, tier, drops: loot.drops, gear: loot.gear, ...(artifact ? { artifact } : {}), best };
}

/** The affinity the active try is fought against: the one of the day it started (a try saved before affinities changed daily: the cycle's first). */
const activeAffinity = (raid: RaidDef, active: NonNullable<RaidState['active']>) => active.affinity ?? raid.boss.affinities[0];

/** The fight of the active try, as its formation stands: the same one `settleRaid` resolves. Null when no try is active. */
export function activeRaidBattle(acc: Pick<Account, 'heroes' | 'gear' | 'tree' | 'artifacts'>, r: RaidState): { raid: RaidDef; heroes: UnitSpec[]; boss: UnitSpec; battle: Battle } | null {
  if (!r.active) return null;
  const raid = RAID_BY_ID[r.active.id];
  const affinity = activeAffinity(raid, r.active);
  const heroes = raidHeroes(acc, cleanLineup(acc.heroes, r.lineups[raid.id]));
  return { raid, heroes, boss: raidBoss(raid, affinity), battle: raidBattle(raid, heroes, r.active.seed, affinity) };
}

/** A try cut short (the game closed mid-fight) is fought to its end at once and paid (mutates). Null when none is active. */
export function settleRaid(acc: Account, r: RaidState, clock: Pick<Clock, 'berlinDay'>, rng: Rng): RaidResult | null {
  if (!r.active) return null;
  const raid = RAID_BY_ID[r.active.id];
  const res = resolveRaid(raid, raidHeroes(acc, cleanLineup(acc.heroes, r.lineups[raid.id])), r.active.seed, activeAffinity(raid, r.active));
  return finishRaid(acc, r, raid, res.damage, res.killed, clock, rng);
}

/** Raids the Commander level has opened. */
export const openRaids = (level: number) => RAIDS.filter((r) => level >= r.level);
