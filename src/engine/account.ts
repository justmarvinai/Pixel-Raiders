/**
 * Everything the player owns and the rules for growing it: rewards, summoning,
 * ascension, awakening, skill upgrades and gear. Pure functions over a plain
 * object, shared by the game store and the simulator. Functions that change the
 * account do so in place; callers pass a copy (gear items are copied by
 * `editItem` before they change, so a shallow copy of the list is enough).
 */
import { BALANCE, BASE_STARS, LEVEL_CAP, MAX_STARS, powerScore } from '@/data/balance';
import { CHAMPIONS, CHAMPION_BY_ID } from '@/data/champions';
import { CURRENCIES, type CurrencyId, type Drops } from '@/data/currencies';
import { ASCEND, AWAKEN, SKILL_UP, addDrops, awakenCost, playerLevelGifts } from '@/data/economy';
import { NO_MODS, type RuleMods } from '@/data/rules';
import { GEAR, GEAR_RARITIES, GEAR_SLOTS } from '@/data/gear';
import { TALLY_IDS, type Tally, type TallyId } from '@/data/quests';
import { SHARDS, SHARD_ORDER, SUMMON, type ShardId } from '@/data/summon';
import type { ChampionDef, GearFilter, GearSlot, Rarity } from '@/data/types';
import { ARTIFACTS, ARTIFACT_RULES, type ArtifactId } from '@/data/artifacts';
import { line, type Line } from '@/data/text';
import { artifactOf, artifactStats, placesOf, xpMult, type ArtifactItem } from './artifacts';
import { applyGear, itemStats, levelUp, matchesFilter, rollDrops, salvageOre, sellValue, upgradeChance, upgradeGold, zeroTotals, type GearItem, type GearTotals } from './gear';
import { addHeroXp, addPlayerXp, type WaveRewards } from './progression';
import type { Rng } from './rng';
import { treeStats, treeTotals, type TreeRanks } from './skilltree';
import { championPower, championStats, growthLevel, levelCap, type ChampionProgress } from './stats';
import { waveKind, type WaveKind } from './waves';

export interface Account {
  player: { level: number; xp: number };
  currencies: Record<CurrencyId, number>;
  heroes: Record<string, ChampionProgress>;
  pity: Record<ShardId, number>;
  /** Every item, worn or in the bag. */
  gear: GearItem[];
  /** Last item id handed out. */
  gearSeq: number;
  /** Lifetime counters; the rules below count what they do. */
  stats: Tally;
  /** The squad in formation order (the rules read it; the store arranges it). */
  team: string[];
  /** Waves cleared on the march, in all: Stage 2 cleared = 200. */
  cleared: number;
  quests: QuestState;
  shop: ShopState;
  /** Camp upgrades: tier indices into BALANCE.away. */
  upgrades: { awayCap: number; awayRate: number };
  /** Skill Tree ranks learned, by node id. */
  tree: TreeRanks;
  /** Every artifact, worn or not (ids shared with gear: `gearSeq`). */
  artifacts: ArtifactItem[];
}

/** A day or week of quests: its number, the counters at its start, what was claimed. */
export interface PeriodState {
  key: number;
  base: Partial<Tally>;
  done: string[];
  chest: boolean;
}

export interface QuestState {
  day: PeriodState;
  week: PeriodState;
  /** Challenge tiers claimed. */
  challenges: string[];
  /** Index of the next Path of the Raider step (PATH_STEPS). */
  path: number;
  /** The event run the points belong to ('' before Events open), the counters at its start, reward tiers claimed. */
  event: { key: string; base: Partial<Tally>; claimed: number };
}

/** What was bought from the Merchant's shelves: the period each shelf belongs to (wave stock, hour, German day) and the offers sold. */
export interface ShopState {
  stock: number;
  wave: string[];
  hour: number;
  hourly: string[];
  day: number;
  daily: string[];
}

export const zeroTally = (): Tally => Object.fromEntries(TALLY_IDS.map((id) => [id, 0])) as Tally;
export const freshPeriod = (key = 0): PeriodState => ({ key, base: {}, done: [], chest: false });
export const freshQuests = (): QuestState => ({ day: freshPeriod(), week: freshPeriod(), challenges: [], path: 0, event: { key: '', base: {}, claimed: 0 } });
export const freshShop = (): ShopState => ({ stock: 0, wave: [], hour: 0, hourly: [], day: 0, daily: [] });

/** A new account: nothing owned yet (the intro hands out the starter). */
export function freshAccount(): Account {
  return {
    player: { level: 1, xp: 0 },
    currencies: Object.fromEntries(Object.keys(CURRENCIES).map((id) => [id, 0])) as Record<CurrencyId, number>,
    heroes: {},
    pity: Object.fromEntries(SHARD_ORDER.map((id) => [id, 0])) as Record<ShardId, number>,
    gear: [],
    gearSeq: 0,
    stats: zeroTally(),
    team: [],
    cleared: 0,
    quests: freshQuests(),
    shop: freshShop(),
    upgrades: { awayCap: 0, awayRate: 0 },
    tree: {},
    artifacts: [],
  };
}

/** Count something the player did. */
export function tally(acc: Pick<Account, 'stats'>, id: TallyId, n = 1) {
  acc.stats[id] = (acc.stats[id] ?? 0) + n;
}

export function freshHero(id: string): ChampionProgress {
  return { level: 1, xp: 0, stars: BASE_STARS[CHAMPION_BY_ID[id].rarity], awaken: 0, skillLv: [0, 0] };
}

/**
 * The squad after a champion is dropped on squad slot `slot` (from 0), or off the
 * squad when `slot` is null. A champion from the bench takes an occupied slot and
 * sends whoever stood there to the bench, or joins at the back on a free slot. Two
 * squad members swap places; a member dropped on a free slot moves to the back.
 * Null when nothing would change or the move is not allowed (the last champion
 * cannot leave, a full squad has no free slot, the squad would fill more places
 * than it has: `places` tells how many a champion fills, see `placesOf`).
 * Ownership is the caller's check.
 */
export function arrangeSquad(team: readonly string[], id: string, slot: number | null, places: (id: string) => number = () => 1): string[] | null {
  const next = arrange(team, id, slot);
  return next && squadFits(next, places) ? next : null;
}

/** Whether the champions fit in the squad's places (a Warlord's Banner bearer fills two). */
export const squadFits = (team: readonly string[], places: (id: string) => number = () => 1) => team.reduce((n, id) => n + places(id), 0) <= BALANCE.team.max;

function arrange(team: readonly string[], id: string, slot: number | null): string[] | null {
  const { max, min } = BALANCE.team;
  const at = team.indexOf(id);
  if (slot === null) return at >= 0 && team.length > min ? team.filter((t) => t !== id) : null;
  if (slot < 0 || slot >= max) return null;
  const next = [...team];
  if (at >= 0) {
    if (slot >= team.length) {
      if (at === team.length - 1) return null;
      next.splice(at, 1);
      return [...next, id];
    }
    if (slot === at) return null;
    [next[at], next[slot]] = [next[slot], next[at]];
    return next;
  }
  if (slot < team.length) {
    next[slot] = id;
    return next;
  }
  return team.length < max ? [...next, id] : null;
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
    const def = CHAMPION_BY_ID[id];
    if (!p || !def) continue;
    const gained = addHeroXp(def, p, rewards.heroXp * xpMult(acc, id));
    if (gained > 0) {
      heroLevels[id] = gained;
      tally(acc, 'levels', gained);
    }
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

/** Who can come through the Gate: everyone but the champions a questline hands out. */
const BY_RARITY: Record<Rarity, ChampionDef[]> = { common: [], rare: [], epic: [], legendary: [] };
for (const c of CHAMPIONS) if (!c.questOnly) BY_RARITY[c.rarity].push(c);

/**
 * A shard's chances per rarity. A boost to its top rarity (an event's for one
 * shard, the Skill Tree's for all) is taken out of its most common one.
 */
export function summonRates(shard: ShardId, mods: RuleMods = NO_MODS): [Rarity, number][] {
  const entries = (Object.entries(SHARDS[shard].rates) as [Rarity, number][]).map(([r, pct]) => [r, pct] as [Rarity, number]);
  const mult = (mods.summon?.shard === shard ? mods.summon.mult : 1) * mods.topRate;
  if (mult === 1 || entries.length < 2) return entries;
  const top = entries[entries.length - 1];
  const extra = top[1] * (mult - 1);
  top[1] += extra;
  entries[0][1] = Math.max(0, entries[0][1] - extra);
  return entries;
}

/** Roll the rarity for one summon. `count` = summons with this shard since the last top-rarity pull. */
export function rollRarity(shard: ShardId, count: number, rng: Rng, mods: RuleMods = NO_MODS): { rarity: Rarity; pity: boolean } {
  const def = SHARDS[shard];
  if (def.pity && count + 1 >= pityAfter(shard, mods)) return { rarity: def.pity.rarity, pity: true };
  let roll = rng.next() * 100;
  const entries = summonRates(shard, mods);
  for (const [rarity, pct] of entries) {
    roll -= pct;
    if (roll < 0) return { rarity, pity: false };
  }
  return { rarity: entries[entries.length - 1][0], pity: false };
}

/** Summons counted per shard, for quests and challenges. Gift shards have no count of their own. */
const SHARD_TALLY: Partial<Record<ShardId, TallyId>> = { stone: 'summonStone', arcane: 'summonArcane', astral: 'summonAstral', mythic: 'summonMythic' };

/** Summons with a shard until its pity forces the top rarity (0: it has no pity). */
export function pityAfter(shard: ShardId, mods: RuleMods = NO_MODS): number {
  const pity = SHARDS[shard].pity;
  return pity ? Math.max(1, Math.round(pity.after * mods.pity)) : 0;
}

/**
 * A champion joins the banner (at a share of the best champion's level, with the
 * Skill Tree's Kinship: the level it would have if ascending did not start it
 * again at 1, see `growthLevel`); one already owned leaves Soulfire instead, as
 * a duplicate summon does.
 */
export function joinChampion(acc: Account, id: string, mods: RuleMods = NO_MODS): { isNew: boolean; soulfire: number } {
  if (!acc.heroes[id]) {
    const hero = freshHero(id);
    if (mods.newcomer > 0) {
      const best = Math.max(1, ...Object.entries(acc.heroes).map(([hid, h]) => (CHAMPION_BY_ID[hid] ? growthLevel(CHAMPION_BY_ID[hid], h) : h.level)));
      hero.level = Math.max(1, Math.min(levelCap(hero.stars), Math.floor(best * mods.newcomer)));
    }
    acc.heroes[id] = hero;
    return { isNew: true, soulfire: 0 };
  }
  const soulfire = Math.round(SUMMON.duplicateSoulfire[CHAMPION_BY_ID[id].rarity] * mods.soulfire);
  acc.currencies.soulfire += soulfire;
  return { isNew: false, soulfire };
}

/** Spend one shard. Returns null when the player has none. */
export function summonOnce(acc: Account, shard: ShardId, rng: Rng, mods: RuleMods = NO_MODS): SummonResult | null {
  const def = SHARDS[shard];
  if ((acc.currencies[def.currency] ?? 0) < 1) return null;
  acc.currencies[def.currency] -= 1;

  const { rarity, pity } = rollRarity(shard, acc.pity[shard] ?? 0, rng, mods);
  if (def.pity) acc.pity[shard] = rarity !== def.pity.rarity ? (acc.pity[shard] ?? 0) + 1 : 0;

  const champ = rng.pick(BY_RARITY[rarity]);
  const { isNew, soulfire } = joinChampion(acc, champ.id, mods);
  tally(acc, 'summons');
  const own = SHARD_TALLY[shard];
  if (own) tally(acc, own);
  return { id: champ.id, rarity, isNew, soulfire, pity };
}

// ------------------------------------------------------------ champion growth

export interface Check {
  ok: boolean;
  /** Why not, for the UI (which shows it with `say`). */
  reason?: Line;
  cost: Drops;
}

const affordable = (acc: Pick<Account, 'currencies'>, cost: Drops) => (Object.entries(cost) as [CurrencyId, number][]).every(([id, n]) => (acc.currencies[id] ?? 0) >= n);
const pay = (acc: Pick<Account, 'currencies'>, cost: Drops) => {
  for (const [id, n] of Object.entries(cost) as [CurrencyId, number][]) acc.currencies[id] -= n;
};

export function ascendCheck(acc: Account, id: string): Check {
  const p = acc.heroes[id];
  if (!p) return { ok: false, reason: line('Not owned'), cost: {} };
  if (p.stars >= MAX_STARS) return { ok: false, reason: line('Already at 6 stars'), cost: {} };
  const to = p.stars + 1;
  const cost: Drops = { starstones: ASCEND.starstones[to], gold: ASCEND.gold[to] };
  if (p.level < LEVEL_CAP[p.stars]) return { ok: false, reason: line('Reach level {level} first', { level: LEVEL_CAP[p.stars] }), cost };
  if (!affordable(acc, cost)) return { ok: false, reason: line('Not enough materials'), cost };
  return { ok: true, cost };
}

/**
 * One more gold star. The champion starts again at level 1 of the new star,
 * which is still stronger than the old star's cap (see `growthLevel`).
 */
export function ascend(acc: Account, id: string): boolean {
  const c = ascendCheck(acc, id);
  if (!c.ok) return false;
  pay(acc, c.cost);
  const p = acc.heroes[id];
  p.stars += 1;
  p.level = 1;
  p.xp = 0;
  tally(acc, 'ascends');
  return true;
}

/** Blue stars a champion can hold: one per gold star, up to the maximum. */
export const awakenCap = (p: Pick<ChampionProgress, 'stars'>) => Math.min(AWAKEN.max, p.stars);

export function awakenCheck(acc: Account, id: string): Check {
  const p = acc.heroes[id];
  const def = CHAMPION_BY_ID[id];
  if (!p || !def) return { ok: false, reason: line('Not owned'), cost: {} };
  if (p.awaken >= AWAKEN.max) return { ok: false, reason: line('Fully awakened'), cost: {} };
  if (p.awaken >= awakenCap(p)) return { ok: false, reason: line('Ascend to {stars} stars to awaken further', { stars: p.stars + 1 }), cost: { soulfire: awakenCost(def.rarity, p.awaken + 1) } };
  const cost: Drops = { soulfire: awakenCost(def.rarity, p.awaken + 1) };
  if (!affordable(acc, cost)) return { ok: false, reason: line('Not enough Soulfire'), cost };
  return { ok: true, cost };
}

export function awaken(acc: Account, id: string): boolean {
  const c = awakenCheck(acc, id);
  if (!c.ok) return false;
  pay(acc, c.cost);
  acc.heroes[id].awaken += 1;
  tally(acc, 'awakens');
  return true;
}

/** `index`: 0 = basic attack, 1 = skill. */
export function skillUpCheck(acc: Account, id: string, index: number): Check {
  const p = acc.heroes[id];
  const def = CHAMPION_BY_ID[id];
  const skill = index === 0 ? def?.basic : def?.skill;
  if (!p || !def || !skill) return { ok: false, reason: line('No such skill'), cost: {} };
  const done = p.skillLv[index] ?? 0;
  const steps = skill.upgrades?.length ?? 0;
  if (done >= steps) return { ok: false, reason: line('Fully upgraded'), cost: {} };
  const cost: Drops = { [SKILL_UP.tome[def.rarity]]: SKILL_UP.tomes, gold: SKILL_UP.goldPerStep[def.rarity] * (done + 1) };
  if (!affordable(acc, cost)) return { ok: false, reason: line('Not enough materials'), cost };
  return { ok: true, cost };
}

export function upgradeSkill(acc: Account, id: string, index: number): boolean {
  const c = skillUpCheck(acc, id, index);
  if (!c.ok) return false;
  pay(acc, c.cost);
  const p = acc.heroes[id];
  p.skillLv = [p.skillLv[0] ?? 0, p.skillLv[1] ?? 0];
  p.skillLv[index] += 1;
  tally(acc, 'skillUps');
  return true;
}

// --------------------------------------------------------------------- gear


/** Items a champion wears. */
export const gearOf = (acc: Pick<Account, 'gear'>, heroId: string) => acc.gear.filter((g) => g.owner === heroId);
/** Unworn items: what counts against the bag size. */
export const bagCount = (acc: Pick<Account, 'gear'>) => acc.gear.reduce((n, g) => n + (g.owner ? 0 : 1), 0);

/** A champion's power with its gear, the Skill Tree and its artifact. */
export function heroPower(acc: Pick<Account, 'heroes' | 'gear' | 'tree' | 'artifacts'>, heroId: string): number {
  return championPower(CHAMPION_BY_ID[heroId], acc.heroes[heroId], gearOf(acc, heroId), treeTotals(acc.tree), artifactOf(acc, heroId));
}

/** The item, copied in place so the caller's earlier copy of the list stays untouched. */
function editItem(acc: Account, id: number): GearItem | null {
  const i = acc.gear.findIndex((g) => g.id === id);
  if (i < 0) return null;
  const item = { ...acc.gear[i], subs: acc.gear[i].subs.map((s) => ({ ...s, rolls: [...s.rolls] })) };
  acc.gear[i] = item;
  return item;
}

export interface GearDropResult {
  kept: GearItem[];
  /** Sold on the spot: caught by the auto-sell filter, or no room in the bag. */
  sold: GearItem[];
  gold: number;
}

/**
 * Roll the gear a cleared wave drops and put it in the bag. `autoSell` sells
 * drops of the lowest rarities right away (0 = off, 1 = Common, 2 = up to Rare,
 * 3 = up to Epic); a drop that does not fit in the bag is sold as well.
 */
/** What the gear drop rules touch, so a save can be backfilled before it is a full account. */
type GearPurse = Pick<Account, 'gear' | 'gearSeq' | 'currencies'>;

export function dropGear(acc: GearPurse, stage: number, kind: Exclude<WaveKind, 'training'>, autoSell: number, rng: Rng, mods: RuleMods = NO_MODS): GearDropResult {
  const items = Array.from({ length: mods.gearRolls }, () => rollDrops(rng, stage, kind, () => ++acc.gearSeq, mods)).flat();
  const res: GearDropResult = { kept: [], sold: [], gold: 0 };
  let room = GEAR.bagSize - bagCount(acc);
  for (const item of items) {
    if (GEAR_RARITIES.indexOf(item.rarity) < autoSell || room <= 0) {
      res.sold.push(item);
      res.gold += sellValue(item);
    } else {
      acc.gear.push(item);
      res.kept.push(item);
      room--;
    }
  }
  addCurrencies(acc, { gold: res.gold });
  return res;
}

/**
 * Gear an older save would have found: what the waves cleared before
 * (stage, wave) drop under today's rules, newest wave first, until the bag is
 * full (the latest drops are the ones worth having). Runs once, when a save
 * from before gear is loaded. Returns the number of items kept.
 */
export function backfillGear(acc: GearPurse, stage: number, wave: number, rng: Rng): number {
  let kept = 0;
  for (let s = stage; s >= 1; s--) {
    for (let w = s === stage ? wave - 1 : BALANCE.wave.perStage; w >= 1; w--) {
      if (bagCount(acc) >= GEAR.bagSize) return kept;
      const kind = waveKind(w);
      if (kind !== 'training') kept += dropGear(acc, s, kind, 0, rng).kept.length;
    }
  }
  return kept;
}

/** Put an item on a champion. Whatever it wore in that slot goes back to the bag; an item worn by someone else moves. */
export function equip(acc: Account, itemId: number, heroId: string): boolean {
  const target = acc.gear.find((g) => g.id === itemId);
  if (!target || !acc.heroes[heroId] || target.owner === heroId) return false;
  const current = acc.gear.find((g) => g.owner === heroId && g.slot === target.slot);
  if (current) delete editItem(acc, current.id)!.owner;
  editItem(acc, itemId)!.owner = heroId;
  return true;
}

export function unequip(acc: Account, itemId: number): boolean {
  const target = acc.gear.find((g) => g.id === itemId);
  if (!target?.owner) return false;
  delete editItem(acc, itemId)!.owner;
  return true;
}

export function unequipAll(acc: Account, heroId: string): number {
  const worn = gearOf(acc, heroId);
  for (const g of worn) delete editItem(acc, g.id)!.owner;
  return worn.length;
}

/**
 * Dress a champion in the strongest gear from the bag (and its own), by power:
 * a few rounds of best single swaps, tried from scratch and from each complete
 * four-piece set the bag can offer, so set effects are not missed. Returns the
 * number of slots changed.
 */
export function autoEquip(acc: Account, heroId: string): number {
  const def = CHAMPION_BY_ID[heroId];
  const p = acc.heroes[heroId];
  if (!def || !p) return 0;
  const pool = acc.gear.filter((g) => !g.owner || g.owner === heroId);
  const bySlot = Object.fromEntries(GEAR_SLOTS.map((s) => [s, pool.filter((g) => g.slot === s)])) as Record<GearSlot, GearItem[]>;
  const tree = treeTotals(acc.tree);
  const artifact = artifactOf(acc, heroId);
  const power = (load: Partial<Record<GearSlot, GearItem>>) => championPower(def, p, Object.values(load) as GearItem[], tree, artifact);

  const improve = (start: Partial<Record<GearSlot, GearItem>>, fixed: GearSlot[] = []) => {
    const load = { ...start };
    let best = power(load);
    for (let round = 0; round < 4; round++) {
      let changed = false;
      for (const slot of GEAR_SLOTS) {
        if (fixed.includes(slot)) continue;
        for (const cand of [undefined, ...bySlot[slot]]) {
          if (cand === load[slot]) continue;
          const trial = { ...load, [slot]: cand };
          if (!cand) delete trial[slot];
          const pw = power(trial);
          if (pw > best) {
            best = pw;
            Object.assign(load, trial);
            if (!cand) delete load[slot];
            changed = true;
          }
        }
      }
      if (!changed) break;
    }
    return { load, best };
  };

  const current = Object.fromEntries(gearOf(acc, heroId).map((g) => [g.slot, g])) as Partial<Record<GearSlot, GearItem>>;
  let winner = improve(current);
  // Seeds: the best pieces of each four-piece set that can be completed, kept fixed while the rest fills in.
  const sets = new Set(pool.map((g) => g.set));
  for (const set of sets) {
    const pieces = GEAR_SLOTS.map((slot) => ({ slot, items: bySlot[slot].filter((g) => g.set === set) })).filter((x) => x.items.length > 0);
    if (pieces.length < 4) continue;
    const ranked = pieces
      .map(({ slot, items }) => {
        const top = items.reduce((a, b) => (power({ [slot]: b }) > power({ [slot]: a }) ? b : a));
        return { slot, top, gain: power({ [slot]: top }) };
      })
      .sort((a, b) => b.gain - a.gain)
      .slice(0, 4);
    const seed = Object.fromEntries(ranked.map((r) => [r.slot, r.top])) as Partial<Record<GearSlot, GearItem>>;
    const tried = improve(seed, ranked.map((r) => r.slot));
    const freed = improve(tried.load);
    if (freed.best > winner.best) winner = freed;
  }

  let changed = 0;
  for (const slot of GEAR_SLOTS) {
    const want = winner.load[slot];
    const had = current[slot];
    if (want?.id === had?.id) continue;
    if (had) delete editItem(acc, had.id)!.owner;
    if (want) editItem(acc, want.id)!.owner = heroId;
    changed++;
  }
  return changed;
}

type Load = Partial<Record<GearSlot, GearItem>>;

/**
 * Dress the whole squad in the gear with the best raw stats: what an item's main
 * stat and substats add to a champion's power. Set effects are not counted. The
 * items come from the bag and from the squad itself; gear on the bench stays
 * where it is. Slot by slot, the item that adds the most to anyone goes first,
 * to that champion, then the next, until everyone has one or the slot's items
 * run out; a few rounds let the slots settle with each other. Returns the number
 * of slots that changed.
 */
export function autoEquipSquad(acc: Account): number {
  const team = acc.team.filter((id) => acc.heroes[id] && CHAMPION_BY_ID[id]);
  if (team.length === 0) return 0;
  const pool = acc.gear.filter((g) => !g.owner || team.includes(g.owner));
  const base = Object.fromEntries(team.map((id) => [id, championStats(CHAMPION_BY_ID[id], acc.heroes[id])]));
  const tree = treeStats(treeTotals(acc.tree));
  const stats = new Map(pool.map((g) => [g.id, Object.entries(itemStats(g)) as [keyof GearTotals, number][]]));
  const score = (id: string, load: Load) => {
    const t = zeroTotals();
    for (const [k, v] of Object.entries(tree) as [keyof GearTotals, number][]) t[k] += v;
    for (const [k, v] of Object.entries(artifactStats(artifactOf(acc, id))) as [keyof GearTotals, number][]) t[k] += v;
    for (const item of Object.values(load)) for (const [k, v] of stats.get(item.id) ?? []) t[k] += v;
    return powerScore(applyGear(base[id], t));
  };

  const loads: Record<string, Load> = Object.fromEntries(team.map((id) => [id, {}]));
  for (let round = 0; round < 4; round++) {
    let moved = false;
    for (const slot of GEAR_SLOTS) {
      const before = team.map((id) => loads[id][slot]?.id);
      for (const id of team) delete loads[id][slot];
      let free = pool.filter((g) => g.slot === slot);
      let open = [...team];
      while (open.length > 0 && free.length > 0) {
        let best: { id: string; item: GearItem; gain: number } | null = null;
        for (const id of open) {
          const without = score(id, loads[id]);
          for (const item of free) {
            // A champion keeps what it wears when nothing is better.
            const gain = score(id, { ...loads[id], [slot]: item }) - without + (item.owner === id ? 1e-6 : 0);
            if (gain > 0 && (!best || gain > best.gain)) best = { id, item, gain };
          }
        }
        if (!best) break;
        const pick = best;
        loads[pick.id][slot] = pick.item;
        open = open.filter((id) => id !== pick.id);
        free = free.filter((g) => g !== pick.item);
      }
      if (team.some((id, i) => loads[id][slot]?.id !== before[i])) moved = true;
    }
    if (!moved) break;
  }

  let changed = 0;
  const wornBy = (id: string, slot: GearSlot) => acc.gear.find((g) => g.owner === id && g.slot === slot);
  for (const id of team)
    for (const slot of GEAR_SLOTS) {
      const had = wornBy(id, slot);
      if (had?.id === loads[id][slot]?.id) continue;
      changed++;
      if (had) delete editItem(acc, had.id)!.owner;
    }
  for (const id of team)
    for (const slot of GEAR_SLOTS) {
      const want = loads[id][slot];
      if (want && !wornBy(id, slot)) editItem(acc, want.id)!.owner = id;
    }
  return changed;
}

export function lockGear(acc: Account, itemId: number, locked: boolean): boolean {
  const item = editItem(acc, itemId);
  if (!item) return false;
  if (locked) item.locked = true;
  else delete item.locked;
  return true;
}

/** Mark items as looked at. */
export function seeGear(acc: Account, ids: number[]) {
  for (const id of ids) {
    const item = acc.gear.find((g) => g.id === id);
    if (item?.fresh) delete editItem(acc, id)!.fresh;
  }
}

export interface UpgradeCheck extends Check {
  /** Success chance of the next attempt. */
  chance: number;
}

export function upgradeGearCheck(acc: Account, itemId: number, mods: RuleMods = NO_MODS): UpgradeCheck {
  const item = acc.gear.find((g) => g.id === itemId);
  if (!item) return { ok: false, reason: line('No such item'), cost: {}, chance: 0 };
  if (item.level >= GEAR.maxLevel) return { ok: false, reason: line('Already at +{level}', { level: GEAR.maxLevel }), cost: {}, chance: 0 };
  const cost: Drops = { gold: Math.round(upgradeGold(item) * mods.upgradeGold) };
  const chance = upgradeChance(item);
  if (!affordable(acc, cost)) return { ok: false, reason: line('Not enough gold'), cost, chance };
  return { ok: true, cost, chance };
}

/** One upgrade attempt. A failure costs the gold and raises the next chance; the item is never harmed. */
export function upgradeGear(acc: Account, itemId: number, rng: Rng, mods: RuleMods = NO_MODS): 'success' | 'fail' | null {
  const c = upgradeGearCheck(acc, itemId, mods);
  if (!c.ok) return null;
  pay(acc, c.cost);
  tally(acc, 'upgrades');
  const item = editItem(acc, itemId)!;
  if (!rng.chance(c.chance)) {
    item.fails += 1;
    return 'fail';
  }
  levelUp(item, rng);
  return 'success';
}

export function enhanceGearCheck(acc: Account, itemId: number): Check {
  const item = acc.gear.find((g) => g.id === itemId);
  if (!item) return { ok: false, reason: line('No such item'), cost: {} };
  if (item.stars >= GEAR.maxStars) return { ok: false, reason: line('Already at {stars} stars', { stars: GEAR.maxStars }), cost: {} };
  const cost: Drops = { star_ore: GEAR.enhance.ore[item.stars], gold: GEAR.enhance.gold[item.stars] };
  if (!affordable(acc, cost)) return { ok: false, reason: line('Not enough materials'), cost };
  return { ok: true, cost };
}

export function enhanceGear(acc: Account, itemId: number): boolean {
  const c = enhanceGearCheck(acc, itemId);
  if (!c.ok) return false;
  pay(acc, c.cost);
  editItem(acc, itemId)!.stars += 1;
  tally(acc, 'enhances');
  return true;
}

export function awakenGearCheck(acc: Account, itemId: number): Check {
  const item = acc.gear.find((g) => g.id === itemId);
  if (!item) return { ok: false, reason: line('No such item'), cost: {} };
  if (item.awaken >= GEAR.maxAwaken) return { ok: false, reason: line('Fully awakened'), cost: {} };
  const cost: Drops = { aether: GEAR.awaken.aether[item.awaken] };
  if (!affordable(acc, cost)) return { ok: false, reason: line('Not enough Aether Crystals'), cost };
  return { ok: true, cost };
}

export function awakenGear(acc: Account, itemId: number): boolean {
  const c = awakenGearCheck(acc, itemId);
  if (!c.ok) return false;
  pay(acc, c.cost);
  editItem(acc, itemId)!.awaken += 1;
  tally(acc, 'gearAwakens');
  return true;
}

/** Locked and worn items cannot be sold or salvaged. */
const disposable = (acc: Pick<Account, 'gear'>, ids: number[]) => acc.gear.filter((g) => ids.includes(g.id) && !g.locked && !g.owner);

/** What Mass Sell or Mass Salvage takes: the bag items the filter matches, never worn or locked ones. */
export const massPick = (acc: Pick<Account, 'gear'>, f: GearFilter): GearItem[] => acc.gear.filter((g) => !g.locked && !g.owner && matchesFilter(g, f));

export function sellGear(acc: Account, ids: number[]): number {
  const items = disposable(acc, ids);
  const gold = items.reduce((sum, g) => sum + sellValue(g), 0);
  acc.gear = acc.gear.filter((g) => !items.includes(g));
  addCurrencies(acc, { gold });
  tally(acc, 'scrapped', items.length);
  return gold;
}

export function salvageGear(acc: Account, ids: number[], rng: Rng): Drops {
  const items = disposable(acc, ids);
  const out: Drops = {};
  for (const g of items) {
    addDrops(out, { star_ore: salvageOre(g) });
    if (rng.chance(GEAR.salvage.aether[g.rarity])) addDrops(out, { aether: 1 });
  }
  acc.gear = acc.gear.filter((g) => !items.includes(g));
  addCurrencies(acc, out);
  tally(acc, 'scrapped', items.length);
  return out;
}

// ---------------------------------------------------------------- artifacts

/** The artifact, copied in place so the caller's earlier copy of the list stays untouched. */
function editArtifact(acc: Account, id: number): ArtifactItem | null {
  const i = acc.artifacts.findIndex((a) => a.id === id);
  if (i < 0) return null;
  acc.artifacts[i] = { ...acc.artifacts[i] };
  return acc.artifacts[i];
}

/** Places each squad member would fill if `heroId` wore `item` (its last wearer, if another, goes back to one place). */
const placesWith = (acc: Account, item: ArtifactItem, heroId: string) => (id: string) =>
  id === heroId ? placesOf(item.def) : id === item.owner ? 1 : placesOf(artifactOf(acc, id));

/** Whether the champion can wear the artifact: enough blue stars, and room in the squad for one that fills more places. */
export function wearArtifactCheck(acc: Account, itemId: number, heroId: string): Check {
  const item = acc.artifacts.find((a) => a.id === itemId);
  const p = acc.heroes[heroId];
  if (!item || !p) return { ok: false, reason: line('Not owned'), cost: {} };
  if (item.owner === heroId) return { ok: false, reason: line('Already worn'), cost: {} };
  if (p.awaken < ARTIFACT_RULES.awaken) return { ok: false, reason: line('Needs {n} blue stars', { n: ARTIFACT_RULES.awaken }), cost: {} };
  if (acc.team.includes(heroId) && !squadFits(acc.team, placesWith(acc, item, heroId)))
    return { ok: false, reason: line('No room in the squad: it fills {n} places. Take someone out of the squad first.', { n: placesOf(item.def) }), cost: {} };
  return { ok: true, cost: {} };
}

/** Put an artifact on a champion. Whatever it wore goes back to the collection; an artifact worn by someone else moves. */
export function wearArtifact(acc: Account, itemId: number, heroId: string): boolean {
  if (!wearArtifactCheck(acc, itemId, heroId).ok) return false;
  const current = acc.artifacts.find((a) => a.owner === heroId);
  if (current) delete editArtifact(acc, current.id)!.owner;
  editArtifact(acc, itemId)!.owner = heroId;
  return true;
}

export function removeArtifact(acc: Account, itemId: number): boolean {
  const item = acc.artifacts.find((a) => a.id === itemId);
  if (!item?.owner) return false;
  delete editArtifact(acc, itemId)!.owner;
  return true;
}

export function lockArtifact(acc: Account, itemId: number, locked: boolean): boolean {
  const item = editArtifact(acc, itemId);
  if (!item) return false;
  if (locked) item.locked = true;
  else delete item.locked;
  return true;
}

/** Mark artifacts as looked at. */
export function seeArtifacts(acc: Account, ids: number[]) {
  for (const id of ids) if (acc.artifacts.find((a) => a.id === id)?.fresh) delete editArtifact(acc, id)!.fresh;
}

export const artifactSellValue = (def: ArtifactId) => ARTIFACT_RULES.sell[ARTIFACTS[def].rarity];

/** Sell artifacts for gold: never worn or locked ones. Returns the gold. */
export function sellArtifacts(acc: Account, ids: number[]): number {
  const items = acc.artifacts.filter((a) => ids.includes(a.id) && !a.owner && !a.locked);
  const gold = items.reduce((sum, a) => sum + artifactSellValue(a.def), 0);
  acc.artifacts = acc.artifacts.filter((a) => !items.includes(a));
  addCurrencies(acc, { gold });
  tally(acc, 'scrapped', items.length);
  return gold;
}
