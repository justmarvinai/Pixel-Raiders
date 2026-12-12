/**
 * Headless balance simulator. Plays a brand-new account with the real rules:
 * starter champion, shards from waves and levels, summoning, levelling,
 * ascension, awakening, skill upgrades, gear, training after a wipe.
 *
 *   npm run sim                         # all four starters, 3 hours
 *   npm run sim -- --starter seraphine --hours 8 --seed 7
 *   npm run sim -- --quiet              # summary lines only
 *   npm run sim -- --gear auto          # gear: none, auto (equip only) or full (default)
 *   npm run sim -- --table --hours 14   # the pacing table of docs/BALANCE.md (--seeds 4)
 *
 * The "player" is a simple policy: fight the first waves alone (the tutorial),
 * then summon everything at once, field the five champions with the highest
 * potential (with an eye on the stage's affinity) and buy every upgrade as
 * soon as it is affordable. Gear: auto-equip the squad, salvage the weakest
 * of the bag, and spend what the champions leave on the gear they wear.
 * Play time is estimated from the number of actions (see SECONDS_*).
 */
import { pathToFileURL } from 'node:url';
import { BALANCE } from '../src/data/balance';
import { CHAMPION_BY_ID } from '../src/data/champions';
import { CURRENCIES, type CurrencyId } from '../src/data/currencies';
import { featureOpen } from '../src/data/features';
import { GEAR } from '../src/data/gear';
import { stageAt } from '../src/data/stages';
import { STARTERS, STARTER_GIFT } from '../src/data/starter';
import { SHARD_ORDER, SHARDS } from '../src/data/summon';
import {
  addCurrencies,
  ascend,
  ascendCheck,
  autoEquip,
  awaken,
  awakenGear,
  dropGear,
  enhanceGear,
  freshHero,
  gearOf,
  grantRewards,
  heroPower,
  salvageGear,
  summonOnce,
  unequip,
  upgradeGear,
  upgradeGearCheck,
  upgradeSkill,
  type Account,
} from '../src/engine/account';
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
/** Unworn items the simulated player keeps; the weakest of the rest are salvaged. */
const SIM_BAG = 40;
/** Waves between gear sessions when nothing new dropped (spending saved-up gold). */
const GEAR_EVERY = 10;
const RARITY_RANK = { common: 0, rare: 1, epic: 2, legendary: 3 } as const;

export interface SimOptions {
  starter: string;
  hours: number;
  seed: number;
  /** Waves the starter fights alone before the tutorial has led the player to the first summons. */
  soloWaves?: number;
  /** Stop as soon as this stage's boss is beaten. */
  untilStage?: number;
  /**
   * How the player treats gear: `full` equips and spends on it (the default),
   * `auto` only presses Auto-equip, `none` never touches it.
   */
  gear?: GearHabit;
}

export type GearHabit = 'none' | 'auto' | 'full';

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
  /** Boss fights won: seconds at x1. */
  bosses: { stage: number; kind: 'midboss' | 'boss'; seconds: number }[];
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

const power = (acc: Account, id: string) => heroPower(acc, id);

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
    return championPower(def, { ...h, level: Math.max(h.level, Math.min(top, levelCap(h.stars))) }, gearOf(acc, id)) * edge;
  };
  return Object.keys(acc.heroes)
    .sort((a, b) => potential(b) - potential(a))
    .slice(0, BALANCE.team.max);
}

/**
 * Gear habits: take the gear off the bench, dress the squad (earlier slots choose
 * first), salvage the weakest of the bag, then spend on the worn gear what the
 * champions leave: Aether first, then enhancing with Star Ore, then upgrading the
 * lowest items while keeping gold for the next ascension.
 */
function manageGear(acc: Account, team: string[], rng: Rng, habit: GearHabit) {
  for (const g of acc.gear) if (g.owner && !team.includes(g.owner)) unequip(acc, g.id);
  for (const id of team) autoEquip(acc, id);
  const bag = acc.gear.filter((g) => !g.owner);
  if (bag.length > SIM_BAG) {
    bag.sort((a, b) => a.stars - b.stars || RARITY_RANK[a.rarity] - RARITY_RANK[b.rarity] || a.level - b.level);
    salvageGear(
      acc,
      bag.slice(0, bag.length - SIM_BAG).map((g) => g.id),
      rng,
    );
  }
  if (habit !== 'full') return;
  const worn = () => acc.gear.filter((g) => g.owner && team.includes(g.owner));
  for (const g of worn()) while (awakenGear(acc, g.id));
  for (const g of worn().sort((a, b) => a.stars - b.stars)) enhanceGear(acc, g.id);
  const reserve = Math.max(0, ...team.map((id) => ascendCheck(acc, id).cost.gold ?? 0));
  for (let guard = 0; guard < 400; guard++) {
    const next = worn()
      .filter((g) => g.level < GEAR.maxLevel)
      .sort((a, b) => a.level - b.level || b.stars - a.stars)[0];
    if (!next) break;
    const c = upgradeGearCheck(acc, next.id);
    if (!c.ok || acc.currencies.gold - (c.cost.gold ?? 0) < reserve) break;
    upgradeGear(acc, next.id, rng);
  }
}

/** Spend everything sensible. Returns the squad to field. */
function manage(acc: Account, rng: Rng, log: { summons: number; gearSeen: number; gearTick: number }, stage: number, habit: GearHabit): string[] {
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
  if (habit !== 'none' && (acc.gearSeq !== log.gearSeen || ++log.gearTick >= GEAR_EVERY)) {
    manageGear(acc, team, rng, habit);
    log.gearSeen = acc.gearSeq;
    log.gearTick = 0;
  }
  return team;
}

function fight(acc: Account, team: string[], stage: number, wave: number, training: boolean, attempt: number) {
  const plan = training ? buildTraining(stage, wave, attempt) : buildWave(stage, wave);
  const b = new Battle({ heroes: team.map((id, i) => heroSpec(id, acc.heroes[id], i, undefined, gearOf(acc, id))), enemies: plan.enemies, seed: plan.seed + attempt });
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
  const log = { summons: 0, gearSeen: 0, gearTick: 0 };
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
  const bosses: SimReport['bosses'] = [];
  const desc = (team: string[]) => team.map((id) => `${id.slice(0, 4)}${acc.heroes[id].stars}*${acc.heroes[id].level}`).join(' ');
  const note = (what: string, team: string[]) =>
    lines.push(`  ${fmtT(t).padStart(9)}  ${what.padEnd(16)} lv${String(acc.player.level).padStart(3)}  owned ${String(Object.keys(acc.heroes).length).padStart(2)}  ${desc(team)}  wipes ${wipes}`);

  let team = [o.starter];
  note('start', team);
  while (t < limit && !(o.untilStage && stage > o.untilStage)) {
    if (stage > 1 || wave > soloWaves) team = manage(acc, rng, log, stage, o.gear ?? 'full');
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
      if (kind === 'boss' || kind === 'midboss') {
        bossLines.push(`  ${stage}-${wave}: ${fmtT(r.actions * SECONDS_PER_ACTION)} at x1 with ${desc(team)}`);
        bosses.push({ stage, kind, seconds: r.actions * SECONDS_PER_ACTION });
      }
      grantRewards(acc, waveRewards(stage, wave), team);
      if (kind !== 'training' && featureOpen('inventory', acc.player.level)) dropGear(acc, stage, kind, 0, rng);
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
        team = manage(acc, rng, log, stage, o.gear ?? 'full');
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
    bosses,
  };
}

/** Sorted copy; `at` 0.5 = median, 0.75 = the value three quarters of the runs stay under. */
export const quantile = (values: number[], at: number) => {
  const v = [...values].sort((a, b) => a - b);
  return v[Math.min(v.length - 1, Math.floor(v.length * at))];
};

/** The pacing table of docs/BALANCE.md: every starter with `seeds` seeds, play time at x1. */
function pacingTable(hours: number, seeds: number, gear: GearHabit) {
  const runs = STARTERS.flatMap((starter) => Array.from({ length: seeds }, (_, i) => simulate({ starter, hours, seed: i + 1, gear })));
  const minutes = (stage: number) => runs.map((r) => (r.stages.find((s) => s.stage === stage)?.seconds ?? Infinity) / 60);
  const h = (m: number) => (Number.isFinite(m) ? `${(m / 60).toFixed(1)} h` : 'not reached');
  console.log(`Measured with the simulator: ${runs.length} fresh accounts (${STARTERS.length} starters × ${seeds} seeds, gear ${gear}),`);
  console.log('play time at ×1. "Typical" is the median account, "slow" the one three quarters');
  console.log('are faster than.\n');
  console.log('| Stage | Typical | Slow | Total so far (typical / slow) |');
  console.log('|---|---|---|---|');
  let typical = 0;
  let slow = 0;
  for (let stage = 1; ; stage++) {
    const m = minutes(stage);
    const mid = quantile(m, 0.5);
    if (!Number.isFinite(mid)) break;
    typical += mid;
    slow += quantile(m, 0.75);
    const slowText = Number.isFinite(quantile(m, 0.75)) ? `${Math.round(quantile(m, 0.75))} min` : 'not reached';
    console.log(`| ${stage} | ${Math.round(mid)} min | ${slowText} | ${h(typical)} / ${h(slow)} |`);
  }
  // The stages the curve fitter targets (TARGET_MINUTES in tools/tune.ts).
  const fitted = 10;
  const fights = (kind: 'midboss' | 'boss') => runs.flatMap((r) => r.bosses.filter((b) => b.kind === kind && b.stage <= fitted).map((b) => b.seconds / 60));
  const spread = (v: number[]) => `about ${quantile(v, 0.5).toFixed(1)} min (${quantile(v, 0.1).toFixed(1)}–${quantile(v, 0.9).toFixed(1)})`;
  const wave = runs.reduce((a, r) => a + r.normalWaveSeconds, 0) / runs.length;
  console.log(`\n- Normal wave: about ${Math.round(wave)} s. Wave-50 boss: ${spread(fights('midboss'))}. Stage boss: ${spread(fights('boss'))} (stages 1–${fitted}, median and 10–90%).`);
  const wipesLine = (label: string, wipes: number[], training: number[]) =>
    console.log(`- ${label}: wipes per account ${quantile(wipes, 0.5)} typical, ${quantile(wipes, 0.75)} slow; time spent training ${Math.round(quantile(training, 0.5))}% typical.`);
  const early = runs.map((r) => r.stages.filter((s) => s.stage <= fitted));
  wipesLine(
    `Stages 1–${fitted}`,
    early.map((st) => st.reduce((a, s) => a + s.wipes, 0)),
    early.map((st) => (100 * st.reduce((a, s) => a + s.trainingShare * s.seconds, 0)) / Math.max(1, st.reduce((a, s) => a + s.seconds, 0))),
  );
  wipesLine(`Whole run (${hours} h)`, runs.map((r) => r.wipes), runs.map((r) => r.trainingShare * 100));
}

function main() {
  const arg = (name: string, fallback?: string) => {
    const i = process.argv.indexOf(`--${name}`);
    return i >= 0 ? process.argv[i + 1] : fallback;
  };
  const hours = Number(arg('hours', '3'));
  const seed = Number(arg('seed', '1'));
  const quiet = process.argv.includes('--quiet');
  const gear = arg('gear', 'full') as GearHabit;
  if (!['none', 'auto', 'full'].includes(gear)) throw new Error(`--gear takes none, auto or full, not ${gear}`);
  if (process.argv.includes('--table')) return pacingTable(hours, Number(arg('seeds', '4')), gear);
  const starters = arg('starter') ? [arg('starter')!] : STARTERS;
  for (const starter of starters) {
    if (!CHAMPION_BY_ID[starter]) throw new Error(`Unknown champion: ${starter}`);
    const r = simulate({ starter, hours, seed, soloWaves: arg('solo') ? Number(arg('solo')) : undefined, gear });
    console.log(`\nStarter ${starter}, ${hours} h, seed ${seed}, gear ${gear}`);
    if (!quiet) {
      console.log(r.lines.join('\n'));
      console.log(' boss fights');
      console.log(r.bossLines.join('\n'));
    }
    console.log(` stages (play time at x1): ${r.stages.map((s) => `${s.stage}: ${fmtT(s.seconds)}, ${(s.trainingShare * 100).toFixed(0)}% training, ${s.wipes} wipes`).join(' | ')}`);
    const owned = Object.keys(r.account.heroes);
    const by = (rarity: string) => owned.filter((id) => CHAMPION_BY_ID[id].rarity === rarity).length;
    const c = r.account.currencies;
    const worn = r.account.gear.filter((g) => g.owner);
    const avg = (f: (g: (typeof worn)[number]) => number) => (worn.length ? worn.reduce((a, g) => a + f(g), 0) / worn.length : 0).toFixed(1);
    console.log(
      ` => ${starter}: stage ${r.stage} wave ${r.wave} after ${fmtT(r.seconds)} | normal wave ${r.normalWaveSeconds.toFixed(1)} s at x1 | training ${(r.trainingShare * 100).toFixed(0)}% | wipes ${r.wipes} | player lv ${r.account.player.level} | summons ${r.summons} | roster C${by('common')} R${by('rare')} E${by('epic')} L${by('legendary')} | gold ${c.gold} starstones ${c.starstones} soulfire ${c.soulfire}`,
    );
    console.log(`    gear: ${worn.length} worn, ${avg((g) => g.stars)} stars +${avg((g) => g.level)} on average, ${r.account.gear.length - worn.length} in the bag | star ore ${c.star_ore} aether ${c.aether}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
