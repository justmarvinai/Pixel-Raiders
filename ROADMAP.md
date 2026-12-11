# Pixel Raiders — Roadmap

Each milestone ends with a playable build and a pause for testing and feedback.
Feedback from a milestone is folded in at the start of the next one.

Legend: ✅ done · 🧪 built, waiting for your test · 🚧 in progress · ⬜ planned

## M0 — Plan and foundation ✅

- Game design, content plan, architecture, art direction, balancing guide
- Open questions with recommended defaults (`USER_QUESTIONS.md`)
- Project scaffold, asset pipeline, tooling

## M1 — The Battlefield 🧪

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

Not in M1 on purpose: the side-menu screens (Heroes, Summon, Inventory, Quests,
Challenges, Events, Skill Tree) are visible but locked until their milestone,
and all 12 legendaries are handed out for testing. Enemies use the placeholder
sprite, tinted per archetype. Only Stage 1 is tuned; later stages are playable
but get their balance pass in M6.

## M2 — Champions and Summoning ⬜

- Heroes screen: collection, filters, detail view, team builder
- Ascension (Starstones), awakening (Soulfire), skill upgrades (Tomes)
- All 40 champions, including generated placeholder heroes
- Shards, rates, pity, ×1 and ×10 summons
- The summon set-piece animation

## M3 — Gear and Inventory ⬜

- Gear drops, six slots, fourteen sets with bonuses
- Upgrade (+20), enhance (stars), awaken (blue stars)
- Equip flow, comparison, auto-equip, sell and salvage
- Inventory with materials and filters

## M4 — Player, Quests, Challenges, Events ⬜

- Player level rewards and feature unlock pacing
- Daily and weekly quests, challenge chapters
- Scheduled local events with reward tracks
- Away/offline rewards
- Merchant (if confirmed)

## M5 — Skill Tree ⬜

- 250–300 node constellation map, pan and zoom
- Minor, notable and keystone nodes wired into the engine
- Node refund and full reset costs

## M6 — World and Balance ⬜

- All ten stage themes, cycles beyond stage 10
- Full enemy and boss roster (using supplied enemy art as it arrives)
- Per-stage music/ambience
- Balance pass with the simulator against the playtime targets

## M7 — Polish and 0.0.1 ⬜

- Onboarding, tooltips, settings (audio, shake, speed, language-ready text)
- Performance and memory pass, low-spec check
- Save export/import, save migration tests
- Full QA pass, final balance, release notes
- **Release 0.0.1 on Vercel**

## After 0.0.1 — Steam

- Electron wrapper, file-based saves, fullscreen/resolution options
- Steamworks: achievements, cloud saves, rich presence
- Controller and Steam Deck check
- Store assets and build pipeline
