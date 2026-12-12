import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHAMPIONS, CHAMPION_BY_ID, RENAMED_CHAMPIONS } from './champions';
import { PLACEHOLDER_SPRITE } from './champions/placeholder';
import { ENEMIES } from './enemies';
import { CURRENCIES } from './currencies';
import { FEATURES } from './features';
import { FX, GEAR_SFX, MUSIC, SFX } from './fx';
import { GEAR_SETS, GEAR_SLOTS, GEAR_STATS, MAIN_STATS, SET_ORDER, SUB_STATS } from './gear';
import { STAGES } from './stages';
import { STARTERS } from './starter';
import { STATUSES } from './statuses';
import type { Affinity, PassiveDef, Rarity, SkillDef } from './types';

/** Content sanity: every id the data points at must exist in the shipped assets. */
const vfx = JSON.parse(fs.readFileSync('public/assets/vfx/vfx.json', 'utf8')) as Record<string, { v?: string[] }>;
const audio = Object.keys(JSON.parse(fs.readFileSync('public/assets/audio/audio.json', 'utf8')));
const unitIndex = JSON.parse(fs.readFileSync('public/assets/units/units.json', 'utf8')) as Record<string, { rarity?: Rarity }>;
const units = Object.keys(unitIndex);
const icons = Object.keys(JSON.parse(fs.readFileSync('public/assets/ui/icons.json', 'utf8')));

function vfxExists(id: string) {
  const [base, variant] = id.split('@');
  return base in vfx && (!variant || (vfx[base].v ?? []).includes(variant));
}
const sfxExists = (family: string) => audio.some((a) => a === family || a.startsWith(`${family}_`));

const skills: SkillDef[] = [
  ...CHAMPIONS.flatMap((c) => [c.basic, ...(c.skill ? [c.skill] : [])]),
  ...Object.values(ENEMIES).flatMap((e) => [e.basic, ...(e.skills ?? [])]),
];
const passives: PassiveDef[] = [...CHAMPIONS, ...Object.values(ENEMIES), ...Object.values(GEAR_SETS)].flatMap((c) => (c.passive ? [c.passive] : []));
const gearArt = JSON.parse(fs.readFileSync('public/assets/gear/gear.json', 'utf8')) as Record<string, string[]>;

describe('content data', () => {
  it('skill VFX exist', () => {
    const missing = skills.flatMap((s) => [s.fx.cast, s.fx.projectile, s.fx.impact, s.fx.area, s.fx.ally].filter((id): id is string => !!id && !vfxExists(id)).map((id) => `${s.id}: ${id}`));
    expect(missing).toEqual([]);
  });

  it('skill SFX exist', () => {
    const missing = skills.flatMap((s) => [s.fx.sfxCast, s.fx.sfxHit].filter((id): id is string => !!id && !sfxExists(id)).map((id) => `${s.id}: ${id}`));
    expect(missing).toEqual([]);
  });

  it('status and passive VFX exist', () => {
    const ids = [...Object.values(STATUSES).flatMap((s) => [s.aura, s.applyFx]), ...passives.flatMap((p) => (p.triggers ?? []).map((t) => t.fx))];
    expect(ids.filter((id): id is string => !!id && !vfxExists(id))).toEqual([]);
  });

  it('shared presentation ids exist', () => {
    expect(Object.values(FX).filter((id) => !vfxExists(id))).toEqual([]);
    expect(Object.values(SFX).filter((id) => !sfxExists(id))).toEqual([]);
    const gearSfx = Object.values(GEAR_SFX).flatMap((v) => (typeof v === 'string' ? [v] : Object.values(v)));
    expect(gearSfx.filter((id) => !sfxExists(id))).toEqual([]);
    expect(Object.values(MUSIC).filter((id) => !audio.includes(id))).toEqual([]);
  });

  it('icons exist in the UI atlas', () => {
    const ids = [
      ...skills.map((s) => s.icon),
      ...passives.map((p) => p.icon),
      ...Object.values(STATUSES).map((s) => s.icon),
      ...Object.values(CURRENCIES).map((c) => c.icon),
      ...FEATURES.map((f) => f.icon),
      ...Object.values(GEAR_STATS).map((s) => s.icon),
    ];
    expect(ids.filter((id) => !icons.includes(id))).toEqual([]);
  });

  it('every gear set has art for all six slots', () => {
    expect(Object.keys(gearArt).sort()).toEqual([...SET_ORDER].sort());
    for (const set of SET_ORDER) expect([...gearArt[set]].sort()).toEqual([...GEAR_SLOTS].sort());
    expect(Object.keys(GEAR_SETS).sort()).toEqual([...SET_ORDER].sort());
  });

  it('gear stats have values where slots and substats need them', () => {
    for (const slot of GEAR_SLOTS) for (const stat of MAIN_STATS[slot]) expect(GEAR_STATS[stat].main, `${slot} ${stat}`).toBeGreaterThan(0);
    for (const stat of SUB_STATS) expect(GEAR_STATS[stat].sub, stat).toBeGreaterThan(0);
  });

  it('skill ids are unique', () => {
    const ids = skills.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('champion sprites exist', () => {
    expect(CHAMPIONS.map((c) => c.sprite).filter((s) => !units.includes(s))).toEqual([]);
  });

  it('stages reference known enemies, ambience and statuses', () => {
    for (const s of STAGES) {
      for (const id of [...s.pool, s.elite, s.midboss, s.boss]) expect(ENEMIES[id], `${s.id}: ${id}`).toBeDefined();
      expect(audio, s.id).toContain(s.ambience);
      expect(STATUSES[s.signature].kind).toBe('debuff');
    }
  });
});

describe('champion roster', () => {
  const of = (rarity: Rarity) => CHAMPIONS.filter((c) => c.rarity === rarity);
  const spread = (rarity: Rarity) => {
    const n: Record<Affinity, number> = { might: 0, guile: 0, arcana: 0, rift: 0 };
    for (const c of of(rarity)) n[c.affinity]++;
    return n;
  };

  it('has 41 champions: 15 legendary, 11 epic, 8 rare, 7 common', () => {
    expect(CHAMPIONS).toHaveLength(41);
    expect(of('legendary')).toHaveLength(15);
    expect(of('epic')).toHaveLength(11);
    expect(of('rare')).toHaveLength(8);
    expect(of('common')).toHaveLength(7);
  });

  it('champion ids are unique', () => {
    const ids = CHAMPIONS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('kits match the rarity: basic only, basic + skill, basic + skill + passive', () => {
    for (const c of CHAMPIONS) {
      const kit = `${c.skill ? 'skill' : '-'}/${c.passive ? 'passive' : '-'}`;
      const want = c.rarity === 'legendary' ? 'skill/passive' : c.rarity === 'epic' ? 'skill/-' : '-/-';
      expect(kit, c.id).toBe(want);
      expect(c.basic.cooldown, c.id).toBe(0);
      expect(c.basic.id, c.id).toBe(`${c.id}_basic`);
      if (c.skill) expect(c.skill.id, c.id).toBe(`${c.id}_skill`);
      if (c.passive) expect(c.passive.id, c.id).toBe(`${c.id}_passive`);
    }
  });

  it('every basic attack deals damage', () => {
    expect(CHAMPIONS.filter((c) => !c.basic.effects.some((e) => e.type === 'damage')).map((c) => c.id)).toEqual([]);
  });

  it('champion art drawn for a rarity is used by a champion of that rarity', () => {
    // Folders named like "Epic Azhara" carry their rarity into units.json; placeholders borrow art and say so with a tint.
    expect(CHAMPIONS.filter((c) => c.tint == null && unitIndex[c.sprite]?.rarity !== c.rarity).map((c) => c.id)).toEqual([]);
  });

  it('renamed champions point at a champion of the same rarity', () => {
    const latest = Math.max(...Object.keys(RENAMED_CHAMPIONS).map(Number));
    for (const [version, renames] of Object.entries(RENAMED_CHAMPIONS)) {
      for (const [old, to] of Object.entries(renames)) {
        // An old id may only live on if a later version reuses it for another champion.
        if (Number(version) === latest) expect(Object.values(renames).includes(old) || !CHAMPION_BY_ID[old], `${old} is still a champion`).toBe(true);
        expect(CHAMPION_BY_ID[to], `${old} -> ${to}`).toBeDefined();
      }
    }
  });

  it('champions waiting for art use the placeholder with distinct tints', () => {
    const waiting = CHAMPIONS.filter((c) => c.sprite !== c.id);
    expect(waiting.filter((c) => c.sprite !== PLACEHOLDER_SPRITE || c.tint == null).map((c) => c.id)).toEqual([]);
    expect(new Set(waiting.map((c) => c.tint)).size).toBe(waiting.length);
  });

  it('starters exist and are Epic', () => {
    expect(STARTERS).toHaveLength(4);
    for (const id of STARTERS) expect(CHAMPIONS.find((c) => c.id === id)?.rarity, id).toBe('epic');
  });

  it('affinities are spread evenly within each rarity', () => {
    expect(spread('legendary')).toEqual({ might: 4, guile: 4, arcana: 4, rift: 3 });
    expect(spread('epic')).toEqual({ might: 3, guile: 3, arcana: 3, rift: 2 });
    expect(spread('rare')).toEqual({ might: 2, guile: 2, arcana: 2, rift: 2 });
    expect(spread('common')).toEqual({ might: 2, guile: 2, arcana: 2, rift: 1 });
  });
});
