/**
 * Fits the enemy curve to a pacing target.
 *
 *   npm run tune                 # prints a STAGE_START_MULT table for src/data/scaling.ts
 *   npm run tune -- --from 2 --stages 6 --seeds 3
 *
 * For each stage in turn it searches the enemy multiplier at the end of the
 * stage so that simulated new accounts (every starter, several seeds) need the
 * target play time for that stage. Stages before `--from` keep the value in the
 * data file. Targets are minutes of play at x1 and live in TARGET_MINUTES below.
 * The fit uses the slower runs (three quarters of the accounts are faster), so
 * an unlucky roster is not stuck for hours.
 */
import { STAGE_START_MULT } from '../src/data/scaling';
import { STARTERS } from '../src/data/starter';
import { simulate } from './sim';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};

/** Minutes of play (at x1) a stage should take a fresh account. Index 0 = stage 1. */
const TARGET_MINUTES = [32, 40, 48, 56, 64, 72, 80, 88, 96, 104];
const stages = Math.min(Number(arg('stages', '10')), TARGET_MINUTES.length);
const seeds = Number(arg('seeds', '2'));
const from = Number(arg('from', '1'));
const table = STAGE_START_MULT as number[];

/** The value three quarters of the runs stay under. */
function slowQuartile(values: number[]): number {
  const v = [...values].sort((a, b) => a - b);
  return v[Math.min(v.length - 1, Math.floor(v.length * 0.75))];
}

/** Minutes the slower accounts need for `stage` with the current table; unfinished runs count as very slow. */
function minutesFor(stage: number): number {
  const budget = (TARGET_MINUTES.slice(0, stage).reduce((a, b) => a + b, 0) * 2) / 60;
  const times: number[] = [];
  for (const starter of STARTERS)
    for (let seed = 1; seed <= seeds; seed++) {
      const r = simulate({ starter, seed, hours: budget, untilStage: stage });
      const s = r.stages.find((x) => x.stage === stage);
      times.push(s ? s.seconds / 60 : Infinity);
    }
  return slowQuartile(times);
}

for (let stage = from; stage <= stages; stage++) {
  let lo = table[stage - 1];
  let hi = table[stage - 1] * 4;
  // Entries after this one must not drag the boss down: keep the tail above the candidate.
  const setEnd = (m: number) => {
    for (let i = stage; i < table.length; i++) table[i] = Math.max(m, i === stage ? m : table[i]);
    table[stage] = m;
  };
  for (let i = 0; i < 7; i++) {
    const mid = (lo + hi) / 2;
    setEnd(mid);
    if (minutesFor(stage) > TARGET_MINUTES[stage - 1]) hi = mid;
    else lo = mid;
  }
  setEnd(Number(lo.toFixed(2)));
  console.log(`stage ${stage}: boss multiplier ${table[stage]} -> ${minutesFor(stage).toFixed(0)} min (target ${TARGET_MINUTES[stage - 1]})`);
}
console.log(`\nexport const STAGE_START_MULT = [${table.slice(0, stages + 1).join(', ')}];`);
