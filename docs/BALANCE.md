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
| `raids.ts` | Raid Keys, the rows and their bonuses, Fury, each raid boss (stats, kit, passive), chest thresholds, chests and their gear odds |

Rule of thumb: a balance change is a data-only diff.

## 2. Levers, from coarse to fine

1. **Pace of the whole game:** `STAGE_START_MULT` in `scaling.ts`, the enemy
   multiplier at the first wave of each stage (enemies grow linearly inside a
   stage, so entry N+1 is also the strength of stage N's boss). This decides
   how long a stage takes. `npm run tune` fits it for you. Past the table
   enemies grow `STAGE_MULT_BEYOND` (8%) a stage while squads still climb
   gear stars and ascensions, and from `LATE_GROWTH.from` (Stage 19) by a
   fixed `step` of that stage's strength, because Skill Points add a fixed
   bonus per point: a share of their strength a stage would outgrow any
   squad. Enemy ACC and RES follow the same two speeds
   (`ENEMY_ACC_RES_PER_STAGE`, then `LATE_GROWTH.accRes`).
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
12. **Raids:** apart from the march: a raid changes nothing in the pace of
    the stages. Fury, the boss and the thresholds decide which chest a try
    earns; measure with `npm run raids` (below).

Things to know before pulling a lever:

- Enemy HP, ATK and DEF all use the same multiplier, so a fight gets harder
  with roughly the **square** of it. A squad that wins every time at ×2.5 can
  lose every time at ×3. Move the curve in small steps.
- Bosses are the walls. A stage's normal waves are comfortable for a squad
  that can beat its boss.
- Starstones come only from the bosses of waves 50 and 100 (`WAVE_DROPS`:
  the warlord 24 + 8 per stage, two fifths; the stage boss 36 + 12, three
  fifths: 60 in Stage 1, 240 in Stage 10) and from Xal’Veryth's chests. The
  warlord's share is meant to buy an ascension before the stage boss. A squad
  held at a boss earns none while it trains, so if a boss cannot be beaten by
  a squad at its level caps, only better champions, awakening, skill
  upgrades, gear and the Skill Tree can break the wall. The tree keeps
  growing while the squad trains (a point per Commander level) and has the
  Starstone nodes: Trophy Hunter and Boss Hunter for more from bosses, Iron
  Discipline for one per training round.
- The curve is fitted to a player who uses gear, claims the goals and spends
  Skill Points: one who ignores gear or the tree falls behind within a few
  stages (numbers under Pacing). Gear is where gold goes, so a change to gear
  prices moves the whole pace: the upgrade price grows with the item's
  rarity (`GEAR.upgrade.rarityCost`, ×1 to ×2.2), and steeper factors
  (×1.25 / ×1.6 / ×2.2 / ×3 for Rare to Mythical, tried with this batch's
  dearer ascensions) left the slow accounts wiping on Stages 7 to 10 and an
  hour behind by Stage 10. Refit after changing `GEAR_STATS`, `starScale`,
  `GEAR_DROPS`, the upgrade prices or what the tree gives.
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

`tools/sim.ts` plays a brand-new account with the real rules and no rendering:
starter champion alone for the first waves (as in the guided tour), then
summoning every shard as it arrives (the starter gift's Event Shard first, so
it starts with a Legendary as a new player does), fielding the five champions
with the highest potential, buying every ascension, awakening and skill
upgrade as soon as it is affordable, training after a wipe and retrying by the
game's own rule. Its gear habits: whenever something drops (and every ten
waves) it takes gear off the bench, auto-equips the squad, salvages the
weakest items down to 40 in the bag, then spends Aether on awakening, Star Ore
on enhancing and the gold above its next ascension on upgrading the lowest
worn items. Gold comes from cleared waves and from every enemy that falls, as
in the game.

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
Points. Milestone 6 settled the curve past Stage 10 (question O2): after
Stage 18 enemies grow by a fixed step, so the endless march keeps the pace
of the first ten stages. The earlier long-term targets (Stage 1 in 45–90 min,
Stage 3 in 8–12 h, all ten themes in 80–120 h) are withdrawn; question Q1
asks whether the endless march feels right.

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
starters × four seeds) that break the starter gift's Event Shard first, work
their gear, claim every reward, shop at the Merchant and spend their Skill
Points; play time at ×1. "Typical" is the median account, "slow" the one three
quarters are faster than. The first ten stages, the ones the curve is fitted
to:

| Stage | Typical | Slow | Total so far (typical / slow) |
|---|---|---|---|
| 1 | 16 min | 20 min | 0.3 h / 0.3 h |
| 2 | 17 min | 20 min | 0.6 h / 0.7 h |
| 3 | 19 min | 21 min | 0.9 h / 1.0 h |
| 4 | 17 min | 19 min | 1.1 h / 1.3 h |
| 5 | 16 min | 19 min | 1.4 h / 1.6 h |
| 6 | 17 min | 19 min | 1.7 h / 2.0 h |
| 7 | 20 min | 24 min | 2.0 h / 2.4 h |
| 8 | 17 min | 18 min | 2.3 h / 2.6 h |
| 9 | 18 min | 21 min | 2.6 h / 3.0 h |
| 10 | 19 min | 22 min | 2.9 h / 3.4 h |

The endless march after them, as the average stage of each stretch (the slow
account's hardest stage in brackets). In the 14 hours of real play the slow
account clears Stage 116, the typical one Stage 124:

| Stages | Typical | Slow | Total at the end (typical / slow) |
|---|---|---|---|
| 11–18 | 18 min | 21 min (26) | 5.4 h / 6.2 h |
| 19–30 | 15 min | 17 min (23) | 8.5 h / 9.7 h |
| 31–40 | 16 min | 18 min (21) | 11.1 h / 12.6 h |
| 41–50 | 17 min | 20 min (27) | 14.0 h / 15.9 h |
| 51–60 | 18 min | 20 min (26) | 17.0 h / 19.3 h |
| 61–70 | 19 min | 22 min (27) | 20.2 h / 22.9 h |
| 71–80 | 20 min | 24 min (34) | 23.5 h / 26.9 h |
| 81–90 | 19 min | 23 min (35) | 26.7 h / 30.7 h |
| 91–100 | 19 min | 22 min (30) | 29.8 h / 34.5 h |
| 101–110 | 18 min | 30 min (59) | 32.8 h / 39.4 h |
| 111–120 | 18 min | 26 min (38) | 35.8 h / 41.9 h (Stage 116) |
| 121–124 | 25 min | | 37.5 h |

- Normal wave: about 8 s. Wave-50 boss: about 1.5 min (0.9–2.3). Stage boss:
  about 2.1 min (1.1–3.2); medians and the 10–90% range over Stages 1–10.
- ×2 speed unlocks after Stage 1, about 16 minutes in, so the first ten
  stages take about 1.6 hours of real time. ×3 comes after Stage 25, about
  7.3 hours of ×1 play in; from then on a stage takes the typical account 4
  to 8 minutes of real time.
- Stages 1–10 cost an account no wipe and no time in training. Over the
  whole run the typical account never wipes, the slow one wipes 9 times. The
  simulated player spends everything at once, claims every reward the moment
  it is ready and always fields its best squad, so real players will meet
  walls earlier.
- **The Event Shard** (0.0.1-m6.5, question S5). A Legendary from the first
  summon makes the whole march faster, and the curve was not refitted for it:
  Stage 10 falls after 2.9 hours for the typical account and 3.4 for the slow
  one (3.5 and 4.1 without the shard). Each of the first ten stages takes the
  slow account 2 to 7 minutes less than its target, except Emberfall (Stage
  7), which is on it; Stage 1 takes the typical account 16 minutes instead of
  21. The bosses fall sooner: 1.5 minutes on wave 50 and 2.1 on wave 100 (1.9
  and 2.5), the stage boss at the low end of its 2 to 4 minutes. The lead
  lasts: in 14 hours of real play the slow account clears Stage 116 and the
  typical one Stage 124 (94 and 105), and over the whole run the typical
  account's 12 wipes and the slow one's 34 drop to none and 9. To win the time
  back, refit Stages 2–10 with `npm run tune`: every new account has the
  Legendary, so the curve can count on it.
- **The artifacts batch** (0.0.1-m6.4, measured before the Event Shard).
  Dearer ascensions, Starstones only from the bosses and dearer upgrades for
  rarer gear cost the first stages a little: Stage 10 after 3.5 hours for the
  typical account (3.3 before) and 4.1 for the slow one (3.8), and the bosses
  take a little longer (1.9 and 2.5 minutes, from 1.7 and 2.0), still inside
  their targets. Steeper gear factors made the slow accounts wipe on Stages 7
  to 10 (see the gear note above). The later march got smoother instead: the
  weekly chest and the new challenge tiers (Commander levels, Power to
  200,000, Campaign to Stage 100) pay Mythic Shards, Legendary Tomes and Skill
  Points, and late squads turn them into Legendary champions and skill levels.
  At the Milestone 6 measurement the slow account cleared Stage 69 in 14 hours
  with stages of up to 85 minutes, the typical one Stage 93. Nothing that
  speeds up the march changed in between, and this batch's costs slow it, so
  the new rewards are the likely reason.
- **The specials needed no refit** (Milestone 6). The named elites,
  mid-bosses and bosses keep the numbers of their rank, and their kits
  changed a little: Stage 10 falls after 3.3 hours for the typical account
  (unchanged) and 3.8 for the slow one (3.7), every stage within two
  minutes of its target. Emberfall (Stage 7), whose bosses break armour,
  is the furthest: 26 minutes for the slow account against 24.
- **The end of growth** (question O2). By about Stage 18 the squad stands
  at 6★ level 100 with its gear at 6★ +20. From then on only Skill Points
  add power, a few percent an hour. While enemies grew 8% a stage, that
  made a wall: from Stage 23 a stage took the typical account three hours
  and more, and accounts spent about 69% of their time training. So from
  Stage 19 enemies grow by a fixed step, 1% of Stage 19's strength a stage
  (`LATE_GROWTH`), and gain 3 ACC and RES a stage instead of 12. Growth by
  a share always outruns a squad that adds a fixed bonus per point: in the
  simulator 3% a stage walled the slow accounts by Stage 27, 2% by Stage 33
  and 1.5% by Stage 43, and +12 ACC and RES a stage soon resisted nearly
  every debuff the squad cast. With the step a stage stays at 20 to 30
  minutes for the typical account, and the slow one needs an hour and a
  half at most. The hardest stages are the Might themes of the later cycles
  (Scorched Dunes and Emberfall), where Arcana champions have the edge.
- An account that never spends a point (`--no-tree`, eight accounts over
  8 hours of real play) slows down from Stage 7: the typical one clears it
  after 3.5 hours, Stage 9 after 6.1 and Stage 10 after 10.1; the slow one
  does not clear Stage 9 (Milestone 5: slower from Stage 8, Stage 10 after
  6.2 hours). The tip shown in training now names the Skill Points.
- Gear habits (`--gear`), where an account stands after 3 hours of real play
  (seed 1, the four starters): Stages 13–18 when it upgrades, enhances and
  awakens its gear; Stages 7–10 with Auto-equip only, after 3 to 18 wipes
  with up to 41% of the time spent training; and Stages 7–10 without gear,
  after 10 to 14 wipes and a quarter to a third of the time training.
  Emberfall stops the squads that neglect their gear (Milestone 5:
  Stages 9–11 with Auto-equip only).
- Training counts for the daily and weekly quests (question N7), so the
  dailies keep paying while a squad trains for a wall.
- Comparing these times with Milestone 4's: the simulator plays at the speed
  the account has unlocked and its calendar (`--day-hours`) runs on real
  time. With ×2 from Stage 2 an hour at ×1 is half an hour of real time, so
  fewer calendar days (dailies, events, Merchant days) pass per hour in the
  table than before.
<!-- /PACING-TABLE -->

### Raids

```
npm run raids                                 # Commander levels 50, 100, 150, 200
npm run raids -- --levels 50,100,300 --seeds 3 --starters 2
npm run raids -- --levels 150,200 --careers 4 # four careers per starter
```

`tools/raids.ts` plays fresh accounts with the career simulator until they
reach each Commander level, puts the eight strongest champions into the
suggested formation (`suggestLineup`: defenders in front, supports and
controllers at the back), auto-equips each from the bag and fights every open
raid with a few seeds. It prints the damage of one try against the chest
thresholds, the chest it earns, the kills, how many boss turns the squad
lasted (a Fury every 20) and how long the try takes to watch at ×1. Which
champions the shards called matters a great deal in a raid, so `--careers`
plays several careers per starter (simulator seeds 1, 2, ...) and sums up,
per level, the average damage and in how many careers each boss died.

The levers, all in `src/data/raids.ts`:

- **How long a try lasts:** `RAID_ENRAGE_EVERY` (20 boss turns) and the
  strength of a Fury stack (`raidEnrage` in `statuses.ts`: damage ×1.5, the
  stacks multiply, and +10% SPD). Fury is the clock: every stack makes the
  next 20 turns much deadlier, so a squad lasts one stack more only by being
  a lot sturdier.
- **What a try earns:** the boss's HP (the kill) and its four `thresholds`.
  The damage of a try is about the squad's damage per boss turn times the
  turns it lasts, so a threshold is reached by more damage or by more
  survival; both count.
- **How dangerous the boss is:** its ATK, SPD and kit (cooldowns, `opening`:
  the turns before each skill is first ready).
- **The rows:** `RAID_ROWS` (front DEF +25%, middle damage +10%, back heals
  and shields +20%).
- **The chests:** `CHEST_GEAR` (pieces and rarity odds, shared by every raid)
  and each raid's currencies and stars. Mythical gear is `rarityPower` and
  `startSubs` in `gear.ts`.

The target (question R1 in `USER_QUESTIONS.md`): a raid's first chest when
it opens, then a chest more every 50 to 100 levels for an account that keeps
growing, and the kill only for a squad built for the boss (sets, rows,
affinity, debuffs it does not resist). The automatic formation of the tool
should never kill either boss; a player who plans should. Measured with the
Event Shard (`--levels 50,100,150,200,300 --careers 4 --seeds 2
--starters 2`: four careers each of Bronzebark and Seraphine; the two seeds
fight on the first two days of the boss's affinity cycle). Each cell gives
the range of the eight careers' averages, the average of all eight and the
chests they earn:

| Commander level | Ghor’Malag (8M HP; 100k / 1M / 3M / 5M) | Xal’Veryth (15M HP; 500k / 1.8M / 4.5M / 9M) |
|---|---|---|
| 50 (Stage 7) | 183k–901k, 513k: Iron | |
| 100 (Stages 15–16) | 1.7M–4.8M, 3.5M: Royal, Silver for two | 633k–1.8M, 1.3M: Iron |
| 150 (Stages 24–25) | 4.2M–kill, 6.6M: Royal or better, **killed in 4 of 8** | 2.0M–4.7M, 3.5M: Silver, Royal for two |
| 200 (Stage 34) | 4.5M–kill, 7.0M: Royal or better, **killed in 5 of 8** | 2.3M–5.7M, 4.0M: Silver or Royal |
| 300 (Stages 49–54) | 5.3M–kill, 7.3M: Golden or better, **killed in 6 of 8** | 2.7M–6.1M, 4.7M: Royal, Silver for three |

- **Ghor’Malag falls too soon** for that target. The artifacts batch measured
  one career per starter, whose squads did 3.9M and 4.3M at level 150 and 5.2M
  and 5.9M at 300 and never killed it; four careers per starter show that was
  the low end. Whose roster it is decides: Bronzebark's first career kills it
  at level 150 with Sylvaris, a Legendary healer, and does 2.9M without her.
  The Event Shard does not change the picture: the same careers without it
  (seeds 2–4, three tries each) averaged 6.5M at level 150 and 6.8M at 200,
  and 3 and 4 of the 6 killed it; with it 6.4M and 6.8M, 2 and 3 of 6. Left as
  built until the owner's raid test (question R1). If an unplanned squad
  should never kill it, the lever is its HP. Against a Ghor’Malag that cannot
  die, the careers that kill it go on to deal up to 14M at level 150 and up to
  17M at level 300 (104 to 149 boss turns, five to seven Fury stacks): it
  would take about 18M HP to hold out through level 300, and 12M only puts the
  kills some 50 levels later.
- **Xal’Veryth** keeps to the target: no career kills it by level 300, and
  it pays a chest more about every 100 levels.
- **The first chest.** Ghor’Malag's first threshold was 250k. Dearer
  ascensions and gear upgrades leave a squad that has just reached level 50
  with fewer 5★ champions and gear at about +15 instead of +18, and the daily
  affinity moves a try by up to half: the four starters' march squads (the
  formation before a first kill, five champions) did 90k to 540k over the
  four affinities, so the first chest opens at 100k. Xal’Veryth needed no
  change: the same five-champion squads did 690k to 3.6M at level 100.
- **The daily affinity** is a real lever for the player: at level 50 the same
  eight did 180k against an Arcana Ghor’Malag and 300k against a Guile one.
  Which affinity is strong against the boss decides who goes in.
- The squad lasts 28 to 112 boss turns (one to five Fury stacks): a try takes
  1.3 to 8.5 minutes at ×1, the longer ones against Ghor’Malag.
- Past level 200 the damage grows slowly: squads are at their caps by then
  ("The end of growth" under Pacing) and Skill Points add a few percent. The
  rest is the player's planning, which the tool does not do: the formation is
  chosen by power, the sets by Auto-equip, and nobody wears an artifact.
- The career simulator does not raid, so the pacing tables leave out what
  the chests pay. From level 50 they add Gold and Soulfire (Ghor’Malag), from
  level 100 Starstones and Tomes (Xal’Veryth), gear of Epic rarity and up,
  and now and then an artifact: a raiding player will be somewhat faster than
  the tables.
- Roster luck matters more than in the march, because eight champions fight
  and the boss's affinity favours some of them: at level 50 the eight careers
  did 183k to 901k, at level 150 anything from 4.2M to the kill.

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
