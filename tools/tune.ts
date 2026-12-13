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
 *
 * Squads grow in steps (a new gear star tier every other stage, ascensions), so
 * a boss can use up its own stage's time and leave the next stage hopeless.
 * Each candidate is therefore also checked against the next stage's target with
 * that stage held flat (no stronger than the candidate boss).
 */
import { STAGE_START_MULT } from '../src/data/scaling';
import { STARTERS } from '../src/data/starter';
import { quantile, simulate } from './sim';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};

/**
 * Minutes of play (at x1) a stage should take the slower fresh accounts. Index 0 = stage 1.
 * The pace approved after the Milestone 4 test, smoothed: what the slower
 * accounts needed in that build (Stage 10 after about 4 hours), Milestone 4's
 * rewards included, which the owner kept (question N1). Since Milestone 5 the
 * accounts also spend Skill Points, so the curve prices the tree in.
 * (Milestone 3 fitted [32, 30, 32, 33, 34, 35, 36, 37, 38, 40] without them.)
 */
const TARGET_MINUTES = [27, 23, 23, 23, 23, 23, 24, 25, 26, 27];
const stages = Math.min(Number(arg('stages', '10')), TARGET_MINUTES.length);
const seeds = Number(arg('seeds', '2'));
const from = Number(arg('from', '1'));
const table = STAGE_START_MULT as number[];

/**
 * Minutes the slower accounts need for each stage up to `last` with the current
 * table (index 0 = stage 1); a stage a run did not finish counts as very slow.
 */
function slowMinutes(last: number): number[] {
  const budget = (TARGET_MINUTES.slice(0, last).reduce((a, b) => a + b, 0) * 2) / 60;
  const runs = STARTERS.flatMap((starter) => Array.from({ length: seeds }, (_, i) => simulate({ starter, seed: i + 1, hours: budget, untilStage: last })));
  return Array.from({ length: last }, (_, i) => quantile(runs.map((r) => (r.stages.find((s) => s.stage === i + 1)?.seconds ?? Infinity) / 60), 0.75));
}

for (let stage = from; stage <= stages; stage++) {
  const next = stage < stages ? stage + 1 : 0;
  // The candidate ends this stage; the next one is held flat at it, and later entries must not drag the curve down.
  const setEnd = (m: number) => {
    table[stage] = m;
    if (next) table[next] = m;
    for (let i = (next || stage) + 1; i < table.length; i++) table[i] = Math.max(m, table[i]);
  };
  const fits = () => {
    const m = slowMinutes(next || stage);
    return m[stage - 1] <= TARGET_MINUTES[stage - 1] && (!next || m[next - 1] <= TARGET_MINUTES[next - 1]);
  };
  let lo = table[stage - 1];
  let hi = Math.max(table[stage - 1] * 4, table[stage] * 2);
  for (let i = 0; i < 7; i++) {
    const mid = (lo + hi) / 2;
    setEnd(mid);
    if (fits()) lo = mid;
    else hi = mid;
  }
  setEnd(Number(lo.toFixed(2)));
  const m = slowMinutes(next || stage);
  const ahead = next ? `; stage ${next} held flat: ${m[next - 1].toFixed(0)} min (target ${TARGET_MINUTES[next - 1]})` : '';
  console.log(`stage ${stage}: boss multiplier ${table[stage]} -> ${m[stage - 1].toFixed(0)} min (target ${TARGET_MINUTES[stage - 1]})${ahead}`);
}
console.log(`\nexport const STAGE_START_MULT = [${table.slice(0, stages + 1).join(', ')}];`);
