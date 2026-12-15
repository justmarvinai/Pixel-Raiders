# Pixel Raiders — Roadmap

Each milestone ends with a playable build and a pause for testing and feedback.
Feedback from a milestone is folded in at the start of the next one.

Legend: ✅ done · 🧪 built, waiting for your test · 🚧 in progress · ⬜ planned

## M0 — Plan and foundation ✅

- Game design, content plan, architecture, art direction, balancing guide
- Open questions with recommended defaults (`USER_QUESTIONS.md`)
- Project scaffold, asset pipeline, tooling

## M1 — The Battlefield ✅

The core that everything else hangs on.

- Scaled 1920×1080 game stage, title and loading screen
- Main layout: top bar, side menu, battlefield, hero bar
- Combat engine: turn meter, skills, passives, statuses, elements, crits,
  accuracy/resistance, targeting and target marking
- Battle presentation: code-driven sprite animation, VFX, damage numbers,
  camera work, wave travel, boss intros, loot feedback
- Stages and waves (100 per stage, bosses at 50 and 100), training mode,
  retry and auto-retry
- The 12 legendary champions with full kits; first enemy archetypes
- First stage backdrops (generated pixel art)
- Gold, champion XP and levels, player XP and levels
- Music, ambience, SFX
- Save/load with export/import, basic away rewards, testing tools panel (T)

Tested and merged. Feedback from the test is folded into M2 (see
`USER_QUESTIONS.md`, sections A–J).

## M2 — Champions and Summoning ✅

Tested and merged. Answers to the questions it raised are in
`USER_QUESTIONS.md`, section L.

- **A new game:** animated main menu, a short scripted prologue (the Vault of
  Echoes), choice of one of four Epic starter champions, Commander name, and a
  guided tour through the first waves, the first summons and the squad
- **Heroes window:** collection with filters and sorting, detail view, squad
  builder
- **Growth:** ascension (Starstones, boss waves only), awakening (Soulfire
  from duplicates), skill upgrades (Tomes)
- **All 40 champions:** 12 legendaries with their own art, 28 on the supplied
  Placeholder Champion with a tint each
- **Summoning:** four shards with rates, guarantees, ×1 and ×10, duplicates
  turn into Soulfire; the Sanctum set-piece with rarity escalation; a header
  strip that shows the running battle
- **Affinities** (Might, Guile, Arcana, Rift) replace the element wheel
- **Battle changes from M1 feedback:** pause holds instead of freezing, buff
  and debuff icons explain themselves on hover, ×2 and ×3 speed unlock with
  progress, longer normal waves, boss fights of minutes, smarter auto-retry,
  the battle keeps running in a hidden tab
- **Away rewards:** small, capped, in upgradeable tiers (first tier active)
- **Original music:** six tracks generated from code; the supplied tracks are
  no longer shipped
- **64×64 sprites** supported next to 32×32
- **Three UI style proposals** in `docs/design/ui-options/` to choose from
- Tools: career simulator of a fresh account, curve fitter, save version 2

Not in M2 on purpose: gear, quests, events and the skill tree are still locked
in the side menu. The away-reward upgrades and the Merchant come with M4.
Pacing is provisional until gear and the skill tree exist; enemies still use
the placeholder sprite.

## Between M2 and M3 ✅

Feedback from the Milestone 2 test:

- Studio ident (PALLY GAMES) at start-up, which also lets the browser play the
  main menu music
- Epic main menu theme, night-camp ambience, thunder and falling-shard sounds
- Hidden tab fights at ×1; away share 5% → 20%
- Champion art folders carry their rarity; replacing a placeholder keeps saves

## M3 — Gear and Inventory ✅

- Apply the chosen UI style, **B — Glass & Ember** (dark glass panels, thin
  lines, rarity-lit cards; `docs/design/ui-options/`), to all screens (battle,
  Heroes, Summon, prologue, main menu, panels)
- New champion art swapped in for placeholder champions as it arrives: the
  first batch of 18 (5 Epic, 6 Rare, 7 Common) is in; 11 champions still
  borrow Flint's sprite
- Battle sounds held back while the Summon screen is open
- Gear drops, six slots, fourteen sets with bonuses
- Upgrade (+20), enhance (stars), awaken (blue stars). Upgrades may fail at
  higher levels, but a failure never destroys or downgrades the item and each
  failure raises the chance of the next attempt
- Gear icons from the supplied art, lightly pixelated to match the game
- Equip flow, comparison, auto-equip, sell and salvage
- Inventory with materials and filters
- Curve refit with gear in the simulator; older saves receive the gear their
  cleared waves would have dropped
- Not done: **enemy and boss art**, because none has arrived yet. When it
  does, each enemy only needs its `sprite` set in `src/data/enemies.ts`
  (roughly 10–20 enemies and 10–20 bosses expected for 0.0.1); until then
  enemies keep the tinted placeholder

## Between M3 and M4 ✅

Feedback from the Milestone 3 test: Heroes and Inventory felt overwhelming.

- Every side-menu feature opens a full-screen menu, like Summon, with a strip
  that shows the running battle and the way back (Esc goes up one level)
- Heroes rebuilt: the roster with the squad on top, then one page per
  champion with Overview, Skills and Gear tabs
- Inventory rebuilt: the bag with drop-down filters, the item panel with the
  workshop in tabs, bulk selling as a mode
- Battle screen thinned out: no Battle entry, locked features small at the
  foot of the side menu, lighter hero cards
- The rules for later menus: `docs/ART_DIRECTION.md`, "Calm menus"
- After the UI test: Heroes renamed **Raiders**, affinity and role on every
  roster card, the squad arranged by drag and drop

## M4 — Player, Quests, Challenges, Events ✅

- Player level rewards (Gems every fifth level) and feature unlock pacing:
  Challenges from the start, Quests at Commander level 5, the Merchant at 10,
  Events at 12; the Commander tooltip shows the next level's gifts
- Daily and weekly quests with chests, six challenge chapters (68 tiers)
- **Path of the Raider** questline in three chapters, tracked on the battle
  screen. The first chapter guides the first hours and ends with Stage 3 and
  a guaranteed first Legendary, about 1.2–1.4 hours of play in:
  **Raijaku, Storm Oni** (chosen after the Milestone 3 art; a showy lightning
  kit whose damage is spread over random targets, with chance-based stuns and
  no healing: a real prize that does not carry the squad alone)
- Five events on a fixed four-week local calendar, with rule changes and
  reward tracks
- Away-reward upgrades at the Merchant's camp: time cap 1 h → 4 → 8 → 12 →
  18 → 24 → 32 → 48 h and share of active earnings 5% → 7.5% → 10% → 12.5% →
  15% → 20%
- Merchant with an hourly and a daily rotating shop (daily turnover at 0:00
  German time), paid with Gems and Gold only
- Simulator plays the new systems and pays kill gold; rewards calibrated so
  an engaged player is about 8% faster through the first ten stages (Stage 10
  after about 3.7 hours instead of 4); warlord and stage boss HP +35% so boss
  fights stay at 2–3 minutes

## Between M4 and M5 ✅

Feedback from the Milestone 4 test, and every open question answered with its
default (the rule: most fun with a small challenge, never too hard).

- Battle speed ×2 once Stage 1 is cleared, ×3 once Stage 25 is cleared
- Optional manual skills: Auto skills off (controls, Settings, key A) lets
  the player arm each skill on the raider cards
- Shorter first bosses: the bosses of Stages 1–3 have 60%, 80% and 90% HP
- Merchant: a wave shelf of 5 offers restocked every 20 waves, an hourly
  shelf of 5 and a daily shelf of 10
- Second art batch: the last 11 placeholder champions replaced; every
  champion has art. First nine enemies with kits of their own
- Training counts for the daily and weekly quests (N7)
- Fixes: training dummies in the menu top bar, tooltips that outlived their
  element

## M5 — Skill Tree ✅

- A constellation of 277 stars (1212 ranks) in six branches, Might, Aegis,
  Tempo, Fortune, Summoning and Vigil, on a map that can be dragged and
  zoomed, with the shortest way to any star shown on hover
- Minor, notable and keystone nodes wired into the engine: champion stats,
  a battle passive on every champion (damage, execute, boss damage,
  counters, turn meter, wave shields, immunity, fresh skills), squad power,
  and the account rules (loot, Starstones, summoning, training, retries,
  time away), stacked with the events
- Skill Points from every Commander level (save migration included) and 80
  from challenge tiers; a rank back for 40 Gold per Commander level, the
  whole tree for 100 Gems
- A way through the late walls: more Starstones from bosses (Trophy Hunter,
  Boss Hunter) and one from every training round (Iron Discipline), and the
  points that keep coming while a squad trains
- Simulator spends points; enemy curve of Stages 2–10 refitted so the pace
  approved after Milestone 4 holds with the tree

## Between M5 and M6 ✅

Feedback from the Milestone 5 test.

- Ascending starts a champion again at level 1 of its new star, already a
  little stronger than at the old cap; the levels of a higher star cost less
  XP each, so a star costs what it did (save migration keeps strength)
- Awakening capped at one blue star per gold star (Soulfire returned for any
  blue star above it)
- A few Starstones from every 10th wave; the bosses stay the main source
- Raiders menu: **Auto Equip all** by raw stats for the whole squad
- Inventory: **Mass Sell** and **Mass Salvage** with filters (rarity, stars,
  level, slot, set, main stat, substats to keep), remembered per save
- Battlefield: an **Affinities** button with the circle, the numbers, the
  stage's enemies and who in the squad has the edge

## M6 — World and Balance ✅

Tested and merged.

- All ten stage themes: five new code-drawn backdrops (Frostspire Tundra,
  Emberfall, Sunken Coast, Gravemoor, Skyreach Citadel), each with its own
  enemy pool, stage debuff, featured gear sets and ambience
- Cycles beyond Stage 10 in their own light (Day, Dusk, Night, Blood Moon),
  named in the HUD and announced by a toast
- A named elite, mid-boss and boss for every theme (30, plus the Echo
  Warden of the prologue), each with its own colour and kit; they keep the
  placeholder sprite until their art arrives (question Q2)
- Battle music for every theme (nine new tracks) and an Emberfall ambience
- Balance pass with the simulator: Stages 1–10 hold the approved pace with
  the new specials; past Stage 18 enemies grow by a fixed step (1% of Stage
  19 a stage) and gain 3 ACC and RES instead of 12, so a finished squad
  keeps marching on its Skill Points: about 20 to 30 minutes a stage at ×1,
  never hours (questions O2 and Q1)

## Between M6 and M7 ✅

New content before the polish milestone, one feature per pull request.
Tested and merged, except the teaser, which ships with 0.0.1.

- **The prologue, reworked** 🧪: illustrated story panels, three chambers
  with their own backdrops and title cards, dialogue with emotes and a voice
  per raider, battle barks, a hands-on focus lesson, the Warden's voice out
  of the dark, boss music for the Warden
- **Raids** 🧪: a Raids menu from Commander level 50 that pauses the march;
  Ghor'Malag, the Worldbreaker (level 50, Gold and Soulfire) and Xal'Veryth,
  the Devourer of Souls (level 100, Starstones and Tomes) in arenas of their
  own, with their own music. Raid Keys (one every 2 hours, up to 3), an eight-champion
  formation in three rows, Fury every 20 boss turns, damage chests per try,
  a daily lock after a kill, and the new red Mythical gear
- **Ember** 🧪: the whole UI restyled in the look chosen from the second
  round of concepts (`docs/design/ui-concepts/`, C2 · Ember): forged iron
  blades with ember edges, Pixelify Sans for words and Jersey 25 for numbers,
  the battle across the whole screen with the HUD floating on it
- **Artifacts and the owner's batch after Ember** 🧪: sixteen artifacts from
  raid chests (one per champion from 3 blue stars on, strong boons with
  banes, the Warlord's Banner filling two places), Path of the Raider
  chapters IV–VII, four new challenge chapters, twelve daily quests (any ten
  open the chest) and richer chests, a new raid affinity every day, Skip and
  Suggest after a first kill, the boss's abilities under its bar; dearer
  ascension and gear upgrades, Starstones only from the two bosses; prologue
  fixes, round menu badges, Jersey 25 for all text, rarity squad cards
- **The Event Shard** 🧪: an Event Shard – Legendary in the starter gift, so
  a new player's first summon is a Legendary; the raid tool measures several
  careers per starter
- **Teaser trailer** 🧪: a 29-second alpha teaser cut from the game itself
  (`marketing/trailer/`), with an alpha notice, captions, a build mark and an
  original cue; `npm run trailer` films and cuts it again

## M7 — Polish and 0.0.1 🧪

The first release, **0.0.1** (`RELEASE_NOTES.md`).

- Onboarding: a short guide the first time each later menu opens, "New"
  marks in the side menu, Open/Later on unlock tips, and Help (H) with
  every guide to read again, the keys, the credits and the tour
- Settings rebuilt: shake and flashes Off/Low/Full, tips and guides, the
  language, Light graphics for older computers; save to a file, copy as
  text, load, and a backup of the save from before an import, a new game,
  a wipe or an update
- Language-ready text: every line through one catalogue (`npm run text`),
  English for 0.0.1 (question A4)
- Performance and memory measured on the production build; Light graphics
  for weak graphics chips
- Save migration test over every version, QA pass, balance check (no
  changes), release notes
- The release build hides the testing tools (`?tools` brings them back) and
  caches its code for good
- **Release 0.0.1 on Vercel** when this is merged

## After 0.0.1 — updates

The game keeps growing after 0.0.1, one update at a time, each with its pull
request and a pause for testing:

- Art for the 31 elites, mid-bosses and bosses as it arrives (question Q2)
- More champions, stages, raids and artifacts, as content records
- More languages on the text catalogue (`docs/ARCHITECTURE.md`, Text and
  languages)

## After 0.0.1 — Steam

- Electron wrapper, file-based saves, fullscreen/resolution options; sound
  allowed from the start, so the studio ident no longer waits for a key
- Steamworks: achievements, cloud saves, rich presence
- Controller and Steam Deck check
- Store assets (the alpha teaser exists; a launch trailer from the final
  build) and build pipeline
