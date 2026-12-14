import { describe, expect, it } from 'vitest';
import { GEAR, GEAR_DROPS, GEAR_SETS, GEAR_SLOTS, GEAR_STATS, MAIN_STATS, MASS_FILTER, SET_ORDER } from '@/data/gear';
import { STAGES } from '@/data/stages';
import type { GearSetId, GearSlot } from '@/data/types';
import {
  autoEquip,
  autoEquipSquad,
  awakenGear,
  awakenGearCheck,
  bagCount,
  backfillGear,
  dropGear,
  enhanceGear,
  enhanceGearCheck,
  equip,
  freshAccount,
  freshHero,
  gearOf,
  heroPower,
  lockGear,
  massPick,
  salvageGear,
  sellGear,
  unequip,
  upgradeGear,
  type Account,
} from './account';
import { Battle } from './battle';
import { activeSets, applyGear, gearPassives, gearTotals, itemStats, levelUp, mainValue, rollDrops, rollItem, subValue, upgradeChance, upgradeGold, zeroTotals, type GearItem, type GearTotals } from './gear';
import { Rng } from './rng';
import { championStats, heroStats } from './stats';
import { powerScore } from '@/data/balance';
import { heroSpec } from './waves';
import { CHAMPION_BY_ID } from '@/data/champions';

function account(heroes: string[] = ['bronzebark', 'seraphine']): Account {
  return { ...freshAccount(), player: { level: 10, xp: 0 }, heroes: Object.fromEntries(heroes.map((id) => [id, freshHero(id)])) };
}

let nextId = 1000;
const item = (o: Partial<GearItem> = {}): GearItem => ({ id: ++nextId, slot: 'weapon', set: 'warcry', rarity: 'epic', stars: 3, level: 0, awaken: 0, main: 'atk', subs: [], fails: 0, ...o });
/** A full set of six items of one set. */
const suit = (set: GearSetId, o: Partial<GearItem> = {}) => GEAR_SLOTS.map((slot) => item({ slot, set, main: MAIN_STATS[slot][0], ...o }));

describe('gear items', () => {
  it('a 6-star +20 main stat is worth the listed value, less at lower stars and levels', () => {
    expect(mainValue({ main: 'atk', stars: 6, level: 20, awaken: 0 })).toBe(GEAR_STATS.atk.main);
    expect(mainValue({ main: 'atkPct', stars: 6, level: 20, awaken: 0 })).toBeCloseTo(GEAR_STATS.atkPct.main!);
    const low = mainValue({ main: 'atk', stars: 1, level: 0, awaken: 0 });
    const mid = mainValue({ main: 'atk', stars: 1, level: 20, awaken: 0 });
    expect(low).toBeGreaterThan(0);
    expect(mid).toBeGreaterThan(low);
    expect(mainValue({ main: 'atk', stars: 2, level: 20, awaken: 0 })).toBeGreaterThan(mid);
  });

  it('blue stars raise the main stat, and substats at 3 and 6', () => {
    const sub = { stat: 'spd' as const, rolls: [100, 100] };
    expect(mainValue({ main: 'hp', stars: 6, level: 20, awaken: 6 })).toBe(Math.round(GEAR_STATS.hp.main! * (1 + 6 * GEAR.awaken.mainPct)));
    expect(subValue({ stars: 6, awaken: 2 }, sub)).toBe(subValue({ stars: 6, awaken: 0 }, sub));
    expect(subValue({ stars: 6, awaken: 3 }, sub)).toBeGreaterThan(subValue({ stars: 6, awaken: 2 }, sub));
  });

  it('rolls substats by rarity, never the main stat or a stat twice', () => {
    const rng = new Rng(3);
    for (let i = 0; i < 400; i++) {
      const rarity = (['common', 'rare', 'epic', 'legendary'] as const)[i % 4];
      const it = rollItem(rng, i, { rarity, stars: 1 + (i % 6) });
      expect(it.subs.length).toBe(GEAR.startSubs[rarity]);
      expect(MAIN_STATS[it.slot]).toContain(it.main);
      const stats = it.subs.map((s) => s.stat);
      expect(new Set(stats).size).toBe(stats.length);
      expect(stats).not.toContain(it.main);
    }
  });

  it('adds a substat every 5 levels until there are four, then boosts one', () => {
    const rng = new Rng(9);
    const it = item({ rarity: 'rare', subs: [{ stat: 'spd', rolls: [100] }] });
    for (let i = 0; i < 20; i++) levelUp(it, rng);
    expect(it.level).toBe(20);
    expect(it.subs.length).toBe(4);
    // One starting roll per substat, plus one boost at +20.
    expect(it.subs.reduce((n, s) => n + s.rolls.length, 0)).toBe(5);
  });

  it('upgrades can fail only at higher levels, and every failure raises the next chance', () => {
    expect(upgradeChance({ level: 0, fails: 0 })).toBe(1);
    const base = upgradeChance({ level: 19, fails: 0 });
    expect(base).toBeLessThan(1);
    expect(upgradeChance({ level: 19, fails: 1 })).toBeGreaterThan(base);
    expect(upgradeChance({ level: 19, fails: 10 })).toBe(1);
    expect(upgradeGold({ stars: 6, level: 19, rarity: 'rare' })).toBeGreaterThan(upgradeGold({ stars: 6, level: 0, rarity: 'rare' }));
  });

  it('rarer gear costs more gold to upgrade', () => {
    const order = ['common', 'rare', 'epic', 'legendary', 'mythical'] as const;
    for (let i = 1; i < order.length; i++)
      for (const level of [0, 9, 19]) expect(upgradeGold({ stars: 4, level, rarity: order[i] })).toBeGreaterThan(upgradeGold({ stars: 4, level, rarity: order[i - 1] }));
  });

  it('two-piece sets stack, four-piece sets count once', () => {
    expect(activeSets(suit('warcry'))).toEqual([{ set: 'warcry', times: 3 }]);
    expect(activeSets(suit('relentless'))).toEqual([{ set: 'relentless', times: 1 }]);
    const mixed = [...suit('lifedrinker').slice(0, 4), ...suit('keen_eye').slice(4)];
    expect(activeSets(mixed).map((s) => s.set)).toEqual(['keen_eye', 'lifedrinker']);
    expect(activeSets(suit('bulwark').slice(0, 3))).toEqual([]);
  });

  it('percent bonuses scale the champion, flat ones add on top', () => {
    const gear = [item({ main: 'atk', level: 20, stars: 6 }), item({ slot: 'boots', main: 'atkPct', level: 20, stars: 6, set: 'keen_eye' })];
    const t = gearTotals(gear);
    expect(t.atk).toBe(GEAR_STATS.atk.main);
    expect(t.atkPct).toBeCloseTo(GEAR_STATS.atkPct.main!);
    const base = { hp: 1000, atk: 100, def: 50, spd: 100, critRate: 15, critDmg: 50, acc: 0, res: 0 };
    expect(applyGear(base, t).atk).toBe(Math.round(100 * (1 + t.atkPct) + t.atk));
    const pair = gearTotals(suit('warcry').slice(0, 2));
    expect(pair.atkPct).toBeCloseTo(GEAR_SETS.warcry.stats!.atkPct! + 0, 5);
  });

  it('gear makes a champion stronger and brings set effects into battle', () => {
    const def = CHAMPION_BY_ID.bronzebark;
    const p = freshHero('bronzebark');
    const gear = suit('relentless', { stars: 4, level: 12 });
    expect(heroStats(def, p, gear).def).toBeGreaterThan(heroStats(def, p).def);
    expect(gearPassives(gear).map((x) => x.id)).toEqual(['set_relentless']);
    const spec = heroSpec('bronzebark', p, 0, undefined, gear);
    expect(spec.passives?.map((x) => x.id)).toContain('set_relentless');
    expect(spec.stats.hp).toBe(heroStats(def, p, gear).hp);
  });

  it('a Bulwark set shields its wearer when the wave starts', () => {
    const spec = heroSpec('bronzebark', freshHero('bronzebark'), 0, undefined, suit('bulwark'));
    const b = new Battle({ heroes: [spec], enemies: [{ ...spec, uid: 'e', side: 'enemy', rank: 'normal', passives: [] }], seed: 1 });
    const events = b.start();
    expect(events.some((e) => e.t === 'passive' && e.name === 'Bulwark')).toBe(true);
    expect(b.shieldOf(b.unit(spec.uid))).toBeGreaterThan(0);
  });
});

describe('gear drops', () => {
  const sample = (stage: number, kind: keyof typeof GEAR_DROPS.waves, n: number) => {
    const rng = new Rng(stage * 31 + n);
    let id = 0;
    const items: GearItem[] = [];
    let waves = 0;
    for (let i = 0; i < n; i++) {
      const got = rollDrops(rng, stage, kind, () => ++id);
      if (got.length) waves++;
      items.push(...got);
    }
    return { items, waves };
  };

  it('normal waves drop now and then, bosses always and better', () => {
    const normal = sample(1, 'normal', 5000);
    expect(normal.waves / 5000).toBeCloseTo(GEAR_DROPS.waves.normal.chance, 1);
    const boss = sample(3, 'boss', 200);
    expect(boss.items.length).toBe(200 * GEAR_DROPS.waves.boss.count);
    expect(boss.items.every((g) => g.rarity === 'epic' || g.rarity === 'legendary')).toBe(true);
  });

  it('stars follow the stage and stay within 1..6', () => {
    const avg = (stage: number) => {
      const { items } = sample(stage, 'elite', 600);
      return items.reduce((a, g) => a + g.stars, 0) / items.length;
    };
    expect(avg(1)).toBeLessThan(1.4);
    expect(avg(5)).toBeGreaterThan(avg(2));
    const all = [...sample(1, 'boss', 100).items, ...sample(40, 'boss', 100).items];
    expect(all.every((g) => g.stars >= 1 && g.stars <= GEAR.maxStars)).toBe(true);
  });

  it("a stage's featured sets drop more often", () => {
    const { items } = sample(1, 'elite', 4000);
    const featured = STAGES[0].gearSets;
    const share = items.filter((g) => featured.includes(g.set)).length / items.length;
    const even = featured.length / SET_ORDER.length;
    expect(share).toBeGreaterThan(even * 2);
  });

  it('every set is featured somewhere, three per stage', () => {
    for (const s of STAGES) expect(s.gearSets.length).toBe(3);
    const featured = new Set(STAGES.flatMap((s) => s.gearSets));
    expect(SET_ORDER.filter((id) => !featured.has(id))).toEqual([]);
  });

  it('auto-sell and a full bag turn drops into gold', () => {
    const acc = account();
    const rng = new Rng(5);
    const all = dropGear(acc, 1, 'midboss', 2, rng);
    expect(all.kept.every((g) => g.rarity !== 'common' && g.rarity !== 'rare')).toBe(true);
    expect(acc.currencies.gold).toBe(all.gold);

    const full = account();
    for (let i = 0; i < GEAR.bagSize; i++) full.gear.push(item());
    const res = dropGear(full, 1, 'boss', 0, rng);
    expect(res.kept).toEqual([]);
    expect(res.sold.length).toBe(GEAR_DROPS.waves.boss.count);
    expect(bagCount(full)).toBe(GEAR.bagSize);
  });

  it('backfills an older save with what its cleared waves drop', () => {
    const acc = account();
    // Stage 1 cleared, standing on 2-11: every elite, the midboss and the boss of stage 1, and the elite on 2-10.
    const kept = backfillGear(acc, 2, 11, new Rng(5));
    const sure = (GEAR_DROPS.waves.elite.count * 9 + GEAR_DROPS.waves.midboss.count + GEAR_DROPS.waves.boss.count) * GEAR_DROPS.waves.elite.chance;
    expect(kept).toBe(acc.gear.length);
    expect(kept).toBeGreaterThanOrEqual(sure);
    expect(acc.gear.every((g) => !g.owner)).toBe(true);
    expect(new Set(acc.gear.map((g) => g.id)).size).toBe(kept);
    expect(acc.gearSeq).toBe(Math.max(...acc.gear.map((g) => g.id)));
    // The same seed finds the same gear; nothing at all before the first wave is cleared.
    const again = account();
    backfillGear(again, 2, 11, new Rng(5));
    expect(again.gear).toEqual(acc.gear);
    expect(backfillGear(account(), 1, 1, new Rng(5))).toBe(0);
    // Far along, it stops once the bag is full, with the newest (best) drops.
    const veteran = account();
    expect(backfillGear(veteran, 1e9, 1, new Rng(5))).toBe(GEAR.bagSize);
    expect(bagCount(veteran)).toBe(GEAR.bagSize);
    expect(Math.min(...veteran.gear.map((g) => g.stars))).toBeGreaterThanOrEqual(GEAR.maxStars - 1);
  });
});

describe('owning gear', () => {
  it('equips one item per slot and moves items between champions', () => {
    const acc = account();
    const a = item({ slot: 'helmet', main: 'hp' });
    const b = item({ slot: 'helmet', main: 'hp' });
    acc.gear.push(a, b);
    expect(equip(acc, a.id, 'bronzebark')).toBe(true);
    expect(equip(acc, b.id, 'bronzebark')).toBe(true);
    expect(gearOf(acc, 'bronzebark').map((g) => g.id)).toEqual([b.id]);
    expect(equip(acc, b.id, 'seraphine')).toBe(true);
    expect(gearOf(acc, 'bronzebark')).toEqual([]);
    expect(unequip(acc, b.id)).toBe(true);
    expect(bagCount(acc)).toBe(2);
  });

  it('a failed upgrade costs gold but never harms the item', () => {
    const acc = account();
    acc.currencies.gold = 1e9;
    let fails = 0;
    for (let seed = 0; seed < 50; seed++) {
      const before = item({ level: 19, stars: 6, rarity: 'legendary', subs: [{ stat: 'spd', rolls: [100] }] });
      acc.gear.push(before);
      const res = upgradeGear(acc, before.id, new Rng(seed));
      const after = acc.gear.find((g) => g.id === before.id)!;
      if (res === 'fail') {
        fails++;
        expect(after.level).toBe(19);
        expect(after.stars).toBe(6);
        expect(after.subs).toEqual(before.subs);
        expect(after.fails).toBe(1);
        expect(upgradeChance(after)).toBeGreaterThan(upgradeChance(before));
      } else {
        expect(after.level).toBe(20);
      }
    }
    expect(fails).toBeGreaterThan(10);
    expect(acc.currencies.gold).toBe(1e9 - 50 * upgradeGold({ stars: 6, level: 19, rarity: 'legendary' }));
  });

  it('enhancing and awakening cost materials and stop at the cap', () => {
    const acc = account();
    const it = item({ stars: 5, awaken: 5 });
    acc.gear.push(it);
    expect(enhanceGearCheck(acc, it.id).ok).toBe(false);
    acc.currencies.star_ore = 1e6;
    acc.currencies.gold = 1e9;
    acc.currencies.aether = 1e3;
    expect(enhanceGear(acc, it.id)).toBe(true);
    expect(enhanceGear(acc, it.id)).toBe(false);
    expect(awakenGear(acc, it.id)).toBe(true);
    expect(awakenGearCheck(acc, it.id).ok).toBe(false);
    const after = acc.gear.find((g) => g.id === it.id)!;
    expect([after.stars, after.awaken]).toEqual([6, 6]);
  });

  it('sells and salvages only unlocked items in the bag', () => {
    const acc = account();
    const loose = item({ rarity: 'legendary', stars: 6 });
    const locked = item();
    const worn = item({ owner: 'bronzebark' });
    acc.gear.push(loose, locked, worn);
    lockGear(acc, locked.id, true);
    const gold = sellGear(acc, [loose.id, locked.id, worn.id]);
    expect(gold).toBeGreaterThan(0);
    expect(acc.gear.map((g) => g.id).sort()).toEqual([locked.id, worn.id].sort());
    const junk = item({ stars: 3 });
    acc.gear.push(junk);
    const out = salvageGear(acc, [junk.id, worn.id], new Rng(1));
    expect(out.star_ore).toBeGreaterThan(0);
    expect(acc.gear.some((g) => g.id === junk.id)).toBe(false);
    expect(acc.currencies.star_ore).toBe(out.star_ore);
  });

  it('auto-equip fills every slot and never makes a champion weaker', () => {
    const acc = account();
    const rng = new Rng(21);
    for (let i = 0; i < 60; i++) acc.gear.push(rollItem(rng, ++acc.gearSeq, { rarity: 'rare', stars: 1 + (i % 3) }));
    const before = heroPower(acc, 'bronzebark');
    autoEquip(acc, 'bronzebark');
    expect(new Set(gearOf(acc, 'bronzebark').map((g) => g.slot)).size).toBe(6);
    expect(heroPower(acc, 'bronzebark')).toBeGreaterThan(before);
    const again = autoEquip(acc, 'bronzebark');
    expect(again).toBe(0);
  });

  it('auto-equip completes a four-piece set when it is worth it', () => {
    const acc = account();
    const slots: GearSlot[] = ['weapon', 'helmet', 'chestplate', 'gauntlets'];
    for (const slot of slots) acc.gear.push(item({ slot, set: 'relentless', main: MAIN_STATS[slot][0], stars: 4, level: 10 }));
    // Slightly stronger single pieces of a set that does nothing on its own.
    for (const slot of slots) acc.gear.push(item({ slot, set: 'bulwark', main: MAIN_STATS[slot][0], stars: 4, level: 11 }));
    autoEquip(acc, 'seraphine');
    expect(gearOf(acc, 'seraphine').filter((g) => g.set === 'relentless').length).toBe(4);
  });

  /** Power from a champion's own stats and the raw stats of the items, without set effects. */
  const rawPower = (acc: Account, id: string, items = gearOf(acc, id)) => {
    const t = zeroTotals();
    for (const it of items) for (const [k, v] of Object.entries(itemStats(it)) as [keyof GearTotals, number][]) t[k] += v;
    return powerScore(applyGear(championStats(CHAMPION_BY_ID[id], acc.heroes[id]), t));
  };

  it('Mass Sell and Mass Salvage pick bag items by filter, never worn or locked ones', () => {
    const acc = account();
    const common = item({ rarity: 'common', stars: 2, slot: 'helmet', main: 'hp' });
    const rare = item({ rarity: 'rare', stars: 3 });
    const fast = item({ rarity: 'rare', stars: 1, slot: 'boots', main: 'spd', set: 'bulwark', subs: [{ stat: 'spd', rolls: [5] }] });
    const epic = item({ rarity: 'epic', stars: 2 });
    const tall = item({ rarity: 'rare', stars: 4 });
    const upgraded = item({ rarity: 'rare', stars: 2, level: 5 });
    const locked = item({ rarity: 'common', stars: 1, locked: true });
    const worn = item({ rarity: 'common', stars: 1, owner: 'bronzebark' });
    acc.gear.push(common, rare, fast, epic, tall, upgraded, locked, worn);
    const ids = (f = MASS_FILTER) => massPick(acc, f).map((g) => g.id);

    // The default: Common and Rare, up to 3 stars, never upgraded.
    expect(ids()).toEqual([common.id, rare.id, fast.id]);
    expect(ids({ ...MASS_FILTER, keepSubs: ['spd'] })).toEqual([common.id, rare.id]);
    expect(ids({ ...MASS_FILTER, slots: ['helmet'] })).toEqual([common.id]);
    expect(ids({ ...MASS_FILTER, sets: ['bulwark'] })).toEqual([fast.id]);
    expect(ids({ ...MASS_FILTER, mains: ['atk'] })).toEqual([rare.id]);
    expect(ids({ ...MASS_FILTER, rarities: ['rare', 'epic'], maxStars: 6, maxLevel: 5 })).toEqual([rare.id, fast.id, epic.id, tall.id, upgraded.id]);
    expect(ids({ ...MASS_FILTER, rarities: [] })).toEqual([]);

    // What it picks sells as a batch; the locked and worn items stay.
    expect(sellGear(acc, ids())).toBeGreaterThan(0);
    expect(acc.gear.map((g) => g.id)).toEqual([epic.id, tall.id, upgraded.id, locked.id, worn.id]);
  });

  it('Auto Equip all goes by raw stats and ignores set effects', () => {
    const acc = account();
    acc.team = ['seraphine'];
    const slots: GearSlot[] = ['weapon', 'helmet', 'chestplate', 'gauntlets'];
    for (const slot of slots) acc.gear.push(item({ slot, set: 'relentless', main: MAIN_STATS[slot][0], stars: 4, level: 10 }));
    for (const slot of slots) acc.gear.push(item({ slot, set: 'bulwark', main: MAIN_STATS[slot][0], stars: 4, level: 11 }));
    expect(autoEquipSquad(acc)).toBe(4);
    expect(gearOf(acc, 'seraphine').every((g) => g.set === 'bulwark' && g.level === 11)).toBe(true);
    expect(autoEquipSquad(acc)).toBe(0);
  });

  it('Auto Equip all shares the bag across the squad and leaves the bench alone', () => {
    const acc = account(['bronzebark', 'seraphine', 'isolde']);
    acc.team = ['bronzebark', 'seraphine'];
    acc.heroes.seraphine = { ...acc.heroes.seraphine, stars: 5, level: 40 };
    const rng = new Rng(7);
    for (let i = 0; i < 90; i++) acc.gear.push(rollItem(rng, ++acc.gearSeq, { rarity: i % 4 === 0 ? 'epic' : 'rare', stars: 1 + (i % 5) }));
    const benched = item({ slot: 'weapon', stars: 6, level: 20, rarity: 'legendary' });
    acc.gear.push({ ...benched, owner: 'isolde' });
    const worn = item({ slot: 'helmet', main: 'hp', stars: 1 });
    acc.gear.push({ ...worn, owner: 'bronzebark' });
    const before = acc.team.map((id) => rawPower(acc, id));

    const changed = autoEquipSquad(acc);
    expect(changed).toBeGreaterThan(6);
    for (const [i, id] of acc.team.entries()) {
      expect(new Set(gearOf(acc, id).map((g) => g.slot)).size).toBe(6);
      expect(rawPower(acc, id)).toBeGreaterThan(before[i]);
      // Nothing left in the bag would do better in any slot.
      for (const slot of GEAR_SLOTS) {
        const mine = gearOf(acc, id);
        const now = rawPower(acc, id, mine);
        for (const spare of acc.gear.filter((g) => !g.owner && g.slot === slot)) expect(rawPower(acc, id, [...mine.filter((g) => g.slot !== slot), spare])).toBeLessThanOrEqual(now + 1e-9);
      }
    }
    expect(acc.gear.find((g) => g.id === benched.id)?.owner).toBe('isolde');
    expect(gearOf(acc, 'isolde')).toHaveLength(1);
    expect(acc.gear.find((g) => g.id === worn.id)?.owner).toBeUndefined();
    expect(autoEquipSquad(acc)).toBe(0);
  });
});
