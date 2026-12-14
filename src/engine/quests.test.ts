import { describe, expect, it } from 'vitest';
import { CHAMPIONS } from '@/data/champions';
import { EVENTS, EVENT_EPOCH_DAY, EVENT_ROTATION } from '@/data/events';
import { CAMP, MERCHANT } from '@/data/merchant';
import { CHALLENGES, DAILY, PATH, PATH_STEPS, QUEST_TRAINING_TALLY, TALLY_IDS, WEEKLY, type TallyId } from '@/data/quests';
import { SHARD_ORDER } from '@/data/summon';
import { freshAccount, freshHero, summonOnce, summonRates, type Account } from './account';
import { DAY, HOUR, berlinOffset, clockAt, eventAt, eventSchedule, msUntil, weekOf } from './calendar';
import { buyCamp, buyOffer, campCheck, priceOf, rollShop, shelf, shelfKey, soldNow, waveGold, wavesToRestock } from './merchant';
import {
  challengeReady,
  chestReady,
  claimChallenge,
  claimChest,
  claimEvent,
  claimPath,
  claimQuest,
  eventMods,
  eventPoints,
  measure,
  pathCurrent,
  pathReady,
  questValue,
  questsClaimed,
  rollPeriods,
} from './quests';
import { Rng } from './rng';

/** Noon UTC on a date, as a time. */
const at = (y: number, m: number, d: number, h = 12) => Date.UTC(y, m - 1, d, h);

function account(): Account {
  const acc = freshAccount();
  acc.heroes.seraphine = freshHero('seraphine');
  acc.team = ['seraphine'];
  return acc;
}

describe('calendar', () => {
  it('counts weeks from Monday', () => {
    const monday = Math.floor(at(2026, 1, 5) / DAY);
    expect(monday).toBe(EVENT_EPOCH_DAY);
    expect(weekOf(monday)).toBe(weekOf(monday + 6));
    expect(weekOf(monday + 7)).toBe(weekOf(monday) + 1);
    expect(weekOf(monday - 1)).toBe(weekOf(monday) - 1);
  });

  it('knows German summer time', () => {
    expect(berlinOffset(at(2026, 1, 15))).toBe(HOUR);
    expect(berlinOffset(at(2026, 7, 15))).toBe(2 * HOUR);
    // Clocks go forward at 01:00 UTC on the last Sunday of March (29 March 2026) and back on the last Sunday of October (25 October 2026).
    expect(berlinOffset(Date.UTC(2026, 2, 29, 0, 59))).toBe(HOUR);
    expect(berlinOffset(Date.UTC(2026, 2, 29, 1, 0))).toBe(2 * HOUR);
    expect(berlinOffset(Date.UTC(2026, 9, 25, 0, 59))).toBe(2 * HOUR);
    expect(berlinOffset(Date.UTC(2026, 9, 25, 1, 0))).toBe(HOUR);
  });

  it('turns the German day over at midnight in Germany', () => {
    // 23:30 UTC on 12 December is already 00:30 on 13 December in Berlin (UTC+1).
    const c = clockAt(Date.UTC(2026, 11, 12, 23, 30), 0);
    expect(c.berlinDay).toBe(c.day + 1);
    expect(msUntil(clockAt(Date.UTC(2026, 11, 12, 22, 30), 0), 'berlinDay')).toBe(30 * 60_000);
    // Summer: midnight in Berlin is 22:00 UTC.
    expect(msUntil(clockAt(Date.UTC(2026, 6, 1, 21, 0), 0), 'berlinDay')).toBe(HOUR);
  });

  it('measures time to the next local day, week and hour', () => {
    const offset = 2 * HOUR;
    // Wednesday 10 June 2026, 20:00 UTC = 22:00 local.
    const c = clockAt(Date.UTC(2026, 5, 10, 20), offset);
    expect(msUntil(c, 'day')).toBe(2 * HOUR);
    expect(msUntil(c, 'week')).toBe(2 * HOUR + 4 * DAY);
    expect(msUntil(clockAt(Date.UTC(2026, 5, 10, 20, 45), offset), 'hour')).toBe(15 * 60_000);
  });

  it('runs one event at a time through a four-week rotation', () => {
    expect(EVENT_ROTATION.reduce((n, e) => n + e.days, 0)).toBe(28);
    expect(new Set(EVENT_ROTATION.map((e) => e.id)).size).toBe(Object.keys(EVENTS).length);
    for (let day = EVENT_EPOCH_DAY - 40; day < EVENT_EPOCH_DAY + 60; day++) {
      const e = eventAt(day);
      expect(e.start).toBeLessThanOrEqual(day);
      expect(e.end).toBeGreaterThan(day);
      expect(eventAt(e.end).start).toBe(e.end);
    }
    expect(eventAt(EVENT_EPOCH_DAY).def.id).toBe(EVENT_ROTATION[0].id);
    expect(eventAt(EVENT_EPOCH_DAY + 28).key).not.toBe(eventAt(EVENT_EPOCH_DAY).key);
    const next = eventSchedule(EVENT_EPOCH_DAY, 3);
    expect(next.map((e) => e.def.id)).toEqual(EVENT_ROTATION.slice(0, 4).map((e) => e.id));
  });
});

describe('daily and weekly quests', () => {
  const clock = clockAt(at(2026, 6, 10), 0);

  it('count from the start of the day', () => {
    const acc = account();
    acc.stats.waves = 500;
    rollPeriods(acc, clock, false);
    const q = DAILY.quests.find((x) => x.tally === 'waves')!;
    expect(questValue(acc, 'day', q)).toBe(0);
    acc.stats.waves += q.target - 1;
    expect(claimQuest(acc, 'day', q.id)).toBeNull();
    acc.stats.waves += 1;
    const gems = acc.currencies.gems;
    expect(claimQuest(acc, 'day', q.id)).toEqual(q.reward);
    expect(acc.currencies.gems).toBe(gems + (q.reward.gems ?? 0));
    expect(claimQuest(acc, 'day', q.id)).toBeNull();
  });

  it('open the daily chest once ten quests are claimed, whichever ten', () => {
    expect(DAILY.need).toBe(10);
    expect(DAILY.quests.length).toBeGreaterThan(DAILY.need);
    const acc = account();
    rollPeriods(acc, clock, false);
    for (const q of DAILY.quests) acc.stats[q.tally] += q.target;
    expect(chestReady(acc, 'day')).toBe(false);
    const picks = DAILY.quests.slice(-DAILY.need);
    for (const q of picks.slice(0, -1)) claimQuest(acc, 'day', q.id);
    expect(questsClaimed(acc, 'day')).toBe(DAILY.need - 1);
    expect(chestReady(acc, 'day')).toBe(false);
    claimQuest(acc, 'day', picks[picks.length - 1].id);
    expect(chestReady(acc, 'day')).toBe(true);
    expect(claimChest(acc, 'day')).toEqual(DAILY.chest);
    expect(acc.stats.dailyChests).toBe(1);
    expect(claimChest(acc, 'day')).toBeNull();
  });

  it('open the weekly chest once every weekly quest is claimed', () => {
    expect(WEEKLY.need).toBe(WEEKLY.quests.length);
    const acc = account();
    rollPeriods(acc, clock, false);
    for (const q of WEEKLY.quests) acc.stats[q.tally] += q.target;
    for (const q of WEEKLY.quests.slice(1)) claimQuest(acc, 'week', q.id);
    expect(chestReady(acc, 'week')).toBe(false);
    claimQuest(acc, 'week', WEEKLY.quests[0].id);
    expect(claimChest(acc, 'week')).toEqual(WEEKLY.chest);
  });

  it('pay out what was ready when the day ends, and start the next day afresh', () => {
    const acc = account();
    rollPeriods(acc, clock, false);
    const q = DAILY.quests[0];
    acc.stats[q.tally] += q.target;
    const next = clockAt(clock.now + DAY, 0);
    const res = rollPeriods(acc, next, false);
    expect(res.day).toBe(true);
    expect(res.drops.gems).toBe(q.reward.gems);
    expect(acc.quests.day.key).toBe(next.day);
    expect(acc.quests.day.done).toEqual([]);
    expect(questValue(acc, 'day', q)).toBe(0);
  });

  it('do not pay out a whole career when quests first start', () => {
    const acc = account();
    for (const id of TALLY_IDS) acc.stats[id] = 10_000;
    const res = rollPeriods(acc, clock, true);
    expect(res.drops).toEqual({});
    expect(eventPoints(acc)).toBe(0);
  });

  it('count training (rounds won, dummies beaten), which challenges, the Path and events do not', () => {
    const acc = account();
    rollPeriods(acc, clock, true);
    const waves = DAILY.quests.find((x) => x.tally === 'waves')!;
    const kills = DAILY.quests.find((x) => x.tally === 'kills')!;
    const weekWaves = WEEKLY.quests.find((x) => x.tally === 'waves')!;
    acc.stats.waves += 10;
    acc.stats.trainingRounds += 5;
    acc.stats.kills += 20;
    acc.stats.dummies += 15;
    expect(questValue(acc, 'day', waves)).toBe(15);
    expect(questValue(acc, 'day', kills)).toBe(35);
    expect(questValue(acc, 'week', weekWaves)).toBe(15);
    expect(measure(acc, 'waves')).toBe(10);
    expect(measure(acc, 'kills')).toBe(20);
    const training = new Set(Object.values(QUEST_TRAINING_TALLY));
    const goals = [...CHALLENGES.flatMap((c) => c.tiers.map((t) => t.goal)), ...PATH_STEPS.map((p) => p.step.goal)];
    expect(goals.some((g) => training.has(g.measure as TallyId))).toBe(false);
    expect(Object.values(EVENTS).some((e) => Object.keys(e.points).some((id) => training.has(id as TallyId)))).toBe(false);
  });

  it('roll the week over on Monday', () => {
    const acc = account();
    const sunday = clockAt(at(2026, 6, 14), 0);
    rollPeriods(acc, sunday, false);
    expect(rollPeriods(acc, clockAt(at(2026, 6, 14, 23), 0), false).week).toBe(false);
    expect(rollPeriods(acc, clockAt(at(2026, 6, 15, 1), 0), false).week).toBe(true);
    expect(WEEKLY.quests.every((q) => questValue(acc, 'week', q) === 0)).toBe(true);
  });
});

describe('challenges', () => {
  it('pay each tier once, in any order', () => {
    const acc = account();
    const tiers = CHALLENGES.find((c) => c.id === 'summoning')!.tiers;
    acc.stats.summons = 60;
    const ready = tiers.filter((t) => challengeReady(acc, t)).map((t) => t.id);
    expect(ready).toEqual(['sum_10', 'sum_25', 'sum_50']);
    expect(claimChallenge(acc, 'sum_50')).not.toBeNull();
    expect(claimChallenge(acc, 'sum_50')).toBeNull();
    expect(claimChallenge(acc, 'sum_100')).toBeNull();
  });

  it('read the state of the account', () => {
    const acc = account();
    acc.cleared = 250;
    expect(measure(acc, 'cleared')).toBe(250);
    expect(measure(acc, 'owned')).toBe(1);
    expect(measure(acc, 'ownedEpic')).toBe(1);
    expect(measure(acc, 'squadSize')).toBe(1);
    expect(measure(acc, 'squadPower')).toBeGreaterThan(0);
    expect(measure(acc, 'heroStars')).toBe(3);
  });
});

describe('Path of the Raider', () => {
  it('goes one step at a time and ends its first chapter with Raijaku', () => {
    const acc = account();
    expect(pathCurrent(acc)?.step.id).toBe(PATH[0].steps[0].id);
    expect(pathReady(acc)).toBe(false);
    expect(claimPath(acc)).toBeNull();
    acc.cleared = 10;
    expect(claimPath(acc)?.step.id).toBe('p1_w10');
    expect(pathCurrent(acc)?.step.id).toBe('p1_summon');

    acc.quests.path = PATH[0].steps.length - 1;
    acc.cleared = 300;
    const res = claimPath(acc)!;
    expect(res.joined).toEqual({ id: 'raijaku', isNew: true, soulfire: 0 });
    expect(acc.heroes.raijaku.stars).toBe(4);
    expect(pathCurrent(acc)?.chapter.id).toBe(PATH[1].id);
  });

  it('is the only way to Raijaku', () => {
    expect(CHAMPIONS.filter((c) => c.questOnly).map((c) => c.id)).toEqual(['raijaku']);
    const acc = account();
    acc.currencies.shard_mythic = 3000;
    const rng = new Rng(5);
    for (let i = 0; i < 3000; i++) expect(summonOnce(acc, 'mythic', rng)?.id).not.toBe('raijaku');
  });

  it('hands over an artifact at the end of a chapter that brings one, into the collection and not counted as found', () => {
    const acc = account();
    const at = PATH_STEPS.findIndex((p) => p.step.artifact);
    expect(at).toBeGreaterThan(0);
    const { step } = PATH_STEPS[at];
    acc.quests.path = at;
    acc.cleared = step.goal.target;
    const before = acc.gearSeq;
    const res = claimPath(acc)!;
    expect(res.artifact).toEqual({ id: before + 1, def: step.artifact, fresh: true });
    expect(acc.artifacts).toEqual([res.artifact]);
    expect(acc.stats.artifacts).toBe(0);
    expect(measure(acc, 'artifactKinds')).toBe(1);
  });

  it('ends after its last step', () => {
    const acc = account();
    acc.quests.path = PATH_STEPS.length;
    expect(pathCurrent(acc)).toBeNull();
    expect(claimPath(acc)).toBeNull();
  });
});

describe('events', () => {
  const day = EVENT_EPOCH_DAY; // Gold Rush
  const clock = clockAt(day * DAY + 12 * HOUR, 0);

  it('count only while Events are open, and change the rules', () => {
    const acc = account();
    rollPeriods(acc, clock, false);
    expect(eventMods(acc).gold).toBe(1);
    acc.stats.waves += 50;
    expect(eventPoints(acc)).toBe(0);
    rollPeriods(acc, clock, true);
    expect(eventMods(acc).gold).toBe(2);
    acc.stats.waves += 120;
    acc.stats.bosses += 1;
    expect(eventPoints(acc)).toBe(120 + 20);
  });

  it('pay every tier reached, and the rest when the event ends', () => {
    const acc = account();
    rollPeriods(acc, clock, true);
    const track = EVENTS.gold_rush.track;
    acc.stats.waves += track[1].points;
    const got = claimEvent(acc);
    expect(acc.quests.event.claimed).toBe(2);
    expect(got.shard_stone).toBe(track[1].reward.shard_stone);
    acc.stats.waves += track[2].points;
    const res = rollPeriods(acc, clockAt((day + 4) * DAY + HOUR, 0), true);
    expect(res.event).toBe(true);
    // (the gems of the day's wave quest come along: the day rolled over too)
    expect(res.drops.star_ore).toBe(track[2].reward.star_ore);
    expect(acc.quests.event.key).toBe(eventAt(day + 4).key);
    expect(acc.quests.event.claimed).toBe(0);
  });

  it("boost the Legendary chance of Arcane Shards during Summoner's Tide", () => {
    const acc = account();
    rollPeriods(acc, clockAt((day + 4) * DAY + HOUR, 0), true);
    const mods = eventMods(acc);
    const rates = Object.fromEntries(summonRates('arcane', mods));
    expect(rates.legendary).toBe(2);
    expect(Object.values(rates).reduce((a, b) => a + b, 0)).toBeCloseTo(100);
    for (const shard of SHARD_ORDER.filter((s) => s !== 'arcane')) expect(summonRates(shard, mods)).toEqual(summonRates(shard));
  });
});

describe('merchant', () => {
  const clock = clockAt(at(2026, 6, 10), 2 * HOUR);

  it('fills each shelf with different offers, the same for the whole period', () => {
    for (const id of ['wave', 'hourly', 'daily'] as const) {
      const a = shelf(id, 100, 7);
      expect(a).toHaveLength(MERCHANT[id].size);
      expect(new Set(a.map((o) => o.id)).size).toBe(a.length);
      expect(shelf(id, 100, 7)).toEqual(a);
    }
    const hours = new Set(Array.from({ length: 24 }, (_, h) => shelf('hourly', h, 7).map((o) => o.id).join()));
    expect(hours.size).toBeGreaterThan(5);
  });

  it('sells each offer once per period', () => {
    const acc = account();
    acc.currencies.gems = 10_000;
    acc.currencies.gold = 10_000_000;
    rollShop(acc, clock);
    const offer = shelf('daily', clock.berlinDay, 7)[0];
    const before = acc.currencies[offer.item];
    expect(buyOffer(acc, 'daily', offer.id, clock, 7)).toEqual(offer);
    expect(acc.currencies[offer.item]).toBe(before + offer.amount);
    expect(buyOffer(acc, 'daily', offer.id, clock, 7)).toBeNull();
    const tomorrow = clockAt(clock.now + DAY, 2 * HOUR);
    rollShop(acc, tomorrow);
    expect(acc.shop.daily).toEqual([]);
  });

  it('restocks the wave shelf every so many waves cleared', () => {
    const every = MERCHANT.wave.everyWaves;
    const acc = account();
    acc.currencies.gems = 10_000;
    acc.currencies.gold = 10_000_000;
    acc.stats.waves = every * 3 + 1;
    expect(wavesToRestock(acc.stats.waves)).toBe(every - 1);
    rollShop(acc, clock);
    const offer = shelf('wave', shelfKey('wave', clock, acc.stats.waves), 7)[0];
    expect(buyOffer(acc, 'wave', offer.id, clock, 7)).toEqual(offer);
    expect(soldNow(acc, 'wave', clock)).toEqual([offer.id]);
    // A few more waves: the same stock, still sold.
    acc.stats.waves = every * 4 - 1;
    expect(buyOffer(acc, 'wave', offer.id, clock, 7)).toBeNull();
    // The next stock: nothing sold yet, even before the shop is rolled.
    acc.stats.waves = every * 4;
    expect(soldNow(acc, 'wave', clock)).toEqual([]);
    rollShop(acc, clock);
    expect(acc.shop.wave).toEqual([]);
    expect(acc.shop.stock).toBe(4);
    // The clock does not restock it.
    rollShop(acc, clockAt(clock.now + DAY, 2 * HOUR));
    expect(acc.shop.stock).toBe(4);
  });

  it('prices gold in waves, so it keeps up with the march', () => {
    const offer = MERCHANT.hourly.offers.find((o) => 'goldWaves' in o.price)!;
    expect(waveGold(500)).toBeGreaterThan(waveGold(50) * 4);
    expect(priceOf(offer, 500).gold).toBeGreaterThan(priceOf(offer, 50).gold!);
  });

  it('sells the camp upgrades in order, up to the last tier', () => {
    const acc = account();
    expect(campCheck(acc, 'awayCap').ok).toBe(false);
    acc.currencies.gems = 1_000_000;
    let n = 0;
    while (buyCamp(acc, 'awayCap')) n++;
    expect(n).toBe(CAMP.awayCap.gems.length - 1);
    expect(campCheck(acc, 'awayCap').max).toBe(true);
    expect(acc.upgrades.awayCap).toBe(CAMP.awayCap.gems.length - 1);
  });
});
