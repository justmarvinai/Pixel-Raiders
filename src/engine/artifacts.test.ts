import { describe, expect, it } from 'vitest';
import { ARTIFACTS, ARTIFACT_ORDER, ARTIFACT_RARITIES, ARTIFACT_RULES, type ArtifactId } from '@/data/artifacts';
import { BALANCE } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { RAID_BY_ID, RAID_SQUAD } from '@/data/raids';
import type { SkillDef, Stats } from '@/data/types';
import { arrangeSquad, freshAccount, freshHero, grantRewards, heroPower, sellArtifacts, wearArtifact, wearArtifactCheck, removeArtifact, lockArtifact, type Account } from './account';
import { artifactOf, artifactPassives, placesFilled, placesOf, rollArtifact, squadGold, type ArtifactItem } from './artifacts';
import { Battle, type BattleEvent, type UnitSpec } from './battle';
import { clockAt } from './calendar';
import { ruleMods } from './quests';
import { finishRaid, freshRaids, raidBlock, raidHeroes, suggestLineup } from './raids';
import { Rng } from './rng';
import { heroStats } from './stats';
import { buildWave, heroSpec } from './waves';
import { line } from '@/data/text';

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
const wearing = (artifact: ArtifactId, uid: string, o: Partial<UnitSpec> = {}) => unit(uid, 'hero', { ...o, passives: artifactPassives(artifact, 'march') });

function play(b: Battle, maxTurns = 400): BattleEvent[] {
  const all = [...b.start()];
  for (let i = 0; i < maxTurns && b.outcome === 'ongoing'; i++) all.push(...b.nextTurn());
  return all;
}

/** An account owning the champions, every one with 3 blue stars (so it may wear an artifact), and the artifacts given. */
function account(heroes: string[], artifacts: ArtifactId[] = [], team = heroes.slice(0, 5)): Account {
  const acc = freshAccount();
  for (const id of heroes) acc.heroes[id] = { ...freshHero(id), level: 30, stars: 3, awaken: 3 };
  acc.artifacts = artifacts.map((def, i): ArtifactItem => ({ id: 100 + i, def }));
  acc.gearSeq = 100 + artifacts.length;
  acc.team = team;
  return acc;
}

const SIX = ['bronzebark', 'seraphine', 'vaelzhor', 'solmara', 'mordrakk', 'nyxara'];

describe('Artifact data', () => {
  it('every artifact has one or two boons and banes, an icon and an effect', () => {
    expect(ARTIFACT_ORDER.length).toBeGreaterThanOrEqual(15);
    for (const id of ARTIFACT_ORDER) {
      const a = ARTIFACTS[id];
      expect(a.id).toBe(id);
      expect(a.icon).toBe(`ar_${id}`);
      expect(a.boons.length, id).toBeGreaterThanOrEqual(1);
      expect(a.boons.length, id).toBeLessThanOrEqual(2);
      expect(a.banes.length, id).toBeGreaterThanOrEqual(1);
      expect(a.banes.length, id).toBeLessThanOrEqual(2);
      expect(a.stats || a.passive || a.march || a.raid || a.gold || a.xp || a.places, id).toBeTruthy();
    }
  });

  it('every rarity has artifacts, and the chest tables cover the five chests', () => {
    for (const r of ARTIFACT_RARITIES) expect(ARTIFACT_ORDER.some((id) => ARTIFACTS[id].rarity === r)).toBe(true);
    expect(ARTIFACT_RULES.chance).toHaveLength(5);
    expect(ARTIFACT_RULES.rarity).toHaveLength(5);
    // Better chests: more likely to hold one, and rarer ones more often.
    for (let t = 1; t < 5; t++) {
      expect(ARTIFACT_RULES.chance[t]).toBeGreaterThan(ARTIFACT_RULES.chance[t - 1]);
      expect(ARTIFACT_RULES.rarity[t].legendary).toBeGreaterThan(ARTIFACT_RULES.rarity[t - 1].legendary);
    }
  });
});

describe('Artifacts on a champion', () => {
  const p = { level: 30, xp: 0, stars: 3, awaken: 3, skillLv: [0, 0] };
  const def = CHAMPION_BY_ID.bronzebark;

  it('add their stats the way gear does, and take some away', () => {
    const base = heroStats(def, p);
    const glass = heroStats(def, p, [], undefined, 'glassheart');
    expect(glass.atk).toBe(Math.round(base.atk * 1.4));
    expect(glass.critDmg).toBe(base.critDmg + 40);
    expect(glass.hp).toBe(Math.round(base.hp * 0.65));
    expect(heroStats(def, p, [], undefined, 'echo').acc).toBe(Math.max(0, base.acc - 40));
  });

  it('bring their battle effects, some only on the march or only in raids', () => {
    const names = (artifact: ArtifactId, front: 'march' | 'raid') => (heroSpec('bronzebark', p, 0, { artifact, front }).passives ?? []).map((x) => x.desc);
    expect(names('worldheart', 'raid')).toContain(ARTIFACTS.worldheart.raid!.desc);
    expect(names('worldheart', 'raid')).not.toContain(ARTIFACTS.worldheart.march!.desc);
    expect(names('worldheart', 'march')).toContain(ARTIFACTS.worldheart.march!.desc);
    expect(names('phoenix', 'march')).toContain(ARTIFACTS.phoenix.passive!.desc);
  });

  it('every artifact can fight a real wave on the march and in a raid', () => {
    for (const artifact of ARTIFACT_ORDER) {
      for (const front of ['march', 'raid'] as const) {
        const heroes = SIX.slice(0, 4).map((id, i) => heroSpec(id, p, i, { artifact: i === 0 ? artifact : undefined, front }));
        const b = new Battle({ heroes, enemies: buildWave(1, 30).enemies, seed: 7 });
        play(b, 300);
        expect(b.outcome, `${artifact} ${front}`).not.toBe('ongoing');
      }
    }
  });
});

describe('Artifacts in battle', () => {
  it("Hourglass of Haste: its wearer acts first, even when slower", () => {
    const b = new Battle({ heroes: [wearing('hourglass', 'h', { stats: stats({ spd: 50 }) })], enemies: [unit('e', 'enemy', { stats: stats({ spd: 200 }) })], seed: 1 });
    b.start();
    const first = b.nextTurn().find((e) => e.t === 'turn');
    expect(first && first.t === 'turn' && first.uid).toBe('h');
  });

  it("Warlord's Banner: raises every ally's HP, the wearer's too", () => {
    const b = new Battle({ heroes: [wearing('banner', 'a'), unit('b', 'hero')], enemies: [unit('e', 'enemy')], seed: 1 });
    expect(b.unit('a').maxHp).toBe(1200);
    expect(b.unit('b').maxHp).toBe(1200);
    expect(b.unit('e').maxHp).toBe(1000);
    expect(b.mods(b.unit('b')).atkPct).toBeCloseTo(0.2);
  });

  it('Locket of the Lost: brings the first fallen ally back, once per fight', () => {
    const killer = skill({ target: 'allEnemies', effects: [{ type: 'damage', mult: 50, target: 'allEnemies' }] });
    const b = new Battle({
      heroes: [wearing('locket', 'l', { stats: stats({ hp: 1e7, def: 1e6, atk: 1 }) }), unit('b', 'hero', { stats: stats({ hp: 100, atk: 1 }) }), unit('c', 'hero', { stats: stats({ hp: 100, atk: 1 }) })],
      enemies: [unit('e', 'enemy', { skills: [killer], stats: stats({ hp: 1e7 }) })],
      seed: 3,
    });
    const events = play(b, 60);
    const deaths = events.filter((e) => e.t === 'death').map((e) => (e.t === 'death' ? e.uid : ''));
    const revives = events.filter((e) => e.t === 'passive' && e.name === 'Locket of the Lost');
    expect(revives).toHaveLength(1);
    // Both fell to the first blow, one came back, and fell again to the next.
    expect(deaths.filter((uid) => uid === 'b' || uid === 'c').length).toBeGreaterThanOrEqual(3);
    expect(events.filter((e) => e.t === 'revive')).toHaveLength(1);
  });

  it('Phoenix Feather: rises once per fight when it drops below a quarter of its HP', () => {
    const b = new Battle({ heroes: [wearing('phoenix', 'p', { stats: stats({ hp: 1000, def: 0, atk: 1 }) })], enemies: [unit('e', 'enemy', { stats: stats({ atk: 400, hp: 1e7 }) })], seed: 2 });
    const events = play(b, 80);
    const rises = events.filter((e) => e.t === 'passive' && e.name === 'Phoenix Feather');
    expect(rises).toHaveLength(1);
    expect(events.some((e) => e.t === 'heal' && e.target === 'p' && e.amount >= 400)).toBe(true);
  });

  it('Echo Mirror: sometimes takes another turn at once', () => {
    const b = new Battle({ heroes: [wearing('echo', 'h', { stats: stats({ atk: 1 }) })], enemies: [unit('e', 'enemy', { stats: stats({ atk: 1, hp: 1e7 }) })], seed: 4 });
    const events = play(b, 200);
    const extra = events.filter((e) => e.t === 'extraTurn').length;
    const acts = events.filter((e) => e.t === 'actionStart' && e.uid === 'h' && !e.counter).length;
    expect(extra / acts).toBeGreaterThan(0.15);
    expect(extra / acts).toBeLessThan(0.45);
  });

  it('Stormcaller Totem: strikes every enemy on every third turn of its wearer', () => {
    const b = new Battle({ heroes: [wearing('storm', 'h', { stats: stats({ atk: 1 }) })], enemies: [unit('e1', 'enemy', { stats: stats({ atk: 1, hp: 1e7 }) }), unit('e2', 'enemy', { stats: stats({ atk: 1, hp: 1e7 }) })], seed: 5 });
    const events = play(b, 60);
    const turns = events.filter((e) => e.t === 'turn' && e.uid === 'h').length;
    const storms = events.filter((e) => e.t === 'passive' && e.name === 'Stormcaller Totem').length;
    expect(storms).toBe(Math.floor(turns / 3));
  });

  it('Crown of the Void: weakens and marks every enemy each turn, and its wearer cannot be healed', () => {
    const selfHeal = skill({ target: 'self', effects: [{ type: 'heal', pctMaxHp: 0.5, target: 'self' }] });
    const b = new Battle({
      heroes: [wearing('voidcrown', 'v', { skills: [selfHeal], stats: stats({ acc: 400 }) })],
      enemies: [unit('e1', 'enemy', { stats: stats({ hp: 1e7 }) }), unit('e2', 'enemy', { stats: stats({ hp: 1e7 }) })],
      seed: 6,
    });
    const events = play(b, 30);
    const applied = (status: string) => events.filter((e) => e.t === 'status' && e.status === status && e.result === 'applied').length;
    expect(applied('weaken')).toBeGreaterThan(2);
    expect(applied('mark')).toBeGreaterThan(2);
    expect(events.some((e) => e.t === 'heal' && e.target === 'v')).toBe(false);
  });

  it("Warden's Bell: every enemy is Provoked as the fight starts", () => {
    const b = new Battle({ heroes: [wearing('bell', 'w', { stats: stats({ acc: 400 }) })], enemies: [unit('e1', 'enemy'), unit('e2', 'enemy')], seed: 8 });
    const start = b.start();
    expect(start.filter((e) => e.t === 'status' && e.status === 'provoke' && e.result === 'applied').length).toBe(2);
  });

  it('Hex Doll: whoever hits its wearer is Weakened', () => {
    const b = new Battle({ heroes: [wearing('hexdoll', 'h', { stats: stats({ atk: 1, hp: 1e7 }) })], enemies: [unit('e', 'enemy', { stats: stats({ res: 0 }) })], seed: 9 });
    const events = play(b, 10);
    expect(events.some((e) => e.t === 'status' && e.status === 'weaken' && e.target === 'e' && e.result === 'applied')).toBe(true);
  });

  it('Worldheart Shard: far stronger in raids than on the march', () => {
    const fight = (front: 'march' | 'raid') => {
      const h = unit('h', 'hero', { passives: artifactPassives('worldheart', front) });
      const b = new Battle({ heroes: [h], enemies: [unit('e', 'enemy', { stats: stats({ atk: 1, hp: 1e7, spd: 1 }) })], seed: 10 });
      return play(b, 40).reduce((n, e) => n + (e.t === 'hit' && e.target === 'e' ? e.amount : 0), 0);
    };
    expect(fight('raid')).toBeGreaterThan(fight('march') * 1.8);
  });
});

describe('Wearing artifacts', () => {
  it('needs 3 blue stars', () => {
    const acc = account(['bronzebark'], ['glassheart']);
    acc.heroes.bronzebark.awaken = 2;
    expect(wearArtifactCheck(acc, 100, 'bronzebark')).toMatchObject({ ok: false, reason: line('Needs {n} blue stars', { n: 3 }) });
    expect(wearArtifact(acc, 100, 'bronzebark')).toBe(false);
    acc.heroes.bronzebark.awaken = 3;
    expect(wearArtifact(acc, 100, 'bronzebark')).toBe(true);
    expect(artifactOf(acc, 'bronzebark')).toBe('glassheart');
  });

  it('one per champion: a new one sends the old one back, and one worn elsewhere moves', () => {
    const acc = account(SIX.slice(0, 2), ['glassheart', 'echo']);
    const [a, b] = SIX;
    wearArtifact(acc, 100, a);
    wearArtifact(acc, 101, a);
    expect(artifactOf(acc, a)).toBe('echo');
    expect(acc.artifacts.find((x) => x.id === 100)!.owner).toBeUndefined();
    wearArtifact(acc, 101, b);
    expect(artifactOf(acc, a)).toBeUndefined();
    expect(artifactOf(acc, b)).toBe('echo');
    expect(removeArtifact(acc, 101)).toBe(true);
    expect(artifactOf(acc, b)).toBeUndefined();
  });

  it("a Warlord's Banner bearer fills two places: a full squad has no room for it", () => {
    const acc = account(SIX, ['banner']);
    expect(acc.team).toHaveLength(5);
    expect(wearArtifactCheck(acc, 100, SIX[0]).ok).toBe(false);
    // On the bench it can wear it; then it only joins a squad with two free places.
    expect(wearArtifact(acc, 100, SIX[5])).toBe(true);
    const places = (id: string) => placesOf(artifactOf(acc, id));
    expect(arrangeSquad(SIX.slice(0, 4), SIX[5], 4, places)).toBeNull();
    expect(arrangeSquad(SIX.slice(0, 3), SIX[5], 3, places)).toEqual([...SIX.slice(0, 3), SIX[5]]);
    // Taking someone's place still has to fit: in a squad of five there is no room, in a squad of four there is.
    expect(arrangeSquad(SIX.slice(0, 5), SIX[5], 0, places)).toBeNull();
    expect(arrangeSquad(SIX.slice(0, 4), SIX[5], 0, places)).toEqual([SIX[5], ...SIX.slice(1, 4)]);
    expect(placesFilled(acc, [...SIX.slice(0, 3), SIX[5]])).toBe(5);
  });

  it('sells for gold by rarity, never worn or locked ones', () => {
    const acc = account(['bronzebark'], ['ledger', 'voidcrown', 'echo']);
    wearArtifact(acc, 101, 'bronzebark');
    lockArtifact(acc, 102, true);
    const gold = acc.currencies.gold;
    expect(sellArtifacts(acc, [100, 101, 102])).toBe(ARTIFACT_RULES.sell.rare);
    expect(acc.currencies.gold).toBe(gold + ARTIFACT_RULES.sell.rare);
    expect(acc.artifacts.map((a) => a.def)).toEqual(['voidcrown', 'echo']);
  });

  it("count in a champion's power", () => {
    const acc = account(['bronzebark'], ['banner']);
    const before = heroPower(acc, 'bronzebark');
    wearArtifact(acc, 100, 'bronzebark');
    expect(heroPower(acc, 'bronzebark')).toBeGreaterThan(before);
  });

  it("Scholar's Lens doubles its wearer's champion XP", () => {
    const [a, b] = SIX;
    const acc = account([a, b], ['lens']);
    for (const id of [a, b]) acc.heroes[id] = { ...acc.heroes[id], level: 1 };
    wearArtifact(acc, 100, a);
    grantRewards(acc, { gold: 0, heroXp: 50, playerXp: 0, drops: {} }, [a, b]);
    const xpOf = (id: string) => acc.heroes[id].xp + (acc.heroes[id].level - 1) * 1e6;
    expect(xpOf(a)).toBeGreaterThan(xpOf(b));
  });

  it("Merchant's Ledger adds gold while its wearer marches in the squad", () => {
    const acc = account(SIX.slice(0, 3), ['ledger', 'ledger']);
    const base = ruleMods(acc).gold;
    wearArtifact(acc, 100, SIX[0]);
    expect(squadGold(acc)).toBeCloseTo(0.25);
    expect(ruleMods(acc).gold).toBeCloseTo(base * 1.25);
    wearArtifact(acc, 101, SIX[1]);
    expect(ruleMods(acc).gold).toBeCloseTo(base * 1.5);
    acc.team = [SIX[2]];
    expect(ruleMods(acc).gold).toBeCloseTo(base);
  });
});

describe('Artifacts from raids', () => {
  it('a chest holds one now and then, more often the better the chest', () => {
    const found = (tier: number) => Array.from({ length: 2000 }, (_, i) => rollArtifact(new Rng(i + 1), tier)).filter(Boolean);
    const low = found(1);
    const high = found(5);
    expect(low.length / 2000).toBeCloseTo(ARTIFACT_RULES.chance[0], 1);
    expect(high.length / 2000).toBeCloseTo(ARTIFACT_RULES.chance[4], 1);
    expect(low.some((id) => ARTIFACTS[id!].rarity === 'mythical')).toBe(false);
    expect(high.some((id) => ARTIFACTS[id!].rarity === 'mythical')).toBe(true);
  });

  it('a finished try adds what the chest held to the collection and counts it', () => {
    const raid = RAID_BY_ID.worldbreaker;
    let got = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const acc = account(['bronzebark']);
      const r = freshRaids(0);
      const res = finishRaid(acc, r, raid, 1e12, true, clockAt(0, 0), new Rng(seed));
      if (res.artifact) {
        got++;
        expect(acc.artifacts).toContainEqual(res.artifact);
        expect(res.artifact.fresh).toBe(true);
        expect(acc.stats.artifacts).toBe(1);
        expect(res.artifact.id).toBe(acc.gearSeq);
      } else expect(acc.artifacts).toHaveLength(0);
    }
    expect(got).toBeGreaterThan(5);
  });

  it("a formation counts a Banner bearer twice, and the suggestion leaves room for it", () => {
    const owned = [...SIX, 'thalkor', 'aetheryn', 'vesperion'];
    const acc = account(owned, ['banner'], owned.slice(0, 1));
    acc.player.level = 200;
    wearArtifact(acc, 100, owned[0]);
    const lineup = suggestLineup(acc);
    expect(lineup.filter(Boolean).length).toBe(RAID_SQUAD - 1);
    expect(placesFilled(acc, lineup)).toBe(RAID_SQUAD);
    expect(raidBlock(acc, freshRaids(0), RAID_BY_ID.worldbreaker, owned.slice(0, RAID_SQUAD), clockAt(0, 0))).toBe('places');
    expect(raidBlock(acc, freshRaids(0), RAID_BY_ID.worldbreaker, owned.slice(0, RAID_SQUAD - 1), clockAt(0, 0))).toBeNull();
  });

  it('raid fighters bring their artifacts with the raid-only effects', () => {
    const acc = account(['bronzebark'], ['worldheart']);
    wearArtifact(acc, 100, 'bronzebark');
    const [spec] = raidHeroes(acc, ['bronzebark']);
    expect((spec.passives ?? []).map((x) => x.desc)).toContain(ARTIFACTS.worldheart.raid!.desc);
  });

  it('the squad has five places', () => {
    expect(BALANCE.team.max).toBe(5);
  });
});
