# Pixel Raiders — Balancing Guide

Balance must stay cheap to change, because the roster will grow into the
hundreds. This is how the game is set up for that.

## 1. Where the numbers live

Everything tunable is in `src/data/`. Nothing in `src/engine`, `src/game`,
`src/render` or `src/ui` may contain a balance number.

| File | Contents |
|---|---|
| `balance.ts` | Global knobs: damage formula constants, affinity multipliers, resist curve, wave structure, boss enrage, training rates and retry rule, away tiers, speed unlocks, level caps, role templates, rarity/star/level/awakening multipliers |
| `scaling.ts` | Enemy base stats and the enemy curve per stage, the gentler first bosses (`EARLY_BOSS_HP`), wave sizes, gold and XP per wave, XP needed per level |
| `enemies.ts` | Enemy archetypes, elites and bosses: stat multipliers on the enemy base, kits |
| `stages.ts` | Themes: enemy pool, affinity, signature debuff, boss names |
| `champions/` | Per champion: rarity, affinity, role, stat bias, skills with multipliers, cooldowns, chances and upgrade steps |
| `statuses.ts` | Per status: stat modifiers, tick values, stacking rules |
| `summon.ts` | Shard rates, guarantees, Soulfire for duplicates |
| `economy.ts` | Ascension, awakening and skill-upgrade costs; drops of special waves; player-level gifts |
| `gear.ts` | Gear stat values by stars and level, main and substat pools, upgrade chances and prices, enhance, awaken, sell and salvage values, bag size, drop tables, the fourteen sets |
| `starter.ts` | Starter champions and the starter gift |
| `intro.ts` | Prologue fights (enemy packs and multipliers) |
| `quests.ts` | Daily and weekly quests and chests, challenge tiers, the Path of the Raider: goals and rewards |
| `events.ts` | The five events: rule changes (`EventMods`), points per action, reward tracks; the rotation |
| `merchant.ts` | Shelf offers, amounts, prices (Gems, or Gold counted in waves) and weights; camp upgrade prices |
| `skilltree.ts` | What every rank of the Skill Tree gives (per branch: trunk, ring, arms, notables, keystones, bridges), ranks of a minor, refund and reset prices, caps, the power weight of each battle bonus |
| `rules.ts` | The account rules events and the tree change (`RuleMods`) and their neutral values |

Rule of thumb: a balance change is a data-only diff.

## 2. Levers, from coarse to fine

1. **Pace of the whole game:** `STAGE_START_MULT` in `scaling.ts`, the enemy
   multiplier at the first wave of each stage (enemies grow linearly inside a
   stage, so entry N+1 is also the strength of stage N's boss). This decides
   how long a stage takes. `npm run tune` fits it for you.
2. **Feel of a normal wave:** `ENEMY_BASE` in `scaling.ts`. More HP and less
   ATK makes waves longer and calmer; less HP and more ATK makes them short
   and sharp. `waveSize` sets how many enemies a wave fields.
3. **Feel of a boss:** the boss and warlord `stat` multipliers in
   `enemies.ts` (HP sets the length of the fight, ATK how dangerous it is),
   and the enrage in `BALANCE.combat` (`enrageAfterTurns`, `enragePerTurn`),
   which decides when a fight that is going nowhere ends. One turn is about
   0.6 s at ×1. `EARLY_BOSS_HP` in `scaling.ts` gives the bosses of the first
   stages a share of their HP (60%, 80%, 90% for Stages 1–3), so the first
   boss fights are short lessons rather than walls.
4. **How fast champions grow:** `heroXpPerWave` and `heroXpToNext` in
   `scaling.ts`. Level caps by stars (`LEVEL_CAP`) and Starstone income
   (`WAVE_DROPS`, `ASCEND`) decide where growth stops until the next boss.
   Ascending starts a champion again at level 1. `heroXpToNext` is the curve
   of a champion's first star; on an ascended star the levels 1 to cap stand
   for the curve between the old cap and the new one (`growthLevel` in
   `src/engine/stats.ts`) and each costs that share of the XP (`heroXpNeed`),
   so a star costs the same XP and gives the same strength as before the
   reset. Level 1 of a new star is the old cap plus the star's stat bonus.
   Awakening is capped at one blue star per gold star (`awakenCap` in
   `src/engine/account.ts`).
5. **How long a wall lasts:** `BALANCE.training` — `xpRate` and `goldRate`
   (what a training round pays compared with the last cleared wave),
   `retryGain` (how much stronger the squad must be before it retries by
   itself: `min` after a close loss, `max` after a hopeless one) and
   `autoRetryRounds` (retry regardless after this many rounds).
6. **Value of each upgrade system:** star multipliers, awakening percentage,
   skill upgrade steps, gear (below), the Skill Tree (11).
7. **Gear:** how much an item gives is `GEAR_STATS` (values at 6★ +20) times
   `GEAR.starScale` (share by stars) and the level ramp (`levelBase`: a +0
   item gives a quarter of its +20 main stat). Flat HP/ATK/DEF follow a curve
   that grows about as fast as champions do; percentages grow gently. How
   much gear arrives is `GEAR_DROPS` (chance and count per wave kind, rarity
   weights, stars per stage); how fast it improves is the gold, Star Ore and
   Aether prices in `GEAR`. Set bonuses are in `GEAR_SETS`.
8. **Champion power:** role template × rarity multiplier. Only deviate per
   champion (`statBias`) with a comment explaining why.
9. **Skill power:** multipliers, cooldowns, chances. Prefer changing these
   over adding special cases.
10. **Rewards for goals** (Milestone 4): what quests, challenges, the Path and
    event tracks pay, and what the Merchant sells for how much. Shards here
    move the pace far more than Gems or materials: every extra early summon
    is a chance at an Epic, and Epics carry the first stages. Gems only move
    the pace through the Merchant, and the camp upgrades soak up the first
    12,000. Measure a change with `npm run sim -- --no-rewards` against the
    default (below).
11. **The Skill Tree** (Milestone 5): Skill Points come one per Commander
    level (`PLAYER_LEVEL_GIFTS`) and 80 from challenge tiers, so the tree
    grows with play time, not with luck. What a rank gives is in the branch
    records of `skilltree.ts`; a full branch of one bonus is about five times
    the minor's value plus the notables. Stats count like gear's; battle
    bonuses that are not stats add to squad power by their `power` weight,
    so the simulator's choices and the retry rule see them. Account bonuses
    multiply with events; the pity cut, the retry ease and the newcomer level
    have caps (`TREE.caps`). Measure a change with `npm run sim -- --no-tree`
    against the default.

Things to know before pulling a lever:

- Enemy HP, ATK and DEF all use the same multiplier, so a fight gets harder
  with roughly the **square** of it. A squad that wins every time at ×2.5 can
  lose every time at ×3. Move the curve in small steps.
- Bosses are the walls. A stage's normal waves are comfortable for a squad
  that can beat its boss.
- Starstones come mostly from the bosses of waves 50 and 100: elites bring a
  few (`WAVE_DROPS.elite`: 16 in Stage 1, 48 in Stage 10, against 50 and 185
  from the bosses), about a fifth of the income. A squad held at a boss earns
  none while it trains, so if a boss cannot be beaten by a squad at its level
  caps, only better champions, awakening, skill upgrades, gear and the Skill
  Tree can break the wall. The tree keeps
  growing while the squad trains (a point per Commander level) and has the
  Starstone nodes: Trophy Hunter and Boss Hunter for more from bosses, Iron
  Discipline for one per training round.
- The curve is fitted to a player who uses gear, claims the goals and spends
  Skill Points: one who ignores gear or the tree falls behind within a few
  stages (numbers under Pacing). Gear is where gold goes, so a change to gear
  prices moves the whole pace. Refit after changing `GEAR_STATS`,
  `starScale`, `GEAR_DROPS`, the upgrade prices or what the tree gives.
- The prologue uses the same enemy base and boss multipliers with its own
  pack multipliers (`src/data/intro.ts`). After changing `ENEMY_BASE` or the
  boss stats, check that its fights still play as scripted.

## 3. The tools

### Career simulator

```
npm run sim                                   # all four starters, 3 hours each
npm run sim -- --starter seraphine --hours 8 --seed 7
npm run sim -- --quiet                        # summary lines only
npm run sim -- --solo 6                       # waves fought alone before the first summons
npm run sim -- --gear auto                    # gear: none, auto (Auto-equip only) or full
npm run sim -- --table --hours 14             # the pacing table below (--seeds 4)
npm run sim -- --day-hours 2                  # hours played per calendar day (default 3)
npm run sim -- --no-rewards                   # without quests, challenges, Path, events, Merchant
npm run sim -- --no-kill-gold                 # wave gold only (the model before Milestone 4)
npm run sim -- --no-tree                      # never spend Skill Points
```

`tools/sim.ts` plays a brand-new account with the real rules and no
rendering: starter champion alone for the first waves (as in the guided tour),
then summoning every shard as it arrives, fielding the five champions with the
highest potential, buying every ascension, awakening and skill upgrade as soon
as it is affordable, training after a wipe and retrying by the game's own
rule. Its gear habits: whenever something drops (and every ten waves) it takes
gear off the bench, auto-equips the squad, salvages the weakest items down to
40 in the bag, then spends Aether on awakening, Star Ore on enhancing and the
gold above its next ascension on upgrading the lowest worn items. Gold comes
from cleared waves and from every enemy that falls, as in the game.

Its goal habits (Milestone 4): before every wave it claims whatever is ready —
quests and their chests, challenge tiers, Path steps, event tiers — with the
same rules and counters as the game. Its calendar starts on a Monday evening
and plays `--day-hours` (3) hours a day in one sitting, so daily and weekly
quests, events and the Merchant's shelves turn over as they would for such a
player. At the Merchant it buys the camp upgrades first, the cheaper one as
soon as it can (the simulator does not play time away, but the Gems are
spent), then shards, tomes and materials from the three shelves. Gold offers
only with three times their price in the purse and never with the gold an
ascension that is ready needs, so ascensions come first: the wave shelf
restocks every 20 waves, and without that rule it spent the gold before the
squad's turn came.

Its Skill Tree habits (Milestone 5): from Commander level 8 it spends every
point at once, before every wave and every training round, through the same
rules as the game. It follows a fixed plan (`TREE_PLAN` in the file): the
inner notables of Might, Aegis and Tempo, Iron Discipline, Trophy Hunter and
Boss Hunter, then Overwhelm, Lifeblood, Deadly Precision, Stone Wall and
Titan Hunter, each by the shortest way. When the plan is done it fills the
minors it already has, Might, Aegis and Tempo first. It never refunds.

It reports when each boss fell and with which squad, how long each boss
fight took, the play time per stage (as if played at ×1), the share of time
spent training, wipes, the average length of a normal wave, the roster and
gear at the end, when each Path step was claimed (and when Raijaku joined),
Gems by source and what was bought, and the squad power every 15 minutes.

Play time is estimated from the number of actions (`SECONDS_PER_ACTION`,
`SECONDS_BETWEEN_WAVES` at the top of the file). If the battle presentation
gets faster or slower, adjust those two.

The simulated player never hesitates and never forgets to summon, so a real
player is somewhat slower. Roster luck matters: run more than one seed.

### Curve fitter

```
npm run tune                                  # prints a STAGE_START_MULT table
npm run tune -- --from 2 --stages 6 --seeds 3
```

`tools/tune.ts` searches, stage by stage, the enemy multiplier at which
simulated accounts (every starter, several seeds) need the target play time
for that stage. The targets are `TARGET_MINUTES` at the top of the file: the
pace approved after Milestone 4, 23–27 minutes per stage for the slower
accounts (Milestone 3 fitted 30–40 minutes, before the goals and the tree). The fit uses the slower runs (three quarters of the accounts are
faster), so an unlucky roster is not stuck for hours. Squads grow in steps (a
new gear star tier every other stage, ascensions), so each candidate must also
leave the next stage within its target with that stage held flat; otherwise a
boss could use up its own stage's time and make the next stage a wall. It
prints the table to paste into `scaling.ts`; it changes no file. `--from N`
keeps the values before stage N.

### Pacing

The target is the pace approved after the Milestone 2 test: a stage in about
half an hour at ×1, stages slowly getting longer. Battle speed ×2 unlocks once
Stage 1 is cleared and ×3 once Stage 25 is (`BALANCE.speeds`); the simulator
plays at the speed the account has, but reports play time as if at ×1. Since
Milestone 3 the curve is fitted to a player who equips and upgrades gear.
Milestone 4's rewards (quests, challenges, the Path, events, the Merchant)
were added on top without refitting it, which made an engaged player about 8%
faster; the owner kept that (question N1 in `USER_QUESTIONS.md`). Milestone 5
refitted Stages 2–10 so that pace holds for a player who also spends Skill
Points. The curve past Stage 10 stays **provisional** until the full balance
pass (M6). The earlier long-term targets (Stage 1 in 45–90 min,
Stage 3 in 8–12 h, all ten themes in 80–120 h) stay withdrawn until then.

Intended feel right now: a normal wave takes 10–20 s at ×1, the wave-50 boss
about 2 minutes, a stage boss 2–4 minutes, and a boss fight that cannot be won
ends at about 5 minutes. The first bosses are shorter (`EARLY_BOSS_HP`): about
1.5 minutes for the very first, on wave 50 of Stage 1, growing to the full
length by Stage 4.

The owner's rule for every tuning choice: the way that is most fun while
still offering a small challenge, never one that makes the game too hard. A
wall should ask for an upgrade or a better squad, not for hours of waiting.

<!-- PACING-TABLE -->
Measured with `npm run sim -- --table --hours 14`: 16 fresh accounts (four
starters × four seeds) that work their gear, claim every reward, shop at the
Merchant and spend their Skill Points; play time at ×1. "Typical" is the
median account, "slow" the one three quarters are faster than. The first ten
stages, the ones the curve is fitted to:

| Stage | Typical | Slow | Total so far (typical / slow) |
|---|---|---|---|
| 1 | 21 min | 26 min | 0.3 h / 0.4 h |
| 2 | 20 min | 24 min | 0.7 h / 0.8 h |
| 3 | 20 min | 23 min | 1.0 h / 1.2 h |
| 4 | 19 min | 22 min | 1.3 h / 1.6 h |
| 5 | 19 min | 21 min | 1.6 h / 1.9 h |
| 6 | 18 min | 20 min | 1.9 h / 2.3 h |
| 7 | 19 min | 21 min | 2.3 h / 2.6 h |
| 8 | 22 min | 24 min | 2.6 h / 3.0 h |
| 9 | 20 min | 22 min | 3.0 h / 3.4 h |
| 10 | 20 min | 22 min | 3.3 h / 3.7 h |

- Normal wave: about 10 s. Wave-50 boss: about 1.7 min (1.0–2.6). Stage boss:
  about 2.1 min (1.3–3.4). The first boss, on wave 50 of Stage 1, takes about
  1.4 min (`EARLY_BOSS_HP`).
- ×2 speed unlocks after Stage 1, about 20 minutes in, so these ten stages
  take about 1.8 hours of real time. ×3 comes after Stage 25.
- **Before Milestone 6** ascending started to reset the level and elites
  started to drop a few Starstones. The reset keeps a star's XP and strength
  as they were, so only the Starstones move the pace: Stage 10 after 3.3
  hours instead of 3.4 for the typical account, 3.7 instead of 3.9 for the
  slow one. Every stage stays within its target, so the curve was not
  refitted.
- Stages 1–10 cost an account no wipe and no time in training. The simulated
  player spends everything at once, claims every reward the moment it is
  ready and always fields its best squad, so real players will meet walls
  earlier.
- **The Skill Tree is priced in** (Milestone 5). Left alone, it made the first
  ten stages a quarter faster (Stage 10 after 2.8 hours) and Stages 11–25
  cost no wipe at all. So `STAGE_START_MULT` was refitted for Stages 2–10 to
  the pace approved after Milestone 4 (`TARGET_MINUTES` in `tools/tune.ts`,
  question N1): the bosses of Stages 6–10 are now between a fifth and a half
  stronger than before. An account that never spends a point
  (`--no-tree`) slows down from Stage 8: the typical one clears Stage 9
  after 4.3 hours and Stage 10 after 6.2 (6.7 hours for Stage 9 before the
  elite Starstones), the slow one needs 9.2 hours for Stage 9 and does not
  clear Stage 10 in 14.
- Gear habits (`--gear`), where an account stands after 3 hours of real play
  (seed 1, the four starters): Stages 13–18 when it upgrades, enhances and
  awakens its gear; Stages 9–11 with Auto-equip only, after 2 to 17 wipes;
  and Stages 7–10 without gear, after 6 to 20 wipes with up to 40% of the time
  spent training (Milestone 4: stuck at the Stage 5 or 6 boss).
- Past Stage 10 the fitted table ends and enemies grow 8% a stage
  (`STAGE_MULT_BEYOND`). Stages 11–17 take the typical account 16–25 minutes
  at ×1. The Starstone walls of Milestone 4 are gone: Trophy Hunter, Boss
  Hunter and Iron Discipline bring so many that accounts end with thousands
  to spare. Stage 18 is a small wall for the slow account (25 minutes for the
  typical one, 138 for the slow one), and Stage 20 falls after about 6.9
  hours at ×1 (7.8 in Milestone 5, 10.5 in Milestone 4).
- **The next wall is the end of growth.** By about Stage 18 the squad stands
  at 6★ level 100 with its gear at 6★ +20. From then on only Skill Points add
  power, a few percent an hour, while enemies keep growing 8% a stage.
  Stages 21 and 22 take the typical account 43 and 29 minutes (the slow one
  4.9 hours and 51 minutes), from Stage 23 a stage takes it three hours and
  more at ×1, and the slow one does not clear Stage 23 in the 14 hours.
  Over the whole run an account wipes about 118 times and spends about 69%
  of its time training. Milestone 6 refits the curve past Stage 10 (question
  O2 in `USER_QUESTIONS.md`).
- Training counts for the daily and weekly quests (question N7), so the
  dailies keep paying while a squad trains for a wall.
- Comparing these times with Milestone 4's: the simulator plays at the speed
  the account has unlocked and its calendar (`--day-hours`) runs on real
  time. With ×2 from Stage 2 an hour at ×1 is half an hour of real time, so
  fewer calendar days (dailies, events, Merchant days) pass per hour in the
  table than before.
<!-- /PACING-TABLE -->

## 4. Guard rails

- Percent-max-HP damage is capped against elites and bosses.
- Chances are clamped; nothing is 100% uncounterable except where the design
  says so.
- Summon rates of every shard add up to 100 and each shard has a guarantee
  counter; both are checked by tests.
- Away rewards are a small share of active earnings with a time cap
  (`BALANCE.away`), and never include boss materials.
- Multiplicative bonuses from different systems are grouped (gear, tree,
  buffs) and summed within a group so stacking stays predictable.
- A failed gear upgrade costs its gold and nothing else, and adds the base
  chance to the next attempt; tested.
- A set's stat bonus counts once per full set worn; its battle effect once.
- Every new status or mechanic gets a unit test.

## 5. Process

1. Change data.
2. `npm test` (formulas, account rules, data validation).
3. `npm run sim` and compare against the previous output. For a change to the
   pace of the game, `npm run tune` and paste the table.
4. Note the change in `CHANGELOG.md` under **Balance**.
