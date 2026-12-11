import { create } from 'zustand';
import { BALANCE, MAX_STARS } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import type { CurrencyId } from '@/data/currencies';
import { addHeroXp, addPlayerXp, trainingRewards, type WaveRewards } from '@/engine/progression';
import { championPower, levelCap, type ChampionProgress } from '@/engine/stats';
import { clearSave, loadSave, newSave, writeSave } from './save';
import type { RunState, SaveData, Settings } from './types';

export interface AwayReport {
  seconds: number;
  capped: boolean;
  gold: number;
  heroXp: number;
  playerXp: number;
  heroLevels: Record<string, number>;
  playerLevels: number;
}

export interface GrantResult {
  /** Levels gained per champion id. */
  heroLevels: Record<string, number>;
  playerLevels: number;
}

interface Actions {
  addCurrency(id: CurrencyId, amount: number): void;
  /** Pay out wave rewards to the player and the given champions. */
  grant(rewards: WaveRewards, team: string[]): GrantResult;
  patchRun(patch: Partial<RunState>): void;
  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void;
  setTeam(team: string[]): void;
  bump(stat: keyof SaveData['stats'], by?: number): void;
  /** Rewards for time spent away (closed or hidden). */
  applyAway(seconds: number): void;
  dismissAway(): void;
  touch(now: number, playSeconds: number): void;
  replaceSave(save: SaveData): void;
  hardReset(): void;
  /** Testing helper (Milestone 1 tools panel). */
  devSetHero(id: string, patch: Partial<Pick<ChampionProgress, 'level' | 'stars'>>): void;
}

/** Totals earned since the page loaded (not saved); the HUD derives per-minute rates from them. */
export interface SessionTotals {
  gold: number;
  heroXp: number;
}

export type GameState = SaveData & { away: AwayReport | null; session: SessionTotals } & Actions;

const initial = (): SaveData => loadSave(Date.now()) ?? newSave(Date.now());

export const useGame = create<GameState>()((set, get) => ({
  ...initial(),
  away: null,
  session: { gold: 0, heroXp: 0 },

  addCurrency: (id, amount) =>
    set((s) => ({
      currencies: { ...s.currencies, [id]: Math.max(0, s.currencies[id] + amount) },
      session: id === 'gold' && amount > 0 ? { ...s.session, gold: s.session.gold + amount } : s.session,
    })),

  grant: (rewards, team) => {
    const s = get();
    const heroes = { ...s.heroes };
    const heroLevels: Record<string, number> = {};
    for (const id of team) {
      const p = { ...heroes[id] };
      const gained = addHeroXp(p, rewards.heroXp);
      if (gained > 0) heroLevels[id] = gained;
      heroes[id] = p;
    }
    const player = { ...s.player };
    const playerLevels = addPlayerXp(player, rewards.playerXp);
    set({
      heroes,
      player,
      currencies: { ...s.currencies, gold: s.currencies.gold + rewards.gold, starstones: s.currencies.starstones + rewards.starstones },
      session: { gold: s.session.gold + rewards.gold, heroXp: s.session.heroXp + rewards.heroXp },
    });
    return { heroLevels, playerLevels };
  },

  patchRun: (patch) => set((s) => ({ run: { ...s.run, ...patch } })),
  setSetting: (key, value) => set((s) => ({ settings: { ...s.settings, [key]: value } })),
  setTeam: (team) => set((s) => ({ team: [...new Set(team)].filter((id) => s.heroes[id]).slice(0, BALANCE.team.max) })),
  bump: (stat, by = 1) => set((s) => ({ stats: { ...s.stats, [stat]: s.stats[stat] + by } })),

  applyAway: (seconds) => {
    const s = get();
    const o = BALANCE.offline;
    if (seconds < o.minSeconds) return;
    const cap = o.capHours * 3600;
    const rounds = Math.floor(Math.min(seconds, cap) / o.roundSeconds);
    const per = trainingRewards(s.run.stage, s.run.wave);
    const total: WaveRewards = { gold: per.gold * rounds, heroXp: per.heroXp * rounds, playerXp: per.playerXp * rounds, starstones: 0 };
    const res = get().grant(total, s.team);
    set({ away: { seconds, capped: seconds > cap, gold: total.gold, heroXp: total.heroXp, playerXp: total.playerXp, ...res } });
  },
  dismissAway: () => set({ away: null }),

  touch: (now, playSeconds) => set((s) => ({ lastSeen: now, stats: { ...s.stats, playSeconds: s.stats.playSeconds + playSeconds } })),

  replaceSave: (save) => set({ ...save, away: null }),
  hardReset: () => {
    clearSave();
    set({ ...newSave(Date.now()), away: null });
  },

  devSetHero: (id, patch) =>
    set((s) => {
      const p = { ...s.heroes[id], ...patch };
      p.stars = Math.max(1, Math.min(MAX_STARS, p.stars));
      p.level = Math.max(1, Math.min(levelCap(p.stars), p.level));
      p.xp = 0;
      return { heroes: { ...s.heroes, [id]: p } };
    }),
}));

/** The persistent part of the state. */
export function saveOf(s: GameState): SaveData {
  const { v, createdAt, lastSeen, player, currencies, heroes, team, run, settings, stats } = s;
  return { v, createdAt, lastSeen, player, currencies, heroes, team, run, settings, stats };
}

export function teamPower(s: Pick<SaveData, 'team' | 'heroes'>): number {
  return s.team.reduce((sum, id) => sum + championPower(CHAMPION_BY_ID[id], s.heroes[id]), 0);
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
