# Pixel Raiders — Balancing Guide

Balance must stay cheap to change, because the roster will grow into the
hundreds. This is how the game is set up for that.

## 1. Where the numbers live

Everything tunable is in `src/data/`. Nothing in `src/engine`, `src/game`,
`src/render` or `src/ui` may contain a balance number.

| File | Contents |
|---|---|
| `balance.ts` | Global knobs: damage formula constants, element multipliers, resist curve, turn-meter rate, training-mode rates, offline cap, recovery between waves |
| `champions.ts` | Per champion: rarity, element, role, base stats, skill ids |
| `skills.ts` | Per skill: multipliers, cooldown, effects, chances, upgrade steps |
| `statuses.ts` | Per status: stat modifiers, tick values, stacking rules |
| `enemies.ts` | Enemy archetypes and bosses |
| `stages.ts` | Themes, enemy pools, wave composition rules |
| `scaling.ts` | Enemy stat curves per wave, reward curves, XP curves, level/star multipliers |
| `gear.ts` | Slots, main/substat pools and ranges, set bonuses, upgrade costs |
| `summon.ts` | Shard rates, pity |
| `economy.ts` | Costs: ascension, awakening, tomes, respec |
| `skilltree.ts` | Nodes, ranks, values |

Rule of thumb: a balance change is a data-only diff.

## 2. Levers, from coarse to fine

1. **Pace of the whole game:** enemy growth per wave and per stage in
   `scaling.ts`. This decides how many hours a stage takes.
2. **Value of each upgrade system:** level curve, star multipliers, gear main
   stat ranges, awakening percentages. Keep each system's total contribution
   documented next to its curve.
3. **Champion power:** base-stat template by role × rarity multiplier. Only
   deviate per champion with a comment explaining why.
4. **Skill power:** multipliers, cooldowns, chances. Prefer changing these
   over adding special cases.

## 3. The simulator

```
npm run sim                     # default scenarios
npm run sim -- --team a,b,c,d,e --level 40 --stars 4 --gear mid
```

The simulator runs the real engine without rendering and reports how far a
given squad pushes, turns per wave, damage share per champion, and which
champion dies first. Scenarios (fresh account, mid-game, endgame) are checked
in so a balance change can be compared before and after.

Targets for 0.0.1 (to be confirmed, see `USER_QUESTIONS.md`):

| Milestone | Target playtime |
|---|---|
| Clear Stage 1 | 45–90 min |
| Clear Stage 3 | 8–12 h |
| Clear Stage 10 (all themes) | 80–120 h |
| Cycle II and beyond | open-ended |

## 4. Guard rails

- Percent-max-HP damage is capped against bosses.
- Chances are clamped; nothing is 100% uncounterable except where the design
  says so.
- Multiplicative bonuses from different systems are grouped (gear, tree,
  buffs) and summed within a group so stacking stays predictable.
- Every new status or mechanic gets a unit test and a sim scenario.

## 5. Process

1. Change data.
2. `npm test` (formulas and invariants).
3. `npm run sim` and compare against the previous output.
4. Note the change in `CHANGELOG.md` under **Balance**.
