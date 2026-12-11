# Changelog

All notable changes to Pixel Raiders are recorded here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Sections used:
**Added**, **Changed**, **Fixed**, **Balance**, **Removed**.

## [Unreleased]

## [0.0.1-m1] — Milestone 1: The Battlefield

First playable build. Everything below is new.

### Added

- **Game shell.** Title screen, then a fixed 1920×1080 stage that scales to any
  window: top bar (player level, currencies, sound, fullscreen, help,
  settings), side menu, battlefield, hero bar. Later features are visible in
  the side menu but locked, each saying which milestone unlocks it.
- **Combat engine.** Deterministic, seeded and fully automatic: turn meter,
  basic attacks, skills with cooldowns, passives, 27 buffs and debuffs, six
  elements with advantage, crits, accuracy against resistance, shields,
  counters, extra turns, revives and boss enrage.
- **Focus target.** Click an enemy to make the squad attack it first; click it
  again to clear.
- **Battle presentation.** Code-driven sprite animation (wind-up, dash with
  afterimages, strike, recoil, knockback, death), projectiles and spell casts,
  PVFX Foundry effects, hit-stop, screen shake, damage numbers, status labels
  and auras, signature-skill cut-ins, boss introductions, coins that fly to the
  gold counter, level-up bursts and a marching transition between waves.
- **Stages and waves.** 100 waves per stage, an elite every 10th wave, a
  warlord at wave 50 and the stage boss at wave 100. Five themed stages so far
  (Greenreach Plains, Whisperwood, Scorched Dunes, Hollowdeep Caverns,
  Mirefen), each with its own backdrop, ambience and signature debuff; after
  the fifth the themes repeat at higher strength. The other five arrive in M6.
- **Training mode.** When the squad is wiped it falls back to the training
  grounds, spars with dummies for reduced gold and XP, and pushes again by
  itself once it is stronger (Retry and Auto toggle in the battle HUD).
- **Champions.** The 12 legendary champions with full kits (basic, skill,
  passive), levels 1–100 gated by stars. All 12 are in the roster for testing.
- **Enemies.** Five regular archetypes (grunt, brute, stalker, hexer, mender)
  plus elites, warlords and stage bosses, all built on the placeholder sprite.
- **Progress.** Gold, champion XP and levels, player XP and levels, Starstones
  from bosses, per-minute income display, best stage and wave.
- **Away rewards.** Training-rate gold and XP for time away, capped, shown in a
  welcome-back report.
- **Saves.** Automatic local save (every few seconds and when the tab is
  hidden or closed), export and import as text, reset, version migration.
- **Audio.** Battle and calm music, per-stage ambience, combat sound effects,
  synthesised interface sounds, separate volume sliders and mute.
- **Settings and keys.** Volume, screen shake and damage-number toggles.
  Space pause · 1/2/3 speed · R retry · M mute · F fullscreen · T testing
  tools · Esc close.
- **Testing tools (T).** Change the squad, set champion levels and stars, jump
  to any stage and wave, grant currency. For milestone testing only.
- **Generated pixel art.** Parallax backdrops (six layers each), the full UI
  kit (9-slice frames, buttons, bars, tabs, banners), 139 icons, cursor, logo
  and coin — all reproducible with `npm run art`.
- **Tooling.** Asset pipeline (`npm run assets`), headless balance simulator
  (`npm run sim`), screenshot script (`npm run shots`), Vercel config.
- `docs/CREDITS.md` with sources and licences.

### Balance

- First tuning pass for Stage 1, recorded in `src/data/scaling.ts` and
  `src/data/enemies.ts`: enemies hit hard but fall fast (base HP 260, ATK 220,
  DEF 60, SPD 92) and scale linearly inside a stage; stage start multipliers
  0.7 / 6.8 / 10 / 12.6 / 15 …, ×1.08 per stage beyond the tenth.
- Stage bosses: HP ×14, ATK ×0.95, DEF ×1.1 with softened area skills;
  warlords: HP ×10, ATK ×1.0, DEF ×1.1. Enrage gives ATK +20% and SPD +10%
  per stack.
- Simulator result at ×2 speed, no gear, base stars: Stage 1 boss falls at
  about level 33 after 1.3–1.5 h; Stage 2 wave 60 after 2 h; Stage 3 wave 75
  after 3 h. Roughly 70% of that time is spent training, which gear, stars and
  the skill tree will bring down in later milestones. Full curve pass in M6.

## [0.0.1-m0] — Plan

### Added

- Project plan: `docs/GDD.md`, `docs/CONTENT.md`, `docs/ARCHITECTURE.md`,
  `docs/ART_DIRECTION.md`, `docs/BALANCE.md`, `ROADMAP.md`.
- `USER_QUESTIONS.md` with open design questions and recommended defaults.
- Contributor guides: `AGENTS.md`, `CLAUDE.md`.
