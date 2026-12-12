import { describe, expect, it } from 'vitest';
import { BALANCE, BASE_STARS, LEVEL_CAP } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { CURRENCIES, type CurrencyId } from '@/data/currencies';
import { ASCEND, AWAKEN, SKILL_UP, awakenCost, playerLevelGifts, waveDrops } from '@/data/economy';
import { playerXpToNext } from '@/data/scaling';
import { SHARD_ORDER, SHARDS, SUMMON } from '@/data/summon';
import { arrangeSquad, ascend, ascendCheck, awaken, awakenCheck, freshHero, grantRewards, rollRarity, skillUpCheck, summonOnce, upgradeSkill, type Account } from './account';
import { awayRewards, retryPowerGain, waveRewards } from './progression';
import { Rng } from './rng';

function account(heroes: string[] = []): Account {
  return {
    player: { level: 1, xp: 0 },
    currencies: Object.fromEntries(Object.keys(CURRENCIES).map((id) => [id, 0])) as Record<CurrencyId, number>,
    heroes: Object.fromEntries(heroes.map((id) => [id, freshHero(id)])),
    pity: { stone: 0, arcane: 0, astral: 0, mythic: 0 },
    gear: [],
    gearSeq: 0,
  };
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
    for (const id of SHARD_ORDER) expect(Object.values(SHARDS[id].rates).reduce((a, b) => a + b, 0)).toBeCloseTo(100);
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
    expect(ascend(acc, 'bronzebark')).toBe(true);
    expect(hero.stars).toBe(to);
    expect(acc.currencies.starstones).toBe(0);
    expect(acc.currencies.gold).toBe(0);
  });

  it('awakens with Soulfire up to the maximum', () => {
    const acc = account(['bronzebark']);
    for (let star = 1; star <= AWAKEN.max; star++) {
      expect(awakenCheck(acc, 'bronzebark').ok).toBe(false);
      acc.currencies.soulfire = awakenCost('epic', star);
      expect(awaken(acc, 'bronzebark')).toBe(true);
      expect(acc.currencies.soulfire).toBe(0);
    }
    acc.currencies.soulfire = 99999;
    expect(awaken(acc, 'bronzebark')).toBe(false);
    expect(acc.heroes.bronzebark.awaken).toBe(AWAKEN.max);
  });

  it('upgrades skills with a tome of the right tier and stops at the last step', () => {
    const acc = account(['bronzebark', 'flint']);
    const steps = CHAMPION_BY_ID.bronzebark.skill!.upgrades!.length;
    acc.currencies.gold = 1e9;
    expect(upgradeSkill(acc, 'bronzebark', 1)).toBe(false);
    acc.currencies[SKILL_UP.tome.epic] = steps + 1;
    for (let i = 0; i < steps; i++) expect(upgradeSkill(acc, 'bronzebark', 1)).toBe(true);
    expect(skillUpCheck(acc, 'bronzebark', 1).reason).toBe('Fully upgraded');
    expect(acc.currencies[SKILL_UP.tome.epic]).toBe(1);
    // Commons have no second skill.
    expect(skillUpCheck(acc, 'flint', 1).ok).toBe(false);
  });
});

describe('rewards', () => {
  it('pays Starstones only on waves 50 and 100', () => {
    for (let wave = 1; wave <= 100; wave++) expect(Boolean(waveDrops(1, wave).starstones)).toBe(wave === 50 || wave === 100);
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
