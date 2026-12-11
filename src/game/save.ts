import { BASE_STARS } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { STARTER_CURRENCIES, STARTER_ROSTER, STARTER_TEAM } from '@/data/starter';
import type { ChampionProgress } from '@/engine/stats';
import type { SaveData } from './types';

export const SAVE_VERSION = 1;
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

export function freshHero(id: string): ChampionProgress {
  return { level: 1, xp: 0, stars: BASE_STARS[CHAMPION_BY_ID[id].rarity], awaken: 0, skillLv: [0, 0] };
}

export function newSave(now: number): SaveData {
  return {
    v: SAVE_VERSION,
    createdAt: now,
    lastSeen: now,
    player: { level: 1, xp: 0 },
    currencies: { ...STARTER_CURRENCIES },
    heroes: Object.fromEntries(STARTER_ROSTER.map((id) => [id, freshHero(id)])),
    team: [...STARTER_TEAM],
    run: { stage: 1, wave: 1, mode: 'push', trainingRound: 0, powerAtDefeat: 0, autoRetry: true, bestStage: 1, bestWave: 1 },
    settings: { speed: 1, music: 0.5, sfx: 0.7, ambience: 0.5, muted: false, screenShake: true, damageNumbers: true },
    stats: { kills: 0, waves: 0, wipes: 0, bosses: 0, playSeconds: 0 },
  };
}

type Json = Record<string, unknown>;
const isObj = (x: unknown): x is Json => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Fill gaps in `data` from `base`, so saves from older builds pick up new fields. */
function withDefaults<T>(base: T, data: unknown): T {
  if (!isObj(base) || !isObj(data)) return (data === undefined || typeof data !== typeof base ? base : data) as T;
  const out: Json = { ...data };
  for (const k of Object.keys(base)) out[k] = withDefaults((base as Json)[k], data[k]);
  return out as T;
}

/** Bring any stored object up to the current shape. Never throws; bad data falls back to defaults. */
export function migrate(raw: unknown, now: number): SaveData {
  const base = newSave(now);
  if (!isObj(raw)) return base;
  const save = withDefaults(base, raw);
  save.v = SAVE_VERSION;

  // Champions removed from the game disappear from the save; starter champions are always owned.
  const heroes: Record<string, ChampionProgress> = {};
  for (const [id, p] of Object.entries(save.heroes)) if (CHAMPION_BY_ID[id]) heroes[id] = withDefaults(freshHero(id), p);
  for (const id of STARTER_ROSTER) heroes[id] ??= freshHero(id);
  save.heroes = heroes;

  save.team = [...new Set((Array.isArray(save.team) ? save.team : []).filter((id) => typeof id === 'string' && heroes[id]))].slice(0, 5);
  if (save.team.length === 0) save.team = STARTER_TEAM.filter((id) => heroes[id]);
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
