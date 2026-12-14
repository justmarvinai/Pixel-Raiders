/**
 * Gear items: what they add to a champion, set bonuses, and the random parts
 * (drops, substats). Pure. The rules for owning gear (equip, upgrade, sell...)
 * are in account.ts.
 */
import { GEAR, GEAR_DROPS, GEAR_SETS, GEAR_SLOTS, GEAR_STATS, MAIN_STATS, SET_ORDER, SUB_STATS } from '@/data/gear';
import { NO_MODS, type RuleMods } from '@/data/rules';
import { stageAt } from '@/data/stages';
import type { GearFilter, GearRarity, GearSetId, GearSlot, GearStat, PassiveDef, Stats } from '@/data/types';
import type { Rng } from './rng';

export interface GearSub {
  stat: GearStat;
  /** Quality of each roll, in percent of the average (80..120). */
  rolls: number[];
}

export interface GearItem {
  id: number;
  slot: GearSlot;
  set: GearSetId;
  rarity: GearRarity;
  /** 1..6. */
  stars: number;
  /** Upgrade level, 0..20. */
  level: number;
  /** Blue stars, 0..6. */
  awaken: number;
  main: GearStat;
  subs: GearSub[];
  /** Failed upgrade attempts since the last success. */
  fails: number;
  /** Champion id wearing it. */
  owner?: string;
  /** Protected from selling and salvaging. */
  locked?: boolean;
  /** Not looked at yet. */
  fresh?: boolean;
}

export type GearTotals = Record<GearStat, number>;

export const zeroTotals = (): GearTotals => ({ hp: 0, atk: 0, def: 0, hpPct: 0, atkPct: 0, defPct: 0, spdPct: 0, spd: 0, critRate: 0, critDmg: 0, acc: 0, res: 0 });

const starScale = (stat: GearStat, stars: number) => GEAR.starScale[GEAR_STATS[stat].curve][stars] ?? 0;
/** Percentages keep one decimal (0.1%), everything else whole numbers. */
const tidy = (stat: GearStat, v: number) => (GEAR_STATS[stat].pct ? Math.round(v * 1000) / 1000 : Math.round(v));

/** Rarity's share of an item's values (1 below Mythical). */
const rarityPower = (rarity: GearRarity | undefined) => GEAR.rarityPower[rarity ?? 'common'];

export function mainValue(item: Pick<GearItem, 'main' | 'stars' | 'level' | 'awaken'> & { rarity?: GearRarity }): number {
  const lv = GEAR.levelBase + (1 - GEAR.levelBase) * (item.level / GEAR.maxLevel);
  return tidy(item.main, (GEAR_STATS[item.main].main ?? 0) * starScale(item.main, item.stars) * lv * (1 + GEAR.awaken.mainPct * item.awaken) * rarityPower(item.rarity));
}

export function subValue(item: Pick<GearItem, 'stars' | 'awaken'> & { rarity?: GearRarity }, sub: GearSub): number {
  const quality = sub.rolls.reduce((a, b) => a + b, 0) / 100;
  const boost = 1 + GEAR.awaken.subPct * GEAR.awaken.subAt.filter((at) => item.awaken >= at).length;
  return tidy(sub.stat, (GEAR_STATS[sub.stat].sub ?? 0) * starScale(sub.stat, item.stars) * quality * boost * rarityPower(item.rarity));
}

/** Main stat and substats of one item. */
export function itemStats(item: GearItem): Partial<GearTotals> {
  const out: Partial<GearTotals> = { [item.main]: mainValue(item) };
  for (const s of item.subs) out[s.stat] = (out[s.stat] ?? 0) + subValue(item, s);
  return out;
}

/** Pieces of each set among the items. */
export function setCounts(items: readonly GearItem[]): Partial<Record<GearSetId, number>> {
  const count: Partial<Record<GearSetId, number>> = {};
  for (const it of items) count[it.set] = (count[it.set] ?? 0) + 1;
  return count;
}

/** Completed sets among the items: how often each bonus applies (two-piece sets stack). */
export function activeSets(items: readonly GearItem[]): { set: GearSetId; times: number }[] {
  const count = setCounts(items);
  return SET_ORDER.map((set) => ({ set, times: Math.floor((count[set] ?? 0) / GEAR_SETS[set].pieces) })).filter((s) => s.times > 0);
}

/** Everything a champion's gear adds: items plus completed set bonuses. */
export function gearTotals(items: readonly GearItem[]): GearTotals {
  const t = zeroTotals();
  for (const it of items) for (const [k, v] of Object.entries(itemStats(it)) as [GearStat, number][]) t[k] += v;
  for (const { set, times } of activeSets(items)) for (const [k, v] of Object.entries(GEAR_SETS[set].stats ?? {}) as [GearStat, number][]) t[k] += v * times;
  return t;
}

/**
 * A champion's stats with gear: percentages scale the champion's own stat, flat
 * values add on top. Artifacts can take some away; nothing goes below a tenth
 * of the champion's own value, or below 0 for the flat stats.
 */
export function applyGear(base: Stats, t: GearTotals): Stats {
  const scale = (pct: number) => Math.max(0.1, 1 + pct);
  return {
    hp: Math.round(base.hp * scale(t.hpPct) + t.hp),
    atk: Math.round(base.atk * scale(t.atkPct) + t.atk),
    def: Math.round(base.def * scale(t.defPct) + t.def),
    spd: Math.round(base.spd * scale(t.spdPct) + t.spd),
    critRate: Math.max(0, Math.round(base.critRate + t.critRate)),
    critDmg: Math.max(0, Math.round(base.critDmg + t.critDmg)),
    acc: Math.max(0, Math.round(base.acc + t.acc)),
    res: Math.max(0, Math.round(base.res + t.res)),
  };
}

/** In-battle effects of the completed sets (once each). */
export function gearPassives(items: readonly GearItem[]): PassiveDef[] {
  return activeSets(items).flatMap(({ set }) => (GEAR_SETS[set].passive ? [GEAR_SETS[set].passive] : []));
}

/** Power bonus (fraction) for the completed sets' effects. */
export function gearPowerBonus(items: readonly GearItem[]): number {
  return activeSets(items).reduce((sum, { set }) => sum + (GEAR_SETS[set].power ?? 0), 0);
}

/** Whether Mass Sell or Mass Salvage would take the item by its looks (worn and locked items are the caller's check). */
export function matchesFilter(item: GearItem, f: GearFilter): boolean {
  return (
    f.rarities.includes(item.rarity) &&
    item.stars <= f.maxStars &&
    item.level <= f.maxLevel &&
    f.slots.includes(item.slot) &&
    f.sets.includes(item.set) &&
    f.mains.includes(item.main) &&
    !item.subs.some((s) => f.keepSubs.includes(s.stat))
  );
}

// ------------------------------------------------------------- prices

export function upgradeChance(item: Pick<GearItem, 'level' | 'fails'>): number {
  const base = GEAR.upgrade.chance[item.level] ?? 0;
  return Math.min(1, base * (1 + item.fails));
}

export function upgradeGold(item: Pick<GearItem, 'stars' | 'level' | 'rarity'>): number {
  return Math.round(GEAR.upgrade.gold[item.stars] * GEAR.upgrade.rarityCost[item.rarity] * (item.level + 1) ** GEAR.upgrade.goldExp);
}

export function sellValue(item: Pick<GearItem, 'stars' | 'rarity' | 'level'>): number {
  return Math.round(GEAR.sell.stars[item.stars] * GEAR.rarityValue[item.rarity] * (1 + GEAR.sell.perLevel * item.level));
}

export function salvageOre(item: Pick<GearItem, 'stars' | 'rarity'>): number {
  return Math.max(1, Math.round(GEAR.salvage.stars[item.stars] * GEAR.rarityValue[item.rarity]));
}

// -------------------------------------------------------------- rolls

export const rollQuality = (rng: Rng) => rng.int(GEAR.rollQuality[0], GEAR.rollQuality[1]);

/** `count` new substats, never the main stat or one the item already has. */
export function rollSubs(rng: Rng, main: GearStat, count: number, taken: GearStat[] = []): GearSub[] {
  const out: GearSub[] = [];
  for (let i = 0; i < count; i++) {
    const pool = SUB_STATS.filter((s) => s !== main && !taken.includes(s) && !out.some((o) => o.stat === s));
    if (pool.length === 0) break;
    out.push({ stat: rng.pick(pool), rolls: [rollQuality(rng)] });
  }
  return out;
}

/** One level gained: at the substat levels add a substat, or boost one once there are four. Mutates. */
export function levelUp(item: GearItem, rng: Rng) {
  item.level += 1;
  item.fails = 0;
  if (!(GEAR.subLevels as readonly number[]).includes(item.level)) return;
  if (item.subs.length < GEAR.maxSubs) item.subs.push(...rollSubs(rng, item.main, 1, item.subs.map((s) => s.stat)));
  else rng.pick(item.subs).rolls.push(rollQuality(rng));
}

export function rollItem(rng: Rng, id: number, o: { rarity: GearRarity; stars: number; set?: GearSetId; slot?: GearSlot }): GearItem {
  const slot = o.slot ?? rng.pick(GEAR_SLOTS);
  const set = o.set ?? rng.pick(SET_ORDER);
  const main = rng.pick(MAIN_STATS[slot]);
  return { id, slot, set, rarity: o.rarity, stars: o.stars, level: 0, awaken: 0, main, subs: rollSubs(rng, main, GEAR.startSubs[o.rarity]), fails: 0, fresh: true };
}

export function weighted<T extends string>(rng: Rng, weights: Partial<Record<T, number>>): T {
  const entries = Object.entries(weights) as [T, number][];
  let roll = rng.next() * entries.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of entries) {
    roll -= w;
    if (roll < 0) return k;
  }
  return entries[entries.length - 1][0];
}

/** Star tier of a drop on a stage. */
export function rollStars(rng: Rng, stage: number, bonus = 0): number {
  const s = GEAR_DROPS.stars;
  const centre = s.base + s.perStage * (stage - 1);
  return Math.max(1, Math.min(GEAR.maxStars, Math.floor(centre + rng.next()) + rng.pick(s.spread) + bonus));
}

/** Set of a drop: the stage's featured sets are more likely. */
export function rollSet(rng: Rng, stage: number): GearSetId {
  const featured = stageAt(stage).def.gearSets;
  const weights: Partial<Record<GearSetId, number>> = {};
  for (const id of SET_ORDER) weights[id] = featured.includes(id) ? GEAR_DROPS.featuredWeight : 1;
  return weighted(rng, weights);
}

/** The gear one cleared wave drops (ids from `nextId`). `boost` (the Skill Tree) raises the chance on normal waves and adds pieces on the others. */
export function rollDrops(rng: Rng, stage: number, kind: keyof typeof GEAR_DROPS.waves, nextId: () => number, boost: Pick<RuleMods, 'gearChance' | 'bossGear'> = NO_MODS): GearItem[] {
  const rule = GEAR_DROPS.waves[kind];
  if (!rng.chance(Math.min(1, rule.chance * (kind === 'normal' ? boost.gearChance : 1)))) return [];
  return Array.from({ length: rule.count + (kind === 'normal' ? 0 : boost.bossGear) }, () =>
    rollItem(rng, nextId(), { rarity: weighted(rng, rule.rarity), stars: rollStars(rng, stage, rule.starBonus), set: rollSet(rng, stage) }),
  );
}
