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

## Between M3 and M4 🧪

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

## M4 — Player, Quests, Challenges, Events ⬜

- Player level rewards and feature unlock pacing
- Daily and weekly quests, challenge chapters
- **Path of the Raider** questline: its first chapter guides the first hours
  and ends with a guaranteed first Legendary, about 1.5–2 hours in:
  **Raijaku, Storm Oni** (chosen after the Milestone 3 art; a showy lightning
  kit whose damage is spread over random targets, with chance-based stuns and
  no healing: a real prize that does not carry the squad alone)
- Scheduled local events with reward tracks
- Away-reward upgrades: time cap 1 h → 4 → 8 → 12 → 18 → 24 → 32 → 48 h and
  share of active earnings 5% → 7.5% → 10% → 12.5% → 15% → 20%
- Merchant with an hourly and a daily rotating shop (daily turnover at 0:00
  German time), paid with earned currencies only

## M5 — Skill Tree ⬜

- 250–300 node constellation map, pan and zoom
- Minor, notable and keystone nodes wired into the engine
- Node refund and full reset costs

## M6 — World and Balance ⬜

- All ten stage themes, cycles beyond stage 10
- Full enemy and boss roster (using supplied enemy and champion art as it
  arrives; the 28 placeholder champions get their real sprites)
- Per-stage music/ambience
- Balance pass with the simulator against the playtime targets

## M7 — Polish and 0.0.1 ⬜

- Onboarding pass over the later features (the prologue and the first tour
  exist since M2), tooltips, settings (audio, shake, speed, language-ready text)
- Performance and memory pass, low-spec check
- Save export/import, save migration tests
- Full QA pass, final balance, release notes
- **Release 0.0.1 on Vercel**

## After 0.0.1 — Steam

- Electron wrapper, file-based saves, fullscreen/resolution options; sound
  allowed from the start, so the studio ident no longer waits for a key
- Steamworks: achievements, cloud saves, rich presence
- Controller and Steam Deck check
- Store assets and build pipeline
