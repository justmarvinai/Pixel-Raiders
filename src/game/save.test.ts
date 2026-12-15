import { describe, expect, it } from 'vitest';
import { BALANCE } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { MASS_FILTER } from '@/data/gear';
import { RAID_KEYS } from '@/data/raids';
import { awakenCost } from '@/data/economy';
import { heroXpToNext } from '@/data/scaling';
import { freshHero } from '@/engine/account';
import { CHALLENGE_TIERS } from '@/engine/quests';
import { freshRaids } from '@/engine/raids';
import { growthLevel, heroXpNeed } from '@/engine/stats';
import { SAVE_VERSION, exportSave, importSave, maxSpeed, migrate, newSave } from './save';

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
      heroes: { bronzebark: { ...freshHero('bronzebark'), level: 12 }, ghost: freshHero('bronzebark'), seraphine: { level: 3 } },
      team: ['ghost', 'bronzebark', 'bronzebark', 7],
      settings: { ...base.settings, speed: 3 },
      flags: { started: true, tutorial: 'end', tips: ['a', 5] },
      upgrades: undefined,
    };
    const s = migrate(JSON.parse(JSON.stringify(raw)), 9);
    expect(Object.keys(s.heroes).sort()).toEqual(['bronzebark', 'seraphine']);
    expect(s.heroes.seraphine).toEqual({ ...freshHero('seraphine'), level: 3 });
    expect(s.team).toEqual(['bronzebark']);
    expect(s.settings.speed).toBe(1);
    expect(s.flags.tips).toEqual(['a']);
    expect(s.flags.allSpeeds).toBe(false);
    expect(s.flags.clockShift).toBe(0);
    expect(s.upgrades).toEqual(base.upgrades);
  });

  it('keeps the testing tools\' calendar shift only when it is a sensible number', () => {
    const base = newSave(1);
    const shifted = (clockShift: unknown) => migrate(JSON.parse(JSON.stringify({ ...base, flags: { ...base.flags, clockShift } })), 9).flags.clockShift;
    expect(shifted(86_400_000)).toBe(86_400_000);
    expect(shifted(-5)).toBe(0);
    expect(shifted('soon')).toBe(0);
    expect(shifted(null)).toBe(0);
  });

  it('moves a replaced champion\'s progress to its replacement', () => {
    const base = newSave(1);
    // A version 2 save: Elowen was the Epic placeholder (now Isolde) and Pim the Rare one (now the Rare Elowen).
    const raw = {
      ...base,
      v: 2,
      flags: { ...base.flags, started: true },
      heroes: {
        brakka: { ...freshHero('bronzebark'), level: 52, stars: 4 },
        elowen: { ...freshHero('isolde'), level: 20 },
        pim: { ...freshHero('elowen'), level: 9 },
      },
      team: ['elowen', 'brakka', 'pim'],
    };
    const s = migrate(JSON.parse(JSON.stringify(raw)), 2);
    expect(Object.keys(s.heroes).sort()).toEqual(['bronzebark', 'elowen', 'isolde']);
    // Old level 52 at 4 stars (levels then ran on from the 3-star cap of 40) is level 31 now.
    expect(s.heroes.bronzebark).toMatchObject({ level: 31, stars: 4 });
    expect(s.heroes.isolde.level).toBe(20);
    expect(s.heroes.elowen.level).toBe(9);
    expect(s.team).toEqual(['isolde', 'bronzebark', 'elowen']);
    expect(s.flags.started).toBe(true);
  });

  it('leaves the ids of a current save alone', () => {
    const base = newSave(1);
    const raw = { ...base, heroes: { elowen: { ...freshHero('elowen'), level: 5 } }, team: ['elowen'] };
    expect(migrate(JSON.parse(JSON.stringify(raw)), 2).team).toEqual(['elowen']);
  });

  it('unlocks battle speeds once their stage is cleared', () => {
    const s = newSave(1);
    for (const step of BALANCE.speeds) {
      s.run.bestStage = step.after + 1;
      expect(maxSpeed(s)).toBe(step.speed);
      if (step.after > 0) {
        s.run.bestStage = step.after;
        expect(maxSpeed(s)).toBeLessThan(step.speed);
      }
    }
    expect(BALANCE.speeds.find((x) => x.speed === 2)?.after).toBe(1);
    expect(BALANCE.speeds.find((x) => x.speed === 3)?.after).toBe(25);
    s.run.bestStage = 1;
    s.flags.allSpeeds = true;
    expect(maxSpeed(s)).toBe(Math.max(...BALANCE.speeds.map((x) => x.speed)));
  });

  it('keeps valid gear, drops junk and sends orphaned items back to the bag', () => {
    const base = newSave(1);
    const good = { id: 4, slot: 'helmet', set: 'warcry', rarity: 'epic', stars: 3, level: 7, awaken: 0, main: 'hp', subs: [{ stat: 'spd', rolls: [101] }, { stat: 'hp', rolls: [90] }], fails: 0, owner: 'bronzebark' };
    const raw = {
      ...base,
      flags: { ...base.flags, started: true },
      heroes: { bronzebark: freshHero('bronzebark') },
      team: ['bronzebark'],
      gear: [
        good,
        { ...good, id: 4 },
        { ...good, id: 5 },
        { ...good, id: 6, owner: 'ghost', level: 99, stars: 0 },
        { ...good, id: 7, slot: 'cape' },
        { ...good, id: 8, set: 'nope' },
        { ...good, id: 9, main: 'atk' },
        'junk',
      ],
      gearSeq: 2,
      autoSell: 9,
    };
    const s = migrate(JSON.parse(JSON.stringify(raw)), 3);
    expect(s.gear.map((g) => g.id)).toEqual([4, 5, 6]);
    expect(s.gear[0]).toMatchObject({ owner: 'bronzebark', subs: [{ stat: 'spd', rolls: [101] }] });
    // Only one helmet fits on Bronzebark; the ghost's item goes back to the bag with its numbers clamped.
    expect(s.gear[1].owner).toBeUndefined();
    expect(s.gear[2]).toMatchObject({ level: 20, stars: 1 });
    expect(s.gear[2].owner).toBeUndefined();
    expect(s.gearSeq).toBe(6);
    expect(s.autoSell).toBe(3);
  });

  it('gives a save from before gear an empty bag', () => {
    const base = newSave(1);
    const raw: Record<string, unknown> = { ...base, v: 3, heroes: { bronzebark: freshHero('bronzebark') }, team: ['bronzebark'] };
    delete raw.gear;
    delete raw.gearSeq;
    const s = migrate(JSON.parse(JSON.stringify(raw)), 3);
    expect(s.v).toBe(SAVE_VERSION);
    expect(s.gear).toEqual([]);
    expect(s.gearSeq).toBe(0);
  });

  it('fills the bag of a started save from before gear with what its cleared waves dropped', () => {
    const base = newSave(1);
    const raw: Record<string, unknown> = {
      ...base,
      v: 3,
      flags: { ...base.flags, started: true },
      player: { ...base.player, level: 20 },
      heroes: { bronzebark: freshHero('bronzebark') },
      team: ['bronzebark'],
      run: { ...base.run, stage: 3, wave: 40, bestStage: 3, bestWave: 40 },
    };
    delete raw.gear;
    delete raw.gearSeq;
    const s = migrate(JSON.parse(JSON.stringify(raw)), 3);
    expect(s.gear.length).toBeGreaterThan(20);
    expect(s.gear.every((g) => !g.owner && g.fresh)).toBe(true);
    expect(s.gearSeq).toBe(Math.max(...s.gear.map((g) => g.id)));
    // Loading the same old save again finds the same gear; a current save is never backfilled.
    expect(migrate(JSON.parse(JSON.stringify(raw)), 9).gear).toEqual(s.gear);
    expect(migrate(JSON.parse(JSON.stringify({ ...raw, v: 4, gear: [] })), 3).gear).toEqual([]);
    // Below the Inventory's unlock level the drops start later, as they would in play.
    const early = migrate(JSON.parse(JSON.stringify({ ...raw, player: { ...base.player, level: 1 } })), 3);
    expect(early.gear).toEqual([]);
  });

  it('gives a save from before the Skill Tree the points of its Commander levels and claimed challenges', () => {
    const base = newSave(1);
    const claimed = CHALLENGE_TIERS.filter((t) => t.reward.skill_point).slice(0, 3);
    const raw: Record<string, unknown> = {
      ...base,
      v: 6,
      flags: { ...base.flags, started: true },
      player: { ...base.player, level: 30 },
      quests: { ...base.quests, challenges: claimed.map((t) => t.id) },
      currencies: { ...base.currencies, gold: 50 },
    };
    delete raw.tree;
    const s = migrate(JSON.parse(JSON.stringify(raw)), 6);
    expect(s.tree).toEqual({});
    expect(s.currencies.skill_point).toBe(29 + claimed.reduce((a, t) => a + (t.reward.skill_point ?? 0), 0));
    // A current save keeps its points: they are not handed out twice.
    expect(migrate(JSON.parse(JSON.stringify(s)), 6).currencies.skill_point).toBe(s.currencies.skill_point);
  });

  it('checks a saved tree against today\'s nodes and gives back the points of ranks it drops', () => {
    const base = newSave(1);
    const raw = { ...base, currencies: { ...base.currencies, skill_point: 4 }, tree: { 'might.t1': 2, 'might.t2': 9, gone: 3, 'aegis.t3': 1 } };
    const s = migrate(JSON.parse(JSON.stringify(raw)), 6);
    expect(s.tree).toEqual({ 'might.t1': 2, 'might.t2': 5 });
    expect(s.currencies.skill_point).toBe(4 + 4 + 3 + 1);
  });

  it('keeps the Mass Sell and Mass Salvage filters, without values the game does not know', () => {
    expect(newSave(1).massFilters).toEqual({ sell: MASS_FILTER, salvage: MASS_FILTER });
    const raw = {
      ...newSave(1),
      massFilters: { sell: { rarities: ['rare', 'mythic'], maxStars: 9, maxLevel: -3, slots: 'boots', sets: ['warcry', 'nope'], mains: ['atk'], keepSubs: ['spd', 'luck'] } },
    };
    const s = migrate(raw, 2);
    // Unknown values go; a value that is not a list takes the default.
    expect(s.massFilters.sell).toEqual({ rarities: ['rare'], maxStars: 6, maxLevel: 0, slots: MASS_FILTER.slots, sets: ['warcry'], mains: ['atk'], keepSubs: ['spd'] });
    expect(s.massFilters.salvage).toEqual(MASS_FILTER);
    // A save from before the filters gets the defaults.
    const { massFilters: _, ...older } = newSave(1);
    expect(migrate({ ...older, v: 7 }, 2).massFilters).toEqual({ sell: MASS_FILTER, salvage: MASS_FILTER });
  });

  it('moves champions past their first star to the level that is as strong as before, and returns extra blue stars', () => {
    const base = newSave(1);
    const hero = (id: string, p: object) => ({ ...freshHero(id), ...p });
    const raw = {
      ...base,
      v: 7,
      flags: { ...base.flags, started: true },
      team: ['bronzebark'],
      currencies: { ...base.currencies, soulfire: 10 },
      heroes: {
        // Epic (first star 3): at 4 stars the old levels 40..65 are the new 1..65.
        bronzebark: hero('bronzebark', { stars: 4, level: 50, xp: Math.floor(heroXpToNext(50) / 2), awaken: 6 }),
        seraphine: hero('seraphine', { stars: 6, level: 100, xp: 0, awaken: 2 }),
        // On its first star a champion keeps its level.
        nyxara: hero('nyxara', { level: 30, xp: 77, awaken: 3 }),
      },
    };
    const s = migrate(JSON.parse(JSON.stringify(raw)), 9);
    const b = s.heroes.bronzebark;
    expect(b.stars).toBe(4);
    // 50.5 on the old curve: 1 + 10.5 * 64 / 25 = 27.88
    expect(b.level).toBe(27);
    expect(b.xp).toBeGreaterThan(0);
    // It stands where it stood on the curves: level 27 is 50.16, its XP brings it to 50.5.
    const def = CHAMPION_BY_ID.bronzebark;
    expect(growthLevel(def, b) + (b.xp / heroXpNeed(def, b)) * (25 / 64)).toBeCloseTo(50.5, 2);
    expect(b.awaken).toBe(4);
    expect(s.heroes.seraphine).toMatchObject({ stars: 6, level: 100, xp: 0, awaken: 2 });
    expect(s.heroes.nyxara).toMatchObject({ level: 30, xp: 77, awaken: 3 });
    expect(s.currencies.soulfire).toBe(10 + awakenCost('epic', 5) + awakenCost('epic', 6));
    // A current save is left as it is.
    expect(migrate(JSON.parse(JSON.stringify(s)), 9).heroes).toEqual(s.heroes);
    expect(migrate(JSON.parse(JSON.stringify(s)), 9).currencies.soulfire).toBe(s.currencies.soulfire);
  });

  it('gives a save from before the raids full Raid Keys, and keeps a saved raid state within the rules', () => {
    const base = newSave(1);
    const before = JSON.parse(JSON.stringify({ ...base, v: 8 }));
    delete before.raids;
    expect(migrate(before, 5000).raids).toEqual(freshRaids(5000));
    for (const junk of [null, 7, 'raids', []]) expect(migrate(JSON.parse(JSON.stringify({ ...base, raids: junk })), 5000).raids).toEqual(freshRaids(5000));

    const raw = {
      ...base,
      heroes: { bronzebark: freshHero('bronzebark'), seraphine: freshHero('seraphine') },
      raids: {
        keys: 9,
        keyAt: 99_999,
        best: { worldbreaker: 1234.7, devourer: -3, nowhere: 5 },
        killed: { worldbreaker: 20_000 },
        lineups: { worldbreaker: ['bronzebark', 'ghost', 'bronzebark', null, 'seraphine'], nowhere: ['bronzebark'] },
        tries: 4,
        active: { id: 'devourer', seed: 77 },
      },
    };
    const s = migrate(JSON.parse(JSON.stringify(raw)), 5000);
    expect(s.raids.keys).toBe(RAID_KEYS.max);
    // A key clock in the future starts again now.
    expect(s.raids.keyAt).toBe(5000);
    expect(s.raids.best).toEqual({ worldbreaker: 1234 });
    expect(s.raids.killed).toEqual({ worldbreaker: 20_000 });
    expect(s.raids.lineups).toEqual({ worldbreaker: ['bronzebark', null, null, null, 'seraphine', null, null, null] });
    expect(s.raids.tries).toBe(4);
    // The try the game closed on is kept, to be fought out on the next start.
    expect(s.raids.active).toEqual({ id: 'devourer', seed: 77 });
    const unknown = { ...raw, raids: { ...raw.raids, active: { id: 'nowhere', seed: 1 } } };
    expect(migrate(JSON.parse(JSON.stringify(unknown)), 5000).raids.active).toBeNull();
    // The day's affinity of a try in progress survives a reload; a made-up one does not.
    const withAffinity = (affinity: string) => ({ ...raw, raids: { ...raw.raids, active: { id: 'devourer', seed: 77, affinity } } });
    expect(migrate(JSON.parse(JSON.stringify(withAffinity('guile'))), 5000).raids.active).toEqual({ id: 'devourer', seed: 77, affinity: 'guile' });
    expect(migrate(JSON.parse(JSON.stringify(withAffinity('cheese'))), 5000).raids.active).toEqual({ id: 'devourer', seed: 77 });
  });

  it('gives a save from before artifacts none, and keeps saved ones within the rules', () => {
    const base = newSave(1);
    const before = JSON.parse(JSON.stringify({ ...base, v: 9 }));
    delete before.artifacts;
    expect(migrate(before, 5000).artifacts).toEqual([]);

    const awakened = (id: string, awaken: number) => ({ ...freshHero(id), stars: 4, awaken });
    const raw = {
      ...base,
      flags: { ...base.flags, started: true },
      heroes: { bronzebark: awakened('bronzebark', 3), seraphine: awakened('seraphine', 2), vaelzhor: awakened('vaelzhor', 4) },
      team: ['bronzebark', 'seraphine', 'vaelzhor'],
      gear: [],
      gearSeq: 3,
      artifacts: [
        { id: 10, def: 'glassheart', owner: 'bronzebark', locked: true },
        // A second one on the same champion goes back to the collection.
        { id: 11, def: 'echo', owner: 'bronzebark', fresh: true },
        // Too few blue stars to wear one.
        { id: 12, def: 'phoenix', owner: 'seraphine' },
        { id: 13, def: 'nothing' },
        { id: 10, def: 'ledger' },
        { id: 14, def: 'locket', owner: 'ghost' },
        'junk',
      ],
    };
    const s = migrate(JSON.parse(JSON.stringify(raw)), 5000);
    expect(s.artifacts).toEqual([
      { id: 10, def: 'glassheart', owner: 'bronzebark', locked: true },
      { id: 11, def: 'echo', fresh: true },
      { id: 12, def: 'phoenix' },
      { id: 14, def: 'locket' },
    ]);
    // New items get ids after every artifact, too.
    expect(s.gearSeq).toBe(14);
  });

  it("trims a squad that a Warlord's Banner bearer would overfill", () => {
    const base = newSave(1);
    const ids = ['bronzebark', 'seraphine', 'vaelzhor', 'solmara', 'mordrakk'];
    const raw = {
      ...base,
      flags: { ...base.flags, started: true },
      heroes: Object.fromEntries(ids.map((id) => [id, { ...freshHero(id), stars: 4, awaken: 3 }])),
      team: ids,
      artifacts: [{ id: 1, def: 'banner', owner: 'seraphine' }],
    };
    expect(migrate(JSON.parse(JSON.stringify(raw)), 5000).team).toEqual(ids.slice(0, 4));
  });

  it('brings a played save from every older version up to date, the same way twice and through a save file', () => {
    const now = 1_700_000_000_000;
    const base = newSave(now);
    const played = {
      ...base,
      player: { level: 40, xp: 0, name: 'Aria' },
      heroes: { bronzebark: { ...freshHero('bronzebark'), level: 30, stars: 2 }, seraphine: { ...freshHero('seraphine'), level: 12 } },
      team: ['bronzebark', 'seraphine'],
      run: { ...base.run, stage: 9, wave: 41, bestStage: 9, bestWave: 41 },
      // Settings as builds before version 11 stored them: screen shake on or off.
      settings: { speed: 2, music: 0.3, sfx: 0.8, ambience: 0.4, muted: false, screenShake: false, damageNumbers: true, autoSkills: true },
      flags: { ...base.flags, started: true, tutorial: 'end', tips: ['battle'] },
    };
    for (let v = 2; v <= SAVE_VERSION; v++) {
      const s = migrate(JSON.parse(JSON.stringify({ ...played, v })), now);
      expect(s.v).toBe(SAVE_VERSION);
      expect(s.flags.started).toBe(true);
      expect(Object.keys(s.heroes).sort()).toEqual(['bronzebark', 'seraphine']);
      expect(s.settings).toMatchObject({ speed: 2, music: 0.3, shake: 0, flashes: 1, language: 'en' });
      expect(s.settings).not.toHaveProperty('screenShake');
      // Saves already in the game see no first-visit guides for menus they know; a current save keeps its own.
      expect(s.flags.tips.includes('guide:inventory')).toBe(v < 11);
      expect(migrate(JSON.parse(JSON.stringify(s)), now)).toEqual(s);
      expect(importSave(exportSave(s), now)).toEqual(s);
      expect(importSave(JSON.stringify(s), now)).toEqual(s);
    }
    expect(importSave(exportSave(newSave(now)), now)).toBeNull();
    expect(importSave('not a save', now)).toBeNull();
  });
});
