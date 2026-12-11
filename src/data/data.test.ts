import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHAMPIONS } from './champions';
import { ENEMIES } from './enemies';
import { CURRENCIES } from './currencies';
import { FEATURES } from './features';
import { FX, MUSIC, SFX } from './fx';
import { STAGES } from './stages';
import { STATUSES } from './statuses';
import type { PassiveDef, SkillDef } from './types';

/** Content sanity: every id the data points at must exist in the shipped assets. */
const vfx = JSON.parse(fs.readFileSync('public/assets/vfx/vfx.json', 'utf8')) as Record<string, { v?: string[] }>;
const audio = Object.keys(JSON.parse(fs.readFileSync('public/assets/audio/audio.json', 'utf8')));
const units = Object.keys(JSON.parse(fs.readFileSync('public/assets/units/units.json', 'utf8')));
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
const passives: PassiveDef[] = [...CHAMPIONS, ...Object.values(ENEMIES)].flatMap((c) => (c.passive ? [c.passive] : []));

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
    expect(Object.values(MUSIC).filter((id) => !audio.includes(id))).toEqual([]);
  });

  it('icons exist in the UI atlas', () => {
    const ids = [
      ...skills.map((s) => s.icon),
      ...passives.map((p) => p.icon),
      ...Object.values(STATUSES).map((s) => s.icon),
      ...Object.values(CURRENCIES).map((c) => c.icon),
      ...FEATURES.map((f) => f.icon),
    ];
    expect(ids.filter((id) => !icons.includes(id))).toEqual([]);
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
