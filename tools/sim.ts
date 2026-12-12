/**
 * Headless balance simulator. Plays a brand-new account with the real rules:
 * starter champion, shards from waves and levels, summoning, levelling,
 * ascension, awakening, skill upgrades, training after a wipe.
 *
 *   npm run sim                         # all four starters, 3 hours
 *   npm run sim -- --starter seraphine --hours 8 --seed 7
 *   npm run sim -- --quiet              # summary lines only
 *
 * The "player" is a simple policy: fight the first waves alone (the tutorial),
 * then summon everything at once, field the five champions with the highest
 * potential (with an eye on the stage's affinity) and buy every upgrade as
 * soon as it is affordable.
 * Play time is estimated from the number of actions (see SECONDS_*).
 */
import { pathToFileURL } from 'node:url';
import { BALANCE } from '../src/data/balance';
import { CHAMPION_BY_ID } from '../src/data/champions';
import { CURRENCIES, type CurrencyId } from '../src/data/currencies';
import { stageAt } from '../src/data/stages';
import { STARTERS, STARTER_GIFT } from '../src/data/starter';
import { SHARD_ORDER, SHARDS } from '../src/data/summon';
import { addCurrencies, ascend, awaken, freshHero, grantRewards, summonOnce, upgradeSkill, type Account } from '../src/engine/account';
import { Battle } from '../src/engine/battle';
import { advance, retryPowerGain, trainingRewards, waveRewards } from '../src/engine/progression';
import { Rng } from '../src/engine/rng';
import { championPower, levelCap } from '../src/engine/stats';
import { buildTraining, buildWave, heroSpec, waveKind } from '../src/engine/waves';

/** Rough seconds per action at x1 and per wave change. Matches the presentation pacing. */
export const SECONDS_PER_ACTION = 0.62;
export const SECONDS_BETWEEN_WAVES = 1.6;
/** How strongly the simulated player prefers champions with the right affinity for the stage. */
const AFFINITY_LEAN = 1.15;

export interface SimOptions {
  starter: string;
  hours: number;
  seed: number;
  /** Waves the starter fights alone before the tutorial has led the player to the first summons. */
  soloWaves?: number;
  /** Stop as soon as this stage's boss is beaten. */
  untilStage?: number;
}

export interface StageReport {
  stage: number;
  /** Play time for the stage, as if played at x1. */
  seconds: number;
  trainingShare: number;
  wipes: number;
}

export interface SimReport {
  starter: string;
  stage: number;
  wave: number;
  /** Wall-clock seconds, using the fastest speed unlocked at each point. */
  seconds: number;
  stages: StageReport[];
  normalWaveSeconds: number;
  trainingShare: number;
  wipes: number;
  account: Account;
  summons: number;
  /** Progress notes and boss fight lengths, for the detailed printout. */
  lines: string[];
  bossLines: string[];
}

function newAccount(starter: string): Account {
  const acc: Account = {
    player: { level: 1, xp: 0 },
    currencies: Object.fromEntries(Object.keys(CURRENCIES).map((id) => [id, 0])) as Record<CurrencyId, number>,
    heroes: { [starter]: freshHero(starter) },
    pity: { stone: 0, arcane: 0, astral: 0, mythic: 0 },
    gear: [],
    gearSeq: 0,
  };
  addCurrencies(acc, STARTER_GIFT);
  return acc;
}

const power = (acc: Account, id: string) => championPower(CHAMPION_BY_ID[id], acc.heroes[id]);

/**
 * Field the five with the highest potential: power at the level the squad
 * leader has, within each one's star cap, leaning towards champions whose
 * affinity beats the stage and away from those it beats.
 */
function bestTeam(acc: Account, stage: number): string[] {
  const top = Math.max(...Object.values(acc.heroes).map((h) => h.level));
  const foe = stageAt(stage).def.affinity;
  const beats = BALANCE.affinity.beats;
  const potential = (id: string) => {
    const h = acc.heroes[id];
    const def = CHAMPION_BY_ID[id];
    const edge = beats[def.affinity] === foe ? AFFINITY_LEAN : beats[foe] === def.affinity ? 1 / AFFINITY_LEAN : 1;
    return championPower(def, { ...h, level: Math.max(h.level, Math.min(top, levelCap(h.stars))) }) * edge;
  };
  return Object.keys(acc.heroes)
    .sort((a, b) => potential(b) - potential(a))
    .slice(0, BALANCE.team.max);
}

/** Spend everything sensible. Returns the squad to field. */
function manage(acc: Account, rng: Rng, log: { summons: number }, stage: number): string[] {
  for (const shard of SHARD_ORDER) {
    while (acc.currencies[SHARDS[shard].currency] > 0) {
      if (!summonOnce(acc, shard, rng)) break;
      log.summons++;
    }
  }
  let team = bestTeam(acc, stage);
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (const id of team) {
      if (ascend(acc, id)) changed = true;
      if (awaken(acc, id)) changed = true;
      if (upgradeSkill(acc, id, 1) || upgradeSkill(acc, id, 0)) changed = true;
    }
    if (!changed) break;
    team = bestTeam(acc, stage);
  }
  return team;
}

function fight(acc: Account, team: string[], stage: number, wave: number, training: boolean, attempt: number) {
  const plan = training ? buildTraining(stage, wave, attempt) : buildWave(stage, wave);
  const b = new Battle({ heroes: team.map((id, i) => heroSpec(id, acc.heroes[id], i)), enemies: plan.enemies, seed: plan.seed + attempt });
  b.start();
  let actions = 0;
  while (b.outcome === 'ongoing') {
    b.nextTurn();
    actions++;
  }
  return { win: b.outcome === 'win', seconds: actions * SECONDS_PER_ACTION + SECONDS_BETWEEN_WAVES, actions, hpLeft: b.enemyHpLeft() };
}

const speedAt = (bestStage: number) => Math.max(...BALANCE.speeds.filter((s) => bestStage >= s.stage).map((s) => s.speed));
export const fmtT = (s: number) => (s >= 3600 ? `${(s / 3600).toFixed(2)} h` : `${(s / 60).toFixed(1)} min`);

export function simulate(o: SimOptions): SimReport {
  const acc = newAccount(o.starter);
  const rng = new Rng(o.seed * 7919 + o.starter.length);
  const log = { summons: 0 };
  const limit = o.hours * 3600;
  const soloWaves = o.soloWaves ?? 4;
  let stage = 1;
  let wave = 1;
  /** Wall clock and the same play time as if everything ran at x1. */
  let t = 0;
  let t1 = 0;
  let training1 = 0;
  let wipes = 0;
  let attempt = 0;
  let normalSeconds = 0;
  let normalWaves = 0;
  let mark1 = { t1: 0, training1: 0, wipes: 0 };
  const stages: StageReport[] = [];
  const lines: string[] = [];
  const bossLines: string[] = [];
  const desc = (team: string[]) => team.map((id) => `${id.slice(0, 4)}${acc.heroes[id].stars}*${acc.heroes[id].level}`).join(' ');
  const note = (what: string, team: string[]) =>
    lines.push(`  ${fmtT(t).padStart(9)}  ${what.padEnd(16)} lv${String(acc.player.level).padStart(3)}  owned ${String(Object.keys(acc.heroes).length).padStart(2)}  ${desc(team)}  wipes ${wipes}`);

  let team = [o.starter];
  note('start', team);
  while (t < limit && !(o.untilStage && stage > o.untilStage)) {
    if (stage > 1 || wave > soloWaves) team = manage(acc, rng, log, stage);
    const speed = speedAt(stage);
    const r = fight(acc, team, stage, wave, false, attempt);
    t += r.seconds / speed;
    t1 += r.seconds;
    const kind = waveKind(wave);
    if (r.win) {
      if (kind === 'normal') {
        normalSeconds += r.seconds;
        normalWaves++;
      }
      if (kind === 'boss' || kind === 'midboss') bossLines.push(`  ${stage}-${wave}: ${fmtT(r.actions * SECONDS_PER_ACTION)} at x1 with ${desc(team)}`);
      grantRewards(acc, waveRewards(stage, wave), team);
      if (kind === 'boss' || kind === 'midboss' || (stage === 1 && (wave === 10 || wave === 25 || wave === 75))) note(`cleared ${stage}-${wave}`, team);
      if (kind === 'boss') {
        const seconds = t1 - mark1.t1;
        stages.push({ stage, seconds, trainingShare: (training1 - mark1.training1) / seconds, wipes: wipes - mark1.wipes });
        mark1 = { t1, training1, wipes };
      }
      ({ stage, wave } = advance(stage, wave));
    } else {
      wipes++;
      attempt++;
      const before = team.reduce((a, id) => a + power(acc, id), 0);
      const gain = retryPowerGain(r.hpLeft);
      // Training until the auto-retry fires.
      for (let round = 0; t < limit; round++) {
        const tr = fight(acc, team, stage, wave, true, round);
        t += tr.seconds / speed;
        t1 += tr.seconds;
        training1 += tr.seconds;
        grantRewards(acc, trainingRewards(stage, wave), team);
        team = manage(acc, rng, log, stage);
        const now = team.reduce((a, id) => a + power(acc, id), 0);
        if (now >= before * (1 + gain) || round + 1 >= BALANCE.training.autoRetryRounds) break;
      }
    }
  }
  note(`end at ${stage}-${wave}`, team);
  return {
    starter: o.starter,
    stage,
    wave,
    seconds: t,
    stages,
    normalWaveSeconds: normalSeconds / Math.max(1, normalWaves),
    trainingShare: training1 / Math.max(1, t1),
    wipes,
    account: acc,
    summons: log.summons,
    lines,
    bossLines,
  };
}

function main() {
  const arg = (name: string, fallback?: string) => {
    const i = process.argv.indexOf(`--${name}`);
    return i >= 0 ? process.argv[i + 1] : fallback;
  };
  const hours = Number(arg('hours', '3'));
  const seed = Number(arg('seed', '1'));
  const quiet = process.argv.includes('--quiet');
  const starters = arg('starter') ? [arg('starter')!] : STARTERS;
  for (const starter of starters) {
    if (!CHAMPION_BY_ID[starter]) throw new Error(`Unknown champion: ${starter}`);
    const r = simulate({ starter, hours, seed, soloWaves: arg('solo') ? Number(arg('solo')) : undefined });
    console.log(`\nStarter ${starter}, ${hours} h, seed ${seed}`);
    if (!quiet) {
      console.log(r.lines.join('\n'));
      console.log(' boss fights');
      console.log(r.bossLines.join('\n'));
    }
    console.log(` stages (play time at x1): ${r.stages.map((s) => `${s.stage}: ${fmtT(s.seconds)}, ${(s.trainingShare * 100).toFixed(0)}% training, ${s.wipes} wipes`).join(' | ')}`);
    const owned = Object.keys(r.account.heroes);
    const by = (rarity: string) => owned.filter((id) => CHAMPION_BY_ID[id].rarity === rarity).length;
    const c = r.account.currencies;
    console.log(
      ` => ${starter}: stage ${r.stage} wave ${r.wave} after ${fmtT(r.seconds)} | normal wave ${r.normalWaveSeconds.toFixed(1)} s at x1 | training ${(r.trainingShare * 100).toFixed(0)}% | wipes ${r.wipes} | player lv ${r.account.player.level} | summons ${r.summons} | roster C${by('common')} R${by('rare')} E${by('epic')} L${by('legendary')} | gold ${c.gold} starstones ${c.starstones} soulfire ${c.soulfire}`,
    );
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
