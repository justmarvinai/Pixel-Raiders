import { create } from 'zustand';
import { BALANCE, MAX_STARS } from '@/data/balance';
import { CHAMPIONS, CHAMPION_BY_ID } from '@/data/champions';
import type { CurrencyId, Drops } from '@/data/currencies';
import { COMMANDER_NAME_MAX, DEFAULT_COMMANDER_NAME, STARTERS, STARTER_GIFT } from '@/data/starter';
import type { ShardId } from '@/data/summon';
import {
  addCurrencies,
  arrangeSquad,
  ascend,
  autoEquip,
  awaken,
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
import { awayRewards, type WaveRewards } from '@/engine/progression';
import { Rng, hashSeed } from '@/engine/rng';
import { championPower, levelCap, type ChampionProgress } from '@/engine/stats';
import type { WaveKind } from '@/engine/waves';
import { clearSave, loadSave, maxSpeed, newSave, writeSave } from './save';
import type { Flags, RunState, SaveData, Settings } from './types';

export type { GearDropResult, GrantResult, SummonResult };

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
  /** Mark a one-off tip as shown. Returns true the first time. */
  seeTip(id: string): boolean;
  setTeam(team: string[]): void;
  /** Add to the first free slot, or remove. The squad never drops below one champion. */
  toggleTeam(id: string): boolean;
  /** Drag and drop: put a champion on a squad slot, or off the squad (null). */
  placeInSquad(id: string, slot: number | null): boolean;
  bump(stat: keyof SaveData['stats'], by?: number): void;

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
  upgradeGear(itemId: number): 'success' | 'fail' | null;
  enhanceGear(itemId: number): boolean;
  awakenGear(itemId: number): boolean;
  sellGear(ids: number[]): number;
  salvageGear(ids: number[]): Drops;
  lockGear(itemId: number, locked: boolean): boolean;
  /** Clear the "new" mark. */
  seeGear(ids: number[]): void;
  setAutoSell(level: number): void;

  /** Rewards for time spent away (game closed or tab hidden). */
  applyAway(seconds: number): void;
  dismissAway(): void;
  touch(now: number, playSeconds: number): void;
  replaceSave(save: SaveData): void;
  hardReset(): void;

  /** Testing helpers (Testing Tools panel). */
  devSetHero(id: string, patch: Partial<Pick<ChampionProgress, 'level' | 'stars' | 'awaken'>>): void;
  devUnlockAll(): void;
}

/** Totals earned since the page loaded (not saved); the HUD derives per-minute rates from them. */
export interface SessionTotals {
  gold: number;
  heroXp: number;
}

export type GameState = SaveData & { away: AwayReport | null; session: SessionTotals } & Actions;

const initial = (): SaveData => loadSave(Date.now()) ?? newSave(Date.now());

/** A private copy of the parts of the state the account rules may change (gear items are copied on write, see editItem). */
const draft = (s: SaveData): Account => ({
  player: { ...s.player },
  currencies: { ...s.currencies },
  heroes: Object.fromEntries(Object.entries(s.heroes).map(([id, p]) => [id, { ...p, skillLv: [...p.skillLv] }])),
  pity: { ...s.pity },
  gear: [...s.gear],
  gearSeq: s.gearSeq,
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
});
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
    if (get().flags.tips.includes(id)) return false;
    set((s) => ({ flags: { ...s.flags, tips: [...s.flags.tips, id] } }));
    return true;
  },
  setTeam: (team) =>
    set((s) => {
      const next = [...new Set(team)].filter((id) => s.heroes[id]).slice(0, BALANCE.team.max);
      return next.length >= BALANCE.team.min ? { team: next } : {};
    }),
  toggleTeam: (id) => {
    const s = get();
    if (!s.heroes[id]) return false;
    const inTeam = s.team.includes(id);
    if (inTeam && s.team.length <= BALANCE.team.min) return false;
    if (!inTeam && s.team.length >= BALANCE.team.max) return false;
    set({ team: inTeam ? s.team.filter((t) => t !== id) : [...s.team, id] });
    return true;
  },
  placeInSquad: (id, slot) => {
    const s = get();
    const next = s.heroes[id] ? arrangeSquad(s.team, id, slot) : null;
    if (!next) return false;
    set({ team: next });
    return true;
  },
  bump: (stat, by = 1) => set((s) => ({ stats: { ...s.stats, [stat]: s.stats[stat] + by } })),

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
    const results: SummonResult[] = [];
    for (let i = 0; i < count; i++) {
      const r = summonOnce(acc, shard, rng);
      if (!r) break;
      results.push(r);
    }
    if (results.length === 0) return results;
    set({ ...commit(s, acc), stats: { ...s.stats, summons: s.stats.summons + results.length } });
    saveNow();
    return results;
  },

  ascend: (id) => change(set, get, (acc) => ascend(acc, id)),
  awaken: (id) => change(set, get, (acc) => awaken(acc, id)),
  upgradeSkill: (id, index) => change(set, get, (acc) => upgradeSkill(acc, id, index)),

  dropGear: (stage, kind) => {
    const s = get();
    const acc = draft(s);
    const res = dropGear(acc, stage, kind, s.autoSell, gearRng(s, 'drop', s.gearSeq, s.stats.waves));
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
  upgradeGear: (itemId) => {
    const s = get();
    const item = s.gear.find((g) => g.id === itemId);
    if (!item) return null;
    const acc = draft(s);
    const res = upgradeGear(acc, itemId, gearRng(s, 'upgrade', itemId, item.level, item.fails));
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
  setAutoSell: (level) => set({ autoSell: Math.max(0, Math.min(3, Math.round(level))) }),

  applyAway: (seconds) => {
    const s = get();
    if (!s.flags.started || seconds < BALANCE.away.minSeconds) return;
    const a = awayRewards(s.run.stage, s.run.wave, seconds, s.upgrades.awayCap, s.upgrades.awayRate);
    const res = get().grant(a.rewards, s.team);
    set({ away: { seconds, capped: a.capped, capSeconds: a.capSeconds, rate: a.rate, gold: a.rewards.gold, heroXp: a.rewards.heroXp, playerXp: a.rewards.playerXp, heroLevels: res.heroLevels, playerLevels: res.playerLevels } });
  },
  dismissAway: () => set({ away: null }),

  touch: (now, playSeconds) => set((s) => ({ lastSeen: now, stats: { ...s.stats, playSeconds: s.stats.playSeconds + playSeconds } })),

  replaceSave: (save) => set({ ...save, away: null }),
  hardReset: () => {
    clearSave();
    set({ ...newSave(Date.now()), away: null, session: { gold: 0, heroXp: 0 } });
  },

  devSetHero: (id, patch) =>
    set((s) => {
      const p = { ...s.heroes[id], ...patch };
      p.stars = Math.max(1, Math.min(MAX_STARS, p.stars));
      p.level = Math.max(1, Math.min(levelCap(p.stars), p.level));
      p.xp = 0;
      return { heroes: { ...s.heroes, [id]: p } };
    }),
  devUnlockAll: () =>
    set((s) => {
      const heroes = { ...s.heroes };
      for (const c of CHAMPIONS) heroes[c.id] ??= freshHero(c.id);
      return { heroes };
    }),
}));

type Set = (partial: Partial<GameState>) => void;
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
  const { v, createdAt, lastSeen, player, currencies, pity, heroes, gear, gearSeq, autoSell, team, run, settings, stats, flags, upgrades } = s;
  return { v, createdAt, lastSeen, player, currencies, pity, heroes, gear, gearSeq, autoSell, team, run, settings, stats, flags, upgrades };
}

export function teamPower(s: Pick<SaveData, 'team' | 'heroes' | 'gear'>): number {
  return s.team.reduce((sum, id) => sum + championPower(CHAMPION_BY_ID[id], s.heroes[id], gearOf(s, id)), 0);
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
