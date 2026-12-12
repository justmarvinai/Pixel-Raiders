import { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from '@/audio/audio';
import { SHARDS, type ShardId } from '@/data/summon';
import type { Rarity } from '@/data/types';
import type { SummonResult } from '@/engine/account';

/** Lowest to highest. */
export const RARITY_RANK: Rarity[] = ['common', 'rare', 'epic', 'legendary'];
const rank = (r: Rarity) => RARITY_RANK.indexOf(r);

/**
 * The beats of the summoning ritual:
 * rise (shard lifts, runes light) -> climb (one beat per rarity step up) ->
 * omen (legendary only) -> crack -> burst -> after (results on screen).
 */
export type Beat = 'idle' | 'rise' | 'climb' | 'omen' | 'crack' | 'burst' | 'after';
export type Phase = 'idle' | 'ritual' | 'reveal' | 'done';

/** Presentation timing in milliseconds. */
const T = {
  rise: 1050,
  step: 650,
  omen: 750,
  crack: 440,
  burst: 320,
  single: 1000,
  boardIn: 320,
  flip: { common: 210, rare: 240, epic: 520, legendary: 950 } as Record<Rarity, number>,
  boardOut: 420,
};

export interface RitualState {
  phase: Phase;
  beat: Beat;
  shard: ShardId;
  results: SummonResult[];
  /** Rarity colours the gate climbs through, from the shard's lowest to the best of this pull. */
  path: Rarity[];
  /** Index into `path`. */
  level: number;
  /** Results revealed so far. */
  shown: number;
  /** Counts up on every step, to restart the shake and the flash. */
  pulse: number;
}

const SFX_FAMILIES = ['firebuff', 'spell_impact', 'mine', 'ice_freeze', 'fireball', 'rock_meteor_throw', 'rock_meteor_swarm', 'gate_open', 'chest_open'];

const sound = {
  charge() {
    audio.ui('open');
    audio.sfx('firebuff', { volume: 0.8 });
  },
  step(r: Rarity) {
    audio.sfx('spell_impact', { volume: 0.9, rate: 0.85 + 0.15 * rank(r) });
    audio.ui(r === 'legendary' ? 'boss' : r === 'epic' ? 'levelUp' : 'coin');
  },
  omen() {
    audio.sfx('gate_open', { volume: 0.9 });
  },
  crack() {
    audio.sfx('mine', { volume: 0.9 });
    audio.sfx('ice_freeze', { volume: 0.5 });
  },
  burst(best: Rarity) {
    audio.sfx('fireball', { volume: 0.9 });
    if (best === 'legendary') audio.sfx('rock_meteor_swarm', { volume: 0.9 });
    else if (best === 'epic') audio.sfx('rock_meteor_throw', { volume: 0.7 });
  },
  card(r: Rarity) {
    if (r === 'legendary') {
      audio.ui('victory');
      audio.sfx('chest_open');
    } else if (r === 'epic') audio.ui('levelUp');
    else if (r === 'rare') audio.ui('coin');
    else audio.ui('click');
  },
};

/** The best rarity among the results. */
export const bestOf = (results: SummonResult[]): Rarity => results.reduce<Rarity>((best, r) => (rank(r.rarity) > rank(best) ? r.rarity : best), 'common');

function climbPath(shard: ShardId, results: SummonResult[]): Rarity[] {
  const offered = (Object.keys(SHARDS[shard].rates) as Rarity[]).sort((a, b) => rank(a) - rank(b));
  const from = rank(offered[0] ?? 'common');
  const to = Math.max(from, rank(bestOf(results)));
  return RARITY_RANK.slice(from, to + 1);
}

const IDLE: RitualState = { phase: 'idle', beat: 'idle', shard: 'stone', results: [], path: [], level: 0, shown: 0, pulse: 0 };

/** Plays a summon that has already been rolled. Everything can be skipped to the results. */
export function useRitual() {
  const [state, setState] = useState<RitualState>(IDLE);
  const timers = useRef<number[]>([]);

  const clear = useCallback(() => {
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
  }, []);

  useEffect(() => {
    audio.preload(SFX_FAMILIES);
    return clear;
  }, [clear]);

  const start = useCallback(
    (shard: ShardId, results: SummonResult[]) => {
      clear();
      const path = climbPath(shard, results);
      const best = path[path.length - 1];
      const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
      const patch = (p: Partial<RitualState>) => setState((s) => ({ ...s, ...p }));

      setState({ phase: 'ritual', beat: 'rise', shard, results, path, level: 0, shown: 0, pulse: 0 });
      sound.charge();
      let t = T.rise;
      for (let i = 1; i < path.length; i++) {
        at(t, () => {
          setState((s) => ({ ...s, beat: 'climb', level: i, pulse: s.pulse + 1 }));
          sound.step(path[i]);
        });
        t += T.step;
      }
      if (best === 'legendary') {
        at(t, () => {
          patch({ beat: 'omen' });
          sound.omen();
        });
        t += T.omen;
      }
      at(t, () => {
        patch({ beat: 'crack' });
        sound.crack();
      });
      t += T.crack;
      at(t, () => {
        setState((s) => ({ ...s, beat: 'burst', pulse: s.pulse + 1 }));
        sound.burst(best);
      });
      t += T.burst;

      if (results.length === 1) {
        at(t, () => {
          patch({ phase: 'reveal', beat: 'after', shown: 1 });
          sound.card(results[0].rarity);
        });
        at(t + T.single, () => patch({ phase: 'done' }));
        return;
      }
      at(t, () => patch({ phase: 'reveal', beat: 'after' }));
      t += T.boardIn;
      results.forEach((r, i) => {
        at(t, () => {
          patch({ shown: i + 1 });
          sound.card(r.rarity);
        });
        t += T.flip[r.rarity];
      });
      at(t + T.boardOut, () => patch({ phase: 'done' }));
    },
    [clear],
  );

  /** Jump to the finished results. */
  const skip = useCallback(() => {
    clear();
    setState((s) => {
      if (s.phase !== 'ritual' && s.phase !== 'reveal') return s;
      sound.card(bestOf(s.results));
      return { ...s, phase: 'done', beat: 'after', level: s.path.length - 1, shown: s.results.length };
    });
  }, [clear]);

  const reset = useCallback(() => {
    clear();
    setState((s) => ({ ...IDLE, shard: s.shard }));
  }, [clear]);

  return { state, start, skip, reset };
}
