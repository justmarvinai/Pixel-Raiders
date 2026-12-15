import { describe, expect, it } from 'vitest';
import { BALANCE, BASE_STARS, LEVEL_CAP, MAX_STARS, STAR_STAT } from '@/data/balance';
import { CHAMPIONS, CHAMPION_BY_ID } from '@/data/champions';
import { ASCEND, AWAKEN, SKILL_UP, awakenCost, playerLevelGifts, waveDrops } from '@/data/economy';
import { heroXpToNext, playerXpToNext } from '@/data/scaling';
import { NO_MODS } from '@/data/rules';
import type { Rarity } from '@/data/types';
import { SHARDS, SUMMON, type ShardId } from '@/data/summon';
import { arrangeSquad, ascend, ascendCheck, awaken, awakenCap, awakenCheck, freshAccount, freshHero, grantRewards, heroPower, rollRarity, skillUpCheck, summonOnce, summonRates, upgradeSkill, type Account } from './account';
import { addHeroXp, awayRewards, retryPowerGain, waveRewards } from './progression';
import { Rng } from './rng';
import { championStats, growthLevel, heroXpNeed } from './stats';
import { line } from '@/data/text';

function account(heroes: string[] = []): Account {
  return { ...freshAccount(), heroes: Object.fromEntries(heroes.map((id) => [id, freshHero(id)])) };
}

describe('squad arrangement', () => {
  const team = ['a', 'b', 'c'];

  it('lets a champion from the bench take a free slot at the back', () => {
    expect(arrangeSquad(team, 'x', 4)).toEqual(['a', 'b', 'c', 'x']);
    expect(arrangeSquad(team, 'x', 3)).toEqual(['a', 'b', 'c', 'x']);
  });

  it('sends whoever stood on an occupied slot to the bench', () => {
    expect(arrangeSquad(team, 'x', 1)).toEqual(['a', 'x', 'c']);
  });

  it('swaps two squad members, and moves one to the back on a free slot', () => {
    expect(arrangeSquad(team, 'a', 2)).toEqual(['c', 'b', 'a']);
    expect(arrangeSquad(team, 'a', 4)).toEqual(['b', 'c', 'a']);
    expect(arrangeSquad(team, 'c', 4)).toBeNull();
    expect(arrangeSquad(team, 'b', 1)).toBeNull();
  });

  it('takes a member off the squad, but never the last one', () => {
    expect(arrangeSquad(team, 'b', null)).toEqual(['a', 'c']);
    expect(arrangeSquad(['a'], 'a', null)).toBeNull();
    expect(arrangeSquad(team, 'x', null)).toBeNull();
  });

  it('keeps to the squad size', () => {
    const full = Array.from({ length: BALANCE.team.max }, (_, i) => `m${i}`);
    expect(arrangeSquad(full, 'x', BALANCE.team.max)).toBeNull();
    expect(arrangeSquad(full, 'x', -1)).toBeNull();
    expect(arrangeSquad(full, 'x', 0)?.[0]).toBe('x');
  });
});

describe('summoning', () => {
  it('has rates that add up to 100 for every shard', () => {
    for (const id of Object.keys(SHARDS) as ShardId[]) expect(Object.values(SHARDS[id].rates).reduce((a, b) => a + b, 0), id).toBeCloseTo(100);
  });

  it('calls one Legendary for sure with the Event Shard, from everyone the Gate can call', () => {
    const boosted = { ...NO_MODS, topRate: 1.5, summon: { shard: 'event_legendary' as ShardId, mult: 2 } };
    expect(summonRates('event_legendary', boosted)).toEqual([['legendary', 100]]);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const acc = account(['seraphine']);
      acc.currencies.shard_event_legendary = 1;
      const pity = { ...acc.pity };
      const r = summonOnce(acc, 'event_legendary', new Rng(seed), boosted)!;
      expect(r.rarity).toBe('legendary');
      expect(r.isNew).toBe(true);
      expect(r.pity).toBe(false);
      expect(acc.heroes[r.id]).toBeDefined();
      // one use, counted as a summon, and no other shard's bad-luck count moves
      expect(acc.currencies.shard_event_legendary).toBe(0);
      expect(summonOnce(acc, 'event_legendary', new Rng(seed))).toBeNull();
      expect(acc.stats.summons).toBe(1);
      expect(acc.pity).toEqual(pity);
      seen.add(r.id);
    }
    const pool = CHAMPIONS.filter((c) => c.rarity === 'legendary' && !c.questOnly).map((c) => c.id);
    expect([...seen].sort()).toEqual(pool.sort());
  });

  it('rolls each rarity about as often as the table says', () => {
    const rng = new Rng(11);
    const n = 20000;
    const seen: Record<string, number> = {};
    for (let i = 0; i < n; i++) {
      const { rarity } = rollRarity('arcane', 0, rng);
      seen[rarity] = (seen[rarity] ?? 0) + 1;
    }
    for (const [rarity, pct] of Object.entries(SHARDS.arcane.rates)) expect((seen[rarity] ?? 0) / n).toBeCloseTo(pct / 100, 1);
    expect(seen.common).toBeUndefined();
  });

  it('guarantees the top rarity when the pity counter is full', () => {
    const pity = SHARDS.mythic.pity!;
    const acc = account();
    acc.currencies.shard_mythic = pity.after * 3;
    const rng = new Rng(5);
    let dry = 0;
    for (let i = 0; i < pity.after * 3; i++) {
      const r = summonOnce(acc, 'mythic', rng)!;
      dry = r.rarity === pity.rarity ? 0 : dry + 1;
      expect(dry).toBeLessThan(pity.after);
      expect(acc.pity.mythic).toBe(dry);
    }
  });

  it('spends a shard, adds new champions and pays Soulfire for duplicates', () => {
    const acc = account();
    acc.currencies.shard_stone = 200;
    const rng = new Rng(3);
    let soulfire = 0;
    for (let i = 0; i < 200; i++) {
      const owned = Object.keys(acc.heroes).length;
      const r = summonOnce(acc, 'stone', rng)!;
      expect(CHAMPION_BY_ID[r.id].rarity).toBe(r.rarity);
      if (r.isNew) {
        expect(Object.keys(acc.heroes).length).toBe(owned + 1);
        expect(acc.heroes[r.id].stars).toBe(BASE_STARS[r.rarity]);
        expect(r.soulfire).toBe(0);
      } else {
        expect(r.soulfire).toBe(SUMMON.duplicateSoulfire[r.rarity]);
      }
      soulfire += r.soulfire;
    }
    expect(acc.currencies.shard_stone).toBe(0);
    expect(acc.currencies.soulfire).toBe(soulfire);
    expect(summonOnce(acc, 'stone', rng)).toBeNull();
  });
});

describe('champion growth', () => {
  it('ascends only at the level cap and with the materials', () => {
    const acc = account(['bronzebark']);
    const hero = acc.heroes.bronzebark;
    const to = hero.stars + 1;
    acc.currencies.starstones = ASCEND.starstones[to];
    acc.currencies.gold = ASCEND.gold[to];
    expect(ascendCheck(acc, 'bronzebark').ok).toBe(false);
    hero.level = LEVEL_CAP[hero.stars];
    acc.currencies.gold -= 1;
    expect(ascend(acc, 'bronzebark')).toBe(false);
    acc.currencies.gold += 1;
    hero.xp = 123;
    const before = heroPower(acc, 'bronzebark');
    expect(ascend(acc, 'bronzebark')).toBe(true);
    expect(acc.heroes.bronzebark).toMatchObject({ stars: to, level: 1, xp: 0 });
    expect(heroPower(acc, 'bronzebark')).toBeGreaterThan(before);
    expect(acc.currencies.starstones).toBe(0);
    expect(acc.currencies.gold).toBe(0);
  });

  it('awakens with Soulfire, one blue star per gold star', () => {
    const acc = account(['bronzebark']);
    const hero = acc.heroes.bronzebark;
    for (let star = 1; star <= AWAKEN.max; star++) {
      expect(awakenCheck(acc, 'bronzebark').ok).toBe(false);
      acc.currencies.soulfire = awakenCost('epic', star);
      if (star > hero.stars) {
        expect(awakenCheck(acc, 'bronzebark').reason?.text).toMatch(/Ascend/);
        expect(awaken(acc, 'bronzebark')).toBe(false);
        hero.stars = star;
      }
      expect(awaken(acc, 'bronzebark')).toBe(true);
      expect(acc.currencies.soulfire).toBe(0);
    }
    acc.currencies.soulfire = 99999;
    expect(awaken(acc, 'bronzebark')).toBe(false);
    expect(hero.awaken).toBe(AWAKEN.max);
    expect(awakenCap({ stars: 1 })).toBe(1);
    expect(awakenCap({ stars: MAX_STARS })).toBe(AWAKEN.max);
  });

  it('upgrades skills with a tome of the right tier and stops at the last step', () => {
    const acc = account(['bronzebark', 'flint']);
    const steps = CHAMPION_BY_ID.bronzebark.skill!.upgrades!.length;
    acc.currencies.gold = 1e9;
    expect(upgradeSkill(acc, 'bronzebark', 1)).toBe(false);
    acc.currencies[SKILL_UP.tome.epic] = steps + 1;
    for (let i = 0; i < steps; i++) expect(upgradeSkill(acc, 'bronzebark', 1)).toBe(true);
    expect(skillUpCheck(acc, 'bronzebark', 1).reason).toEqual(line('Fully upgraded'));
    expect(acc.currencies[SKILL_UP.tome.epic]).toBe(1);
    // Commons have no second skill.
    expect(skillUpCheck(acc, 'flint', 1).ok).toBe(false);
  });
});

describe('levels and ascension', () => {
  const ofRarity = (r: Rarity) => CHAMPIONS.find((c) => c.rarity === r)!;
  /** The curves before ascending reset levels: one level from 1 to 100 over all stars. */
  const oldScale = (stars: number, level: number) => (1 + 0.07 * (level - 1)) * STAR_STAT[stars];

  it('keeps a champion on its first star on the plain curve', () => {
    for (const r of ['common', 'rare', 'epic', 'legendary'] as Rarity[]) {
      const def = ofRarity(r);
      const stars = BASE_STARS[r];
      for (const level of [1, 7, LEVEL_CAP[stars]]) {
        expect(growthLevel(def, { stars, level })).toBe(level);
        expect(heroXpNeed(def, { stars, level })).toBe(heroXpToNext(level));
      }
    }
  });

  it('makes level 1 of a new star stronger than the cap of the old one, and the cap as strong as before', () => {
    for (const r of ['common', 'rare', 'epic', 'legendary'] as Rarity[]) {
      const def = ofRarity(r);
      for (let stars = BASE_STARS[r]; stars < MAX_STARS; stars++) {
        const top = championStats(def, { stars, level: LEVEL_CAP[stars], awaken: 0 });
        const next = championStats(def, { stars: stars + 1, level: 1, awaken: 0 });
        expect(next.hp).toBeGreaterThan(top.hp);
        expect(next.atk).toBeGreaterThan(top.atk);
        expect(next.acc).toBe(top.acc);
        // Each star ends where it ended before levels started again at 1.
        const end = championStats(def, { stars: stars + 1, level: LEVEL_CAP[stars + 1], awaken: 0 });
        const start = championStats(def, { stars: BASE_STARS[r], level: 1, awaken: 0 });
        expect(end.hp / start.hp).toBeCloseTo(oldScale(stars + 1, LEVEL_CAP[stars + 1]) / oldScale(BASE_STARS[r], 1), 1);
      }
    }
  });

  it('asks about the same XP for a star as the old curve did for the same stretch', () => {
    const def = ofRarity('common');
    for (let stars = 2; stars <= MAX_STARS; stars++) {
      let now = 0;
      for (let level = 1; level < LEVEL_CAP[stars]; level++) now += heroXpNeed(def, { stars, level });
      let before = 0;
      for (let level = LEVEL_CAP[stars - 1]; level < LEVEL_CAP[stars]; level++) before += heroXpToNext(level);
      expect(Math.abs(now / before - 1)).toBeLessThan(0.03);
    }
  });

  it('climbs an ascended star with the new prices and stops at its cap', () => {
    const def = ofRarity('epic');
    const p = { ...freshHero(def.id), stars: 4 };
    let total = 0;
    for (let level = 1; level < LEVEL_CAP[4]; level++) total += heroXpNeed(def, { stars: 4, level });
    expect(addHeroXp(def, p, total - 1)).toBe(LEVEL_CAP[4] - 2);
    expect(addHeroXp(def, p, 1)).toBe(1);
    expect(p).toMatchObject({ level: LEVEL_CAP[4], xp: 0 });
  });
});

describe('rewards', () => {
  it('pays Starstones only on waves 50 and 100', () => {
    for (const stage of [1, 2, 5, 10, 20, 40])
      for (let wave = 1; wave <= 100; wave++) expect(Boolean(waveDrops(stage, wave).starstones)).toBe(wave === 50 || wave === 100);
  });

  it('grants XP, levels, gold, drops and player-level gifts', () => {
    const acc = account(['bronzebark', 'seraphine']);
    const rewards = { ...waveRewards(1, 50), playerXp: playerXpToNext(1) + playerXpToNext(2) };
    const result = grantRewards(acc, rewards, ['bronzebark']);
    expect(result.heroLevels.bronzebark).toBeGreaterThan(0);
    expect(acc.heroes.seraphine.level).toBe(1);
    expect(result.playerLevels).toBe(2);
    expect(acc.player.level).toBe(3);
    const gifts = (playerLevelGifts(2).shard_stone ?? 0) + (playerLevelGifts(3).shard_stone ?? 0);
    expect(acc.currencies.shard_stone).toBe((rewards.drops.shard_stone ?? 0) + gifts);
    expect(acc.currencies.gold).toBe(rewards.gold);
    expect(acc.currencies.starstones).toBe(rewards.drops.starstones);
  });

  it('pays little for time away and stops at the cap', () => {
    const hour = awayRewards(2, 30, 3600, 0, 0);
    const day = awayRewards(2, 30, 86400, 0, 0);
    expect(day.capped).toBe(true);
    expect(day.rewards.gold).toBe(hour.rewards.gold);
    const { rate, capHours } = BALANCE.away;
    const best = awayRewards(2, 30, 86400, 99, 99);
    expect(best.rewards.gold / day.rewards.gold).toBeCloseTo((Math.min(24, capHours[capHours.length - 1]) * rate[rate.length - 1]) / rate[0], 0);
    expect(Object.keys(hour.rewards.drops)).toEqual([]);
  });

  it('keeps the away share between 5% and 20% of active play', () => {
    for (const r of BALANCE.away.rate) {
      expect(r).toBeGreaterThanOrEqual(0.05);
      expect(r).toBeLessThanOrEqual(0.2);
    }
  });

  it('asks for less power before a retry the closer the lost fight was', () => {
    const { min, max } = BALANCE.training.retryGain;
    expect(retryPowerGain(0.01)).toBe(min);
    expect(retryPowerGain(1)).toBe(max);
    expect(retryPowerGain(0.3)).toBeGreaterThan(retryPowerGain(0.1));
    for (const left of [0, 0.2, 0.5, 0.9, 1]) {
      expect(retryPowerGain(left)).toBeGreaterThanOrEqual(min);
      expect(retryPowerGain(left)).toBeLessThanOrEqual(max);
    }
  });
});
