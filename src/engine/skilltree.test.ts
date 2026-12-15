import { describe, expect, it } from 'vitest';
import { BASE_STARS } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { NO_MODS } from '@/data/rules';
import { TREE, TREE_BY_ID, TREE_ROOT } from '@/data/skilltree';
import { SHARDS, SUMMON } from '@/data/summon';
import type { Stats } from '@/data/types';
import { freshAccount, freshHero, heroPower, joinChampion, pityAfter, summonRates, type Account } from './account';
import { Battle, type BattleEvent, type UnitSpec } from './battle';
import { applyRules, awayRewards, retryPowerGain, trainingRewards, waveRewards } from './progression';
import { ruleMods } from './quests';
import { Rng } from './rng';
import {
  NO_TREE,
  cleanTree,
  isReachable,
  learn,
  learnCheck,
  pathTo,
  pointsEarned,
  pointsSpent,
  refundGold,
  resetCheck,
  resetTree,
  treePassive,
  treePowerBonus,
  treeRules,
  treeTotals,
  unlearn,
  unlearnCheck,
  type TreeRanks,
} from './skilltree';
import { championPower, heroStats, levelCap } from './stats';
import { heroSpec } from './waves';
import { line } from '@/data/text';

function account(level = 20, points = 50): Account {
  const acc = freshAccount();
  acc.heroes.seraphine = freshHero('seraphine');
  acc.team = ['seraphine'];
  acc.player.level = level;
  acc.currencies.skill_point = points;
  return acc;
}

/** Learn one rank of each node, in order. */
const learnAll = (acc: Account, ids: string[]) => ids.forEach((id) => expect(learn(acc, id)).toBe(1));
const MIGHT_HEART = ['might.t1', 'might.t2', 'might.t3', 'might.c0', 'might.warriors_heart'];

describe('learning', () => {
  it('opens at Commander level 8', () => {
    expect(learnCheck(account(7), 'might.t1')).toMatchObject({ ok: false, reason: line('The Skill Tree opens at Commander level {level}', { level: 8 }) });
    expect(learnCheck(account(8), 'might.t1').ok).toBe(true);
  });

  it('starts next to the root and grows along the links', () => {
    const acc = account();
    expect(isReachable(acc.tree, 'might.t1')).toBe(true);
    expect(learnCheck(acc, 'might.t2')).toMatchObject({ ok: false, reason: line('Learn a node next to it first') });
    expect(learnCheck(acc, TREE_ROOT).ok).toBe(false);
    learn(acc, 'might.t1');
    expect(learnCheck(acc, 'might.t2').ok).toBe(true);
    learnAll(acc, ['might.t2', 'might.t3', 'might.c0', 'might.warriors_heart']);
    // A notable joins its whole ring.
    expect(learnCheck(acc, 'might.c3').ok).toBe(true);
  });

  it('spends a point per rank, up to the node\'s ranks', () => {
    const acc = account(20, 50);
    expect(learn(acc, 'might.t1', 99)).toBe(TREE.minorRanks);
    expect(acc.currencies.skill_point).toBe(50 - TREE.minorRanks * TREE.pointsPerRank);
    expect(learnCheck(acc, 'might.t1')).toMatchObject({ ok: false, reason: line('Fully learned') });
    expect(pointsSpent(acc.tree)).toBe(TREE.minorRanks);
    expect(pointsEarned(acc)).toBe(50);
  });

  it('needs a point', () => {
    const acc = account(20, 1);
    expect(learn(acc, 'might.t1', 3)).toBe(1);
    expect(learnCheck(acc, 'might.t1')).toMatchObject({ ok: false, reason: line('No Skill Points left') });
  });

  it('finds the shortest way to a node from what is learned', () => {
    expect(pathTo({}, 'might.warriors_heart')).toEqual(MIGHT_HEART);
    const acc = account();
    learnAll(acc, MIGHT_HEART);
    expect(pathTo(acc.tree, 'might.c3')).toEqual(['might.c3']);
    expect(pathTo(acc.tree, 'might.t1')).toEqual([]);
    expect(pathTo(acc.tree, 'nowhere')).toEqual([]);
    const way = pathTo(acc.tree, 'might.executioner');
    expect(way).toHaveLength(10);
    expect(way.at(-1)).toBe('might.executioner');
    // Learned one after the other, every node on the way can be learned in turn.
    for (const id of way) expect(learn(acc, id)).toBe(1);
  });

  it('never changes a tree in place', () => {
    const acc = account();
    const before = acc.tree;
    learn(acc, 'aegis.t1');
    expect(acc.tree).not.toBe(before);
    expect(before).toEqual({});
  });
});

describe('unlearning and the full reset', () => {
  it('takes a rank back for Gold by Commander level and returns its point', () => {
    const acc = account(20, 10);
    acc.currencies.gold = 5000;
    learn(acc, 'might.t1', 2);
    expect(unlearn(acc, 'might.t1')).toBe(true);
    expect(acc.tree).toEqual({ 'might.t1': 1 });
    expect(acc.currencies.skill_point).toBe(9);
    expect(acc.currencies.gold).toBe(5000 - refundGold(20));
    expect(refundGold(20)).toBe(TREE.refundGoldPerLevel * 20);
    expect(unlearn(acc, 'might.t1')).toBe(true);
    expect(acc.tree).toEqual({});
    expect(unlearnCheck(acc, 'might.t1')).toMatchObject({ ok: false, reason: line('Not learned') });
  });

  it('keeps every learned node joined to the root', () => {
    const acc = account();
    acc.currencies.gold = 1e6;
    learnAll(acc, MIGHT_HEART);
    learnAll(acc, ['might.c3']);
    expect(unlearnCheck(acc, 'might.t3')).toMatchObject({ ok: false, reason: line('Other learned nodes hang on this one') });
    // c3 hangs on the notable, not on c0, but the notable hangs on c0.
    expect(unlearnCheck(acc, 'might.c0').ok).toBe(false);
    expect(unlearnCheck(acc, 'might.c3').ok).toBe(true);
    // A node with ranks to spare can always give one back.
    learn(acc, 'might.t3');
    expect(unlearnCheck(acc, 'might.t3').ok).toBe(true);
  });

  it('needs the Gold', () => {
    const acc = account();
    learn(acc, 'might.t1');
    expect(unlearnCheck(acc, 'might.t1')).toMatchObject({ ok: false, reason: line('Not enough Gold') });
  });

  it('resets the whole tree for Gems', () => {
    const acc = account(20, 30);
    expect(resetCheck(acc)).toMatchObject({ ok: false, reason: line('Nothing learned yet') });
    learnAll(acc, MIGHT_HEART);
    learn(acc, 'might.t1', 4);
    acc.currencies.gems = TREE.resetGems - 1;
    expect(resetCheck(acc)).toMatchObject({ ok: false, reason: line('Not enough Gems') });
    acc.currencies.gems = TREE.resetGems;
    expect(resetTree(acc)).toBe(9);
    expect(acc.tree).toEqual({});
    expect(acc.currencies.skill_point).toBe(30);
    expect(acc.currencies.gems).toBe(0);
  });
});

describe('saved trees', () => {
  it('keeps valid ranks and gives back the points of the rest', () => {
    const raw = { 'might.t1': 9, 'might.t2': 2, ghost: 3, 'aegis.t2': 4, root: 2, 'might.t3': 'x', 'tempo.t1': -1 };
    const { tree, refunded } = cleanTree(raw);
    expect(tree).toEqual({ 'might.t1': TREE.minorRanks, 'might.t2': 2 });
    // 4 ranks over the maximum, 3 on an unknown node, 4 cut off from the root, 2 on the root.
    expect(refunded).toBe(9 - TREE.minorRanks + 3 + 4 + 2);
  });

  it('survives junk', () => {
    for (const junk of [null, undefined, 7, 'x', [1, 2]]) expect(cleanTree(junk)).toEqual({ tree: {}, refunded: 0 });
  });
});

describe('what the tree adds up to', () => {
  it('sums bonuses by rank, tidily, and caches the sum per tree', () => {
    const tree: TreeRanks = { 'might.t1': 3, 'might.bridge1': 5, 'might.warriors_heart': 1 };
    const t = treeTotals(tree);
    expect(t.atkPct).toBe(0.03 + 0.04 + 0.06);
    expect(t.hpPct).toBe(0);
    expect(treeTotals(tree)).toBe(t);
    expect(Object.values(NO_TREE).every((v) => v === 0)).toBe(true);
  });

  it('raises champion stats as gear does, and power with them', () => {
    const def = CHAMPION_BY_ID.seraphine;
    const p = freshHero('seraphine');
    p.level = 30;
    const t = treeTotals({ 'might.warriors_heart': 1, 'aegis.thick_skin': 1, 'tempo.fleet_foot': 1, 'might.c1': 5 });
    const base = heroStats(def, p);
    const grown = heroStats(def, p, [], t);
    expect(grown.atk).toBe(Math.round(base.atk * 1.06));
    expect(grown.hp).toBe(Math.round(base.hp * 1.06));
    expect(grown.spd).toBe(Math.round(base.spd * 1.04));
    expect(grown.critRate).toBe(base.critRate + 5);
    expect(championPower(def, p, [], t)).toBeGreaterThan(championPower(def, p));
    const acc = account();
    acc.tree = { 'might.t1': 5 };
    expect(heroPower(acc, 'seraphine')).toBeGreaterThan(heroPower({ ...acc, tree: {} }, 'seraphine'));
  });

  it('counts the in-battle bonuses that are not stats towards power', () => {
    expect(treePowerBonus(NO_TREE)).toBe(0);
    // Berserker's Oath: +20% damage dealt (weight 0.5), +10% damage taken (weight -0.5).
    expect(treePowerBonus(treeTotals({ 'might.berserkers_oath': 1 }))).toBeCloseTo(0.05);
    // A downside alone never makes power negative.
    expect(treePowerBonus({ ...NO_TREE, dmgTakenPct: 0.5 })).toBe(0);
  });

  it('gives champions a passive only when something in it does anything', () => {
    expect(treePassive(NO_TREE)).toBeNull();
    expect(treePassive(treeTotals({ 'might.t1': 5 }))).toBeNull();
    const p = treePassive(treeTotals({ 'tempo.ambush': 1, 'aegis.sanctuary': 1, 'tempo.chain_reaction': 1, 'aegis.iron_will': 1, 'might.overwhelm': 1 }))!;
    expect(p.aura).toEqual({ scope: 'self', mods: { dmgDealtPct: 0.06 } });
    expect(p.immune).toEqual(['stun', 'freeze']);
    const start = p.triggers!.find((t) => t.on === 'waveStart')!;
    expect(start.effects).toEqual([
      { type: 'turnMeter', amount: 30, target: 'self' },
      { type: 'shield', pctMaxHp: 0.12, turns: TREE.waveShieldTurns, target: 'self' },
    ]);
    expect(p.triggers!.find((t) => t.on === 'onKill')!.effects).toEqual([{ type: 'turnMeter', amount: 8, target: 'self' }]);
  });

  it('Overdrive starts every wave with the skills ready', () => {
    const p = { ...freshHero('seraphine'), level: 20 };
    expect(heroSpec('seraphine', p, 0, { cooldowns: [3, 2] }).cooldowns).toEqual([3, 2]);
    expect(heroSpec('seraphine', p, 0, { cooldowns: [3, 2], tree: NO_TREE }).cooldowns).toEqual([3, 2]);
    expect(heroSpec('seraphine', p, 0, { cooldowns: [3, 2], tree: treeTotals({ 'tempo.overdrive': 1 }) }).cooldowns).toBeUndefined();
  });
});

describe('the tree in battle', () => {
  const stats = (o: Partial<Stats> = {}): Stats => ({ hp: 1e6, atk: 100, def: 0, spd: 100, critRate: 0, critDmg: 50, acc: 0, res: 0, ...o });
  const unit = (uid: string, side: 'hero' | 'enemy', o: Partial<UnitSpec> = {}): UnitSpec => ({
    uid,
    defId: uid,
    name: uid,
    side,
    slot: 0,
    affinity: 'rift',
    rank: side === 'hero' ? 'hero' : 'normal',
    stats: stats(),
    skills: [{ id: 'hit', name: 'Hit', desc: '', icon: 'gl_slash', cooldown: 0, target: 'enemy', effects: [{ type: 'damage', mult: 1 }], fx: { kind: 'melee' } }],
    view: { sprite: 'x', scale: 1 },
    ...o,
  });
  /** Damage of the hero's first hit on the enemy. */
  const firstHit = (tree: TreeRanks, enemy: Partial<UnitSpec> = {}) => {
    const passive = treePassive(treeTotals(tree));
    const b = new Battle({ heroes: [unit('h', 'hero', { stats: stats({ spd: 300 }), passives: passive ? [passive] : [] })], enemies: [unit('e', 'enemy', { stats: stats({ atk: 1 }), ...enemy })], seed: 4 });
    const events: BattleEvent[] = [...b.start()];
    for (let i = 0; i < 5 && !events.some((e) => e.t === 'hit' && e.source === 'h'); i++) events.push(...b.nextTurn());
    const hit = events.find((e) => e.t === 'hit' && e.source === 'h');
    return hit && hit.t === 'hit' ? hit.amount : 0;
  };

  /** Damage is rounded once, after every multiplier: within one point of the rounded product. */
  const near = (got: number, want: number) => expect(Math.abs(got - want)).toBeLessThanOrEqual(1);

  it('deals more damage with Overwhelm and more still to bosses with Titan Hunter', () => {
    const plain = firstHit({});
    near(firstHit({ 'might.overwhelm': 1 }), plain * 1.06);
    expect(firstHit({ 'might.titan_hunter': 1 })).toBe(plain);
    for (const rank of ['elite', 'midboss', 'boss'] as const) near(firstHit({ 'might.titan_hunter': 1 }, { rank }), firstHit({}, { rank }) * 1.25);
  });

  it('finishes off enemies below the execute line with Executioner', () => {
    const plain = firstHit({}, { stats: stats({ atk: 1, hp: 1e6 }) });
    expect(firstHit({ 'might.executioner': 1 }, { stats: stats({ atk: 1, hp: 1e6 }) })).toBe(plain);
    // The same enemy with 20% of its HP left.
    const low = (tree: TreeRanks) => {
      const passive = treePassive(treeTotals(tree));
      const b = new Battle({ heroes: [unit('h', 'hero', { stats: stats({ spd: 300 }), passives: passive ? [passive] : [] })], enemies: [unit('e', 'enemy', { stats: stats({ atk: 1, hp: 1e6 }) })], seed: 4 });
      b.start();
      b.unit('e').hp = b.unit('e').maxHp * 0.2;
      const events: BattleEvent[] = [];
      for (let i = 0; i < 5 && !events.some((e) => e.t === 'hit' && e.source === 'h'); i++) events.push(...b.nextTurn());
      const hit = events.find((e) => e.t === 'hit' && e.source === 'h');
      return hit && hit.t === 'hit' ? hit.amount : 0;
    };
    near(low({ 'might.executioner': 1 }), low({}) * 1.35);
  });

  it('starts waves with a shield and turn meter, and shrugs off stuns with Iron Will', () => {
    const passive = treePassive(treeTotals({ 'aegis.sanctuary': 1, 'tempo.ambush': 1, 'aegis.iron_will': 1 }))!;
    const b = new Battle({ heroes: [unit('h', 'hero', { passives: [passive] })], enemies: [unit('e', 'enemy')], seed: 1 });
    const start = b.start();
    expect(start.some((e) => e.t === 'shield' && e.target === 'h' && e.amount === Math.round(1e6 * 0.12))).toBe(true);
    expect(start.some((e) => e.t === 'tm' && e.uid === 'h' && e.delta === 30)).toBe(true);
    expect(passive.immune).toContain('stun');
  });
});

describe('account rules from the tree', () => {
  it('caps pity and retry ease, and keeps the multipliers at 1 without a tree', () => {
    expect(treeRules(NO_TREE)).toEqual(NO_MODS);
    const r = treeRules({ ...NO_TREE, pityCut: 2, retryEase: 5, newcomer: 3, heroXp: -2 });
    expect(r.pity).toBe(1 - TREE.caps.pityCut);
    expect(r.retryGain).toBe(1 - TREE.caps.retryEase);
    expect(r.newcomer).toBe(TREE.caps.newcomer);
    expect(r.heroXp).toBe(0);
  });

  it('multiplies Gold and XP; fractions of Starstones and shards become a chance of one more', () => {
    const wave = { gold: 100, heroXp: 10, playerXp: 20, drops: { starstones: 10, shard_stone: 1, tome_rare: 1 } };
    const mods = { ...NO_MODS, gold: 1.5, heroXp: 2, playerXp: 1.1, starstones: 1.25, shards: 1.5 };
    expect(applyRules(wave, mods)).toEqual({ gold: 150, heroXp: 20, playerXp: 22, drops: { starstones: 13, shard_stone: 2, tome_rare: 1 } });
    let stones = 0;
    const rng = new Rng(9);
    for (let i = 0; i < 2000; i++) {
      const r = applyRules(wave, mods, rng);
      expect([12, 13]).toContain(r.drops.starstones);
      stones += r.drops.starstones!;
    }
    expect(stones / 2000).toBeGreaterThan(12.4);
    expect(stones / 2000).toBeLessThan(12.6);
    expect(applyRules(wave, NO_MODS)).toEqual(wave);
    expect(waveRewards(3, 100).drops.starstones).toBeGreaterThan(0);
  });

  it('pays a Starstone per training round with Iron Discipline', () => {
    expect(trainingRewards(13, 60).drops).toEqual({});
    const mods = treeRules(treeTotals({ 'vigil.iron_discipline': 1, 'vigil.t1': 5 }));
    const r = trainingRewards(13, 60, mods);
    expect(r.drops).toEqual({ starstones: 1 });
    expect(r.heroXp).toBe(Math.round(trainingRewards(13, 60).heroXp * 1.2));
  });

  it('lowers the power a retry waits for with Patience', () => {
    const mods = treeRules(treeTotals({ 'vigil.veterans_patience': 1 }));
    expect(retryPowerGain(0.5, mods)).toBeCloseTo(retryPowerGain(0.5) * 0.5);
  });

  it('keeps the camp going longer and better while away', () => {
    const plain = awayRewards(3, 10, 30 * 3600, 0, 0);
    const mods = treeRules(treeTotals({ 'vigil.restless_camp': 1 }));
    const camp = awayRewards(3, 10, 30 * 3600, 0, 0, mods);
    expect(camp.capSeconds).toBe(plain.capSeconds + 4 * 3600);
    expect(camp.rate).toBeCloseTo(plain.rate * 1.5);
  });

  it('brings pity closer and makes the top rarity likelier', () => {
    expect(pityAfter('mythic')).toBe(SHARDS.mythic.pity!.after);
    expect(pityAfter('arcane', { ...NO_MODS, pity: 0.75 })).toBe(Math.round(SHARDS.arcane.pity!.after * 0.75));
    expect(pityAfter('mythic', { ...NO_MODS, pity: 0 })).toBe(1);
    const rates = Object.fromEntries(summonRates('mythic', { ...NO_MODS, topRate: 1.5 }));
    expect(rates.legendary).toBeCloseTo(SHARDS.mythic.rates.legendary! * 1.5);
    expect(rates.epic + rates.legendary).toBeCloseTo(100);
  });

  it('lets newcomers join at a share of the best level, and duplicates burn brighter', () => {
    const acc = account();
    acc.heroes.seraphine.level = 60;
    const id = 'bronzebark';
    joinChampion(acc, id, { ...NO_MODS, newcomer: 0.5 });
    expect(acc.heroes[id].level).toBe(Math.min(levelCap(BASE_STARS[CHAMPION_BY_ID[id].rarity]), 30));
    // An ascended champion counts with the level it stands for: an Epic at 5 stars, level 1, stands at 65.
    const next = account();
    next.heroes.seraphine = { ...next.heroes.seraphine, stars: 5, level: 1 };
    joinChampion(next, id, { ...NO_MODS, newcomer: 0.5 });
    expect(next.heroes[id].level).toBe(Math.min(levelCap(BASE_STARS[CHAMPION_BY_ID[id].rarity]), 32));
    const before = acc.currencies.soulfire;
    const dup = joinChampion(acc, id, { ...NO_MODS, soulfire: 2 });
    expect(dup.soulfire).toBe(SUMMON.duplicateSoulfire[CHAMPION_BY_ID[id].rarity] * 2);
    expect(acc.currencies.soulfire).toBe(before + dup.soulfire);
  });

  it('stacks the tree\'s Gold with the event\'s', () => {
    const acc = account();
    acc.tree = { 'fortune.t1': 5 };
    expect(ruleMods(acc).gold).toBeCloseTo(1.1);
    expect(TREE_BY_ID['fortune.t1'].bonus.gold).toBe(0.02);
  });
});
