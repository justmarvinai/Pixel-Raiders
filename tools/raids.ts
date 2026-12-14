/**
 * Raid tuning. Plays fresh accounts with the career simulator (tools/sim.ts)
 * up to a few Commander levels, fields the strongest eight in the suggested
 * formation (each auto-equipped from the bag) and fights every open raid with
 * a few seeds. Prints the damage of one try against the chest thresholds, how
 * often the boss dies, how many of its turns the squad lasts (Fury every 20)
 * and how long a try takes to watch. Rosters differ a lot between careers
 * (which champions the shards called), so --careers plays several per starter
 * (simulator seeds 1, 2, ...) and sums up how many of them kill each boss.
 *
 *   npm run raids                                   # Commander levels 50, 100, 150, 200
 *   npm run raids -- --levels 50,100,300 --seeds 3 --starters 2
 *   npm run raids -- --levels 150,200 --careers 4 --starters 2
 */
import { RAIDS, RAID_ENRAGE_EVERY, type RaidDef } from '../src/data/raids';
import { STARTERS } from '../src/data/starter';
import { autoEquip, heroPower, type Account } from '../src/engine/account';
import { chestTier, raidHeroes, resolveRaid, suggestLineup } from '../src/engine/raids';
import { SECONDS_PER_ACTION, fmtT, simulate } from './sim';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};

/** A copy of the account with the raid formation geared up from the bag, strongest champion first. */
function raidReady(acc: Account) {
  const copy: Account = { ...acc, gear: acc.gear.map((g) => ({ ...g })), heroes: { ...acc.heroes } };
  const lineup = suggestLineup(copy);
  const squad = lineup.filter((id): id is string => !!id).sort((a, b) => heroPower(copy, b) - heroPower(copy, a));
  for (const id of squad) autoEquip(copy, id);
  return { acc: copy, lineup: suggestLineup(copy) };
}

const k = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : `${Math.round(n / 1e3)}k`);

function fight(raid: RaidDef, acc: Account, lineup: (string | null)[], seeds: number) {
  const heroes = raidHeroes(acc, lineup);
  // The boss's affinity changes daily: the seeds walk through its cycle.
  const cycle = raid.boss.affinities;
  return Array.from({ length: seeds }, (_, i) => resolveRaid(raid, heroes, 1000 + i, cycle[i % cycle.length]));
}

function main() {
  const levels = arg('levels', '50,100,150,200').split(',').map(Number);
  const seeds = Number(arg('seeds', '3'));
  const starters = STARTERS.slice(0, Number(arg('starters', '2')));
  const careers = Number(arg('careers', '1'));
  console.log(`Raids: ${starters.length} starters x ${careers} career(s) x ${seeds} seeds per Commander level. Chest thresholds:`);
  for (const r of RAIDS) console.log(`  ${r.short} (lv ${r.level}): ${r.thresholds.map(k).join(' / ')} / kill (${k(r.boss.stats.hp)} HP)`);
  for (const level of levels) {
    const rows: string[] = [];
    const sum = new Map<string, { damage: number; careers: number; killers: number }>();
    for (const starter of starters) for (let career = 1; career <= careers; career++) {
      const run = simulate({ starter, hours: 400, seed: career, untilLevel: level });
      const { acc, lineup } = raidReady(run.account);
      const power = lineup.reduce((s, id) => s + (id ? heroPower(acc, id) : 0), 0);
      const name = careers > 1 ? `${starter} #${career}` : starter;
      rows.push(`  ${name.padEnd(11)} lv ${run.account.player.level} after ${fmtT(run.seconds)} (stage ${run.stage}), squad of ${lineup.filter(Boolean).length}, power ${Math.round(power)}`);
      for (const raid of RAIDS) {
        if (level < raid.level) continue;
        const res = fight(raid, acc, lineup, seeds);
        const dmg = res.map((r) => r.damage);
        const tiers = res.map((r) => chestTier(raid, r.damage, r.killed));
        const kills = res.filter((r) => r.killed).length;
        const tot = sum.get(raid.short) ?? { damage: 0, careers: 0, killers: 0 };
        sum.set(raid.short, { damage: tot.damage + dmg.reduce((a, b) => a + b, 0) / dmg.length, careers: tot.careers + 1, killers: tot.killers + (kills > 0 ? 1 : 0) });
        const bossTurns = res.map((r) => r.bossTurns);
        const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
        const watch = avg(res.map((r) => r.turns)) * SECONDS_PER_ACTION;
        rows.push(
          `    ${raid.short.padEnd(11)} damage ${k(Math.min(...dmg))}..${k(Math.max(...dmg))} (avg ${k(avg(dmg))}) | chests ${tiers.join(' ')} | kills ${kills}/${res.length} | boss turns ${Math.min(...bossTurns)}..${Math.max(...bossTurns)} (Fury x${Math.floor(avg(bossTurns) / RAID_ENRAGE_EVERY)}) | ${fmtT(watch)} at x1`,
        );
      }
    }
    console.log(`\nCommander level ${level}`);
    console.log(rows.join('\n'));
    for (const [short, tot] of sum) console.log(`  ${short}: average ${k(tot.damage / tot.careers)}, killed in ${tot.killers} of ${tot.careers} careers`);
  }
}

main();
