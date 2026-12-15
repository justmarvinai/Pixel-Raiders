import type { CurrencyId } from '@/data/currencies';
import type { Tally } from '@/data/quests';
import type { Language } from '@/data/settings';
import type { CycleLook } from '@/data/stages';
import type { ShardId } from '@/data/summon';
import type { Affinity, EnemyRank, GearFilter, GearRarity, StatusId } from '@/data/types';
import type { QuestState, ShopState } from '@/engine/account';
import type { BattleEvent, Side, UnitSpec } from '@/engine/battle';
import type { ArtifactItem } from '@/engine/artifacts';
import type { GearItem } from '@/engine/gear';
import type { RaidState } from '@/engine/raids';
import type { TreeRanks } from '@/engine/skilltree';
import type { ChampionProgress } from '@/engine/stats';
import type { WaveKind } from '@/engine/waves';

export interface Settings {
  speed: number;
  music: number;
  sfx: number;
  ambience: number;
  muted: boolean;
  /** Screen shake: 0 off, 0.5 low, 1 full (STRENGTHS in src/data/settings.ts). */
  shake: number;
  /** Full-screen flashes (a crit, a boss's arrival, the summon burst), the same steps. */
  flashes: number;
  damageNumbers: boolean;
  /** Champions cast their skills on their own; off, the player arms each cast. */
  autoSkills: boolean;
  /** One-off tips and the first-visit guides of the menus. */
  tips: boolean;
  language: Language;
  /** For older computers: the battle drawn at a lower resolution and frame rate (LIGHT_GRAPHICS). */
  lightGraphics: boolean;
}

export type RunMode = 'push' | 'training';

export interface RunState {
  /** 1-based, endless. */
  stage: number;
  /** 1..100, the wave being fought (or the wave the squad is stuck on while training). */
  wave: number;
  mode: RunMode;
  trainingRound: number;
  /** Squad power at the last wipe; auto-retry compares against it. */
  powerAtDefeat: number;
  /** Power growth (fraction) the squad wants before it retries by itself. */
  retryGain: number;
  autoRetry: boolean;
  bestStage: number;
  bestWave: number;
}

export interface SaveData {
  v: number;
  createdAt: number;
  lastSeen: number;
  player: { level: number; xp: number; name: string };
  currencies: Record<CurrencyId, number>;
  /** Summons per shard type since the last top-rarity pull. */
  pity: Record<ShardId, number>;
  heroes: Record<string, ChampionProgress>;
  /** Every gear item, worn (owner set) or in the bag. */
  gear: GearItem[];
  /** Last gear item id handed out. */
  gearSeq: number;
  /** Gear drops sold on the spot: 0 = none, 1 = Common, 2 = up to Rare, 3 = up to Epic. */
  autoSell: number;
  /** What Mass Sell and Mass Salvage take, as the player last set it. */
  massFilters: { sell: GearFilter; salvage: GearFilter };
  /** Champion ids in formation order, 1..5. */
  team: string[];
  run: RunState;
  settings: Settings;
  /** Lifetime counters (src/data/quests.ts); quests, challenges and events read them. */
  stats: Tally;
  flags: Flags;
  /** Camp upgrades bought from the Merchant: tier indices into BALANCE.away. */
  upgrades: { awayCap: number; awayRate: number };
  /** Quests, challenges, the Path of the Raider and the running event. */
  quests: QuestState;
  /** What was bought from the Merchant's current shelves. */
  shop: ShopState;
  /** Skill Tree ranks learned, by node id (src/data/skilltree.ts). */
  tree: TreeRanks;
  /** Raid Keys, records, the daily kill locks and the formations (src/engine/raids.ts). */
  raids: RaidState;
  /** Every artifact, worn (owner set) or not (src/data/artifacts.ts). */
  artifacts: ArtifactItem[];
}

export interface Flags {
  /** The intro has been played and a starter champion chosen. */
  started: boolean;
  /** Current step id of the guided tutorial, or 'done'. */
  tutorial: string;
  /** One-off contextual tips already shown. */
  tips: string[];
  /** Testing override: every battle speed is available. */
  allSpeeds: boolean;
  /** Testing tools: how far the calendar (quests, events, the Merchant) runs ahead of the real clock, in ms. */
  clockShift: number;
}

// ------------------------------------------------------------------ HUD

export interface HudStatus {
  id: StatusId;
  stacks: number;
  turns: number;
}

/** What the UI shows for one combatant, kept in step with the animation (not the engine, which runs ahead). */
export interface HudUnit {
  uid: string;
  defId: string;
  name: string;
  side: Side;
  rank: EnemyRank | 'hero';
  affinity: Affinity;
  hp: number;
  maxHp: number;
  shield: number;
  tm: number;
  alive: boolean;
  cooldowns: number[];
  statuses: HudStatus[];
}

export type Phase = 'boot' | 'travel' | 'fight' | 'victory' | 'defeat';

// ---------------------------------------------------------------- scene

export interface WaveIntro {
  heroes: UnitSpec[];
  enemies: UnitSpec[];
  /** Backdrop theme id. */
  backdrop: string;
  /** The light the backdrop is seen in (the stage's cycle); none = as drawn. */
  look?: CycleLook;
  /** A raid is fought in an arena: champions stand in their rows and nobody travels. */
  kind: WaveKind | 'raid';
  bossName?: string;
  /** Small line over a boss's name in its entrance banner (default: Stage Boss or Warlord). */
  bossTitle?: string;
  /** Heroes must (re)enter: first wave, after a wipe, or after a squad change. */
  fresh: boolean;
}

export interface LevelUp {
  uid: string;
  level: number;
}

/**
 * What the director needs from the battle presentation. Implemented by the Pixi
 * scene; a no-op implementation is enough for headless runs.
 */
export interface SceneApi {
  /** Bring in the combatants. Resolves when the fight may begin. */
  enterWave(intro: WaveIntro): Promise<void>;
  /**
   * Animate a batch of engine events. `onShow` fires as each event becomes visible;
   * for an enemy death it may return the gold that dropped, which the scene shows.
   */
  play(events: BattleEvent[], onShow: (ev: BattleEvent) => { gold: number } | undefined): Promise<void>;
  /** Wave cleared: celebration, XP and level-up feedback, and a pillar of light for each gear drop (by rarity). */
  victory(info: { heroXp: number; levelUps: LevelUp[]; boss: boolean; gear?: GearRarity[] }): Promise<void>;
  /** Squad wiped. `sub` replaces the line under the banner. */
  defeat(sub?: string): Promise<void>;
  setMarked(uid: string | null): void;
  /** Called with an enemy uid when the player clicks one. */
  onPick: ((uid: string) => void) | null;
  setSpeed(speed: number): void;
  /** Fast-forward whatever is playing (used when the wave is being replaced). */
  skip(on: boolean): void;
  /** Prologue finale: the boss tears the room open and the squad is pulled into the rift. Ends on black. */
  cataclysm(bossUid: string, title: string, sub: string): Promise<void>;
}

/** The extra staging the prologue asks of the scene. */
export interface IntroSceneApi extends SceneApi {
  /** Load effects the script uses (emotes) ahead of time. */
  preloadFx(ids: string[]): Promise<void>;
  /** Dialogue: the speaker hops and shows `emote` while everyone else waits a shade darker; null ends it. */
  spotlight(uid: string | null, emote?: string): void;
  /** A short call in a speech bubble over a unit. */
  say(uid: string, text: string, ms: number): void;
  /** A bobbing pointer and click ripples over a unit, for a lesson; null removes it. */
  pointAt(uid: string | null): void;
  /** The field darkens while an unseen voice speaks (on) and lifts again (off). */
  omen(on: boolean): void;
  /** One booming word: the field shakes and flashes. */
  quake(): void;
}
