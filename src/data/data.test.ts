import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARTIFACTS, ARTIFACT_ORDER } from './artifacts';
import { BALANCE } from './balance';
import { CHAMPIONS, CHAMPION_BY_ID, RENAMED_CHAMPIONS } from './champions';
import { PLACEHOLDER_SPRITE } from './champions/placeholder';
import { ENEMIES, PLACEHOLDER_ENEMY_SPRITE } from './enemies';
import { CURRENCIES } from './currencies';
import { PLAYER_LEVEL_GIFTS, WAVE_DROPS, playerLevelGifts } from './economy';
import { EVENTS } from './events';
import { FEATURES } from './features';
import { ARTIFACT_SFX, FX, GEAR_SFX, MUSIC, REWARD_SFX, SFX, TREE_SFX } from './fx';
import { INTRO, INTRO_STAGE } from './intro';
import { GEAR, GEAR_SETS, GEAR_SLOTS, GEAR_STATS, MAIN_STATS, SET_ORDER, SUB_STATS } from './gear';
import { MERCHANT } from './merchant';
import { BRANCHES, TREE, TREE_BONUS, TREE_BY_ID, TREE_LINKS, TREE_NEIGHBOURS, TREE_NODES, TREE_RANKS, TREE_ROOT } from './skilltree';
import { CHALLENGES, DAILY, PATH, PATH_STEPS, WEEKLY, type Goal } from './quests';
import { RAIDS, RAID_ENRAGE_EVERY, RAID_FURY, RAID_ROWS } from './raids';
import { CYCLE_LOOKS, STAGES, cycleLook } from './stages';
import { STARTERS, STARTER_GIFT } from './starter';
import { EVENT_SHARDS, SHARDS, SHARD_ORDER } from './summon';
import { STATUSES } from './statuses';
import type { Affinity, PassiveDef, Rarity, SkillDef } from './types';

/** Content sanity: every id the data points at must exist in the shipped assets. */
const vfx = JSON.parse(fs.readFileSync('public/assets/vfx/vfx.json', 'utf8')) as Record<string, { v?: string[] }>;
const audio = Object.keys(JSON.parse(fs.readFileSync('public/assets/audio/audio.json', 'utf8')));
const unitIndex = JSON.parse(fs.readFileSync('public/assets/units/units.json', 'utf8')) as Record<string, { rarity?: Rarity }>;
const units = Object.keys(unitIndex);
const icons = Object.keys(JSON.parse(fs.readFileSync('public/assets/ui/icons.json', 'utf8')));
const backdrops = Object.keys(JSON.parse(fs.readFileSync('public/assets/backdrops/backdrops.json', 'utf8')));

function vfxExists(id: string) {
  const [base, variant] = id.split('@');
  return base in vfx && (!variant || (vfx[base].v ?? []).includes(variant));
}
const sfxExists = (family: string) => audio.some((a) => a === family || a.startsWith(`${family}_`));

const skills: SkillDef[] = [
  ...CHAMPIONS.flatMap((c) => [c.basic, ...(c.skill ? [c.skill] : [])]),
  ...Object.values(ENEMIES).flatMap((e) => [e.basic, ...(e.skills ?? [])]),
  ...RAIDS.flatMap((r) => [r.boss.basic, ...r.boss.skills]),
];
const passives: PassiveDef[] = [
  ...[...CHAMPIONS, ...Object.values(ENEMIES), ...Object.values(GEAR_SETS)].flatMap((c) => (c.passive ? [c.passive] : [])),
  ...RAIDS.map((r) => r.boss.passive),
  RAID_FURY,
];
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
    expect([...Object.values(REWARD_SFX), ...Object.values(TREE_SFX), ...Object.values(ARTIFACT_SFX)].filter((id) => !sfxExists(id))).toEqual([]);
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
      ...CHALLENGES.map((c) => c.icon),
      ...Object.values(EVENTS).map((e) => e.icon),
    ];
    expect(ids.filter((id) => !icons.includes(id))).toEqual([]);
  });

  it('quests, challenges and the questline have unique ids, real rewards and goals that can be reached', () => {
    const ids = [...DAILY.quests, ...WEEKLY.quests, ...CHALLENGES.flatMap((c) => c.tiers), ...PATH_STEPS.map((p) => p.step)].map((x) => x.id);
    expect(ids.length).toBe(new Set(ids).size);
    const rewards = [
      DAILY.chest,
      WEEKLY.chest,
      ...[...DAILY.quests, ...WEEKLY.quests, ...CHALLENGES.flatMap((c) => c.tiers), ...PATH_STEPS.map((p) => p.step)].map((x) => x.reward),
      ...Object.values(EVENTS).flatMap((e) => e.track.map((t) => t.reward)),
    ];
    for (const r of rewards) for (const [id, n] of Object.entries(r)) expect(id in CURRENCIES && n > 0, id).toBe(true);
    const of = (rarity: Rarity) => CHAMPIONS.filter((c) => c.rarity === rarity).length;
    const ceiling: Partial<Record<Goal['measure'], number>> = {
      owned: CHAMPIONS.length,
      ownedEpic: of('epic'),
      ownedLegendary: of('legendary'),
      squadSize: 5,
      heroStars: 6,
      heroAwaken: 6,
      heroLevel: 100,
      gearWorn: 30,
      gearLevel: GEAR.maxLevel,
      gearStars: GEAR.maxStars,
      gearAwaken: GEAR.maxAwaken,
      commander: 1000,
      // one artifact per squad champion
      artifactsWorn: BALANCE.team.max,
      artifactKinds: ARTIFACT_ORDER.length,
    };
    const goals = [...CHALLENGES.flatMap((c) => c.tiers.map((t) => t.goal)), ...PATH_STEPS.map((p) => p.step.goal)];
    for (const g of goals) expect(g.target, `${g.measure} ${g.target}`).toBeLessThanOrEqual(ceiling[g.measure] ?? Infinity);
    for (const step of PATH_STEPS.map((p) => p.step)) if (step.champion) expect(CHAMPION_BY_ID[step.champion]?.questOnly, step.champion).toBe(true);
    for (const step of PATH_STEPS.map((p) => p.step)) if (step.artifact) expect(ARTIFACTS[step.artifact], step.artifact).toBeDefined();
    // the Path walks the stages in order: a later stage goal never comes before an earlier one
    const stages = PATH_STEPS.map((p) => p.step.goal).filter((g) => g.measure === 'cleared').map((g) => g.target);
    expect(stages).toEqual([...stages].sort((a, b) => a - b));
    expect(PATH[0].steps[PATH[0].steps.length - 1].champion).toBe('raijaku');
  });

  it('events climb their reward tracks and the Merchant sells real things', () => {
    for (const e of Object.values(EVENTS)) {
      expect(e.track.length).toBeGreaterThan(0);
      e.track.forEach((t, i) => i > 0 && expect(t.points, e.id).toBeGreaterThan(e.track[i - 1].points));
    }
    for (const shelf of Object.values(MERCHANT)) {
      expect(shelf.offers.length).toBeGreaterThanOrEqual(shelf.size);
      expect(new Set(shelf.offers.map((o) => o.id)).size).toBe(shelf.offers.length);
      for (const o of shelf.offers) expect(o.item in CURRENCIES && o.amount > 0 && o.weight > 0, o.id).toBe(true);
    }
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

  it('stages reference known enemies, backdrops, sound and statuses', () => {
    for (const s of [...STAGES, INTRO_STAGE]) {
      for (const id of [...s.pool, s.escort, s.elite, s.midboss, s.boss]) expect(ENEMIES[id], `${s.id}: ${id}`).toBeDefined();
      expect(backdrops, s.id).toContain(s.backdrop);
      expect(audio, s.id).toContain(s.ambience);
      expect(audio, s.id).toContain(s.music);
      expect(STATUSES[s.signature].kind).toBe('debuff');
    }
    for (const s of STAGES) {
      expect(s.pool.map((id) => ENEMIES[id].rank).every((r) => r === 'normal'), s.id).toBe(true);
      expect([ENEMIES[s.elite].rank, ENEMIES[s.midboss].rank, ENEMIES[s.boss].rank], s.id).toEqual(['elite', 'midboss', 'boss']);
    }
    for (const beat of INTRO.beats) if (beat.kind === 'fight') for (const e of beat.enemies) expect(ENEMIES[e.id], `prologue: ${e.id}`).toBeDefined();
  });

  it('the prologue points at real chambers, panels, speakers, emotes and music', () => {
    const story = JSON.parse(fs.readFileSync('public/assets/story/story.json', 'utf8')) as { panels: Record<string, { layers: { file: string }[] }> };
    const squad = new Set<string>(INTRO.squad);
    for (const beat of INTRO.beats) {
      if (beat.kind === 'chamber') expect(backdrops, beat.name).toContain(beat.backdrop);
      if (beat.kind === 'story') {
        for (const p of beat.panels) {
          expect(story.panels[p.art], p.art).toBeDefined();
          for (const l of story.panels[p.art].layers) expect(fs.existsSync(`public/assets/story/${l.file}`), l.file).toBe(true);
        }
      }
      if (beat.kind === 'talk') {
        for (const l of beat.lines) {
          expect(squad.has(l.who), l.who).toBe(true);
          if (l.emote) expect(vfxExists(l.emote), l.emote).toBe(true);
        }
      }
      if (beat.kind === 'fight') {
        for (const b of beat.barks ?? []) expect(squad.has(b.who), b.who).toBe(true);
        if (beat.lesson) expect(beat.enemies[beat.lesson.target], 'lesson target').toBeDefined();
      }
      if ('music' in beat && beat.music) expect(audio).toContain(beat.music);
    }
    // The first chamber opens before any talk, so the squad always walks into a named room.
    expect(INTRO.beats.find((b) => b.kind !== 'story')?.kind).toBe('chamber');
  });

  it('raids point at real art, sound and icons, and say when Fury comes', () => {
    for (const raid of RAIDS) {
      expect(units, raid.id).toContain(raid.boss.sprite);
      expect(backdrops, raid.id).toContain(raid.backdrop);
      expect(audio, raid.id).toContain(raid.music);
      expect(audio, raid.id).toContain(raid.ambience);
      expect(raid.pays.filter((c) => !CURRENCIES[c]), raid.id).toEqual([]);
      for (const chest of raid.chests) {
        for (const open of ['', '_open']) expect(fs.existsSync(`public/assets/ui/sprites/raid_chest_${chest.tier}${open}.png`), `chest ${chest.tier}${open}`).toBe(true);
      }
    }
    expect(RAID_ROWS.map((r) => r.icon).filter((id) => !icons.includes(id))).toEqual([]);
    expect(icons).toContain('raid_key');
    // The status text names the interval the raid data sets.
    expect(STATUSES.raidEnrage.desc).toContain(`every ${RAID_ENRAGE_EVERY} `);
  });

  it('ten stage themes, each with its own specials, all of a rank equally strong', () => {
    expect(STAGES).toHaveLength(10);
    expect(new Set(STAGES.map((s) => s.backdrop)).size).toBe(STAGES.length);
    const specials = STAGES.flatMap((s) => [s.elite, s.midboss, s.boss]);
    expect(new Set(specials).size).toBe(specials.length);
    for (const rank of ['elite', 'midboss', 'boss'] as const) {
      const ofRank = Object.values(ENEMIES).filter((e) => e.rank === rank);
      expect(new Set(ofRank.map((e) => JSON.stringify([e.stat, e.scale]))).size, rank).toBe(1);
      expect(ofRank.every((e) => e.tint != null), rank).toBe(true);
    }
    for (let c = 1; c <= CYCLE_LOOKS.length * 2; c++) expect(cycleLook(c)).toBe(CYCLE_LOOKS[(c - 1) % CYCLE_LOOKS.length]);
    expect(cycleLook(1)).toMatchObject({ sky: 0xffffff, land: 0xffffff });
  });

  it('enemy sprites exist, and normal enemies have art of their own', () => {
    // The training dummy is code-drawn UI art (src/game/sprites.ts).
    const enemies = Object.values(ENEMIES).filter((e) => e.rank !== 'dummy');
    expect(enemies.filter((e) => !units.includes(e.sprite)).map((e) => e.id)).toEqual([]);
    expect(enemies.filter((e) => e.rank === 'normal' && e.sprite === PLACEHOLDER_ENEMY_SPRITE).map((e) => e.id)).toEqual([]);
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

  it('hands out gift shards with a new game only, and keeps them apart from the Gate’s own', () => {
    expect(STARTER_GIFT.shard_event_legendary).toBe(1);
    const sources = { DAILY, WEEKLY, CHALLENGES, PATH, EVENTS, MERCHANT, WAVE_DROPS, PLAYER_LEVEL_GIFTS, RAIDS };
    for (const id of EVENT_SHARDS) {
      expect(SHARD_ORDER, id).not.toContain(id);
      expect(SHARDS[id].pity, id).toBeUndefined();
      for (const [name, data] of Object.entries(sources)) expect(JSON.stringify(data), `${id} in ${name}`).not.toContain(SHARDS[id].currency);
    }
  });

  it('affinities are spread evenly within each rarity', () => {
    expect(spread('legendary')).toEqual({ might: 4, guile: 4, arcana: 4, rift: 3 });
    expect(spread('epic')).toEqual({ might: 3, guile: 3, arcana: 3, rift: 2 });
    expect(spread('rare')).toEqual({ might: 2, guile: 2, arcana: 2, rift: 2 });
    expect(spread('common')).toEqual({ might: 2, guile: 2, arcana: 2, rift: 1 });
  });
});

describe('skill tree', () => {
  it('has 250 to 300 nodes: one root, six branches of four notables and three keystones', () => {
    expect(TREE_NODES.length).toBeGreaterThanOrEqual(250);
    expect(TREE_NODES.length).toBeLessThanOrEqual(300);
    expect(new Set(TREE_NODES.map((n) => n.id)).size).toBe(TREE_NODES.length);
    expect(TREE_NODES.filter((n) => n.kind === 'root').map((n) => n.id)).toEqual([TREE_ROOT]);
    for (const b of BRANCHES) {
      const mine = TREE_NODES.filter((n) => n.branch === b.id);
      expect(mine.filter((n) => n.kind === 'notable'), b.id).toHaveLength(4);
      expect(mine.filter((n) => n.kind === 'keystone'), b.id).toHaveLength(3);
    }
  });

  it('links known nodes once and reaches every node from the root', () => {
    const seen = new Set<string>();
    for (const [a, b] of TREE_LINKS) {
      expect(TREE_BY_ID[a] && TREE_BY_ID[b], `${a} - ${b}`).toBeTruthy();
      expect(a).not.toBe(b);
      const key = [a, b].sort().join(' ');
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
    }
    const reached = new Set([TREE_ROOT]);
    const queue = [TREE_ROOT];
    while (queue.length) {
      for (const n of TREE_NEIGHBOURS[queue.pop()!]) {
        if (reached.has(n)) continue;
        reached.add(n);
        queue.push(n);
      }
    }
    expect(reached.size).toBe(TREE_NODES.length);
  });

  it('gives every node a bonus with an icon, minors the usual ranks and the rest one', () => {
    for (const n of TREE_NODES) {
      expect(icons, `${n.id} icon ${n.icon}`).toContain(n.icon);
      if (n.kind === 'root') continue;
      const bonus = Object.entries(n.bonus);
      expect(bonus.length, n.id).toBeGreaterThan(0);
      for (const [k, v] of bonus) {
        expect(TREE_BONUS[k as keyof typeof TREE_BONUS], `${n.id}: ${k}`).toBeDefined();
        expect(v, `${n.id}: ${k}`).not.toBe(0);
      }
      expect(n.ranks, n.id).toBe(n.kind === 'minor' ? TREE.minorRanks : 1);
    }
    for (const [id, b] of Object.entries(TREE_BONUS)) expect(icons, `${id} icon ${b.icon}`).toContain(b.icon);
    expect(TREE_RANKS).toBe(TREE_NODES.reduce((a, n) => a + n.ranks, 0));
  });

  it('keeps nodes apart on the map', () => {
    let closest = Infinity;
    for (let i = 0; i < TREE_NODES.length; i++)
      for (let j = i + 1; j < TREE_NODES.length; j++) closest = Math.min(closest, Math.hypot(TREE_NODES[i].x - TREE_NODES[j].x, TREE_NODES[i].y - TREE_NODES[j].y));
    expect(closest).toBeGreaterThanOrEqual(70);
  });

  it('every Commander level and some challenges give Skill Points, and the tree opens with a few in hand', () => {
    expect(playerLevelGifts(2).skill_point).toBe(1);
    expect(playerLevelGifts(500).skill_point).toBe(1);
    const fromChallenges = CHALLENGES.flatMap((c) => c.tiers).reduce((a, t) => a + (t.reward.skill_point ?? 0), 0);
    expect(fromChallenges).toBeGreaterThan(0);
    const opens = FEATURES.find((f) => f.id === 'skilltree')!;
    expect(opens.level! - 1).toBeGreaterThanOrEqual(5);
  });
});
