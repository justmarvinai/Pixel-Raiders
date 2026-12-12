import { describe, expect, it } from 'vitest';
import { BALANCE } from '@/data/balance';
import { RENAMED_CHAMPIONS } from '@/data/champions';
import { freshHero } from '@/engine/account';
import { SAVE_VERSION, maxSpeed, migrate, newSave } from './save';

describe('save', () => {
  it('starts a new game without champions, before the prologue', () => {
    const s = newSave(1000);
    expect(s.v).toBe(SAVE_VERSION);
    expect(s.heroes).toEqual({});
    expect(s.flags.started).toBe(false);
  });

  it('restarts a save from the first test build but keeps its settings', () => {
    const old = { v: 1, heroes: { mordrakk: { level: 80, xp: 0, stars: 6, awaken: 0, skillLv: [0, 0] } }, team: ['mordrakk'], settings: { speed: 3, music: 0.1, muted: true } };
    const s = migrate(old, 5);
    expect(s.heroes).toEqual({});
    expect(s.flags.started).toBe(false);
    expect(s.settings.music).toBe(0.1);
    expect(s.settings.muted).toBe(true);
    expect(s.settings.sfx).toBe(newSave(5).settings.sfx);
  });

  it('survives junk', () => {
    for (const junk of [null, 42, 'x', [], { v: 'two' }]) expect(migrate(junk, 1).v).toBe(SAVE_VERSION);
  });

  it('repairs a current save: unknown champions, bad squad, locked speed, missing fields', () => {
    const base = newSave(1);
    const raw = {
      ...base,
      heroes: { brakka: { ...freshHero('brakka'), level: 12 }, ghost: freshHero('brakka'), halvard: { level: 3 } },
      team: ['ghost', 'brakka', 'brakka', 7],
      settings: { ...base.settings, speed: 3 },
      flags: { started: true, tutorial: 'end', tips: ['a', 5] },
      upgrades: undefined,
    };
    const s = migrate(JSON.parse(JSON.stringify(raw)), 9);
    expect(Object.keys(s.heroes).sort()).toEqual(['brakka', 'halvard']);
    expect(s.heroes.halvard).toEqual({ ...freshHero('halvard'), level: 3 });
    expect(s.team).toEqual(['brakka']);
    expect(s.settings.speed).toBe(1);
    expect(s.flags.tips).toEqual(['a']);
    expect(s.flags.allSpeeds).toBe(false);
    expect(s.upgrades).toEqual(base.upgrades);
  });

  it('keeps a renamed champion with its progress', () => {
    RENAMED_CHAMPIONS.oldplaceholder = 'brakka';
    try {
      const base = newSave(1);
      const raw = { ...base, flags: { ...base.flags, started: true }, heroes: { oldplaceholder: { ...freshHero('brakka'), level: 37, stars: 4 } }, team: ['oldplaceholder'] };
      const s = migrate(raw, 2);
      expect(Object.keys(s.heroes)).toEqual(['brakka']);
      expect(s.heroes.brakka.level).toBe(37);
      expect(s.heroes.brakka.stars).toBe(4);
      expect(s.team).toEqual(['brakka']);
      expect(s.flags.started).toBe(true);
    } finally {
      delete RENAMED_CHAMPIONS.oldplaceholder;
    }
  });

  it('unlocks battle speeds by best stage', () => {
    const s = newSave(1);
    for (const step of BALANCE.speeds) {
      s.run.bestStage = step.stage;
      expect(maxSpeed(s)).toBe(step.speed);
    }
    s.run.bestStage = 1;
    s.flags.allSpeeds = true;
    expect(maxSpeed(s)).toBe(Math.max(...BALANCE.speeds.map((x) => x.speed)));
  });
});
