import { BALANCE, BASE_STARS, MAX_STARS } from '@/data/balance';
import { CHAMPION_BY_ID, currentChampionId } from '@/data/champions';
import { CURRENCIES, type CurrencyId } from '@/data/currencies';
import { AWAKEN, awakenCost } from '@/data/economy';
import { FEATURES, featureOpen } from '@/data/features';
import { ALL_MAINS, GEAR, GEAR_RARITIES, GEAR_SETS, GEAR_SLOTS, GEAR_STATS, MAIN_STATS, MASS_FILTER, SET_ORDER, SUB_STATS } from '@/data/gear';
import { DEFAULT_COMMANDER_NAME } from '@/data/starter';
import { PATH_STEPS } from '@/data/quests';
import { RAID_KEYS, RAIDS, type RaidId } from '@/data/raids';
import { PLAYER_LEVEL_CAP, heroXpToNext } from '@/data/scaling';
import { DEFAULT_SETTINGS, LANGUAGES, STRENGTHS } from '@/data/settings';
import { SHARD_ORDER } from '@/data/summon';
import { GUIDE_SEEN } from '@/data/tutorial';
import type { GearFilter, GearRarity, GearSlot, GearStat } from '@/data/types';
import { AFFINITY_ORDER } from '@/data/affinities';
import { ARTIFACTS, ARTIFACT_RULES, type ArtifactId } from '@/data/artifacts';
import { awakenCap, backfillGear, freshHero, freshQuests, freshShop, squadFits, zeroTally } from '@/engine/account';
import { artifactOf, placesOf, type ArtifactItem } from '@/engine/artifacts';
import { CHALLENGE_TIERS } from '@/engine/quests';
import { cleanLineup, freshRaids, type RaidState } from '@/engine/raids';
import { cleanTree } from '@/engine/skilltree';
import type { GearItem, GearSub } from '@/engine/gear';
import { Rng, hashSeed } from '@/engine/rng';
import { heroXpNeed, levelCap, levelForGrowth, type ChampionProgress } from '@/engine/stats';
import type { SaveData, Settings } from './types';

/**
 * Version 11: settings for the release (Milestone 7): screen shake and full-screen flashes in three steps
 * (shake was on or off), tips on or off, the language. A started save has seen the menus it can open, so
 * their first-visit guides are marked as read.
 * Version 10: artifacts (worn from 3 blue stars on, found in raid chests). A squad that would fill more places
 * than it has (a Warlord's Banner bearer fills two) is trimmed from the back.
 * Version 9: raids.
 * Version 8: ascending starts a champion again at level 1, and a champion holds no more blue stars than gold
 * ones (before Milestone 6). Champions past their first star move to the level of the new curve that is as
 * strong as their old one; blue stars above the gold ones are taken back and their Soulfire returned. Adds
 * the Mass Sell and Mass Salvage filters.
 * Version 7: the Skill Tree (Milestone 5). Older saves get the Skill Points their Commander levels and claimed
 * challenges would have paid.
 * Version 6: the last placeholder champions got their own art (see RENAMED_CHAMPIONS), the Merchant's
 * wave shelf and the auto-skills setting (before Milestone 5).
 * Version 5: quests, challenges, the Path of the Raider, events and the Merchant (Milestone 4).
 * Version 4: gear (Milestone 3).
 * Version 3: the first champion art replaced placeholders (Milestone 3; see RENAMED_CHAMPIONS).
 * Version 2: champions are collected (Milestone 2). Version 1 was the Milestone 1 test build with every legendary unlocked.
 */
export const SAVE_VERSION = 11;
const KEY = 'pixel-raiders/save';
/** The save as it was before the last import, wipe or upgrade to a newer version: one step back. */
const BACKUP_KEY = 'pixel-raiders/backup';

/** Where the save lives. The Electron build swaps this for files on disk. `slot` is the save or its backup. */
export interface SaveStorage {
  read(slot?: 'backup'): string | null;
  write(data: string, slot?: 'backup'): void;
  clear(): void;
}

const memory = new Map<string, string>();
const browserStorage: SaveStorage = {
  read: (slot) => {
    const key = slot ? BACKUP_KEY : KEY;
    try {
      return localStorage.getItem(key);
    } catch {
      return memory.get(key) ?? null;
    }
  },
  write: (data, slot) => {
    const key = slot ? BACKUP_KEY : KEY;
    try {
      localStorage.setItem(key, data);
    } catch {
      memory.set(key, data);
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(KEY);
    } catch {
      memory.delete(KEY);
    }
  },
};

let storage: SaveStorage = browserStorage;
export const setSaveStorage = (s: SaveStorage) => {
  storage = s;
};

/** A brand-new game: no champions yet; the intro and the starter choice come first. */
export function newSave(now: number): SaveData {
  return {
    v: SAVE_VERSION,
    createdAt: now,
    lastSeen: now,
    player: { level: 1, xp: 0, name: DEFAULT_COMMANDER_NAME },
    currencies: Object.fromEntries(Object.keys(CURRENCIES).map((id) => [id, 0])) as Record<CurrencyId, number>,
    pity: Object.fromEntries(SHARD_ORDER.map((id) => [id, 0])) as SaveData['pity'],
    heroes: {},
    gear: [],
    gearSeq: 0,
    autoSell: 0,
    massFilters: { sell: freshFilter(), salvage: freshFilter() },
    team: [],
    run: { stage: 1, wave: 1, mode: 'push', trainingRound: 0, powerAtDefeat: 0, retryGain: BALANCE.training.retryGain.min, autoRetry: true, bestStage: 1, bestWave: 1 },
    settings: { ...DEFAULT_SETTINGS },
    stats: zeroTally(),
    flags: { started: false, tutorial: 'start', tips: [], allSpeeds: false, clockShift: 0 },
    upgrades: { awayCap: 0, awayRate: 0 },
    quests: freshQuests(),
    shop: freshShop(),
    tree: {},
    raids: freshRaids(now),
    artifacts: [],
  };
}

type Json = Record<string, unknown>;
const isObj = (x: unknown): x is Json => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Fill gaps in `data` from `base`, so saves from older builds pick up new fields. */
function withDefaults<T>(base: T, data: unknown): T {
  if (Array.isArray(base)) return (Array.isArray(data) ? data : base) as T;
  if (!isObj(base) || !isObj(data)) return (data === undefined || typeof data !== typeof base ? base : data) as T;
  const out: Json = { ...data };
  for (const k of Object.keys(base)) out[k] = withDefaults((base as Json)[k], data[k]);
  return out as T;
}

/** The fastest battle speed a save may use. */
export function maxSpeed(save: Pick<SaveData, 'run' | 'flags'>): number {
  let best = 1;
  for (const s of BALANCE.speeds) if (save.flags.allSpeeds || save.run.bestStage > s.after) best = Math.max(best, s.speed);
  return best;
}

/** Bring any stored object up to the current shape. Never throws; bad data falls back to defaults. */
export function migrate(raw: unknown, now: number): SaveData {
  const base = newSave(now);
  if (!isObj(raw)) return base;
  // The Milestone 1 test build handed out every legendary; those saves start over but keep their settings.
  if (typeof raw.v !== 'number' || raw.v < 2) return { ...base, settings: cleanSettings(withDefaults(base.settings, raw.settings), raw.settings) };

  const savedVersion = raw.v;
  const save = withDefaults(base, raw);
  save.v = SAVE_VERSION;

  // Renamed champions (a placeholder that got its own art) carry over; removed ones disappear.
  const renamed = (id: string) => currentChampionId(id, savedVersion);
  const heroes: Record<string, ChampionProgress> = {};
  for (const [old, p] of Object.entries(save.heroes)) {
    const id = renamed(old);
    if (!CHAMPION_BY_ID[id] || heroes[id]) continue;
    heroes[id] = cleanHero(id, withDefaults(freshHero(id), p), savedVersion);
    save.currencies.soulfire = (Number(save.currencies.soulfire) || 0) + returnBlueStars(id, heroes[id]);
  }
  save.heroes = heroes;

  const team = (Array.isArray(save.team) ? save.team : []).filter((id): id is string => typeof id === 'string').map(renamed);
  save.team = [...new Set(team.filter((id) => heroes[id]))].slice(0, BALANCE.team.max);
  if (save.team.length === 0) save.team = Object.keys(heroes).slice(0, 1);
  // A started game needs at least one champion; anything else goes back to the intro.
  if (save.team.length === 0) save.flags.started = false;
  save.flags.tips = save.flags.tips.filter((t) => typeof t === 'string');
  // Milestone 7: the first-visit guides are new; a player already in the game knows the menus open to them.
  if (savedVersion < 11 && save.flags.started)
    for (const f of FEATURES) if (featureOpen(f.id, int(save.player.level, 1, PLAYER_LEVEL_CAP)) && !save.flags.tips.includes(GUIDE_SEEN(f.id))) save.flags.tips.push(GUIDE_SEEN(f.id));
  save.settings = cleanSettings(save.settings, raw.settings);
  if (!Number.isFinite(save.flags.clockShift) || save.flags.clockShift < 0) save.flags.clockShift = 0;
  save.settings.speed = Math.max(1, Math.min(save.settings.speed, maxSpeed(save)));

  // Milestone 4: quest progress, purchases and camp upgrades, kept within what the data allows.
  const strings = (x: unknown) => (Array.isArray(x) ? x.filter((t): t is string => typeof t === 'string') : []);
  for (const period of [save.quests.day, save.quests.week]) {
    period.key = int(period.key, 0, Number.MAX_SAFE_INTEGER);
    period.done = strings(period.done);
    period.chest = period.chest === true;
  }
  save.quests.challenges = [...new Set(strings(save.quests.challenges))];
  save.quests.path = int(save.quests.path, 0, PATH_STEPS.length);
  save.quests.event.claimed = int(save.quests.event.claimed, 0, 99);
  save.shop.wave = strings(save.shop.wave);
  save.shop.hourly = strings(save.shop.hourly);
  save.shop.daily = strings(save.shop.daily);
  save.upgrades.awayCap = int(save.upgrades.awayCap, 0, BALANCE.away.capHours.length - 1);
  save.upgrades.awayRate = int(save.upgrades.awayRate, 0, BALANCE.away.rate.length - 1);

  // Milestone 5: ranks are checked against today's tree (the points of dropped ranks come back), and a save
  // from before the tree gets the Skill Points of its Commander levels and of the challenges it claimed.
  const tree = cleanTree(raw.tree);
  save.tree = tree.tree;
  save.currencies.skill_point = int(save.currencies.skill_point, 0, Number.MAX_SAFE_INTEGER) + tree.refunded;
  if (savedVersion < 7) {
    const claimed = CHALLENGE_TIERS.filter((t) => save.quests.challenges.includes(t.id)).reduce((n, t) => n + (t.reward.skill_point ?? 0), 0);
    save.currencies.skill_point += int(save.player.level, 1, PLAYER_LEVEL_CAP) - 1 + claimed;
  }

  save.gear = cleanGear(save.gear, renamed, heroes);
  save.artifacts = cleanArtifacts(save.artifacts, renamed, heroes, new Set(save.gear.map((g) => g.id)));
  save.gearSeq = Math.max(Math.floor(Number(save.gearSeq)) || 0, ...save.gear.map((g) => g.id), ...save.artifacts.map((a) => a.id));
  // Milestone 7: a Warlord's Banner bearer fills two places; the squad keeps what fits, from the front.
  const places = (id: string) => placesOf(artifactOf(save, id));
  while (save.team.length > 1 && !squadFits(save.team, places)) save.team = save.team.slice(0, -1);
  save.autoSell = Math.max(0, Math.min(3, Math.floor(Number(save.autoSell)) || 0));
  save.massFilters = { sell: cleanFilter(save.massFilters.sell), salvage: cleanFilter(save.massFilters.salvage) };
  save.raids = cleanRaids(save.raids, heroes, now);
  // The enemy curve counts on gear: a save from before gear gets what its cleared waves would have dropped.
  if (savedVersion < 4 && save.flags.started && featureOpen('inventory', save.player.level))
    backfillGear(save, save.run.bestStage, save.run.bestWave, new Rng(hashSeed('gear', save.createdAt, 'backfill')));
  return save;
}

/**
 * A champion's numbers within what the rules allow. Before version 8 a champion kept its level when it
 * ascended (levels ran from 1 to 100 over all stars); it moves to the level of its star that stands for
 * the same point on the curves (see `starStretch` in engine/stats), its XP carried over as a share of the level.
 */
function cleanHero(id: string, p: ChampionProgress, savedVersion: number): ChampionProgress {
  const def = CHAMPION_BY_ID[id];
  const stars = int(p.stars, 1, MAX_STARS, BASE_STARS[def.rarity]);
  const cap = levelCap(stars);
  let level = int(p.level, 1, cap);
  let xp = level < cap ? Math.max(0, Math.floor(Number(p.xp)) || 0) : 0;
  if (savedVersion < 8 && stars > BASE_STARS[def.rarity]) {
    const now = levelForGrowth(def, stars, level + (level < cap ? Math.min(1, xp / heroXpToNext(level)) : 0));
    level = Math.floor(now);
    xp = level < cap ? Math.floor((now - level) * heroXpNeed(def, { stars, level })) : 0;
  }
  const skillLv = Array.isArray(p.skillLv) ? [int(p.skillLv[0], 0, 99), int(p.skillLv[1], 0, 99)] : [0, 0];
  return { level, xp, stars, awaken: int(p.awaken, 0, AWAKEN.max), skillLv };
}

/** Raid progress within what the rules allow: keys up to the cap, known raids only, formations of owned champions. */
/** The try being fought, with the affinity of the day it started (when the save knows it). */
function cleanActive(raw: Json): RaidState['active'] {
  const affinity = AFFINITY_ORDER.find((a) => a === raw.affinity);
  return { id: raw.id as RaidId, seed: Number(raw.seed), ...(affinity ? { affinity } : {}) };
}

function cleanRaids(raw: unknown, heroes: Record<string, ChampionProgress>, now: number): RaidState {
  if (!isObj(raw)) return freshRaids(now);
  const ids = RAIDS.map((r) => r.id);
  const perRaid = <T>(x: unknown, keep: (v: unknown) => T | null): Partial<Record<RaidId, T>> => {
    const out: Partial<Record<RaidId, T>> = {};
    if (isObj(x)) for (const id of ids) {
      const v = keep(x[id]);
      if (v !== null) out[id] = v;
    }
    return out;
  };
  const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null);
  return {
    keys: int(raw.keys, 0, RAID_KEYS.max, RAID_KEYS.max),
    keyAt: typeof raw.keyAt === 'number' && Number.isFinite(raw.keyAt) && raw.keyAt <= now ? raw.keyAt : now,
    best: perRaid(raw.best, count),
    killed: perRaid(raw.killed, count),
    lineups: perRaid(raw.lineups, (v) => (Array.isArray(v) ? cleanLineup(heroes, v) : null)),
    tries: int(raw.tries, 0, Number.MAX_SAFE_INTEGER),
    active: isObj(raw.active) && ids.includes(raw.active.id as RaidId) && Number.isFinite(raw.active.seed) ? cleanActive(raw.active) : null,
  };
}

/** Take back blue stars above a champion's gold ones. Returns the Soulfire they cost. */
function returnBlueStars(id: string, p: ChampionProgress): number {
  let soulfire = 0;
  for (; p.awaken > awakenCap(p); p.awaken--) soulfire += awakenCost(CHAMPION_BY_ID[id].rarity, p.awaken);
  return soulfire;
}

const freshFilter = (): GearFilter => ({ ...MASS_FILTER, rarities: [...MASS_FILTER.rarities], slots: [...MASS_FILTER.slots], sets: [...MASS_FILTER.sets], mains: [...MASS_FILTER.mains], keepSubs: [...MASS_FILTER.keepSubs] });

/** A saved Mass Sell or Mass Salvage filter, with only the values today's data knows. */
function cleanFilter(raw: unknown): GearFilter {
  if (!isObj(raw)) return freshFilter();
  const only = <T extends string>(x: unknown, known: readonly T[]): T[] => (Array.isArray(x) ? known.filter((k) => x.includes(k)) : []);
  return {
    rarities: only(raw.rarities, GEAR_RARITIES),
    maxStars: int(raw.maxStars, 1, GEAR.maxStars, MASS_FILTER.maxStars),
    maxLevel: int(raw.maxLevel, 0, GEAR.maxLevel, MASS_FILTER.maxLevel),
    slots: only(raw.slots, GEAR_SLOTS),
    sets: only(raw.sets, SET_ORDER),
    mains: only(raw.mains, ALL_MAINS),
    keepSubs: only(raw.keepSubs, SUB_STATS),
  };
}

const int = (x: unknown, min: number, max: number, fallback = min) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(min, Math.min(max, Math.round(x))) : fallback);

/** Settings within their ranges. Before version 11 screen shake was on or off (`screenShake`). */
function cleanSettings(settings: Settings, raw: unknown): Settings {
  const old = isObj(raw) ? raw : {};
  const { screenShake: _gone, ...rest } = settings as Settings & { screenShake?: unknown };
  const step = (x: unknown, fallback: number) => (STRENGTHS.some((s) => s.value === x) ? (x as number) : fallback);
  const share = (x: number, fallback: number) => (Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : fallback);
  return {
    ...rest,
    music: share(rest.music, DEFAULT_SETTINGS.music),
    sfx: share(rest.sfx, DEFAULT_SETTINGS.sfx),
    ambience: share(rest.ambience, DEFAULT_SETTINGS.ambience),
    shake: step(old.shake, old.screenShake === false ? 0 : DEFAULT_SETTINGS.shake),
    flashes: step(old.flashes, DEFAULT_SETTINGS.flashes),
    language: LANGUAGES.find((l) => l.id === rest.language)?.id ?? DEFAULT_SETTINGS.language,
    lightGraphics: rest.lightGraphics === true,
  };
}

/** Keep the items that make sense; worn items follow renamed champions and go back to the bag if their owner is gone. */
/** Artifacts with a known kind and a unique id (`taken`: gear ids); each champion wears at most one, and only from 3 blue stars on. */
function cleanArtifacts(raw: unknown, renamed: (id: string) => string, heroes: Record<string, ChampionProgress>, taken: Set<number>): ArtifactItem[] {
  if (!Array.isArray(raw)) return [];
  const out: ArtifactItem[] = [];
  const worn = new Set<string>();
  for (const x of raw) {
    if (!isObj(x)) continue;
    const id = int(x.id, 1, Number.MAX_SAFE_INTEGER, 0);
    if (!id || taken.has(id) || !(String(x.def) in ARTIFACTS)) continue;
    const item: ArtifactItem = { id, def: x.def as ArtifactId };
    const owner = typeof x.owner === 'string' ? renamed(x.owner) : undefined;
    if (owner && heroes[owner] && heroes[owner].awaken >= ARTIFACT_RULES.awaken && !worn.has(owner)) {
      item.owner = owner;
      worn.add(owner);
    }
    if (x.locked === true) item.locked = true;
    if (x.fresh === true) item.fresh = true;
    taken.add(id);
    out.push(item);
  }
  return out;
}

function cleanGear(raw: unknown, renamed: (id: string) => string, heroes: Record<string, ChampionProgress>): GearItem[] {
  if (!Array.isArray(raw)) return [];
  const out: GearItem[] = [];
  const ids = new Set<number>();
  const worn = new Set<string>();
  for (const x of raw) {
    if (!isObj(x)) continue;
    const id = int(x.id, 1, Number.MAX_SAFE_INTEGER, 0);
    const slot = x.slot as GearSlot;
    const main = x.main as GearStat;
    if (!id || ids.has(id) || !(slot in MAIN_STATS) || !(String(x.set) in GEAR_SETS) || !GEAR_RARITIES.includes(x.rarity as GearRarity) || !MAIN_STATS[slot].includes(main)) continue;
    const subs: GearSub[] = (Array.isArray(x.subs) ? x.subs : [])
      .filter((sub): sub is Json => isObj(sub) && SUB_STATS.includes(sub.stat as GearStat) && sub.stat !== main && Array.isArray(sub.rolls))
      .map((sub) => ({ stat: sub.stat as GearStat, rolls: (sub.rolls as unknown[]).map((r) => int(r, GEAR.rollQuality[0], GEAR.rollQuality[1], 100)).slice(0, 1 + GEAR.subLevels.length) }))
      .filter((sub, i, all) => sub.rolls.length > 0 && all.findIndex((o) => o.stat === sub.stat) === i && GEAR_STATS[sub.stat].sub != null)
      .slice(0, GEAR.maxSubs);
    const item: GearItem = {
      id,
      slot,
      set: x.set as GearItem['set'],
      rarity: x.rarity as GearRarity,
      stars: int(x.stars, 1, GEAR.maxStars),
      level: int(x.level, 0, GEAR.maxLevel),
      awaken: int(x.awaken, 0, GEAR.maxAwaken),
      main,
      subs,
      fails: int(x.fails, 0, 99),
    };
    const owner = typeof x.owner === 'string' ? renamed(x.owner) : undefined;
    if (owner && heroes[owner] && !worn.has(`${owner}:${slot}`)) {
      item.owner = owner;
      worn.add(`${owner}:${slot}`);
    }
    if (x.locked === true) item.locked = true;
    if (x.fresh === true) item.fresh = true;
    ids.add(id);
    out.push(item);
  }
  return out;
}

export function loadSave(now: number): SaveData | null {
  const text = storage.read();
  if (!text) return null;
  try {
    const raw: unknown = JSON.parse(text);
    // A save from an older build is kept as it was before the upgrade changes it.
    if (isObj(raw) && typeof raw.v === 'number' && raw.v < SAVE_VERSION) keepBackup(text, now);
    return migrate(raw, now);
  } catch {
    return null;
  }
}

/** The backup slot: the save before the last import, wipe or upgrade, and when it was put there. */
export interface Backup {
  at: number;
  save: SaveData;
}

/** Put a save (its stored text) into the backup slot. */
export function keepBackup(text: string, now: number) {
  storage.write(JSON.stringify({ at: now, data: text }), 'backup');
}

export function readBackup(now: number): Backup | null {
  try {
    const raw: unknown = JSON.parse(storage.read('backup') ?? 'null');
    if (!isObj(raw) || typeof raw.data !== 'string' || typeof raw.at !== 'number') return null;
    const save = migrate(JSON.parse(raw.data), now);
    return save.flags.started ? { at: raw.at, save } : null;
  } catch {
    return null;
  }
}

export function writeSave(save: SaveData) {
  storage.write(JSON.stringify(save));
}

export function clearSave() {
  storage.clear();
}

/** Text the player can copy, or download as a file, to back up or move a save. */
export function exportSave(save: SaveData): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(save))));
}

/** A save from exported text (or the plain JSON of one). Null when it is not a started game. */
export function importSave(text: string, now: number): SaveData | null {
  const body = text.trim();
  try {
    const raw: unknown = JSON.parse(body.startsWith('{') ? body : decodeURIComponent(escape(atob(body))));
    if (!isObj(raw) || typeof raw.v !== 'number') return null;
    const save = migrate(raw, now);
    return save.flags.started ? save : null;
  } catch {
    return null;
  }
}

/** The name of a downloaded save: the Commander and the day, e.g. pixel-raiders-aria-2026-12-15.txt. */
export function saveFileName(save: SaveData, now: number): string {
  const name = save.player.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'commander';
  return `pixel-raiders-${name}-${new Date(now).toISOString().slice(0, 10)}.txt`;
}
