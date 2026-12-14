import { describe, expect, it } from 'vitest';
import { AFFINITY_ORDER } from '@/data/affinities';
import { CHAMPIONS, CHAMPION_BY_ID } from '@/data/champions';
import { GEAR, GEAR_STATS } from '@/data/gear';
import { RAID_BY_ID, RAID_ENRAGE_EVERY, RAID_KEYS, RAID_PLACES, RAID_ROWS, RAID_SQUAD, RAIDS } from '@/data/raids';
import { STATUSES } from '@/data/statuses';
import type { SkillDef, Stats } from '@/data/types';
import { freshAccount, freshHero, type Account } from './account';
import { Battle, type BattleEvent, type UnitSpec } from './battle';
import { clockAt } from './calendar';
import { mainValue, rollItem, subValue } from './gear';
import {
  activeRaidBattle,
  bossDamage,
  chestTier,
  cleanLineup,
  finishRaid,
  freshRaids,
  raidAffinity,
  raidBattle,
  raidBeaten,
  raidBlock,
  raidBoss,
  raidBossUid,
  raidClosed,
  raidHeroes,
  raidKeys,
  resolveRaid,
  settleRaid,
  startRaid,
  suggestLineup,
} from './raids';
import { Rng } from './rng';

const H = 3600_000;
const stats = (o: Partial<Stats> = {}): Stats => ({ hp: 1000, atk: 100, def: 50, spd: 100, critRate: 0, critDmg: 50, acc: 0, res: 0, ...o });
const skill = (o: Partial<SkillDef> = {}): SkillDef => ({ id: 's', name: 'S', desc: '', icon: 'gl_slash', cooldown: 0, target: 'enemy', effects: [{ type: 'damage', mult: 1 }], fx: { kind: 'melee' }, ...o });
const unit = (uid: string, side: 'hero' | 'enemy', o: Partial<UnitSpec> = {}): UnitSpec => ({
  uid,
  defId: uid,
  name: uid,
  side,
  slot: 0,
  affinity: 'rift',
  rank: side === 'hero' ? 'hero' : 'normal',
  stats: stats(),
  skills: [skill()],
  view: { sprite: 'x', scale: 1 },
  ...o,
});
const hitTargets = (events: BattleEvent[], source: string) => events.filter((e): e is Extract<BattleEvent, { t: 'hit' }> => e.t === 'hit' && e.source === source).map((e) => e.target);

/** An account owning every champion at a decent level. */
function roster(level = 1): Account {
  const acc = freshAccount();
  acc.player.level = level;
  for (const c of CHAMPIONS) acc.heroes[c.id] = { ...freshHero(c.id), level: 40 };
  return acc;
}

describe('Battle rows', () => {
  // A slow boss that only ever uses one skill, against eight dummies that cannot hurt it.
  const fight = (target: SkillDef['target'], heroesAlive?: (uid: string) => boolean) => {
    const heroes = RAID_PLACES.map((row, i) => unit(`h${i}`, 'hero', { slot: i, row, stats: stats({ hp: 1e9, atk: 0, spd: 1 }) }));
    const boss = unit('boss', 'enemy', { rank: 'raid', stats: stats({ hp: 1e9, spd: 1000 }), skills: [skill({ target })] });
    const b = new Battle({ heroes, enemies: [boss], seed: 3 });
    b.start();
    if (heroesAlive) for (const u of b.units) if (u.side === 'hero' && !heroesAlive(u.uid)) u.alive = false;
    const events: BattleEvent[] = [];
    for (let i = 0; i < 30; i++) events.push(...b.nextTurn());
    return hitTargets(events, 'boss');
  };
  const rowOf = (uid: string) => RAID_PLACES[Number(uid.slice(1))];

  it('single attacks on the front row hit only the front row', () => {
    const hit = fight('enemyFront');
    expect(hit.length).toBeGreaterThan(10);
    expect(new Set(hit.map(rowOf))).toEqual(new Set([0]));
  });

  it('row attacks hit the whole foremost or rearmost row', () => {
    const front = fight('frontRow');
    expect(new Set(front)).toEqual(new Set(['h0', 'h1']));
    const back = fight('backRow');
    expect(new Set(back)).toEqual(new Set(['h5', 'h6', 'h7']));
  });

  it('once a row has fallen the next one is the front', () => {
    const hit = fight('enemyFront', (uid) => rowOf(uid) !== 0);
    expect(new Set(hit.map(rowOf))).toEqual(new Set([1]));
    const back = fight('backRow', (uid) => rowOf(uid) !== 2);
    expect(new Set(back.map(rowOf))).toEqual(new Set([1]));
  });

  it('without rows, row attacks act on everyone', () => {
    const heroes = [0, 1, 2].map((i) => unit(`h${i}`, 'hero', { slot: i, stats: stats({ hp: 1e9, atk: 0, spd: 1 }) }));
    const b = new Battle({ heroes, enemies: [unit('boss', 'enemy', { stats: stats({ spd: 1000 }), skills: [skill({ target: 'backRow' })] })], seed: 1 });
    b.start();
    expect(new Set(hitTargets(b.nextTurn(), 'boss'))).toEqual(new Set(['h0', 'h1', 'h2']));
  });
});

describe('Raid bosses', () => {
  it('gain a stack of Fury every 20 of their own turns', () => {
    const raid = RAID_BY_ID.worldbreaker;
    // Champions that cannot be hurt and do not hurt: only the clock matters.
    const heroes = [unit('h0', 'hero', { row: 0, stats: stats({ hp: 1e12, def: 1e9, atk: 0 }) })];
    const b = raidBattle(raid, heroes, 1, 'might');
    b.start();
    const boss = b.unit(raidBossUid(raid));
    const furyAt = (turns: number) => {
      while (boss.turns < turns && b.outcome === 'ongoing') b.nextTurn();
      return boss.statuses.find((s) => s.id === 'raidEnrage')?.stacks ?? 0;
    };
    expect(furyAt(RAID_ENRAGE_EVERY - 1)).toBe(0);
    expect(furyAt(RAID_ENRAGE_EVERY)).toBe(1);
    expect(furyAt(RAID_ENRAGE_EVERY * 3)).toBe(3);
    expect(STATUSES.raidEnrage.permanent).toBe(true);
  });

  it('shrug off turn meter pushes and the debuffs they are immune to', () => {
    const raid = RAID_BY_ID.worldbreaker;
    const pusher = unit('h0', 'hero', {
      row: 0,
      stats: stats({ spd: 500, acc: 1000, hp: 1e9 }),
      skills: [skill({ effects: [{ type: 'damage', mult: 1 }, { type: 'turnMeter', amount: -100 }, { type: 'status', status: 'stun', turns: 1 }] })],
    });
    const b = raidBattle(raid, [pusher], 2, 'might');
    const events = [...b.start()];
    for (let i = 0; i < 6; i++) events.push(...b.nextTurn());
    expect(events.some((e) => e.t === 'tm' && e.uid === raidBossUid(raid))).toBe(false);
    expect(events.some((e) => e.t === 'status' && e.target === raidBossUid(raid) && e.status === 'stun' && e.result === 'immune')).toBe(true);
  });

  it('count every point of HP they lose, hits and damage over time alike, and whose it was', () => {
    const events: BattleEvent[] = [
      { t: 'hit', source: 'h', target: 'r:x', amount: 100, absorbed: 50, crit: false, adv: 0, hpAfter: 0, shieldAfter: 0, hit: 0, hits: 1 },
      { t: 'dot', uid: 'r:x', status: 'poison', amount: 30, hpAfter: 0, source: 'g' },
      { t: 'hit', source: 'r:x', target: 'h', amount: 999, absorbed: 0, crit: false, adv: 0, hpAfter: 0, shieldAfter: 0, hit: 0, hits: 1 },
    ];
    const by: Record<string, number> = {};
    expect(bossDamage(events, 'r:x', by)).toBe(130);
    expect(by).toEqual({ h: 100, g: 30 });
  });

  it('every raid boss has five skills, a passive and data the engine can run', () => {
    for (const raid of RAIDS) {
      const boss = raidBoss(raid, raidAffinity(raid, 0));
      expect(boss.rank).toBe('raid');
      expect(boss.skills.length).toBeGreaterThanOrEqual(5);
      expect(boss.cooldowns).toHaveLength(boss.skills.length);
      expect(raid.thresholds).toEqual([...raid.thresholds].sort((a, b) => a - b));
      expect(raid.thresholds[3]).toBeLessThan(raid.boss.stats.hp);
      expect(raid.chests).toHaveLength(5);
      // A whole try runs to an end, with the real champions.
      const res = resolveRaid(raid, raidHeroes(roster(), suggestLineup(roster())), 7, raidAffinity(raid, 0));
      expect(res.turns).toBeGreaterThan(0);
      expect(res.damage).toBeGreaterThan(0);
    }
  });
});

describe('Raid affinities', () => {
  it('change every German day, never the same two days running, and the bosses never share one', () => {
    for (const raid of RAIDS) {
      expect(new Set(raid.boss.affinities)).toEqual(new Set(AFFINITY_ORDER));
      for (let day = -30; day < 400; day++) expect(raidAffinity(raid, day + 1)).not.toBe(raidAffinity(raid, day));
    }
    for (let day = 0; day < 400; day++) expect(raidAffinity(RAIDS[0], day)).not.toBe(raidAffinity(RAIDS[1], day));
  });

  it('a try is fought against the affinity of the day it started, even when it is settled the next day', () => {
    const raid = RAID_BY_ID.worldbreaker;
    const day = clockAt(1_000 * H, H);
    const next = clockAt(1_000 * H + 24 * H, H);
    expect(raidAffinity(raid, next.berlinDay)).not.toBe(raidAffinity(raid, day.berlinDay));
    const acc = roster(120);
    const r = freshRaids(day.now);
    const lineup = suggestLineup(acc);
    expect(startRaid(acc, r, raid, lineup, day, 9)).toBe(true);
    const fight = activeRaidBattle(acc, r)!;
    expect(fight.boss.affinity).toBe(raidAffinity(raid, day.berlinDay));
    const fought = resolveRaid(raid, raidHeroes(acc, lineup), 9, raidAffinity(raid, day.berlinDay));
    expect(settleRaid(acc, r, next, new Rng(1))?.damage).toBe(fought.damage);
  });

  it('count as beaten once killed, even after the day of the kill', () => {
    const raid = RAID_BY_ID.devourer;
    const r = freshRaids(0);
    expect(raidBeaten(r, raid.id)).toBe(false);
    r.killed[raid.id] = 20_000;
    expect(raidBeaten(r, raid.id)).toBe(true);
    expect(raidClosed(r, raid.id, { berlinDay: 20_001 })).toBe(false);
    expect(raidBeaten(r, 'worldbreaker')).toBe(false);
  });
});

describe('Raid Keys', () => {
  it('come back one every two hours, three at most', () => {
    const t0 = 1_000 * H;
    const r = { keys: 0, keyAt: t0 };
    expect(raidKeys(r, t0 + 1.9 * H)).toMatchObject({ keys: 0, next: t0 + 2 * H });
    expect(raidKeys(r, t0 + 2 * H)).toMatchObject({ keys: 1, next: t0 + 4 * H });
    expect(raidKeys(r, t0 + 5 * H).keys).toBe(2);
    expect(raidKeys(r, t0 + 6 * H)).toMatchObject({ keys: 3, next: null });
    expect(raidKeys(r, t0 + 60 * H).keys).toBe(RAID_KEYS.max);
  });

  it('a try spends one, and spending from full starts the clock', () => {
    const t0 = 1_000 * H;
    const clock = clockAt(t0, H);
    const acc = roster(100);
    const r = freshRaids(t0 - 10 * H);
    const lineup = suggestLineup(acc);
    expect(startRaid(acc, r, RAID_BY_ID.worldbreaker, lineup, clock, 7)).toBe(true);
    expect(r).toMatchObject({ keys: 2, keyAt: t0, tries: 1 });
    expect(acc.stats.raids).toBe(1);
    expect(startRaid(acc, r, RAID_BY_ID.worldbreaker, lineup, clock, 7)).toBe(true);
    expect(startRaid(acc, r, RAID_BY_ID.worldbreaker, lineup, clock, 7)).toBe(true);
    expect(raidBlock(acc, r, RAID_BY_ID.worldbreaker, lineup, clock)).toBe('keys');
    expect(startRaid(acc, r, RAID_BY_ID.worldbreaker, lineup, clock, 7)).toBe(false);
    expect(raidKeys(r, t0 + 2 * H).keys).toBe(1);
  });

  it('a try in progress is saved, and fought to the same end if the game closed mid-fight', () => {
    const clock = clockAt(1_000 * H, H);
    const acc = roster(120);
    const r = freshRaids(clock.now);
    const raid = RAID_BY_ID.worldbreaker;
    const lineup = suggestLineup(acc);
    expect(startRaid(acc, r, raid, lineup, clock, 42)).toBe(true);
    expect(r.active).toEqual({ id: 'worldbreaker', seed: 42, affinity: raidAffinity(raid, clock.berlinDay) });
    expect(r.lineups.worldbreaker).toEqual(lineup);
    const fought = resolveRaid(raid, raidHeroes(acc, lineup), 42, raidAffinity(raid, clock.berlinDay));
    const res = settleRaid(acc, r, clock, new Rng(5));
    expect(res?.damage).toBe(fought.damage);
    expect(res?.killed).toBe(fought.killed);
    expect(r.active).toBeNull();
    expect(settleRaid(acc, r, clock, new Rng(5))).toBeNull();
  });

  it('a raid opens at its Commander level and needs a squad', () => {
    const clock = clockAt(1_000 * H, H);
    const r = freshRaids(clock.now);
    const acc = roster(99);
    expect(raidBlock(acc, r, RAID_BY_ID.devourer, suggestLineup(acc), clock)).toBe('level');
    acc.player.level = 100;
    expect(raidBlock(acc, r, RAID_BY_ID.devourer, suggestLineup(acc), clock)).toBe(null);
    expect(raidBlock(acc, r, RAID_BY_ID.devourer, Array(RAID_SQUAD).fill(null), clock)).toBe('squad');
  });
});

describe('Raid chests', () => {
  const raid = RAID_BY_ID.worldbreaker;

  it('the damage of one try picks the chest; the kill pays the best one', () => {
    expect(chestTier(raid, raid.thresholds[0] - 1, false)).toBe(0);
    expect(chestTier(raid, raid.thresholds[0], false)).toBe(1);
    expect(chestTier(raid, raid.thresholds[2] + 1, false)).toBe(3);
    expect(chestTier(raid, raid.thresholds[3] * 5, false)).toBe(4);
    expect(chestTier(raid, 1, true)).toBe(5);
  });

  it('a try below the first threshold pays nothing', () => {
    const acc = roster(60);
    const r = freshRaids(0);
    const res = finishRaid(acc, r, raid, raid.thresholds[0] - 1, false, { berlinDay: 10 }, new Rng(1));
    expect(res).toMatchObject({ tier: 0, gear: [], drops: {} });
    expect(acc.gear).toHaveLength(0);
    expect(r.best.worldbreaker).toBe(raid.thresholds[0] - 1);
  });

  it('pays the chest into the account, keeps the best try, and a kill closes the raid until the next German day', () => {
    const acc = roster(60);
    const r = freshRaids(0);
    const gold = acc.currencies.gold;
    const res = finishRaid(acc, r, raid, raid.boss.stats.hp, true, { berlinDay: 10 }, new Rng(2));
    const chest = raid.chests[4];
    expect(res.tier).toBe(5);
    expect(acc.currencies.gold).toBe(gold + (chest.drops.gold ?? 0));
    expect(res.gear.length).toBeGreaterThanOrEqual(chest.gear[0]);
    expect(res.gear.length).toBeLessThanOrEqual(chest.gear[1]);
    for (const g of res.gear) expect(['legendary', 'mythical']).toContain(g.rarity);
    expect(acc.gear).toHaveLength(res.gear.length);
    expect(r.killed.worldbreaker).toBe(10);
    expect(acc.stats.raidKills).toBe(1);
    const lineup = suggestLineup(acc);
    expect(raidBlock(acc, r, raid, lineup, clockAt(10 * 86_400_000 + 12 * H, 0))).toBe('killed');
    // A weaker try later does not lower the record.
    finishRaid(acc, r, raid, 5, false, { berlinDay: 11 }, new Rng(3));
    expect(r.best.worldbreaker).toBe(raid.boss.stats.hp);
  });

  it('rolls 1 to 3 pieces from Epic to Mythical over many tries', () => {
    const rarities = new Set<string>();
    const rng = new Rng(9);
    for (let i = 0; i < 400; i++) {
      const acc = roster(60);
      const res = finishRaid(acc, freshRaids(0), raid, raid.thresholds[3], false, { berlinDay: 1 }, rng);
      expect(res.gear.length).toBeGreaterThanOrEqual(2);
      expect(res.gear.length).toBeLessThanOrEqual(3);
      for (const g of res.gear) rarities.add(g.rarity);
    }
    expect(rarities).toEqual(new Set(['epic', 'legendary', 'mythical']));
  });
});

describe('Mythical gear', () => {
  it('comes with every substat and the best base stats', () => {
    const rng = new Rng(4);
    const item = rollItem(rng, 1, { rarity: 'mythical', stars: 6, slot: 'weapon' });
    expect(item.subs).toHaveLength(GEAR.maxSubs);
    const legendary = { ...item, rarity: 'legendary' as const };
    expect(mainValue({ ...item, level: 20 })).toBeGreaterThan(mainValue({ ...legendary, level: 20 }));
    expect(mainValue({ ...item, level: 20 })).toBe(Math.round(GEAR_STATS.atk.main! * GEAR.rarityPower.mythical));
    for (const s of item.subs) expect(subValue(item, s)).toBeGreaterThanOrEqual(subValue(legendary, s));
  });
});

describe('Raid formations', () => {
  it('keep owned champions once each, eight places', () => {
    const acc = roster();
    const [a, b] = Object.keys(acc.heroes);
    const clean = cleanLineup(acc.heroes, [a, a, 'nobody', b, 42]);
    expect(clean).toHaveLength(RAID_SQUAD);
    expect(clean.slice(0, 5)).toEqual([a, null, null, b, null]);
  });

  it('suggest defenders in front and supports at the back', () => {
    const acc = roster();
    const lineup = suggestLineup(acc);
    expect(lineup.filter(Boolean)).toHaveLength(RAID_SQUAD);
    const front = lineup.slice(0, RAID_ROWS[0].places).map((id) => CHAMPION_BY_ID[id!].role);
    expect(front.every((r) => r === 'defender')).toBe(true);
    const back = lineup.slice(-RAID_ROWS[2].places).map((id) => CHAMPION_BY_ID[id!].role);
    expect(back).toContain('support');
  });

  it('give each champion its row and the row bonus', () => {
    const acc = roster();
    const specs = raidHeroes(acc, suggestLineup(acc));
    expect(specs.map((s) => s.row)).toEqual(RAID_PLACES);
    expect(specs[0].passives?.some((p) => p.id === 'raid_row_front')).toBe(true);
    expect(specs[7].passives?.some((p) => p.id === 'raid_row_back')).toBe(true);
    // And the row bonus is live in battle: the front row's DEF is up.
    const b = new Battle({ heroes: specs, enemies: [raidBoss(RAID_BY_ID.worldbreaker, 'might')], seed: 1 });
    expect(b.stat(b.units[0], 'def')).toBeCloseTo(specs[0].stats.def * (1 + (RAID_ROWS[0].mods.defPct ?? 0)));
  });
});
