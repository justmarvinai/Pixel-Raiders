import { create } from 'zustand';
import { BALANCE, MAX_STARS } from '@/data/balance';
import { CHAMPIONS, CHAMPION_BY_ID } from '@/data/champions';
import type { CurrencyId, Drops } from '@/data/currencies';
import type { RuleMods } from '@/data/rules';
import { FEATURES, featureOpen } from '@/data/features';
import type { CampUpgrade, OfferDef } from '@/data/merchant';
import { COMMANDER_NAME_MAX, DEFAULT_COMMANDER_NAME, STARTERS, STARTER_GIFT } from '@/data/starter';
import type { ShardId } from '@/data/summon';
import type { GearFilter } from '@/data/types';
import { RAID_BY_ID, type RaidId } from '@/data/raids';
import { ARTIFACT_ORDER, ARTIFACT_RULES } from '@/data/artifacts';
import { TUTORIAL } from '@/data/tutorial';
import {
  addCurrencies,
  arrangeSquad,
  lockArtifact,
  removeArtifact,
  seeArtifacts,
  sellArtifacts,
  squadFits,
  wearArtifact,
  ascend,
  autoEquip,
  autoEquipSquad,
  awaken,
  awakenCap,
  awakenGear,
  dropGear,
  enhanceGear,
  equip,
  freshHero,
  gearOf,
  grantRewards,
  lockGear,
  salvageGear,
  seeGear,
  sellGear,
  summonOnce,
  unequip,
  unequipAll,
  upgradeGear,
  upgradeSkill,
  type Account,
  type GearDropResult,
  type GrantResult,
  type SummonResult,
} from '@/engine/account';
import type { Clock } from '@/engine/calendar';
import { buyCamp, buyOffer, rollShop, type ShelfId } from '@/engine/merchant';
import { awayRewards, type WaveRewards } from '@/engine/progression';
import { claimChallenge, claimChest, claimEvent, claimPath, claimQuest, rollPeriods, ruleMods, type PathClaim, type Period, type Rollover } from '@/engine/quests';
import { artifactOf, gainArtifact, placesOf } from '@/engine/artifacts';
import { cleanLineup, finishRaid, raidBeaten, settleRaid, startRaid, suggestLineup, type Lineup, type RaidResult, type RaidState } from '@/engine/raids';
import { learn, resetTree, treeTotals, unlearn } from '@/engine/skilltree';
import { Rng, hashSeed } from '@/engine/rng';
import { championPower, levelCap, type ChampionProgress } from '@/engine/stats';
import type { WaveKind } from '@/engine/waves';
import { clockNow, setClockShift } from './clock';
import { clearSave, keepBackup, loadSave, maxSpeed, newSave, readBackup, writeSave } from './save';
import type { Flags, RunState, SaveData, Settings } from './types';

export type { GearDropResult, GrantResult, PathClaim, RaidResult, Rollover, SummonResult };

export interface AwayReport {
  seconds: number;
  capped: boolean;
  capSeconds: number;
  /** Fraction of active earnings paid while away. */
  rate: number;
  gold: number;
  heroXp: number;
  playerXp: number;
  heroLevels: Record<string, number>;
  playerLevels: number;
}

interface Actions {
  addCurrency(id: CurrencyId, amount: number): void;
  addDrops(drops: Drops): void;
  /** Pay out wave rewards to the player and the given champions. */
  grant(rewards: WaveRewards, team: string[]): GrantResult;
  patchRun(patch: Partial<RunState>): void;
  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void;
  setFlag<K extends keyof Flags>(key: K, value: Flags[K]): void;
  /** Mark a one-off tip (or a menu guide) as shown. Returns true the first time; never while tips are off. */
  seeTip(id: string): boolean;
  setTeam(team: string[]): void;
  /** Add to the first free slot, or remove. The squad never drops below one champion. */
  toggleTeam(id: string): boolean;
  /** Drag and drop: put a champion on a squad slot, or off the squad (null). */
  placeInSquad(id: string, slot: number | null): boolean;
  bump(stat: keyof SaveData['stats'], by?: number): void;

  /** Start a new day, week, event or Merchant shelf when the clock has moved on. Returns what rolled over. */
  tick(clock?: Clock): Rollover;
  /** The rules as the running event and the Skill Tree leave them. */
  mods(): RuleMods;
  claimQuest(period: Period, id: string): Drops | null;
  claimChest(period: Period): Drops | null;
  claimChallenge(id: string): Drops | null;
  /** Claim the current Path of the Raider step. */
  claimPath(): PathClaim | null;
  /** Claim every event reward tier reached. */
  claimEvent(): Drops;
  buyOffer(shelf: ShelfId, offerId: string): OfferDef | null;
  buyCamp(which: CampUpgrade): boolean;

  /** Learn up to `times` ranks of a Skill Tree node. Returns the ranks learned. */
  learnNode(id: string, times?: number): number;
  /** Take one rank back for Gold. */
  unlearnNode(id: string): boolean;
  /** Take every rank back for Gems. Returns the Skill Points that came back. */
  resetTree(): number;

  /** Finish the intro: name the commander, take the starter champion and the first shards. */
  begin(starter: string, name: string): void;
  /** Spend up to `count` shards. Returns what came through the gate, in order. */
  summon(shard: ShardId, count: number): SummonResult[];
  ascend(id: string): boolean;
  awaken(id: string): boolean;
  upgradeSkill(id: string, index: number): boolean;

  /** Roll and keep the gear a cleared wave drops. */
  dropGear(stage: number, kind: Exclude<WaveKind, 'training'>): GearDropResult;
  equipGear(itemId: number, heroId: string): boolean;
  unequipGear(itemId: number): boolean;
  unequipAll(heroId: string): number;
  /** Strongest gear from the bag for these champions, in order (earlier ones choose first). Returns slots changed. */
  autoEquip(heroIds: string[]): number;
  /** Auto Equip all: the squad in the gear with the best raw stats. Returns the slots changed. */
  autoEquipSquad(): number;
  upgradeGear(itemId: number): 'success' | 'fail' | null;
  enhanceGear(itemId: number): boolean;
  awakenGear(itemId: number): boolean;
  sellGear(ids: number[]): number;
  salvageGear(ids: number[]): Drops;
  lockGear(itemId: number, locked: boolean): boolean;
  /** Clear the "new" mark. */
  seeGear(ids: number[]): void;
  /** Artifacts: wear one (from 3 blue stars on), take it off, lock, sell (gold), mark as seen. */
  wearArtifact(itemId: number, heroId: string): boolean;
  removeArtifact(itemId: number): boolean;
  lockArtifact(itemId: number, locked: boolean): boolean;
  sellArtifacts(ids: number[]): number;
  seeArtifacts(ids: number[]): void;
  setAutoSell(level: number): void;
  setMassFilter(kind: 'sell' | 'salvage', filter: GearFilter): void;

  /** Raids: keep the formation the player set for a raid. */
  setRaidLineup(id: RaidId, lineup: Lineup): void;
  /** Spend a Raid Key on a try with the raid's formation. False when it cannot start. */
  beginRaid(id: RaidId): boolean;
  /** Pay out a finished try: its chest, the record, the daily lock on a kill. */
  endRaid(id: RaidId, damage: number, killed: boolean): RaidResult;
  /** A try cut short when the game closed: fought to its end at once and paid. Null when there was none. */
  settleRaid(): RaidResult | null;

  /** Rewards for time spent away (game closed or tab hidden). */
  applyAway(seconds: number): void;
  dismissAway(): void;
  touch(now: number, playSeconds: number): void;
  /** Load another save (an import or the backup); the one being played goes to the backup slot. */
  replaceSave(save: SaveData): void;
  /** Swap the save being played with the one in the backup slot. False when there is no backup. */
  restoreBackup(): boolean;
  /** Wipe the save for a new game; a started one is kept in the backup slot. */
  hardReset(): void;
  /** Show every one-off tip and menu guide once more (not the notes on features opening: the guides cover them). */
  replayTips(): void;
  /** Take the guided tour again from its first step. */
  replayTour(): void;

  /** Testing helpers (Testing Tools panel). */
  devSetHero(id: string, patch: Partial<Pick<ChampionProgress, 'level' | 'stars' | 'awaken'>>): void;
  devUnlockAll(): void;
  /** Testing: one of each artifact into the collection. */
  devGiveArtifacts(): void;
  devSetCommander(level: number): void;
  /** Move the calendar forward by `ms`, or back to real time with null. */
  devShiftClock(ms: number | null): void;
}

/** Totals earned since the page loaded (not saved); the HUD derives per-minute rates from them. */
export interface SessionTotals {
  gold: number;
  heroXp: number;
}

export type GameState = SaveData & { away: AwayReport | null; session: SessionTotals } & Actions;

const initial = (): SaveData => loadSave(Date.now()) ?? newSave(Date.now());

/** Waves cleared on the march: the wave the squad has reached, minus one. */
export const clearedOf = (run: Pick<SaveData['run'], 'bestStage' | 'bestWave'>) => (run.bestStage - 1) * BALANCE.wave.perStage + run.bestWave - 1;

/** The parts of the save that make up the account. */
export type AccountSave = Pick<SaveData, 'player' | 'currencies' | 'heroes' | 'pity' | 'gear' | 'gearSeq' | 'stats' | 'team' | 'run' | 'quests' | 'shop' | 'upgrades' | 'tree' | 'artifacts'>;

/** The account the rules read, straight from the save (no copies: read only). */
export const accountOf = (s: AccountSave): Account => ({
  player: s.player,
  currencies: s.currencies,
  heroes: s.heroes,
  pity: s.pity,
  gear: s.gear,
  gearSeq: s.gearSeq,
  stats: s.stats,
  team: s.team,
  cleared: clearedOf(s.run),
  quests: s.quests,
  shop: s.shop,
  upgrades: s.upgrades,
  tree: s.tree,
  artifacts: s.artifacts,
});

/** A private copy of the parts of the state the account rules may change (gear items are copied on write, see editItem). */
const draft = (s: SaveData): Account => ({
  ...accountOf(s),
  player: { ...s.player },
  currencies: { ...s.currencies },
  heroes: Object.fromEntries(Object.entries(s.heroes).map(([id, p]) => [id, { ...p, skillLv: [...p.skillLv] }])),
  pity: { ...s.pity },
  gear: [...s.gear],
  stats: { ...s.stats },
  team: [...s.team],
  quests: {
    day: { ...s.quests.day, done: [...s.quests.day.done] },
    week: { ...s.quests.week, done: [...s.quests.week.done] },
    challenges: [...s.quests.challenges],
    path: s.quests.path,
    event: { ...s.quests.event },
  },
  shop: { ...s.shop },
  upgrades: { ...s.upgrades },
  artifacts: [...s.artifacts],
});
const sameList = <T>(a: T[], b: T[]) => a.length === b.length && a.every((x, i) => x === b[i]);
/** Write a changed account back, keeping fields the rules do not know about (the player's name). */
const commit = (s: SaveData, acc: Account) => ({
  player: { ...s.player, ...acc.player },
  currencies: acc.currencies,
  heroes: acc.heroes,
  pity: acc.pity,
  gear: sameList(acc.gear, s.gear) ? s.gear : acc.gear,
  gearSeq: acc.gearSeq,
  stats: acc.stats,
  quests: acc.quests,
  shop: acc.shop,
  upgrades: acc.upgrades,
  tree: acc.tree,
  artifacts: sameList(acc.artifacts, s.artifacts) ? s.artifacts : acc.artifacts,
});
/** Seed of the Merchant's shelves: the same offers after a reload, different ones in another game. */
export const shopSeed = (s: Pick<SaveData, 'createdAt'>) => hashSeed('shop', s.createdAt);
/** Seed for one gear roll: the same attempt on the same item always ends the same way, so reloading does not help. */
const gearRng = (s: SaveData, ...parts: (string | number)[]) => new Rng(hashSeed('gear', s.createdAt, ...parts));

export const useGame = create<GameState>()((set, get) => ({
  ...initial(),
  away: null,
  session: { gold: 0, heroXp: 0 },

  addCurrency: (id, amount) =>
    set((s) => ({
      currencies: { ...s.currencies, [id]: Math.max(0, s.currencies[id] + amount) },
      session: id === 'gold' && amount > 0 ? { ...s.session, gold: s.session.gold + amount } : s.session,
    })),
  addDrops: (drops) =>
    set((s) => {
      const acc = { currencies: { ...s.currencies } };
      addCurrencies(acc, drops);
      return acc;
    }),

  grant: (rewards, team) => {
    const s = get();
    const acc = draft(s);
    const res = grantRewards(acc, rewards, team);
    set({ ...commit(s, acc), session: { gold: s.session.gold + rewards.gold, heroXp: s.session.heroXp + rewards.heroXp } });
    return res;
  },

  patchRun: (patch) => set((s) => ({ run: { ...s.run, ...patch } })),
  setSetting: (key, value) => set((s) => ({ settings: { ...s.settings, [key]: key === 'speed' ? Math.min(value as number, maxSpeed(s)) : value } })),
  setFlag: (key, value) => set((s) => ({ flags: { ...s.flags, [key]: value } })),
  seeTip: (id) => {
    if (!get().settings.tips || get().flags.tips.includes(id)) return false;
    set((s) => ({ flags: { ...s.flags, tips: [...s.flags.tips, id] } }));
    return true;
  },
  setTeam: (team) =>
    set((s) => {
      const next = [...new Set(team)].filter((id) => s.heroes[id]).slice(0, BALANCE.team.max);
      return next.length >= BALANCE.team.min && squadFits(next, squadPlaces(s)) ? { team: next } : {};
    }),
  toggleTeam: (id) => {
    const s = get();
    if (!s.heroes[id]) return false;
    const inTeam = s.team.includes(id);
    if (inTeam && s.team.length <= BALANCE.team.min) return false;
    const next = inTeam ? s.team.filter((t) => t !== id) : [...s.team, id];
    if (!squadFits(next, squadPlaces(s))) return false;
    set({ team: next });
    return true;
  },
  placeInSquad: (id, slot) => {
    const s = get();
    const next = s.heroes[id] ? arrangeSquad(s.team, id, slot, squadPlaces(s)) : null;
    if (!next) return false;
    set({ team: next });
    return true;
  },
  bump: (stat, by = 1) => set((s) => ({ stats: { ...s.stats, [stat]: (s.stats[stat] ?? 0) + by } })),

  tick: (clock = clockNow()) => {
    const s = get();
    const acc = draft(s);
    const res = rollPeriods(acc, clock, s.flags.started && featureOpen('events', s.player.level));
    const shop = acc.shop;
    rollShop(acc, clock);
    if (res.day || res.week || res.event || acc.shop !== shop) {
      set(commit(s, acc));
      saveNow();
    }
    return res;
  },
  mods: () => ruleMods(accountOf(get())),
  claimQuest: (period, id) => {
    let out: Drops | null = null;
    change(set, get, (acc) => (out = claimQuest(acc, period, id)) !== null);
    return out;
  },
  claimChest: (period) => {
    let out: Drops | null = null;
    change(set, get, (acc) => (out = claimChest(acc, period)) !== null);
    return out;
  },
  claimChallenge: (id) => {
    let out: Drops | null = null;
    change(set, get, (acc) => (out = claimChallenge(acc, id)) !== null);
    return out;
  },
  claimPath: () => {
    let out: PathClaim | null = null;
    change(set, get, (acc) => (out = claimPath(acc)) !== null);
    return out;
  },
  claimEvent: () => {
    let out: Drops = {};
    change(set, get, (acc) => Object.keys((out = claimEvent(acc))).length > 0);
    return out;
  },
  buyOffer: (shelf, offerId) => {
    get().tick();
    let out: OfferDef | null = null;
    const seed = shopSeed(get());
    change(set, get, (acc) => (out = buyOffer(acc, shelf, offerId, clockNow(), seed)) !== null);
    return out;
  },
  buyCamp: (which) => change(set, get, (acc) => buyCamp(acc, which)),

  learnNode: (id, times = 1) => {
    let n = 0;
    change(set, get, (acc) => (n = learn(acc, id, times)) > 0);
    return n;
  },
  unlearnNode: (id) => change(set, get, (acc) => unlearn(acc, id)),
  resetTree: () => {
    let n = 0;
    change(set, get, (acc) => (n = resetTree(acc)) > 0);
    return n;
  },

  begin: (starter, name) => {
    const s = get();
    if (s.flags.started || !STARTERS.includes(starter)) return;
    const acc = draft(s);
    acc.heroes[starter] = freshHero(starter);
    addCurrencies(acc, STARTER_GIFT);
    const clean = name.trim().slice(0, COMMANDER_NAME_MAX) || DEFAULT_COMMANDER_NAME;
    set({ ...commit(s, acc), player: { ...s.player, name: clean }, team: [starter], flags: { ...s.flags, started: true } });
    saveNow();
  },

  summon: (shard, count) => {
    const s = get();
    const acc = draft(s);
    const rng = new Rng(hashSeed('summon', s.createdAt, s.stats.summons));
    const mods = ruleMods(acc);
    const results: SummonResult[] = [];
    for (let i = 0; i < count; i++) {
      const r = summonOnce(acc, shard, rng, mods);
      if (!r) break;
      results.push(r);
    }
    if (results.length === 0) return results;
    set(commit(s, acc));
    saveNow();
    return results;
  },

  ascend: (id) => change(set, get, (acc) => ascend(acc, id)),
  awaken: (id) => change(set, get, (acc) => awaken(acc, id)),
  upgradeSkill: (id, index) => change(set, get, (acc) => upgradeSkill(acc, id, index)),

  dropGear: (stage, kind) => {
    const s = get();
    const acc = draft(s);
    const res = dropGear(acc, stage, kind, s.autoSell, gearRng(s, 'drop', s.gearSeq, s.stats.waves), ruleMods(acc));
    if (res.kept.length || res.sold.length) set(commit(s, acc));
    return res;
  },
  equipGear: (itemId, heroId) => change(set, get, (acc) => equip(acc, itemId, heroId)),
  unequipGear: (itemId) => change(set, get, (acc) => unequip(acc, itemId)),
  unequipAll: (heroId) => {
    let n = 0;
    change(set, get, (acc) => (n = unequipAll(acc, heroId)) > 0);
    return n;
  },
  autoEquip: (heroIds) => {
    let n = 0;
    change(set, get, (acc) => {
      for (const id of heroIds) n += autoEquip(acc, id);
      return n > 0;
    });
    return n;
  },
  autoEquipSquad: () => {
    let n = 0;
    change(set, get, (acc) => (n = autoEquipSquad(acc)) > 0);
    return n;
  },
  upgradeGear: (itemId) => {
    const s = get();
    const item = s.gear.find((g) => g.id === itemId);
    if (!item) return null;
    const acc = draft(s);
    const res = upgradeGear(acc, itemId, gearRng(s, 'upgrade', itemId, item.level, item.fails), ruleMods(acc));
    if (!res) return null;
    set(commit(s, acc));
    saveNow();
    return res;
  },
  enhanceGear: (itemId) => change(set, get, (acc) => enhanceGear(acc, itemId)),
  awakenGear: (itemId) => change(set, get, (acc) => awakenGear(acc, itemId)),
  sellGear: (ids) => {
    let gold = 0;
    change(set, get, (acc) => (gold = sellGear(acc, ids)) > 0);
    return gold;
  },
  salvageGear: (ids) => {
    let out: Drops = {};
    const s = get();
    change(set, get, (acc) => {
      out = salvageGear(acc, ids, gearRng(s, 'salvage', ...ids));
      return Object.keys(out).length > 0;
    });
    return out;
  },
  lockGear: (itemId, locked) => change(set, get, (acc) => lockGear(acc, itemId, locked)),
  seeGear: (ids) => {
    const s = get();
    if (!s.gear.some((g) => g.fresh && ids.includes(g.id))) return;
    const acc = draft(s);
    seeGear(acc, ids);
    set(commit(s, acc));
  },
  wearArtifact: (itemId, heroId) => change(set, get, (acc) => wearArtifact(acc, itemId, heroId)),
  removeArtifact: (itemId) => change(set, get, (acc) => removeArtifact(acc, itemId)),
  lockArtifact: (itemId, locked) => change(set, get, (acc) => lockArtifact(acc, itemId, locked)),
  sellArtifacts: (ids) => {
    let gold = 0;
    change(set, get, (acc) => (gold = sellArtifacts(acc, ids)) > 0);
    return gold;
  },
  seeArtifacts: (ids) => {
    const s = get();
    if (!s.artifacts.some((a) => a.fresh && ids.includes(a.id))) return;
    const acc = draft(s);
    seeArtifacts(acc, ids);
    set(commit(s, acc));
  },
  setAutoSell: (level) => set({ autoSell: Math.max(0, Math.min(3, Math.round(level))) }),
  setMassFilter: (kind, filter) => set((s) => ({ massFilters: { ...s.massFilters, [kind]: filter } })),

  applyAway: (seconds) => {
    const s = get();
    if (!s.flags.started || seconds < BALANCE.away.minSeconds) return;
    const a = awayRewards(s.run.stage, s.run.wave, seconds, s.upgrades.awayCap, s.upgrades.awayRate, ruleMods(accountOf(s)));
    const res = get().grant(a.rewards, s.team);
    set({ away: { seconds, capped: a.capped, capSeconds: a.capSeconds, rate: a.rate, gold: a.rewards.gold, heroXp: a.rewards.heroXp, playerXp: a.rewards.playerXp, heroLevels: res.heroLevels, playerLevels: res.playerLevels } });
  },
  dismissAway: () => set({ away: null }),

  touch: (now, playSeconds) => set((s) => ({ lastSeen: now, stats: { ...s.stats, playSeconds: s.stats.playSeconds + playSeconds } })),

  replaceSave: (save) => {
    if (get().flags.started) keepBackup(JSON.stringify(saveOf(get())), Date.now());
    set({ ...save, away: null });
    saveNow();
  },
  restoreBackup: () => {
    const backup = readBackup(Date.now());
    if (!backup) return false;
    get().replaceSave(backup.save);
    return true;
  },
  hardReset: () => {
    if (get().flags.started) keepBackup(JSON.stringify(saveOf(get())), Date.now());
    clearSave();
    set({ ...newSave(Date.now()), away: null, session: { gold: 0, heroXp: 0 } });
  },
  replayTips: () => set((s) => ({ flags: { ...s.flags, tips: s.flags.tips.filter((id) => FEATURES.some((f) => f.id === id)) } })),
  replayTour: () => set((s) => ({ flags: { ...s.flags, tutorial: s.flags.started ? TUTORIAL[0].id : s.flags.tutorial } })),

  devSetHero: (id, patch) => {
    set((s) => {
      const p = { ...s.heroes[id], ...patch };
      p.stars = Math.max(1, Math.min(MAX_STARS, p.stars));
      p.level = Math.max(1, Math.min(levelCap(p.stars), p.level));
      p.awaken = Math.max(0, Math.min(p.awaken, awakenCap(p)));
      p.xp = 0;
      return { heroes: { ...s.heroes, [id]: p } };
    });
    // Below the blue stars an artifact needs, the worn one goes back to the collection, as a save is mended on load.
    const s = get();
    const worn = s.artifacts.find((a) => a.owner === id);
    if (worn && s.heroes[id].awaken < ARTIFACT_RULES.awaken) s.removeArtifact(worn.id);
  },
  devUnlockAll: () =>
    set((s) => {
      const heroes = { ...s.heroes };
      for (const c of CHAMPIONS) heroes[c.id] ??= freshHero(c.id);
      return { heroes };
    }),
  devGiveArtifacts: () => {
    change(set, get, (acc) => {
      for (const id of ARTIFACT_ORDER) gainArtifact(acc, id);
      return true;
    });
  },
  devSetCommander: (level) => {
    // Skill Points follow the levels, as if they had been earned (none taken back from the tree).
    set((s) => {
      const to = Math.max(1, Math.round(level));
      return { player: { ...s.player, level: to, xp: 0 }, currencies: { ...s.currencies, skill_point: Math.max(0, s.currencies.skill_point + to - s.player.level) } };
    });
    saveNow();
  },
  setRaidLineup: (id, lineup) => {
    set((s) => ({ raids: { ...s.raids, lineups: { ...s.raids.lineups, [id]: cleanLineup(s.heroes, lineup) } } }));
    saveNow();
  },
  beginRaid: (id) => {
    const s = get();
    const acc = draft(s);
    const raids = copyRaids(s.raids);
    if (!startRaid(acc, raids, RAID_BY_ID[id], raidLineup(s, id), clockNow(), hashSeed('raidfight', s.createdAt, raids.tries + 1))) return false;
    set({ ...commit(s, acc), raids });
    saveNow();
    return true;
  },
  endRaid: (id, damage, killed) => {
    const s = get();
    const acc = draft(s);
    const raids = copyRaids(s.raids);
    const res = finishRaid(acc, raids, RAID_BY_ID[id], damage, killed, clockNow(), new Rng(hashSeed('raid', s.createdAt, raids.tries)));
    set({ ...commit(s, acc), raids });
    saveNow();
    return res;
  },
  settleRaid: () => {
    const s = get();
    if (!s.raids.active) return null;
    const acc = draft(s);
    const raids = copyRaids(s.raids);
    const res = settleRaid(acc, raids, clockNow(), new Rng(hashSeed('raid', s.createdAt, raids.tries)));
    set({ ...commit(s, acc), raids });
    saveNow();
    return res;
  },

  devShiftClock: (ms) => {
    set((s) => ({ flags: { ...s.flags, clockShift: ms === null ? 0 : Math.max(0, s.flags.clockShift + ms) } }));
    saveNow();
  },
}));

// The calendar follows the save's testing shift, whichever way the save changes (load, import, reset).
setClockShift(useGame.getState().flags.clockShift);
useGame.subscribe((s) => setClockShift(s.flags.clockShift));

type Set = (partial: Partial<GameState>) => void;
/** Places each champion fills in the squad, with the artifact it wears. */
export const squadPlaces = (s: Pick<SaveData, 'artifacts'>) => (id: string) => placesOf(artifactOf(s, id));

function change(set: Set, get: () => GameState, rule: (acc: Account) => boolean): boolean {
  const s = get();
  const acc = draft(s);
  if (!rule(acc)) return false;
  set(commit(s, acc));
  saveNow();
  return true;
}

/** The persistent part of the state. */
export function saveOf(s: GameState): SaveData {
  const { v, createdAt, lastSeen, player, currencies, pity, heroes, gear, gearSeq, autoSell, massFilters, team, run, settings, stats, flags, upgrades, quests, shop, tree, raids, artifacts } = s;
  return { v, createdAt, lastSeen, player, currencies, pity, heroes, gear, gearSeq, autoSell, massFilters, team, run, settings, stats, flags, upgrades, quests, shop, tree, raids, artifacts };
}

const copyRaids = (r: RaidState): RaidState => ({ ...r, best: { ...r.best }, killed: { ...r.killed }, lineups: { ...r.lineups } });

/** The formation for a raid: the one the player set, or one to start from (a suggestion once the boss was beaten, the march squad before). */
export function raidLineup(s: Pick<SaveData, 'heroes' | 'gear' | 'tree' | 'raids' | 'team' | 'artifacts'>, id: RaidId): Lineup {
  const set = s.raids.lineups[id];
  if (set) return cleanLineup(s.heroes, set);
  return raidBeaten(s.raids, id) ? suggestLineup(s) : suggestLineup(s, s.team);
}

/** The squad's power, gear, artifacts and Skill Tree included. */
export function teamPower(s: Pick<SaveData, 'team' | 'heroes' | 'gear' | 'tree' | 'artifacts'>): number {
  const tree = treeTotals(s.tree);
  return s.team.reduce((sum, id) => sum + championPower(CHAMPION_BY_ID[id], s.heroes[id], gearOf(s, id), tree, artifactOf(s, id)), 0);
}

export function saveNow() {
  writeSave(saveOf(useGame.getState()));
}

/**
 * Keep the save on disk in step with the game: throttled while playing, and
 * immediately when the page is hidden or closed. Returns a stop function.
 */
export function startAutosave(intervalMs = 4000): () => void {
  let dirty = false;
  const unsub = useGame.subscribe(() => {
    dirty = true;
  });
  const flush = () => {
    if (!dirty) return;
    dirty = false;
    saveNow();
  };
  const timer = setInterval(flush, intervalMs);
  const onHide = () => {
    if (document.visibilityState === 'hidden') {
      dirty = true;
      flush();
    }
  };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', flush);
  return () => {
    unsub();
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', flush);
    flush();
  };
}
