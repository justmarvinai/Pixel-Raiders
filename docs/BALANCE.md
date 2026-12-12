# Pixel Raiders — Balancing Guide

Balance must stay cheap to change, because the roster will grow into the
hundreds. This is how the game is set up for that.

## 1. Where the numbers live

Everything tunable is in `src/data/`. Nothing in `src/engine`, `src/game`,
`src/render` or `src/ui` may contain a balance number.

| File | Contents |
|---|---|
| `balance.ts` | Global knobs: damage formula constants, affinity multipliers, resist curve, wave structure, boss enrage, training rates and retry rule, away tiers, speed unlocks, level caps, role templates, rarity/star/level/awakening multipliers |
| `scaling.ts` | Enemy base stats and the enemy curve per stage, wave sizes, gold and XP per wave, XP needed per level |
| `enemies.ts` | Enemy archetypes, elites and bosses: stat multipliers on the enemy base, kits |
| `stages.ts` | Themes: enemy pool, affinity, signature debuff, boss names |
| `champions/` | Per champion: rarity, affinity, role, stat bias, skills with multipliers, cooldowns, chances and upgrade steps |
| `statuses.ts` | Per status: stat modifiers, tick values, stacking rules |
| `summon.ts` | Shard rates, guarantees, Soulfire for duplicates |
| `economy.ts` | Ascension, awakening and skill-upgrade costs; drops of special waves; player-level gifts |
| `gear.ts` | Gear stat values by stars and level, main and substat pools, upgrade chances and prices, enhance, awaken, sell and salvage values, bag size, drop tables, the fourteen sets |
| `starter.ts` | Starter champions and the starter gift |
| `intro.ts` | Prologue fights (enemy packs and multipliers) |

Arriving with a later milestone: `skilltree.ts` (M5).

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
   0.6 s at ×1.
4. **How fast champions grow:** `heroXpPerWave` and `heroXpToNext` in
   `scaling.ts`. Level caps by stars (`LEVEL_CAP`) and Starstone income
   (`WAVE_DROPS`, `ASCEND`) decide where growth stops until the next boss.
5. **How long a wall lasts:** `BALANCE.training` — `xpRate` and `goldRate`
   (what a training round pays compared with the last cleared wave),
   `retryGain` (how much stronger the squad must be before it retries by
   itself: `min` after a close loss, `max` after a hopeless one) and
   `autoRetryRounds` (retry regardless after this many rounds).
6. **Value of each upgrade system:** star multipliers, awakening percentage,
   skill upgrade steps, gear (below); later the skill tree.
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

Things to know before pulling a lever:

- Enemy HP, ATK and DEF all use the same multiplier, so a fight gets harder
  with roughly the **square** of it. A squad that wins every time at ×2.5 can
  lose every time at ×3. Move the curve in small steps.
- Bosses are the walls. A stage's normal waves are comfortable for a squad
  that can beat its boss.
- Starstones come only from the bosses of waves 50 and 100. If a boss cannot
  be beaten by a squad at its level caps, only better champions, awakening,
  skill upgrades and gear can break the wall.
- The curve is fitted to a player who uses gear: one who ignores it falls
  behind within a few stages (numbers under Pacing). Gear is where gold goes,
  so a change to gear prices moves the whole pace. Refit after changing
  `GEAR_STATS`, `starScale`, `GEAR_DROPS` or the upgrade prices.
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
```

`tools/sim.ts` plays a brand-new account with the real rules and no
rendering: starter champion alone for the first waves (as in the guided tour),
then summoning every shard as it arrives, fielding the five champions with the
highest potential, buying every ascension, awakening and skill upgrade as soon
as it is affordable, training after a wipe and retrying by the game's own
rule. Its gear habits: whenever something drops (and every ten waves) it takes
gear off the bench, auto-equips the squad, salvages the weakest items down to
40 in the bag, then spends Aether on awakening, Star Ore on enhancing and the
gold above its next ascension on upgrading the lowest worn items. It reports
when each boss fell and with which squad, how long each boss fight took, the
play time per stage (as if played at ×1), the share of time spent training,
wipes, the average length of a normal wave, and the roster and gear at the
end.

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
pace approved after Milestone 2, 30–40 minutes per stage for the slower
accounts. The fit uses the slower runs (three quarters of the accounts are
faster), so an unlucky roster is not stuck for hours. Squads grow in steps (a
new gear star tier every other stage, ascensions), so each candidate must also
leave the next stage within its target with that stage held flat; otherwise a
boss could use up its own stage's time and make the next stage a wall. It
prints the table to paste into `scaling.ts`; it changes no file. `--from N`
keeps the values before stage N.

### Pacing

The target is the pace approved after the Milestone 2 test: a stage in about
half an hour at ×1, ×2 speed (Stage 10) after about 4–5 hours, stages slowly
getting longer. Since Milestone 3 the curve is fitted to a player who equips
and upgrades gear. It stays **provisional**: the skill tree (M5) and the full
balance pass (M6) add growth and refit it. The earlier long-term targets
(Stage 1 in 45–90 min, Stage 3 in 8–12 h, all ten themes in 80–120 h) stay
withdrawn until then.

Intended feel right now: a normal wave takes 10–20 s at ×1, the wave-50 boss
about 2 minutes, a stage boss 2–4 minutes, and a boss fight that cannot be won
ends at about 5 minutes.

<!-- PACING-TABLE -->
Measured with `npm run sim -- --table --hours 14`: 16 fresh accounts (four
starters × four seeds) that work their gear, play time at ×1. "Typical" is the
median account, "slow" the one three quarters are faster than. The first ten
stages, the ones the curve is fitted to:

| Stage | Typical | Slow | Total so far (typical / slow) |
|---|---|---|---|
| 1 | 25 min | 31 min | 0.4 h / 0.5 h |
| 2 | 22 min | 26 min | 0.8 h / 0.9 h |
| 3 | 25 min | 27 min | 1.2 h / 1.4 h |
| 4 | 24 min | 28 min | 1.6 h / 1.9 h |
| 5 | 23 min | 29 min | 2.0 h / 2.3 h |
| 6 | 24 min | 28 min | 2.4 h / 2.8 h |
| 7 | 22 min | 28 min | 2.8 h / 3.3 h |
| 8 | 29 min | 33 min | 3.3 h / 3.8 h |
| 9 | 26 min | 30 min | 3.7 h / 4.3 h |
| 10 | 26 min | 33 min | 4.1 h / 4.9 h |

- Normal wave: about 13 s. Wave-50 boss: about 1.9 min (1.4–2.9). Stage boss:
  about 2.6 min (1.7–3.9).
- ×2 speed (Stage 10) arrives after roughly 4–5 hours, as approved.
- Stages 1–10 cost an account about one wipe and almost no time in training
  (1%). The simulated player spends everything at once and always fields its
  best squad, so real players will meet walls earlier.
- Gear habits (`--gear`), where the typical account stands after 3 hours: the
  middle of Stage 8 when it upgrades, enhances and awakens its gear, late
  Stage 7 with Auto-equip only, and the middle of Stage 4 without gear, after
  about seven wipes instead of one or none.
- Past Stage 10 the fitted table ends and enemies grow 8% a stage
  (`STAGE_MULT_BEYOND`). Squads keep climbing, but walls arrive: a stage takes
  30 minutes to 3 hours at ×1 (half that at ×2). The typical account clears
  Stage 15 after about 7 hours of play and Stage 20 after about 12.
- Within one to two days of play squads top out between Stage 20 and 26:
  gear reaches 6★ +20, gold piles up with nothing left to buy, and only
  Aether (awakening) and new champions still add strength. The longest walls
  are the Hollowdeep bosses, Arcana enemies that Weaken the squad (the
  simulated player never picks a squad by affinity): four of eight 48-hour
  runs sat at the Stage 19 or Stage 24 boss for the whole second day. The
  Merchant (M4), the skill tree (M5) and the full pass (M6) lift that.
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
