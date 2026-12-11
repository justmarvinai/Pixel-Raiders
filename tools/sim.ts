/**
 * Headless balance simulator. Runs the real engine without rendering.
 *
 *   npm run sim                                   # default scenarios
 *   npm run sim -- --team vaelzhor,solmara,mordrakk,nyxara,aetheryn --hours 3
 *   npm run sim -- --level 40 --stars 5           # fixed-level wall check only
 *
 * "Play" mode levels the squad with wave XP exactly as the game does and
 * estimates wall-clock time from the number of actions.
 */
import { BALANCE, BASE_STARS } from '../src/data/balance';
import { CHAMPION_BY_ID } from '../src/data/champions';
import { stageAt } from '../src/data/stages';
import { Battle } from '../src/engine/battle';
import { addHeroXp, advance, trainingRewards, waveRewards } from '../src/engine/progression';
import { championPower, type ChampionProgress } from '../src/engine/stats';
import { buildTraining, buildWave, heroSpec } from '../src/engine/waves';

const arg = (name: string, fallback?: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};

/** Rough seconds per action at x1, including wave travel amortised in. Matches the presentation pacing. */
const SECONDS_PER_ACTION = 0.62;
const SECONDS_BETWEEN_WAVES = 1.6;

const DEFAULT_TEAM = ['vaelzhor', 'mordrakk', 'solmara', 'nyxara', 'aetheryn'];
const team = (arg('team') ?? DEFAULT_TEAM.join(',')).split(',');
for (const id of team) if (!CHAMPION_BY_ID[id]) throw new Error(`Unknown champion: ${id}`);

const fresh = (id: string, level = 1, stars?: number): ChampionProgress => ({ level, xp: 0, stars: stars ?? BASE_STARS[CHAMPION_BY_ID[id].rarity], awaken: 0, skillLv: [0, 0] });

function fight(roster: Record<string, ChampionProgress>, stage: number, wave: number, training = false, round = 0) {
  const plan = training ? buildTraining(stage, wave, round) : buildWave(stage, wave);
  const b = new Battle({ heroes: team.map((id, i) => heroSpec(id, roster[id], i)), enemies: plan.enemies, seed: plan.seed + round });
  b.start();
  let actions = 0;
  while (b.outcome === 'ongoing') {
    b.nextTurn();
    actions++;
  }
  return { win: b.outcome === 'win', actions };
}

/** How far does a squad at a fixed level get with no levelling? */
function wallCheck(level: number, stars?: number, skipBosses = false) {
  const roster = Object.fromEntries(team.map((id) => [id, fresh(id, level, stars)]));
  let stage = 1;
  let wave = 1;
  for (;;) {
    if (skipBosses && (wave === BALANCE.wave.bossAt || wave === BALANCE.wave.midbossAt)) {
      ({ stage, wave } = advance(stage, wave));
      continue;
    }
    // Best of three seeds, since a retry in the game re-rolls the fight.
    if (![0, 1, 2].some((r) => fight(roster, stage, wave, false, r).win)) break;
    ({ stage, wave } = advance(stage, wave));
    if (stage > 40) break;
  }
  return { stage, wave };
}

function play(hours: number, speed: number) {
  const roster = Object.fromEntries(team.map((id) => [id, fresh(id)]));
  let stage = 1;
  let wave = 1;
  let t = 0;
  let wipes = 0;
  let trainingTime = 0;
  const marks: string[] = [];
  const mark = () => marks.push(`  ${(t / 3600).toFixed(2).padStart(6)} h  stage ${stage} wave ${String(wave).padStart(3)}  lv ${team.map((id) => roster[id].level).join('/')}  wipes ${wipes}  training ${(trainingTime / t * 100 || 0).toFixed(0)}%`);
  let nextMark = 0.25;
  const power = () => team.reduce((a, id) => a + championPower(CHAMPION_BY_ID[id], roster[id]), 0);

  while (t < hours * 3600) {
    const r = fight(roster, stage, wave);
    t += (r.actions * SECONDS_PER_ACTION + SECONDS_BETWEEN_WAVES) / speed;
    if (r.win) {
      const rew = waveRewards(stage, wave);
      for (const id of team) addHeroXp(roster[id], rew.heroXp);
      ({ stage, wave } = advance(stage, wave));
    } else {
      wipes++;
      const before = power();
      let round = 0;
      // Training until auto-retry fires.
      while (t < hours * 3600) {
        const tr = fight(roster, stage, wave, true, round++);
        const dt = (tr.actions * SECONDS_PER_ACTION + SECONDS_BETWEEN_WAVES) / speed;
        t += dt;
        trainingTime += dt;
        const rew = trainingRewards(stage, wave);
        for (const id of team) addHeroXp(roster[id], rew.heroXp);
        if (power() >= before * (1 + BALANCE.training.autoRetryPowerGain) || round >= BALANCE.training.autoRetryRounds) break;
      }
    }
    while (t / 3600 >= nextMark) {
      mark();
      nextMark = nextMark < 2 ? nextMark + 0.25 : nextMark + 1;
    }
  }
  console.log(marks.join('\n'));
  console.log(`  -> after ${hours} h at x${speed}: ${stageAt(stage).def.name} (stage ${stage}), wave ${wave}`);
}

console.log(`Team: ${team.join(', ')}`);
if (arg('level')) {
  const lv = Number(arg('level'));
  const stars = arg('stars') ? Number(arg('stars')) : undefined;
  const w = wallCheck(lv, stars);
  console.log(`Fixed level ${lv}${stars ? ` at ${stars} stars` : ''}: walls at stage ${w.stage}, wave ${w.wave}`);
} else {
  console.log('\nWall by fixed level (no gear, base stars)      with bosses | normal waves only:');
  for (const lv of [1, 5, 10, 15, 20, 30, 40, 50, 65]) {
    const w = wallCheck(lv);
    const n = wallCheck(lv, undefined, true);
    console.log(`  level ${String(lv).padStart(3)} -> stage ${w.stage} wave ${String(w.wave).padStart(3)}   |   stage ${n.stage} wave ${String(n.wave).padStart(3)}`);
  }
  const hours = Number(arg('hours', '4'));
  const speed = Number(arg('speed', '2'));
  console.log(`\nPlaythrough, levelling from 1, ${hours} h at x${speed}:`);
  play(hours, speed);
}
