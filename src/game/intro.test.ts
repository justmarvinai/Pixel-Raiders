import { describe, expect, it } from 'vitest';
import { INTRO } from '@/data/intro';
import { introBattle, introCutShort } from './intro';

describe('prologue', () => {
  it('a dry run: the squad wins every fight but the finale, the lesson gets its moment, the finale stops with everyone standing', () => {
    const cooldowns: Record<string, number[]> = {};
    INTRO.beats.forEach((beat, index) => {
      if (beat.kind !== 'fight') return;
      const { battle, plan } = introBattle(beat, index, cooldowns);
      battle.start();
      let turns = 0;
      while (battle.outcome === 'ongoing' && !introCutShort(beat, battle, turns) && turns < 400) {
        if (beat.lesson && turns === beat.lesson.afterTurns) {
          const target = plan.enemies[beat.lesson.target].uid;
          expect(battle.units.find((u) => u.uid === target)?.alive, 'the lesson target is still up when the fight holds').toBe(true);
          battle.marked = target;
        }
        battle.nextTurn();
        turns++;
      }
      for (const u of battle.units) if (u.side === 'hero') cooldowns[u.defId] = [...u.cooldowns];
      const standing = battle.units.filter((u) => u.side === 'hero').every((u) => u.alive);
      if (beat.until) {
        expect(battle.outcome, 'finale').toBe('ongoing');
        expect(standing, 'finale: nobody falls before the rift opens').toBe(true);
        expect(turns, 'finale: long enough to feel the boss').toBeGreaterThanOrEqual(6);
      } else {
        expect(battle.outcome, `fight ${index}`).toBe('win');
        if (beat.lesson) expect(turns, 'the lesson holds a fight that is still going').toBeGreaterThan(beat.lesson.afterTurns);
      }
    });
  });
});
