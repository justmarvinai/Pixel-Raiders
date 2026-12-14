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
 *   npm run sim -- --day-hours 2        # hours played per calendar day (quests, events, Merchant)
 *   npm run sim -- --no-rewards         # no quests, challenges, Path, events or Merchant (--no-kill-gold: wave gold only)
 *   npm run sim -- --no-tree            # never spend Skill Points
 *
 * The "player" is a simple policy: fight the first waves alone (the tutorial),
 * then summon everything at once, field the five champions with the highest
 * potential (with an eye on the stage's affinity) and buy every upgrade as
 * soon as it is affordable. Gear: auto-equip the squad, salvage the weakest
 * of the bag, and spend what the champions leave on the gear they wear.
 * Rewards: claim every quest, chest, challenge tier, Path step and event tier
 * as soon as it is ready; at the Merchant buy the camp upgrades, then shards,
 * tomes and materials (see `shop`). Skill Points go to a fixed plan of
 * notables and keystones, then into the minors (see `spendPoints`). The
 * calendar assumes `--day-hours` of play a day.
 * Play time is estimated from the number of actions (see SECONDS_*).
 */
import { pathToFileURL } from 'node:url';
import { BALANCE } from '../src/data/balance';
import { CHAMPION_BY_ID } from '../src/data/champions';
import { featureOpen } from '../src/data/features';
import { GEAR } from '../src/data/gear';
import { stageAt } from '../src/data/stages';
import type { CurrencyId, Drops } from '../src/data/currencies';
import type { RuleMods } from '../src/data/rules';
import { TREE, TREE_NODES, type BranchId } from '../src/data/skilltree';
import { STARTERS, STARTER_GIFT } from '../src/data/starter';
import { EVENT_SHARDS, SHARD_ORDER, SHARDS } from '../src/data/summon';
import {
  addCurrencies,
  ascend,
  ascendCheck,
  autoEquip,
  awaken,
  awakenGear,
  dropGear,
  enhanceGear,
  freshAccount,
  freshHero,
  gearOf,
  grantRewards,
  heroPower,
  salvageGear,
  summonOnce,
  tally,
  unequip,
  upgradeGear,
  upgradeGearCheck,
  upgradeSkill,
  type Account,
} from '../src/engine/account';
import { artifactOf } from '../src/engine/artifacts';
import { Battle } from '../src/engine/battle';
import { DAY, clockAt, type Clock } from '../src/engine/calendar';
import { buyCamp, buyCheck, buyOffer, campCheck, rollShop, shelf, shelfKey } from '../src/engine/merchant';
import { advance, applyRules, killGold, retryPowerGain, trainingRewards, waveRewards } from '../src/engine/progression';
import { CHALLENGE_TIERS, challengeReady, claimChallenge, claimEvent, claimPath, claimPeriod, rollPeriods, ruleMods, squadPower } from '../src/engine/quests';
import { Rng, hashSeed } from '../src/engine/rng';
import { isReachable, learn, pathTo, pointsSpent, ranksOf, treeTotals } from '../src/engine/skilltree';
import { championPower, growthLevel, levelForGrowth } from '../src/engine/stats';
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
const RARITY_RANK = { common: 0, rare: 1, epic: 2, legendary: 3, mythical: 4 } as const;
/** What the simulated player buys from the Merchant, most wanted first (anything else stays on the shelf). */
const SHOP_WANT: CurrencyId[] = ['shard_mythic', 'shard_astral', 'shard_arcane', 'tome_legendary', 'tome_epic', 'aether', 'shard_stone', 'tome_rare', 'star_ore', 'soulfire'];
/** Gold offers are bought only with this many times their price in the purse, and never with the gold a ready ascension needs. */
const SHOP_GOLD_SLACK = 3;
/** The simulated calendar starts on a Monday evening: 5 January 2026, 18:00 UTC. */
const SIM_START = Date.UTC(2026, 0, 5, 18);
/** Seconds of wall clock between two squad power samples in the report. */
const POWER_EVERY = 900;

export interface SimOptions {
  starter: string;
  hours: number;
  seed: number;
  /** Waves the starter fights alone before the tutorial has led the player to the first summons. */
  soloWaves?: number;
  /** Stop as soon as this stage's boss is beaten. */
  untilStage?: number;
  /** Stop as soon as the Commander reaches this level (raid tuning). */
  untilLevel?: number;
  /**
   * How the player treats gear: `full` equips and spends on it (the default),
   * `auto` only presses Auto-equip, `none` never touches it.
   */
  gear?: GearHabit;
  /** Hours played per calendar day, in one sitting (daily quests, events and the Merchant follow the calendar). Default 3. */
  dayHours?: number;
  /** Pay the gold enemies drop as they fall, as the game does. Default true (false: wave gold only, the model before M4). */
  killGold?: boolean;
  /** Claim quests, challenges, the Path and events, and shop at the Merchant. Default true (false: the game before M4). */
  rewards?: boolean;
  /** Spend Skill Points in the Skill Tree (see TREE_PLAN). Default true (false: the game before M5). */
  tree?: boolean;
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
  /** When each Path of the Raider step was claimed (wall clock). */
  path: { id: string; seconds: number; joined?: string }[];
  /** Gems earned by source, gems spent at the Merchant, what was bought and the camp upgrades. */
  gems: Record<string, number>;
  gemsSpent: number;
  bought: Partial<Record<CurrencyId, number>>;
  camp: number;
  /** Squad power every 15 minutes of wall clock. */
  power: { seconds: number; power: number }[];
}

function newAccount(starter: string): Account {
  const acc = freshAccount();
  acc.heroes[starter] = freshHero(starter);
  acc.team = [starter];
  addCurrencies(acc, STARTER_GIFT);
  return acc;
}

const power = (acc: Account, id: string) => heroPower(acc, id);

/**
 * Field the five with the highest potential: power where the squad leader
 * stands on the level curves, within each one's star cap, leaning towards
 * champions whose affinity beats the stage and away from those it beats.
 */
function bestTeam(acc: Account, stage: number): string[] {
  const top = Math.max(...Object.entries(acc.heroes).map(([id, h]) => growthLevel(CHAMPION_BY_ID[id], h)));
  const foe = stageAt(stage).def.affinity;
  const beats = BALANCE.affinity.beats;
  const potential = (id: string) => {
    const h = acc.heroes[id];
    const def = CHAMPION_BY_ID[id];
    const edge = beats[def.affinity] === foe ? AFFINITY_LEAN : beats[foe] === def.affinity ? 1 / AFFINITY_LEAN : 1;
    const level = Math.max(h.level, Math.floor(levelForGrowth(def, h.stars, top)));
    return championPower(def, { ...h, level }, gearOf(acc, id), treeTotals(acc.tree), artifactOf(acc, id)) * edge;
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
function manageGear(acc: Account, team: string[], rng: Rng, habit: GearHabit, mods: RuleMods) {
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
    const c = upgradeGearCheck(acc, next.id, mods);
    if (!c.ok || acc.currencies.gold - (c.cost.gold ?? 0) < reserve) break;
    upgradeGear(acc, next.id, rng, mods);
  }
}

/** Spend everything sensible. Returns the squad to field. */
function manage(acc: Account, rng: Rng, log: { summons: number; gearSeen: number; gearTick: number }, stage: number, habit: GearHabit, mods: RuleMods): string[] {
  for (const shard of [...EVENT_SHARDS, ...SHARD_ORDER]) {
    while (acc.currencies[SHARDS[shard].currency] > 0) {
      if (!summonOnce(acc, shard, rng, mods)) break;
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
    manageGear(acc, team, rng, habit, mods);
    log.gearSeen = acc.gearSeq;
    log.gearTick = 0;
  }
  return team;
}

/**
 * Skill Tree habits: head for the nodes of TREE_PLAN in order, learning one rank
 * of each node on the shortest way there (saving up until the whole way is
 * affordable), then fill the learned minors, those of TREE_FILL first. With the
 * plan done and the minors full, grow outwards a whole star at a time: the
 * TREE_FILL branches first, the one with the fewest ranks first, never the
 * stars of TREE_SKIP.
 */
const TREE_PLAN = [
  'might.warriors_heart',
  'aegis.thick_skin',
  'tempo.fleet_foot',
  'vigil.iron_discipline',
  'fortune.trophy_hunter',
  'fortune.boss_hunter',
  'might.overwhelm',
  'aegis.lifeblood',
  'might.deadly_precision',
  'aegis.stone_wall',
  'might.titan_hunter',
];
const TREE_FILL: BranchId[] = ['might', 'aegis', 'tempo'];
/** Keystones whose price a squad that only fights would not pay. */
const TREE_SKIP = new Set(['aegis.iron_will', 'fortune.midas_touch']);

function spendPoints(acc: Account) {
  if (!featureOpen('skilltree', acc.player.level)) return;
  for (const target of TREE_PLAN) {
    const way = pathTo(acc.tree, target);
    if (way.length * TREE.pointsPerRank > acc.currencies.skill_point) return;
    for (const id of way) learn(acc, id);
  }
  const fill = TREE_NODES.filter((n) => n.kind === 'minor' && ranksOf(acc.tree, n.id) > 0).sort(
    (a, b) => Number(!TREE_FILL.includes(a.branch!)) - Number(!TREE_FILL.includes(b.branch!)) || ranksOf(acc.tree, a.id) - ranksOf(acc.tree, b.id),
  );
  for (const n of fill) learn(acc, n.id, n.ranks);
  while (acc.currencies.skill_point >= TREE.pointsPerRank) {
    const ranks: Partial<Record<BranchId, number>> = {};
    for (const n of TREE_NODES) if (n.branch) ranks[n.branch] = (ranks[n.branch] ?? 0) + ranksOf(acc.tree, n.id);
    const order = (b: BranchId) => (TREE_FILL.includes(b) ? 0 : 1e6) + (ranks[b] ?? 0);
    const open = TREE_NODES.filter((n) => n.branch && !TREE_SKIP.has(n.id) && ranksOf(acc.tree, n.id) < n.ranks && isReachable(acc.tree, n.id));
    if (open.length === 0) return;
    const next = open.reduce((best, n) => (order(n.branch!) < order(best.branch!) ? n : best));
    if (learn(acc, next.id, next.ranks) === 0) return;
  }
}

function fight(acc: Account, team: string[], stage: number, wave: number, training: boolean, attempt: number) {
  const plan = training ? buildTraining(stage, wave, attempt) : buildWave(stage, wave);
  const b = new Battle({ heroes: team.map((id, i) => heroSpec(id, acc.heroes[id], i, { gear: gearOf(acc, id), tree: treeTotals(acc.tree), artifact: artifactOf(acc, id) })), enemies: plan.enemies, seed: plan.seed + attempt });
  b.start();
  let actions = 0;
  while (b.outcome === 'ongoing') {
    b.nextTurn();
    actions++;
  }
  // Enemies that fell, and the gold they dropped (training dummies drop none).
  const down = b.units.filter((u) => u.side === 'enemy' && !u.alive);
  const fallen = down.filter((u) => u.rank !== 'dummy');
  const gold = fallen.reduce((n, u) => n + killGold(stage, wave, u.rank), 0);
  return { win: b.outcome === 'win', seconds: actions * SECONDS_PER_ACTION + SECONDS_BETWEEN_WAVES, actions, hpLeft: b.enemyHpLeft(), kills: fallen.length, dummies: down.length - fallen.length, gold };
}

/** The calendar at a moment of play: `dayHours` of play a day, starting on a Monday evening. */
export function playClock(t: number, dayHours: number): Clock {
  const sitting = dayHours * 3600;
  return clockAt(SIM_START + Math.floor(t / sitting) * DAY + (t % sitting) * 1000, 0);
}

interface Ledger {
  gems: Record<string, number>;
  gemsSpent: number;
  bought: Partial<Record<CurrencyId, number>>;
  camp: number;
  path: SimReport['path'];
}

/** A new day, week, event or shelf; then claim everything that is ready, as the player would. */
function collect(acc: Account, clock: Clock, t: number, ledger: Ledger) {
  const level = acc.player.level;
  const add = (source: string, drops: Drops | null) => {
    if (drops?.gems) ledger.gems[source] = (ledger.gems[source] ?? 0) + drops.gems;
  };
  add('quests', rollPeriods(acc, clock, featureOpen('events', level)).drops);
  rollShop(acc, clock);
  if (featureOpen('quests', level)) {
    add('quests', claimPeriod(acc, 'day'));
    add('quests', claimPeriod(acc, 'week'));
  }
  if (featureOpen('challenges', level)) for (const tier of CHALLENGE_TIERS) if (challengeReady(acc, tier)) add('challenges', claimChallenge(acc, tier.id));
  for (let p = claimPath(acc); p; p = claimPath(acc)) {
    add('path', p.reward);
    ledger.path.push({ id: p.step.id, seconds: t, ...(p.joined ? { joined: p.joined.id } : {}) });
  }
  if (featureOpen('events', level)) add('events', claimEvent(acc));
}

/**
 * The camp upgrades first, the cheaper of the two as soon as it is affordable
 * (away rewards are not simulated, but the gems they cost are). Then what the
 * player wants from the three shelves, most wanted first, while the purse allows
 * and leaves the gold for the ascensions that are ready.
 */
function shop(acc: Account, team: string[], clock: Clock, seed: number, ledger: Ledger) {
  if (!featureOpen('merchant', acc.player.level)) return;
  // Gold for the ascensions that are ready now (the squad's turn comes right after the shop).
  const reserve = team.reduce((a, id) => {
    const c = ascendCheck(acc, id);
    return a + (c.ok ? (c.cost.gold ?? 0) : 0);
  }, 0);
  for (;;) {
    const next = (['awayCap', 'awayRate'] as const).map((which) => ({ which, check: campCheck(acc, which) })).filter((c) => !c.check.max);
    const cheapest = next.sort((a, b) => (a.check.cost.gems ?? 0) - (b.check.cost.gems ?? 0))[0];
    if (!cheapest?.check.ok || !buyCamp(acc, cheapest.which)) break;
    ledger.gemsSpent += cheapest.check.cost.gems ?? 0;
    ledger.camp++;
  }
  for (const id of ['daily', 'hourly', 'wave'] as const) {
    const offers = shelf(id, shelfKey(id, clock, acc.stats.waves), seed)
      .filter((o) => SHOP_WANT.includes(o.item))
      .sort((a, b) => SHOP_WANT.indexOf(a.item) - SHOP_WANT.indexOf(b.item));
    for (const o of offers) {
      const check = buyCheck(acc, id, o);
      const gold = check.cost.gold ?? 0;
      if (!check.ok || (gold > 0 && (acc.currencies.gold < gold * SHOP_GOLD_SLACK || acc.currencies.gold - gold < reserve))) continue;
      if (!buyOffer(acc, id, o.id, clock, seed)) continue;
      ledger.gemsSpent += check.cost.gems ?? 0;
      ledger.bought[o.item] = (ledger.bought[o.item] ?? 0) + o.amount;
    }
  }
}

const speedAt = (bestStage: number) => Math.max(...BALANCE.speeds.filter((s) => bestStage > s.after).map((s) => s.speed));
export const fmtT = (s: number) => (s >= 3600 ? `${(s / 3600).toFixed(2)} h` : `${(s / 60).toFixed(1)} min`);

export function simulate(o: SimOptions): SimReport {
  const acc = newAccount(o.starter);
  const rng = new Rng(o.seed * 7919 + o.starter.length);
  const log = { summons: 0, gearSeen: 0, gearTick: 0 };
  const limit = o.hours * 3600;
  const dayHours = o.dayHours ?? 3;
  const shopSeed = hashSeed('shop', 'sim');
  const ledger: Ledger = { gems: {}, gemsSpent: 0, bought: {}, camp: 0, path: [] };
  const powerLog: SimReport['power'] = [];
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
  /** Wall-clock seconds pass: the play-time tally follows. */
  const pass = (seconds: number) => {
    t += seconds;
    tally(acc, 'playSeconds', Math.round(seconds));
  };
  /** Gold the fallen enemies dropped, and the kills, as the game pays them during the fight. */
  const kills = (r: { kills: number; gold: number }, mods: RuleMods) => {
    tally(acc, 'kills', r.kills);
    if (o.killGold ?? true) addCurrencies(acc, { gold: Math.round(r.gold * mods.gold) });
  };
  while (t < limit && !(o.untilStage && stage > o.untilStage) && !(o.untilLevel && acc.player.level >= o.untilLevel)) {
    const clock = playClock(t, dayHours);
    if (o.rewards ?? true) {
      collect(acc, clock, t, ledger);
      shop(acc, team, clock, shopSeed, ledger);
    }
    if (o.tree ?? true) spendPoints(acc);
    let mods = ruleMods(acc);
    if (stage > 1 || wave > soloWaves) team = manage(acc, rng, log, stage, o.gear ?? 'full', mods);
    acc.team = team;
    if (t >= powerLog.length * POWER_EVERY) powerLog.push({ seconds: t, power: squadPower(acc) });
    const speed = speedAt(stage);
    const r = fight(acc, team, stage, wave, false, attempt);
    pass(r.seconds / speed);
    t1 += r.seconds;
    kills(r, mods);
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
      grantRewards(acc, applyRules(waveRewards(stage, wave), mods, rng), team);
      if (kind !== 'training' && featureOpen('inventory', acc.player.level)) dropGear(acc, stage, kind, 0, rng, mods);
      tally(acc, 'waves');
      if (kind === 'elite') tally(acc, 'elites');
      if (kind === 'boss' || kind === 'midboss') tally(acc, 'bosses');
      acc.cleared = Math.max(acc.cleared, (stage - 1) * BALANCE.wave.perStage + wave);
      if (kind === 'boss' || kind === 'midboss' || (stage === 1 && (wave === 10 || wave === 25 || wave === 75))) note(`cleared ${stage}-${wave}`, team);
      if (kind === 'boss') {
        const seconds = t1 - mark1.t1;
        stages.push({ stage, seconds, trainingShare: (training1 - mark1.training1) / seconds, wipes: wipes - mark1.wipes });
        mark1 = { t1, training1, wipes };
      }
      ({ stage, wave } = advance(stage, wave));
    } else {
      wipes++;
      tally(acc, 'wipes');
      attempt++;
      const before = team.reduce((a, id) => a + power(acc, id), 0);
      const gain = retryPowerGain(r.hpLeft, mods);
      // Training until the auto-retry fires.
      for (let round = 0; t < limit; round++) {
        const tr = fight(acc, team, stage, wave, true, round);
        pass(tr.seconds / speed);
        t1 += tr.seconds;
        training1 += tr.seconds;
        grantRewards(acc, trainingRewards(stage, wave, mods), team);
        // Training counts for the daily and weekly quests, as in the game.
        tally(acc, 'dummies', tr.dummies);
        if (tr.win) tally(acc, 'trainingRounds');
        if (o.tree ?? true) {
          spendPoints(acc);
          mods = ruleMods(acc);
        }
        team = manage(acc, rng, log, stage, o.gear ?? 'full', mods);
        acc.team = team;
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
    path: ledger.path,
    gems: ledger.gems,
    gemsSpent: ledger.gemsSpent,
    bought: ledger.bought,
    camp: ledger.camp,
    power: powerLog,
  };
}

/** Sorted copy; `at` 0.5 = median, 0.75 = the value three quarters of the runs stay under. */
export const quantile = (values: number[], at: number) => {
  const v = [...values].sort((a, b) => a - b);
  return v[Math.min(v.length - 1, Math.floor(v.length * at))];
};

/** The pacing table of docs/BALANCE.md: every starter with `seeds` seeds, play time at x1. */
function pacingTable(hours: number, seeds: number, gear: GearHabit, habits: Pick<SimOptions, 'dayHours' | 'killGold' | 'rewards' | 'tree'> = {}) {
  const runs = STARTERS.flatMap((starter) => Array.from({ length: seeds }, (_, i) => simulate({ starter, hours, seed: i + 1, gear, ...habits })));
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
  const dayHours = Number(arg('day-hours', '3'));
  const killGold = !process.argv.includes('--no-kill-gold');
  const rewards = !process.argv.includes('--no-rewards');
  const tree = !process.argv.includes('--no-tree');
  if (process.argv.includes('--table')) return pacingTable(hours, Number(arg('seeds', '4')), gear, { dayHours, killGold, rewards, tree });
  const starters = arg('starter') ? [arg('starter')!] : STARTERS;
  for (const starter of starters) {
    if (!CHAMPION_BY_ID[starter]) throw new Error(`Unknown champion: ${starter}`);
    const r = simulate({ starter, hours, seed, soloWaves: arg('solo') ? Number(arg('solo')) : undefined, gear, dayHours, killGold, rewards, tree });
    console.log(`\nStarter ${starter}, ${hours} h, seed ${seed}, gear ${gear}, ${dayHours} h a day${killGold ? '' : ', no kill gold'}${rewards ? '' : ', no M4 rewards'}${tree ? '' : ', no Skill Tree'}`);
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
    const joined = r.path.filter((p) => p.joined).map((p) => `${p.joined} joined at ${fmtT(p.seconds)}`);
    console.log(`    path: ${r.path.length} steps claimed${joined.length ? `, ${joined.join(', ')}` : ''}${r.path.length ? `, last ${r.path[r.path.length - 1].id} at ${fmtT(r.path[r.path.length - 1].seconds)}` : ''}`);
    const earned = Object.entries(r.gems).map(([k, v]) => `${k} ${v}`).join(', ');
    const bought = Object.entries(r.bought).map(([k, v]) => `${k} ${v}`).join(', ');
    console.log(`    gems: earned ${earned || 'none'} | spent ${r.gemsSpent} at the Merchant (${r.camp} camp upgrades), ${c.gems} left | bought ${bought || 'nothing'}`);
    const specials = Object.keys(r.account.tree).filter((id) => TREE_NODES.find((n) => n.id === id)?.kind !== 'minor');
    console.log(`    skill tree: ${pointsSpent(r.account.tree)} points spent, ${c.skill_point} unspent | ${specials.map((id) => id.split('.')[1]).join(', ') || 'nothing special'}`);
    console.log(`    squad power: ${r.power.map((p) => `${fmtT(p.seconds)} ${Math.round(p.power)}`).join(' · ')}`);
    if (!quiet) for (const p of r.path) console.log(`      ${fmtT(p.seconds).padStart(9)}  ${p.id}${p.joined ? ` (${p.joined} joins)` : ''}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
