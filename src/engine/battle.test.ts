import { describe, expect, it } from 'vitest';
import { CHAMPION_BY_ID, CHAMPIONS } from '@/data/champions';
import { BASE_STARS } from '@/data/balance';
import { ENEMIES } from '@/data/enemies';
import { EARLY_BOSS_HP, ENEMY_ACC_RES_PER_STAGE, ENEMY_BASE, LATE_GROWTH, STAGE_MULT_BEYOND, STAGE_START_MULT, enemyAccRes, enemyMult } from '@/data/scaling';
import { stageAt } from '@/data/stages';
import { STATUSES } from '@/data/statuses';
import type { Affinity, PassiveDef, SkillDef, Stats } from '@/data/types';
import { Battle, turnsToReady, type BattleEvent, type UnitSpec } from './battle';
import { buildScripted, buildTraining, buildWave, heroSpec } from './waves';
import { addHeroXp, advance } from './progression';
import { championStats, upgradedSkill } from './stats';

const stats = (o: Partial<Stats> = {}): Stats => ({ hp: 1000, atk: 100, def: 50, spd: 100, critRate: 0, critDmg: 50, acc: 0, res: 0, ...o });

const hitSkill = (o: Partial<SkillDef> = {}): SkillDef => ({
  id: 'hit',
  name: 'Hit',
  desc: '',
  icon: 'gl_slash',
  cooldown: 0,
  target: 'enemy',
  effects: [{ type: 'damage', mult: 1 }],
  fx: { kind: 'melee' },
  ...o,
});

const unit = (uid: string, side: 'hero' | 'enemy', o: Partial<UnitSpec> = {}): UnitSpec => ({
  uid,
  defId: uid,
  name: uid,
  side,
  slot: 0,
  affinity: 'rift',
  rank: side === 'hero' ? 'hero' : 'normal',
  stats: stats(),
  skills: [hitSkill()],
  view: { sprite: 'x', scale: 1 },
  ...o,
});

function play(b: Battle, maxTurns = 500): BattleEvent[] {
  const all = [...b.start()];
  for (let i = 0; i < maxTurns && b.outcome === 'ongoing'; i++) all.push(...b.nextTurn());
  return all;
}

const hero = (id: string, level = 30) => heroSpec(id, { level, xp: 0, stars: BASE_STARS[CHAMPION_BY_ID[id].rarity], awaken: 0, skillLv: [0, 0] }, 0);

describe('Battle', () => {
  it('is deterministic for a seed', () => {
    const make = () => new Battle({ heroes: ['vaelzhor', 'solmara', 'mordrakk'].map((id) => hero(id)), enemies: buildWave(1, 60).enemies, seed: 42 });
    expect(JSON.stringify(play(make()))).toBe(JSON.stringify(play(make())));
  });

  it('ends with a winner', () => {
    const b = new Battle({ heroes: [hero('vaelzhor', 40)], enemies: buildWave(1, 1).enemies, seed: 1 });
    play(b);
    expect(b.outcome).toBe('win');
  });

  it('a hopeless fight is lost', () => {
    const b = new Battle({ heroes: [hero('vaelzhor', 1)], enemies: buildWave(5, 100).enemies, seed: 1 });
    play(b);
    expect(b.outcome).toBe('lose');
  });

  it('faster units act more often', () => {
    const b = new Battle({ heroes: [unit('fast', 'hero', { stats: stats({ spd: 200, atk: 1, hp: 1e6 }) })], enemies: [unit('slow', 'enemy', { stats: stats({ spd: 100, atk: 1, hp: 1e6 }) })], seed: 3 });
    b.start();
    const turns: string[] = [];
    for (let i = 0; i < 30; i++) for (const e of b.nextTurn()) if (e.t === 'turn') turns.push(e.uid);
    const fast = turns.filter((u) => u === 'fast').length;
    expect(fast).toBeGreaterThanOrEqual(19);
    expect(fast).toBeLessThanOrEqual(21);
  });

  it('a cooldown of 4 means the skill is used again on the fifth own turn', () => {
    const big = hitSkill({ id: 'big', cooldown: 4 });
    const b = new Battle({ heroes: [unit('h', 'hero', { skills: [hitSkill(), big], stats: stats({ atk: 1 }) })], enemies: [unit('e', 'enemy', { stats: stats({ spd: 0, hp: 1e6 }) })], seed: 5 });
    b.start();
    const used: string[] = [];
    for (let i = 0; i < 10; i++) for (const e of b.nextTurn()) if (e.t === 'actionStart') used.push(e.skill.id);
    expect(used).toEqual(['big', 'hit', 'hit', 'hit', 'big', 'hit', 'hit', 'hit', 'big', 'hit']);
  });

  it('carries cooldowns in from the previous wave', () => {
    const big = hitSkill({ id: 'big', cooldown: 4 });
    const b = new Battle({ heroes: [unit('h', 'hero', { skills: [hitSkill(), big], cooldowns: [0, 2] })], enemies: [unit('e', 'enemy', { stats: stats({ spd: 0, hp: 1e6 }) })], seed: 5 });
    b.start();
    const used: string[] = [];
    for (let i = 0; i < 3; i++) for (const e of b.nextTurn()) if (e.t === 'actionStart') used.push(e.skill.id);
    expect(used).toEqual(['hit', 'big', 'hit']);
  });

  describe('with auto skills off', () => {
    const big = hitSkill({ id: 'big', cooldown: 4 });
    const setup = (o: Partial<UnitSpec> = {}) =>
      new Battle({
        heroes: [unit('h', 'hero', { skills: [hitSkill(), big], stats: stats({ atk: 1 }), ...o })],
        enemies: [unit('e', 'enemy', { skills: [hitSkill(), hitSkill({ id: 'roar', cooldown: 2 })], stats: stats({ atk: 1, hp: 1e6 }) })],
        seed: 5,
        autoSkills: false,
      });
    const turnsOf = (b: Battle, uid: string, n: number) => {
      const used: string[] = [];
      while (used.length < n && b.outcome === 'ongoing') for (const e of b.nextTurn()) if (e.t === 'actionStart' && e.uid === uid) used.push(e.skill.id);
      return used;
    };

    it('heroes only attack until the player arms a skill; enemies still cast theirs', () => {
      const b = setup();
      b.start();
      expect(turnsOf(b, 'h', 6)).toEqual(['hit', 'hit', 'hit', 'hit', 'hit', 'hit']);
      const enemy = new Battle({ heroes: [unit('h', 'hero', { stats: stats({ atk: 1, hp: 1e6 }) })], enemies: [unit('e', 'enemy', { skills: [hitSkill(), hitSkill({ id: 'roar', cooldown: 2 })], stats: stats({ atk: 1 }) })], seed: 5, autoSkills: false });
      enemy.start();
      expect(turnsOf(enemy, 'e', 3)).toContain('roar');
    });

    it('an armed skill is cast on the next turn it is ready, once', () => {
      const b = setup({ cooldowns: [0, 3] });
      b.start();
      expect(b.arm('h', 1)).toBe(true);
      // Cooldown 3 counts down to 0 on the third own turn.
      expect(turnsOf(b, 'h', 4)).toEqual(['hit', 'hit', 'big', 'hit']);
      expect(b.armed).toEqual({});
      expect(b.units[0].cooldowns[1]).toBe(3);
    });

    it('an armed skill can be taken back, and only heroes and real skills can be armed', () => {
      const b = setup();
      b.start();
      b.arm('h', 1);
      b.arm('h', null);
      expect(turnsOf(b, 'h', 2)).toEqual(['hit', 'hit']);
      expect(b.arm('e', 1)).toBe(false);
      expect(b.arm('h', 0)).toBe(false);
      expect(b.arm('h', 2)).toBe(false);
    });

    it('a silenced hero keeps the armed skill for later', () => {
      const b = setup();
      b.start();
      b.units[0].statuses.push({ id: 'silence', turns: 1, stacks: 1, sourceAtk: 0, sourceUid: 'e', fresh: false });
      b.arm('h', 1);
      expect(turnsOf(b, 'h', 2)).toEqual(['hit', 'big']);
    });
  });

  it('turnsToReady counts the own turns a skill still waits', () => {
    expect([0, 1, 2, 4].map(turnsToReady)).toEqual([0, 0, 1, 3]);
  });

  it('burn deals 4% max HP at the start of the turn and stun skips it', () => {
    const burnStun = hitSkill({
      effects: [
        { type: 'damage', mult: 0.0001 },
        { type: 'status', status: 'burn', turns: 2 },
        { type: 'status', status: 'stun', turns: 1 },
      ],
    });
    const b = new Battle({
      heroes: [unit('h', 'hero', { skills: [burnStun], stats: stats({ spd: 150, acc: 1000 }) })],
      enemies: [unit('e', 'enemy', { stats: stats({ hp: 10000, spd: 100 }) })],
      seed: 9,
    });
    const events = play(b, 3);
    const dot = events.find((e) => e.t === 'dot');
    expect(dot).toMatchObject({ uid: 'e', status: 'burn', amount: 400 });
    expect(events.some((e) => e.t === 'skip' && e.uid === 'e' && e.status === 'stun')).toBe(true);
  });

  it("the stage debuff lasts as long as the stage says (Frostspire's Freeze: one turn)", () => {
    const hex = hitSkill({ effects: [{ type: 'status', status: '$signature', turns: 2, target: 'enemy' }] });
    const turnsOf = (signatureTurns?: number) => {
      const b = new Battle({
        heroes: [unit('h', 'hero', { stats: stats({ hp: 1e6, spd: 10 }) })],
        enemies: [unit('e', 'enemy', { skills: [hex], signature: 'freeze', signatureTurns, stats: stats({ acc: 1000, spd: 300 }) })],
        seed: 3,
      });
      b.start();
      b.nextTurn();
      return b.unit('h').statuses.find((st) => st.id === 'freeze')?.turns;
    };
    expect(turnsOf()).toBe(2);
    expect(turnsOf(1)).toBe(1);
    // A tundra wave hands the rule to its enemies.
    expect(buildWave(6, 1).enemies.every((e) => e.signature === 'freeze' && e.signatureTurns === 1)).toBe(true);
    expect(buildWave(1, 1).enemies.every((e) => e.signatureTurns === undefined)).toBe(true);
  });

  it('poison stacks up to its cap', () => {
    const poison = hitSkill({ effects: [{ type: 'status', status: 'poison', turns: 3, stacks: 2, target: 'enemy' }] });
    const b = new Battle({ heroes: [unit('h', 'hero', { skills: [poison], stats: stats({ acc: 1000, spd: 300 }) })], enemies: [unit('e', 'enemy', { stats: stats({ hp: 1e6, spd: 10 }) })], seed: 2 });
    b.start();
    for (let i = 0; i < 4; i++) b.nextTurn();
    expect(b.unit('e').statuses.find((s) => s.id === 'poison')?.stacks).toBe(STATUSES.poison.maxStacks);
  });

  it('shields absorb before HP', () => {
    const shield = hitSkill({ id: 'sh', cooldown: 9, target: 'self', effects: [{ type: 'shield', pctMaxHp: 0.5, turns: 5, target: 'self' }] });
    const b = new Battle({
      heroes: [unit('h', 'hero', { skills: [hitSkill({ effects: [] }), shield], stats: stats({ spd: 200 }) })],
      enemies: [unit('e', 'enemy', { stats: stats({ atk: 200 }) })],
      seed: 4,
    });
    const events = play(b, 4);
    const hit = events.find((e) => e.t === 'hit' && e.target === 'h');
    expect(hit && hit.t === 'hit' && hit.absorbed).toBeGreaterThan(0);
    expect(b.unit('h').hp).toBe(1000);
  });

  it('affinity advantage raises damage, disadvantage lowers it, Rift is neutral', () => {
    const dmg = (a: Affinity, d: Affinity) => {
      const b = new Battle({ heroes: [unit('h', 'hero', { affinity: a, stats: stats({ spd: 200, critRate: 0 }) })], enemies: [unit('e', 'enemy', { affinity: d, stats: stats({ hp: 1e6 }) })], seed: 11 });
      const hit = play(b, 1).find((e) => e.t === 'hit');
      return hit && hit.t === 'hit' ? hit.amount : 0;
    };
    expect(dmg('might', 'guile')).toBeGreaterThan(dmg('might', 'might'));
    expect(dmg('might', 'arcana')).toBeLessThan(dmg('might', 'might'));
    expect(dmg('rift', 'might')).toBe(dmg('might', 'might'));
    expect(dmg('might', 'rift')).toBe(dmg('might', 'might'));
  });

  it('marked enemies are focused by single-target attacks', () => {
    const b = new Battle({
      heroes: [unit('h', 'hero', { stats: stats({ spd: 300, atk: 1 }) })],
      enemies: ['a', 'b', 'c', 'd'].map((id) => unit(id, 'enemy', { stats: stats({ hp: 1e6, spd: 1 }) })),
      seed: 6,
      marked: 'c',
    });
    const targets = play(b, 12).flatMap((e) => (e.t === 'hit' ? [e.target] : []));
    expect(new Set(targets)).toEqual(new Set(['c']));
  });

  it("Vael'Zhor acts again when Hollow Verdict kills", () => {
    const b = new Battle({ heroes: [hero('vaelzhor', 60)], enemies: [unit('a', 'enemy', { stats: stats({ hp: 10, spd: 1 }) }), unit('b', 'enemy', { stats: stats({ hp: 1e7, spd: 1 }) })], seed: 8, marked: 'a' });
    const events = play(b, 2);
    expect(events.some((e) => e.t === 'extraTurn')).toBe(true);
    const turns = events.filter((e) => e.t === 'turn').map((e) => e.t === 'turn' && e.uid);
    expect(turns).toEqual(['h:vaelzhor', 'h:vaelzhor']);
  });

  it('Aetheryn revives the first fallen ally once per wave', () => {
    const victim = unit('v', 'hero', { stats: stats({ hp: 1, spd: 1 }) });
    const victim2 = unit('w', 'hero', { stats: stats({ hp: 1, spd: 1 }), slot: 2 });
    const b = new Battle({ heroes: [hero('aetheryn', 60), victim, victim2], enemies: [unit('e', 'enemy', { stats: stats({ spd: 400, atk: 500, hp: 1e7 }), skills: [hitSkill({ target: 'allEnemies', effects: [{ type: 'damage', mult: 1, target: 'allEnemies' }] })] })], seed: 12 });
    const events = play(b, 1);
    expect(events.filter((e) => e.t === 'revive')).toHaveLength(1);
  });

  it('bosses are immune to stun', () => {
    const stun = hitSkill({ effects: [{ type: 'status', status: 'stun', turns: 1, target: 'enemy' }] });
    const wave = buildWave(1, 100).enemies.filter((e) => e.rank === 'boss');
    const b = new Battle({ heroes: [unit('h', 'hero', { skills: [stun], stats: stats({ spd: 500, acc: 9999 }) })], enemies: wave, seed: 1 });
    const events = play(b, 1);
    expect(events.find((e) => e.t === 'status')).toMatchObject({ result: 'immune' });
  });

  it('the bosses of the first stages have less HP, and only on stage waves', () => {
    const bossHp = (stage: number, wave: number) => buildWave(stage, wave).enemies.find((e) => e.rank === 'boss' || e.rank === 'midboss')!.stats.hp;
    const full = (stage: number, wave: number, id: string) => Math.round(ENEMY_BASE.hp * ENEMIES[id].stat.hp * enemyMult(stage, wave));
    for (const [stage, share] of [[1, EARLY_BOSS_HP[0]], [2, EARLY_BOSS_HP[1]], [EARLY_BOSS_HP.length + 1, 1]]) {
      const def = stageAt(stage).def;
      expect(bossHp(stage, 50)).toBe(Math.round(full(stage, 50, def.midboss) * share));
      expect(bossHp(stage, 100)).toBe(Math.round(full(stage, 100, def.boss) * share));
    }
    expect(EARLY_BOSS_HP.every((share, i) => share > 0 && share <= 1 && share >= (EARLY_BOSS_HP[i - 1] ?? 0))).toBe(true);
    // Escorts and scripted fights (the prologue) are untouched.
    const escort = buildWave(1, 50).enemies.find((e) => e.rank !== 'midboss')!;
    expect(escort.stats.hp).toBe(full(1, 50, escort.defId));
    const scripted = buildScripted(stageAt(1).def, [{ id: 'echo_warden' }], 1, 1).enemies[0];
    expect(scripted.stats.hp).toBe(Math.round(ENEMY_BASE.hp * ENEMIES.echo_warden.stat.hp));
  });

  it('past the fitted table enemies grow steeply, then slowly once squads run out of growth', () => {
    const t = STAGE_START_MULT;
    const start = (stage: number) => enemyMult(stage, 1);
    const from = LATE_GROWTH.from;
    expect(start(t.length)).toBeCloseTo(t[t.length - 1]);
    expect(start(t.length + 1) / start(t.length)).toBeCloseTo(STAGE_MULT_BEYOND);
    expect(start(from) / start(from - 1)).toBeCloseTo(STAGE_MULT_BEYOND);
    // Then a fixed step a stage: stage `from` + n is 1 + n × step times as strong as stage `from`.
    for (const n of [1, 2, 40]) expect(start(from + n) / start(from)).toBeCloseTo(1 + n * LATE_GROWTH.step);
    // A stage still ends with its boss just under the next stage's first wave.
    expect(enemyMult(from + 5, 100)).toBeLessThan(start(from + 6));
    expect(enemyMult(from + 5, 100)).toBeGreaterThan(start(from + 5));
    // ACC and RES slow down at the same stage.
    expect(enemyAccRes(1)).toBe(0);
    expect(enemyAccRes(from) - enemyAccRes(from - 1)).toBe(ENEMY_ACC_RES_PER_STAGE);
    expect(enemyAccRes(from + 1) - enemyAccRes(from)).toBe(LATE_GROWTH.accRes);
    const normal = buildWave(from + 10, 1).enemies[0];
    expect(normal.stats.res).toBe((ENEMIES[normal.defId].stat.res ?? ENEMY_BASE.res) + enemyAccRes(from + 10));
  });

  it('every stage theme fields its own elite, mid-boss and boss, under their own names', () => {
    const seen = new Set<string>();
    for (let stage = 1; stage <= 10; stage++) {
      const def = stageAt(stage).def;
      const elite = buildWave(stage, 10).enemies.filter((e) => e.rank === 'elite');
      const mid = buildWave(stage, 50).enemies.find((e) => e.rank === 'midboss')!;
      const boss = buildWave(stage, 100).enemies.find((e) => e.rank === 'boss')!;
      expect(elite.map((e) => e.defId)).toEqual([def.elite]);
      expect([mid.defId, mid.name, boss.defId, boss.name]).toEqual([def.midboss, ENEMIES[def.midboss].name, def.boss, ENEMIES[def.boss].name]);
      expect(buildWave(stage, 100).bossName).toBe(ENEMIES[def.boss].name);
      for (const id of [def.elite, def.midboss, def.boss]) {
        expect(seen.has(id), id).toBe(false);
        seen.add(id);
      }
    }
    // Stage 11 is the first theme again, in its second cycle.
    expect(buildWave(11, 100).enemies.find((e) => e.rank === 'boss')!.defId).toBe(stageAt(1).def.boss);
  });

  it('training dummies never act and always lose', () => {
    const b = new Battle({ heroes: [hero('nyxara', 5)], enemies: buildTraining(1, 30, 0).enemies, seed: 1 });
    const events = play(b);
    expect(b.outcome).toBe('win');
    expect(events.some((e) => e.t === 'turn' && e.uid.startsWith('e:'))).toBe(false);
  });
});

describe('progression', () => {
  it('levels stop at the star cap', () => {
    const p = { level: 1, xp: 0, stars: 1, awaken: 0, skillLv: [0, 0] };
    addHeroXp({ rarity: 'common' }, p, 1e9);
    expect(p.level).toBe(10);
    expect(p.xp).toBe(0);
  });

  it('wave 100 advances to the next stage', () => {
    expect(advance(1, 100)).toEqual({ stage: 2, wave: 1 });
    expect(advance(1, 99)).toEqual({ stage: 1, wave: 100 });
  });

  it('stats grow with level, stars and awakening', () => {
    const def = CHAMPIONS[0];
    const a = championStats(def, { level: 1, stars: 4, awaken: 0 });
    const b = championStats(def, { level: 50, stars: 4, awaken: 0 });
    const c = championStats(def, { level: 50, stars: 6, awaken: 3 });
    expect(b.atk).toBeGreaterThan(a.atk);
    expect(c.atk).toBeGreaterThan(b.atk);
    expect(c.spd).toBe(a.spd);
  });

  it('skill upgrades raise damage and cut cooldown', () => {
    const base = CHAMPION_BY_ID.vaelzhor.skill!;
    const up = upgradedSkill(base, 4);
    const dmg = (s: SkillDef) => s.effects.flatMap((e) => (e.type === 'damage' ? [e.mult] : []))[0];
    expect(dmg(up)).toBeCloseTo(dmg(base) * 1.2);
    expect(up.cooldown).toBe(base.cooldown - 1);
  });
});

describe('passive primitives', () => {
  const passive = (o: Partial<PassiveDef>): PassiveDef => ({ id: 'p', name: 'P', desc: '', icon: 'gl_star', ...o });
  const target = () => unit('e', 'enemy', { stats: stats({ hp: 1e7, spd: 1, atk: 1 }) });

  it('a unit can carry several passives, and all of them work', () => {
    const atk = passive({ id: 'a', aura: { scope: 'self', mods: { atkPct: 0.5 } } });
    const crit = passive({ id: 'c', aura: { scope: 'self', mods: { critRate: 30 } } });
    const b = new Battle({ heroes: [unit('h', 'hero', { passives: [atk, crit] })], enemies: [target()], seed: 1 });
    expect(b.stat(b.unit('h'), 'atk')).toBe(150);
    expect(b.stat(b.unit('h'), 'critRate')).toBe(30);
  });

  it('afterAction fires after the own turn with the units it hit', () => {
    const stun = passive({ triggers: [{ on: 'afterAction', effects: [{ type: 'status', status: 'stun', turns: 1, target: 'hitTargets' }] }] });
    const b = new Battle({ heroes: [unit('h', 'hero', { passives: [stun], stats: stats({ spd: 300, acc: 9999 }) })], enemies: [target()], seed: 4 });
    b.start();
    const events = b.nextTurn();
    expect(events.some((e) => e.t === 'passive' && e.name === 'P')).toBe(true);
    expect(b.unit('e').statuses.map((s) => s.id)).toContain('stun');
  });

  it('an afterAction extra turn gives exactly one more turn', () => {
    const relentless = passive({ triggers: [{ on: 'afterAction', effects: [{ type: 'extraTurn' }] }] });
    const b = new Battle({ heroes: [unit('h', 'hero', { passives: [relentless], stats: stats({ spd: 100 }) })], enemies: [unit('e', 'enemy', { stats: stats({ hp: 1e7, spd: 100 }) })], seed: 2 });
    b.start();
    const turns: string[] = [];
    for (let i = 0; i < 12; i++) for (const e of b.nextTurn()) if (e.t === 'turn') turns.push(e.uid);
    // Every hero turn earns one extra turn, never two in a row.
    expect(turns.join(',')).not.toContain('h,h,h');
    expect(turns.filter((t) => t === 'h').length).toBeGreaterThan(turns.filter((t) => t === 'e').length);
  });

  it('quiet triggers work without a name banner', () => {
    const regen = passive({ triggers: [{ on: 'turnStart', quiet: true, effects: [{ type: 'heal', pctMaxHp: 0.1, target: 'self' }] }] });
    const b = new Battle({ heroes: [unit('h', 'hero', { passives: [regen], stats: stats({ spd: 300 }) })], enemies: [unit('e', 'enemy', { stats: stats({ hp: 1e7, spd: 100, atk: 300 }) })], seed: 3 });
    const events = play(b, 20);
    expect(events.some((e) => e.t === 'passive')).toBe(false);
    expect(events.some((e) => e.t === 'heal' && e.target === 'h')).toBe(true);
  });

  it('lifesteal heals the attacker for a share of the damage', () => {
    const drink = passive({ aura: { scope: 'self', mods: { lifesteal: 0.5 } } });
    const b = new Battle({ heroes: [unit('h', 'hero', { passives: [drink], stats: stats({ spd: 300, atk: 400 }) })], enemies: [target()], seed: 6 });
    b.unit('h').hp = 100;
    b.start();
    const events = b.nextTurn();
    const dealt = events.reduce((sum, e) => sum + (e.t === 'hit' && e.source === 'h' ? e.amount : 0), 0);
    const healed = events.reduce((sum, e) => sum + (e.t === 'heal' && e.target === 'h' ? e.amount : 0), 0);
    expect(dealt).toBeGreaterThan(0);
    expect(healed).toBe(Math.round(dealt * 0.5));
  });

  it('a counter chance from passives makes the unit hit back', () => {
    const retaliate = passive({ aura: { scope: 'self', mods: { counter: 1 } } });
    const b = new Battle({ heroes: [unit('h', 'hero', { passives: [retaliate], stats: stats({ spd: 1, hp: 1e7 }) })], enemies: [unit('e', 'enemy', { stats: stats({ spd: 300, hp: 1e7 }) })], seed: 7 });
    b.start();
    const events = b.nextTurn();
    expect(events.some((e) => e.t === 'actionStart' && e.uid === 'h' && e.counter)).toBe(true);
  });

  it('a guard cuts damage from enemies carrying the status', () => {
    const guard = passive({ guard: { status: 'burn', dmgTakenPct: -0.5 } });
    const dealt = (burning: boolean) => {
      const b = new Battle({ heroes: [unit('h', 'hero', { passives: [guard], stats: stats({ spd: 1, hp: 1e7 }) })], enemies: [unit('e', 'enemy', { stats: stats({ spd: 300, atk: 500 }) })], seed: 9 });
      if (burning) b.unit('e').statuses.push({ id: 'burn', turns: 9, stacks: 1, sourceUid: 'h', sourceAtk: 0 });
      b.start();
      return b.nextTurn().reduce((sum, e) => sum + (e.t === 'hit' && e.target === 'h' ? e.amount : 0), 0);
    };
    expect(dealt(true) / dealt(false)).toBeCloseTo(0.5, 1);
  });
});
