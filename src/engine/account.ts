/**
 * Everything the player owns and the rules for growing it: rewards, summoning,
 * ascension, awakening and skill upgrades. Pure functions over a plain object,
 * shared by the game store and the simulator. Functions that change the account
 * do so in place; callers pass a copy.
 */
import { BASE_STARS, LEVEL_CAP, MAX_STARS } from '@/data/balance';
import { CHAMPIONS, CHAMPION_BY_ID } from '@/data/champions';
import type { CurrencyId, Drops } from '@/data/currencies';
import { ASCEND, AWAKEN, SKILL_UP, addDrops, awakenCost, playerLevelGifts } from '@/data/economy';
import { SHARDS, SUMMON, type ShardId } from '@/data/summon';
import type { ChampionDef, Rarity } from '@/data/types';
import { addHeroXp, addPlayerXp, type WaveRewards } from './progression';
import type { Rng } from './rng';
import type { ChampionProgress } from './stats';

export interface Account {
  player: { level: number; xp: number };
  currencies: Record<CurrencyId, number>;
  heroes: Record<string, ChampionProgress>;
  pity: Record<ShardId, number>;
}

export function freshHero(id: string): ChampionProgress {
  return { level: 1, xp: 0, stars: BASE_STARS[CHAMPION_BY_ID[id].rarity], awaken: 0, skillLv: [0, 0] };
}

export function addCurrencies(acc: Pick<Account, 'currencies'>, drops: Drops) {
  for (const [id, n] of Object.entries(drops) as [CurrencyId, number][]) acc.currencies[id] = Math.max(0, (acc.currencies[id] ?? 0) + n);
}

// ---------------------------------------------------------------- rewards

export interface GrantResult {
  /** Levels gained per champion id. */
  heroLevels: Record<string, number>;
  playerLevels: number;
  /** Gifts for the player levels gained. */
  gifts: Drops;
}

/** Pay out rewards: XP to the given champions and the player, currencies to the purse. */
export function grantRewards(acc: Account, rewards: WaveRewards, team: string[]): GrantResult {
  const heroLevels: Record<string, number> = {};
  for (const id of team) {
    const p = acc.heroes[id];
    if (!p) continue;
    const gained = addHeroXp(p, rewards.heroXp);
    if (gained > 0) heroLevels[id] = gained;
  }
  const before = acc.player.level;
  const playerLevels = addPlayerXp(acc.player, rewards.playerXp);
  const gifts: Drops = {};
  for (let lv = before + 1; lv <= before + playerLevels; lv++) addDrops(gifts, playerLevelGifts(lv));
  addCurrencies(acc, { gold: rewards.gold });
  addCurrencies(acc, rewards.drops);
  addCurrencies(acc, gifts);
  return { heroLevels, playerLevels, gifts };
}

// --------------------------------------------------------------- summoning

export interface SummonResult {
  id: string;
  rarity: Rarity;
  /** First copy: the champion joins the roster. */
  isNew: boolean;
  /** Soulfire paid for a duplicate (0 for a new champion). */
  soulfire: number;
  /** The pity counter forced this rarity. */
  pity: boolean;
}

const BY_RARITY: Record<Rarity, ChampionDef[]> = { common: [], rare: [], epic: [], legendary: [] };
for (const c of CHAMPIONS) BY_RARITY[c.rarity].push(c);

/** Roll the rarity for one summon. `count` = summons with this shard since the last top-rarity pull. */
export function rollRarity(shard: ShardId, count: number, rng: Rng): { rarity: Rarity; pity: boolean } {
  const def = SHARDS[shard];
  if (def.pity && count + 1 >= def.pity.after) return { rarity: def.pity.rarity, pity: true };
  let roll = rng.next() * 100;
  const entries = Object.entries(def.rates) as [Rarity, number][];
  for (const [rarity, pct] of entries) {
    roll -= pct;
    if (roll < 0) return { rarity, pity: false };
  }
  return { rarity: entries[entries.length - 1][0], pity: false };
}

/** Spend one shard. Returns null when the player has none. */
export function summonOnce(acc: Account, shard: ShardId, rng: Rng): SummonResult | null {
  const def = SHARDS[shard];
  if ((acc.currencies[def.currency] ?? 0) < 1) return null;
  acc.currencies[def.currency] -= 1;

  const { rarity, pity } = rollRarity(shard, acc.pity[shard] ?? 0, rng);
  acc.pity[shard] = def.pity && rarity !== def.pity.rarity ? (acc.pity[shard] ?? 0) + 1 : 0;

  const pool = BY_RARITY[rarity];
  const champ = rng.pick(pool);
  const isNew = !acc.heroes[champ.id];
  let soulfire = 0;
  if (isNew) acc.heroes[champ.id] = freshHero(champ.id);
  else {
    soulfire = SUMMON.duplicateSoulfire[rarity];
    acc.currencies.soulfire += soulfire;
  }
  return { id: champ.id, rarity, isNew, soulfire, pity };
}

// ------------------------------------------------------------ champion growth

export interface Check {
  ok: boolean;
  /** Why not, for the UI. */
  reason?: string;
  cost: Drops;
}

const affordable = (acc: Pick<Account, 'currencies'>, cost: Drops) => (Object.entries(cost) as [CurrencyId, number][]).every(([id, n]) => (acc.currencies[id] ?? 0) >= n);
const pay = (acc: Pick<Account, 'currencies'>, cost: Drops) => {
  for (const [id, n] of Object.entries(cost) as [CurrencyId, number][]) acc.currencies[id] -= n;
};

export function ascendCheck(acc: Account, id: string): Check {
  const p = acc.heroes[id];
  if (!p) return { ok: false, reason: 'Not owned', cost: {} };
  if (p.stars >= MAX_STARS) return { ok: false, reason: 'Already at 6 stars', cost: {} };
  const to = p.stars + 1;
  const cost: Drops = { starstones: ASCEND.starstones[to], gold: ASCEND.gold[to] };
  if (p.level < LEVEL_CAP[p.stars]) return { ok: false, reason: `Reach level ${LEVEL_CAP[p.stars]} first`, cost };
  if (!affordable(acc, cost)) return { ok: false, reason: 'Not enough materials', cost };
  return { ok: true, cost };
}

export function ascend(acc: Account, id: string): boolean {
  const c = ascendCheck(acc, id);
  if (!c.ok) return false;
  pay(acc, c.cost);
  acc.heroes[id].stars += 1;
  return true;
}

export function awakenCheck(acc: Account, id: string): Check {
  const p = acc.heroes[id];
  const def = CHAMPION_BY_ID[id];
  if (!p || !def) return { ok: false, reason: 'Not owned', cost: {} };
  if (p.awaken >= AWAKEN.max) return { ok: false, reason: 'Fully awakened', cost: {} };
  const cost: Drops = { soulfire: awakenCost(def.rarity, p.awaken + 1) };
  if (!affordable(acc, cost)) return { ok: false, reason: 'Not enough Soulfire', cost };
  return { ok: true, cost };
}

export function awaken(acc: Account, id: string): boolean {
  const c = awakenCheck(acc, id);
  if (!c.ok) return false;
  pay(acc, c.cost);
  acc.heroes[id].awaken += 1;
  return true;
}

/** `index`: 0 = basic attack, 1 = skill. */
export function skillUpCheck(acc: Account, id: string, index: number): Check {
  const p = acc.heroes[id];
  const def = CHAMPION_BY_ID[id];
  const skill = index === 0 ? def?.basic : def?.skill;
  if (!p || !def || !skill) return { ok: false, reason: 'No such skill', cost: {} };
  const done = p.skillLv[index] ?? 0;
  const steps = skill.upgrades?.length ?? 0;
  if (done >= steps) return { ok: false, reason: 'Fully upgraded', cost: {} };
  const cost: Drops = { [SKILL_UP.tome[def.rarity]]: SKILL_UP.tomes, gold: SKILL_UP.goldPerStep[def.rarity] * (done + 1) };
  if (!affordable(acc, cost)) return { ok: false, reason: 'Not enough materials', cost };
  return { ok: true, cost };
}

export function upgradeSkill(acc: Account, id: string, index: number): boolean {
  const c = skillUpCheck(acc, id, index);
  if (!c.ok) return false;
  pay(acc, c.cost);
  const p = acc.heroes[id];
  p.skillLv = [p.skillLv[0] ?? 0, p.skillLv[1] ?? 0];
  p.skillLv[index] += 1;
  return true;
}
