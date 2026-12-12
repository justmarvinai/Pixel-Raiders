import { BALANCE } from '@/data/balance';
import { CHAMPION_BY_ID, currentChampionId } from '@/data/champions';
import { CURRENCIES, type CurrencyId } from '@/data/currencies';
import { DEFAULT_COMMANDER_NAME } from '@/data/starter';
import { SHARD_ORDER } from '@/data/summon';
import { freshHero } from '@/engine/account';
import type { ChampionProgress } from '@/engine/stats';
import type { SaveData } from './types';

/**
 * Version 3: the first champion art replaced placeholders (Milestone 3; see RENAMED_CHAMPIONS).
 * Version 2: champions are collected (Milestone 2). Version 1 was the Milestone 1 test build with every legendary unlocked.
 */
export const SAVE_VERSION = 3;
const KEY = 'pixel-raiders/save';

/** Where the save lives. The Electron build swaps this for a file on disk. */
export interface SaveStorage {
  read(): string | null;
  write(data: string): void;
  clear(): void;
}

const memory = new Map<string, string>();
const browserStorage: SaveStorage = {
  read: () => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return memory.get(KEY) ?? null;
    }
  },
  write: (data) => {
    try {
      localStorage.setItem(KEY, data);
    } catch {
      memory.set(KEY, data);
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
    team: [],
    run: { stage: 1, wave: 1, mode: 'push', trainingRound: 0, powerAtDefeat: 0, retryGain: BALANCE.training.retryGain.min, autoRetry: true, bestStage: 1, bestWave: 1 },
    settings: { speed: 1, music: 0.5, sfx: 0.7, ambience: 0.5, muted: false, screenShake: true, damageNumbers: true },
    stats: { kills: 0, waves: 0, wipes: 0, bosses: 0, playSeconds: 0, summons: 0 },
    flags: { started: false, tutorial: 'start', tips: [], allSpeeds: false },
    upgrades: { awayCap: 0, awayRate: 0 },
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
  for (const s of BALANCE.speeds) if (save.flags.allSpeeds || save.run.bestStage >= s.stage) best = Math.max(best, s.speed);
  return best;
}

/** Bring any stored object up to the current shape. Never throws; bad data falls back to defaults. */
export function migrate(raw: unknown, now: number): SaveData {
  const base = newSave(now);
  if (!isObj(raw)) return base;
  // The Milestone 1 test build handed out every legendary; those saves start over but keep their settings.
  if (typeof raw.v !== 'number' || raw.v < 2) return { ...base, settings: withDefaults(base.settings, raw.settings) };

  const savedVersion = raw.v;
  const save = withDefaults(base, raw);
  save.v = SAVE_VERSION;

  // Renamed champions (a placeholder that got its own art) carry over; removed ones disappear.
  const renamed = (id: string) => currentChampionId(id, savedVersion);
  const heroes: Record<string, ChampionProgress> = {};
  for (const [old, p] of Object.entries(save.heroes)) {
    const id = renamed(old);
    if (CHAMPION_BY_ID[id] && !heroes[id]) heroes[id] = withDefaults(freshHero(id), p);
  }
  save.heroes = heroes;

  const team = (Array.isArray(save.team) ? save.team : []).filter((id): id is string => typeof id === 'string').map(renamed);
  save.team = [...new Set(team.filter((id) => heroes[id]))].slice(0, BALANCE.team.max);
  if (save.team.length === 0) save.team = Object.keys(heroes).slice(0, 1);
  // A started game needs at least one champion; anything else goes back to the intro.
  if (save.team.length === 0) save.flags.started = false;
  save.flags.tips = save.flags.tips.filter((t) => typeof t === 'string');
  save.settings.speed = Math.max(1, Math.min(save.settings.speed, maxSpeed(save)));
  return save;
}

export function loadSave(now: number): SaveData | null {
  const text = storage.read();
  if (!text) return null;
  try {
    return migrate(JSON.parse(text), now);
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

/** Text the player can copy to back up or move a save. */
export function exportSave(save: SaveData): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(save))));
}

export function importSave(text: string, now: number): SaveData | null {
  try {
    return migrate(JSON.parse(decodeURIComponent(escape(atob(text.trim())))), now);
  } catch {
    return null;
  }
}
