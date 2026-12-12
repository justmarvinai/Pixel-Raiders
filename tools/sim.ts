/**
 * Headless balance simulator. Plays a brand-new account with the real rules:
 * starter champion, shards from waves and levels, summoning, levelling,
 * ascension, awakening, skill upgrades, training after a wipe.
 *
 *   npm run sim                         # all four starters, 3 hours
 *   npm run sim -- --starter halvard --hours 8 --seed 7
 *   npm run sim -- --quiet              # summary lines only
 *
 * The "player" is a simple policy: summon everything at once, field the five
 * strongest champions, buy every upgrade as soon as it is affordable.
 * Wall-clock time is estimated from the number of actions (see SECONDS_*).
 */
import { BALANCE } from '../src/data/balance';
import { CHAMPION_BY_ID } from '../src/data/champions';
import { CURRENCIES, type CurrencyId } from '../src/data/currencies';
import { STARTERS, STARTER_GIFT } from '../src/data/starter';
import { SHARD_ORDER, SHARDS } from '../src/data/summon';
import { addCurrencies, ascend, awaken, freshHero, grantRewards, summonOnce, upgradeSkill, type Account } from '../src/engine/account';
import { Battle } from '../src/engine/battle';
import { advance, trainingRewards, waveRewards } from '../src/engine/progression';
import { Rng } from '../src/engine/rng';
import { championPower } from '../src/engine/stats';
import { buildTraining, buildWave, heroSpec, waveKind } from '../src/engine/waves';

const arg = (name: string, fallback?: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const has = (name: string) => process.argv.includes(`--${name}`);

/** Rough seconds per action at x1 and per wave change. Matches the presentation pacing. */
const SECONDS_PER_ACTION = 0.62;
const SECONDS_BETWEEN_WAVES = 1.6;

const hours = Number(arg('hours', '3'));
const seed = Number(arg('seed', '1'));
const quiet = has('quiet');
const starters = arg('starter') ? [arg('starter')!] : STARTERS;

function newAccount(starter: string): Account {
  const acc: Account = {
    player: { level: 1, xp: 0 },
    currencies: Object.fromEntries(Object.keys(CURRENCIES).map((id) => [id, 0])) as Record<CurrencyId, number>,
    heroes: { [starter]: freshHero(starter) },
    pity: { stone: 0, arcane: 0, astral: 0, mythic: 0 },
  };
  addCurrencies(acc, STARTER_GIFT);
  return acc;
}

const power = (acc: Account, id: string) => championPower(CHAMPION_BY_ID[id], acc.heroes[id]);
const bestTeam = (acc: Account) =>
  Object.keys(acc.heroes)
    .sort((a, b) => power(acc, b) - power(acc, a))
    .slice(0, BALANCE.team.max);

/** Spend everything sensible. Returns the squad to field. */
function manage(acc: Account, rng: Rng, log: Record<string, number>): string[] {
  for (const shard of SHARD_ORDER) {
    while (acc.currencies[SHARDS[shard].currency] > 0) {
      const r = summonOnce(acc, shard, rng);
      if (!r) break;
      log.summons++;
      if (r.isNew) log[`new_${r.rarity}`] = (log[`new_${r.rarity}`] ?? 0) + 1;
    }
  }
  let team = bestTeam(acc);
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    for (const id of team) {
      if (ascend(acc, id)) {
        log.ascensions++;
        changed = true;
      }
      if (awaken(acc, id)) changed = true;
      if (upgradeSkill(acc, id, 1) || upgradeSkill(acc, id, 0)) changed = true;
    }
    if (!changed) break;
    team = bestTeam(acc);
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
  return { win: b.outcome === 'win', actions };
}

const speedAt = (bestStage: number) => Math.max(...BALANCE.speeds.filter((s) => bestStage >= s.stage).map((s) => s.speed));
const fmtT = (s: number) => (s >= 3600 ? `${(s / 3600).toFixed(2)} h` : `${(s / 60).toFixed(1)} min`);

function play(starter: string) {
  const acc = newAccount(starter);
  const rng = new Rng(seed * 7919 + starter.length);
  const log: Record<string, number> = { summons: 0, ascensions: 0 };
  let stage = 1;
  let wave = 1;
  let t = 0;
  let trainingTime = 0;
  let wipes = 0;
  let attempt = 0;
  let normalSeconds = 0;
  let normalWaves = 0;
  const lines: string[] = [];
  const bossLines: string[] = [];
  const desc = (team: string[]) => team.map((id) => `${id.slice(0, 4)}${acc.heroes[id].stars}*${acc.heroes[id].level}`).join(' ');
  const mark = (what: string, team: string[]) =>
    lines.push(`  ${fmtT(t).padStart(9)}  ${what.padEnd(22)} lv${String(acc.player.level).padStart(3)}  heroes ${String(Object.keys(acc.heroes).length).padStart(2)}  ${desc(team)}  wipes ${wipes}`);

  let team = manage(acc, rng, log);
  mark('start', team);
  while (t < hours * 3600) {
    team = manage(acc, rng, log);
    const speed = speedAt(stage);
    const r = fight(acc, team, stage, wave, false, attempt);
    const dt = (r.actions * SECONDS_PER_ACTION + SECONDS_BETWEEN_WAVES) / speed;
    t += dt;
    const kind = waveKind(wave);
    if (r.win) {
      if (kind === 'normal') {
        normalSeconds += dt * speed;
        normalWaves++;
      }
      if (kind === 'boss' || kind === 'midboss') bossLines.push(`  stage ${stage} wave ${wave}: ${fmtT(r.actions * SECONDS_PER_ACTION)} at x1 (${r.actions} actions) with ${desc(team)}`);
      grantRewards(acc, waveRewards(stage, wave), team);
      if (kind === 'boss' || kind === 'midboss' || wave === 10 || wave === 25 || wave === 75) mark(`cleared ${stage}-${wave}`, team);
      ({ stage, wave } = advance(stage, wave));
    } else {
      wipes++;
      attempt++;
      const before = team.reduce((a, id) => a + power(acc, id), 0);
      // Training until auto-retry fires.
      for (let round = 0; t < hours * 3600; round++) {
        const tr = fight(acc, team, stage, wave, true, round);
        const d = (tr.actions * SECONDS_PER_ACTION + SECONDS_BETWEEN_WAVES) / speed;
        t += d;
        trainingTime += d;
        grantRewards(acc, trainingRewards(stage, wave), team);
        team = manage(acc, rng, log);
        const now = team.reduce((a, id) => a + power(acc, id), 0);
        if (now >= before * (1 + BALANCE.training.autoRetryPowerGain) || round + 1 >= BALANCE.training.autoRetryRounds) break;
      }
    }
  }
  mark(`end at ${stage}-${wave}`, team);
  if (!quiet) {
    console.log(lines.join('\n'));
    console.log(bossLines.join('\n'));
  }
  const owned = Object.keys(acc.heroes);
  const by = (r: string) => owned.filter((id) => CHAMPION_BY_ID[id].rarity === r).length;
  console.log(
    `  => ${starter}: stage ${stage} wave ${wave} after ${hours} h | normal wave ${(normalSeconds / Math.max(1, normalWaves)).toFixed(1)} s at x1 | training ${((trainingTime / t) * 100).toFixed(0)}% | wipes ${wipes} | player lv ${acc.player.level} | summons ${log.summons} | roster C${by('common')} R${by('rare')} E${by('epic')} L${by('legendary')} | gold ${acc.currencies.gold} starstones ${acc.currencies.starstones} soulfire ${acc.currencies.soulfire}`,
  );
}

for (const s of starters) {
  if (!CHAMPION_BY_ID[s]) throw new Error(`Unknown champion: ${s}`);
  console.log(`\nStarter ${s}, ${hours} h, seed ${seed}`);
  play(s);
}
