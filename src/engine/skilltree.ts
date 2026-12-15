/**
 * The Skill Tree: learning and unlearning ranks, the full reset, and what the
 * learned ranks add up to (champion stats, a passive every champion carries
 * into battle, a power bonus, and the account rules of RuleMods). Pure.
 */
import type { CurrencyId } from '@/data/currencies';
import { featureLock } from '@/data/features';
import { NO_MODS, type RuleMods } from '@/data/rules';
import { TREE, TREE_BONUS, TREE_BY_ID, TREE_NEIGHBOURS, TREE_NODES, TREE_ROOT, type TreeBonusId } from '@/data/skilltree';
import type { Mods, PassiveDef, Stats } from '@/data/types';
import { line } from '@/data/text';
import type { Check } from './account';

/** Ranks learned, by node id. Replaced (never changed in place) when it changes, so totals can be cached. */
export type TreeRanks = Record<string, number>;
/** Every bonus the learned ranks add up to. */
export type TreeTotals = Record<TreeBonusId, number>;

/** What the tree rules read and change. */
export interface TreeHolder {
  tree: TreeRanks;
  currencies: Record<CurrencyId, number>;
  player: { level: number };
}

const BONUS_IDS = Object.keys(TREE_BONUS) as TreeBonusId[];

export const ranksOf = (tree: TreeRanks, id: string) => tree[id] ?? 0;

/** Skill Points in the learned ranks. */
export function pointsSpent(tree: TreeRanks): number {
  let n = 0;
  for (const id in tree) n += tree[id] * TREE.pointsPerRank;
  return n;
}

/** Skill Points ever earned: the ones in hand plus the ones in the tree. */
export const pointsEarned = (acc: TreeHolder) => acc.currencies.skill_point + pointsSpent(acc.tree);

/** A node can be learned once a neighbour is learned (or is the root). */
export function isReachable(tree: TreeRanks, id: string): boolean {
  if (id === TREE_ROOT) return true;
  return (TREE_NEIGHBOURS[id] ?? []).some((n) => n === TREE_ROOT || ranksOf(tree, n) > 0);
}

/** Learned nodes still joined to the root through learned nodes, without `without`. */
function connected(tree: TreeRanks, without?: string): Set<string> {
  const seen = new Set<string>([TREE_ROOT]);
  const queue = [TREE_ROOT];
  while (queue.length) {
    const at = queue.pop()!;
    for (const n of TREE_NEIGHBOURS[at] ?? []) {
      if (n === without || seen.has(n) || ranksOf(tree, n) <= 0) continue;
      seen.add(n);
      queue.push(n);
    }
  }
  seen.delete(TREE_ROOT);
  return seen;
}

const learned = (tree: TreeRanks) => Object.keys(tree).filter((id) => tree[id] > 0);

/**
 * The nodes still to learn on the shortest way to `id` from the learned ones (or
 * the root), in the order they can be learned, `id` last. Empty when `id` is
 * learned or unknown.
 */
export function pathTo(tree: TreeRanks, id: string): string[] {
  if (!TREE_BY_ID[id] || id === TREE_ROOT || ranksOf(tree, id) > 0) return [];
  const from = new Map<string, string | null>();
  const queue = [TREE_ROOT, ...learned(tree)];
  for (const n of queue) from.set(n, null);
  for (let i = 0; i < queue.length && !from.has(id); i++) {
    for (const n of TREE_NEIGHBOURS[queue[i]] ?? []) {
      if (from.has(n)) continue;
      from.set(n, queue[i]);
      queue.push(n);
    }
  }
  const way: string[] = [];
  for (let at = from.get(id) === undefined ? null : id; at !== null && ranksOf(tree, at) === 0 && at !== TREE_ROOT; at = from.get(at) ?? null) way.unshift(at);
  return way;
}

export function learnCheck(acc: TreeHolder, id: string): Check {
  const node = TREE_BY_ID[id];
  const cost = { skill_point: TREE.pointsPerRank };
  if (!node || node.kind === 'root') return { ok: false, reason: line('Nothing to learn here'), cost: {} };
  const lock = featureLock('skilltree', acc.player.level);
  if (lock) return { ok: false, reason: 'level' in lock ? line('The Skill Tree opens at Commander level {level}', { level: lock.level }) : line('The Skill Tree is not open yet'), cost };
  if (ranksOf(acc.tree, id) >= node.ranks) return { ok: false, reason: line('Fully learned'), cost: {} };
  if (!isReachable(acc.tree, id)) return { ok: false, reason: line('Learn a node next to it first'), cost };
  if (acc.currencies.skill_point < TREE.pointsPerRank) return { ok: false, reason: line('No Skill Points left'), cost };
  return { ok: true, cost };
}

/** Learn up to `times` ranks of a node. Returns the ranks learned. */
export function learn(acc: TreeHolder, id: string, times = 1): number {
  let n = 0;
  while (n < times && learnCheck(acc, id).ok) {
    acc.currencies.skill_point -= TREE.pointsPerRank;
    acc.tree = { ...acc.tree, [id]: ranksOf(acc.tree, id) + 1 };
    n++;
  }
  return n;
}

/** Gold to take one rank back. */
export const refundGold = (level: number) => TREE.refundGoldPerLevel * level;

export function unlearnCheck(acc: TreeHolder, id: string): Check {
  const ranks = ranksOf(acc.tree, id);
  const cost = { gold: refundGold(acc.player.level) };
  if (ranks <= 0) return { ok: false, reason: line('Not learned'), cost: {} };
  if (ranks === 1 && connected(acc.tree, id).size < learned(acc.tree).length - 1) return { ok: false, reason: line('Other learned nodes hang on this one'), cost };
  if (acc.currencies.gold < cost.gold) return { ok: false, reason: line('Not enough Gold'), cost };
  return { ok: true, cost };
}

/** Take one rank back for Gold; its Skill Point returns. */
export function unlearn(acc: TreeHolder, id: string): boolean {
  const check = unlearnCheck(acc, id);
  if (!check.ok) return false;
  acc.currencies.gold -= check.cost.gold ?? 0;
  acc.currencies.skill_point += TREE.pointsPerRank;
  const ranks = ranksOf(acc.tree, id) - 1;
  const next = { ...acc.tree };
  if (ranks > 0) next[id] = ranks;
  else delete next[id];
  acc.tree = next;
  return true;
}

export function resetCheck(acc: TreeHolder): Check {
  const cost = { gems: TREE.resetGems };
  if (pointsSpent(acc.tree) <= 0) return { ok: false, reason: line('Nothing learned yet'), cost: {} };
  if (acc.currencies.gems < cost.gems) return { ok: false, reason: line('Not enough Gems'), cost };
  return { ok: true, cost };
}

/** Take every rank back for Gems. Returns the Skill Points that came back. */
export function resetTree(acc: TreeHolder): number {
  if (!resetCheck(acc).ok) return 0;
  const points = pointsSpent(acc.tree);
  acc.currencies.gems -= TREE.resetGems;
  acc.currencies.skill_point += points;
  acc.tree = {};
  return points;
}

/**
 * A saved tree made valid for today's data: unknown nodes go, ranks stay within
 * each node's maximum, and nodes no longer joined to the root are dropped.
 * Returns the tree and the Skill Points the dropped ranks give back.
 */
export function cleanTree(raw: unknown): { tree: TreeRanks; refunded: number } {
  const tree: TreeRanks = {};
  let refunded = 0;
  if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
    for (const [id, value] of Object.entries(raw)) {
      const node = TREE_BY_ID[id];
      const ranks = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : 0;
      if (ranks <= 0) continue;
      if (!node || node.kind === 'root') {
        refunded += ranks * TREE.pointsPerRank;
        continue;
      }
      tree[id] = Math.min(node.ranks, ranks);
      refunded += (ranks - tree[id]) * TREE.pointsPerRank;
    }
  }
  const keep = connected(tree);
  for (const id of learned(tree)) {
    if (keep.has(id)) continue;
    refunded += tree[id] * TREE.pointsPerRank;
    delete tree[id];
  }
  return { tree, refunded };
}

// ------------------------------------------------------------------ totals

const totalsCache = new WeakMap<TreeRanks, TreeTotals>();

/** What the learned ranks add up to. Cached per tree object. */
export function treeTotals(tree: TreeRanks): TreeTotals {
  const hit = totalsCache.get(tree);
  if (hit) return hit;
  const t = Object.fromEntries(BONUS_IDS.map((id) => [id, 0])) as TreeTotals;
  for (const id in tree) {
    const node = TREE_BY_ID[id];
    const ranks = Math.min(node?.ranks ?? 0, tree[id]);
    if (!node || ranks <= 0) continue;
    for (const [k, v] of Object.entries(node.bonus) as [TreeBonusId, number][]) t[k] += v * ranks;
  }
  // Sums of many small steps: keep them tidy (0.1 + 0.2 should read 0.3).
  for (const k of BONUS_IDS) t[k] = Math.round(t[k] * 1e6) / 1e6;
  totalsCache.set(tree, t);
  return t;
}

export const NO_TREE: TreeTotals = treeTotals({});

/** The champion stats the tree adds, as gear totals add them (percentages scale the champion's own stat). */
export function treeStats(t: TreeTotals): Pick<Stats, 'critRate' | 'critDmg' | 'acc' | 'res'> & { hpPct: number; atkPct: number; defPct: number; spdPct: number } {
  return { hpPct: t.hpPct, atkPct: t.atkPct, defPct: t.defPct, spdPct: t.spdPct, critRate: t.critRate, critDmg: t.critDmg, acc: t.acc, res: t.res };
}

const AURA_KEYS = ['dmgDealtPct', 'dmgTakenPct', 'healReceivedPct', 'healDonePct', 'advDmgPct', 'bossDmgPct', 'executeDmgPct', 'counter'] as const satisfies readonly (TreeBonusId & keyof Mods)[];

/** What every champion carries into battle from the tree: an aura on itself, wave-start and kill triggers, immunities. */
export function treePassive(t: TreeTotals): PassiveDef | null {
  const mods: Partial<Mods> = {};
  for (const k of AURA_KEYS) if (t[k] !== 0) mods[k] = t[k];
  const triggers: NonNullable<PassiveDef['triggers']> = [];
  const start = [
    ...(t.startMeter > 0 ? [{ type: 'turnMeter' as const, amount: t.startMeter, target: 'self' as const }] : []),
    ...(t.waveShield > 0 ? [{ type: 'shield' as const, pctMaxHp: t.waveShield, turns: TREE.waveShieldTurns, target: 'self' as const }] : []),
  ];
  if (start.length) triggers.push({ on: 'waveStart', effects: start, quiet: true });
  if (t.killMeter > 0) triggers.push({ on: 'onKill', effects: [{ type: 'turnMeter', amount: t.killMeter, target: 'self' }], quiet: true });
  const immune = t.controlImmune > 0 ? [...TREE.controlImmune] : [];
  if (Object.keys(mods).length === 0 && triggers.length === 0 && immune.length === 0) return null;
  return {
    id: 'skill_tree',
    name: 'Skill Tree',
    desc: 'Bonuses from the Skill Tree.',
    icon: 'menu_skilltree',
    ...(Object.keys(mods).length ? { aura: { scope: 'self' as const, mods } } : {}),
    ...(triggers.length ? { triggers } : {}),
    ...(immune.length ? { immune } : {}),
  };
}

/** Every wave starts with the champions' skills ready (Overdrive). */
export const freshSkills = (t: TreeTotals) => t.freshSkills > 0;

/** Power bonus (fraction) for the in-battle bonuses that are not stats. */
export function treePowerBonus(t: TreeTotals): number {
  let n = 0;
  for (const k of BONUS_IDS) {
    const w = TREE_BONUS[k].power;
    if (w && t[k]) n += w * t[k];
  }
  return Math.max(0, n);
}

/** The account rules the tree changes. */
export function treeRules(t: TreeTotals): RuleMods {
  const c = TREE.caps;
  return {
    ...NO_MODS,
    gold: 1 + t.gold,
    heroXp: Math.max(0, 1 + t.heroXp),
    playerXp: 1 + t.playerXp,
    gearChance: 1 + t.gearChance,
    bossGear: Math.round(t.bossGear),
    starstones: 1 + t.starstones,
    shards: 1 + t.shards,
    soulfire: 1 + t.soulfire,
    pity: 1 - Math.min(c.pityCut, t.pityCut),
    topRate: 1 + t.topRate,
    newcomer: Math.min(c.newcomer, t.newcomer),
    trainingGold: 1 + t.trainingGold,
    trainingXp: 1 + t.trainingXp,
    trainingStarstones: Math.round(t.trainingStarstones),
    retryGain: 1 - Math.min(c.retryEase, t.retryEase),
    awayRate: 1 + t.awayRate,
    awayHours: t.awayHours,
  };
}

/** Nodes by kind, for counts in the menu. */
export const TREE_COUNTS = {
  nodes: TREE_NODES.length - 1,
  keystones: TREE_NODES.filter((n) => n.kind === 'keystone').length,
  notables: TREE_NODES.filter((n) => n.kind === 'notable').length,
};
