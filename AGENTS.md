# Pixel Raiders — Contributor Guide (humans and AI agents)

Pixel Raiders is a single-player, offline, side-scrolling endless-wave
auto-battler with hero collection. Static web build (Vercel) now, Electron
(Steam) after 0.0.1.

Read before working: `docs/GDD.md` (what we are building), `docs/ARCHITECTURE.md`
(how), `docs/ART_DIRECTION.md` (look and feel), `docs/BALANCE.md` (numbers),
`ROADMAP.md` (what is next).

## Commands

```bash
npm install          # once
npm run dev          # dev server
npm run build        # typecheck + production build to dist/
npm run preview      # serve dist/
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
npm test             # vitest (engine, account rules, save, data validation)
npm run sim          # headless career simulator of a fresh account
npm run tune         # fit the enemy curve to the pacing targets (prints a table)
npm run raids        # raid tuning: simulated accounts against both raid bosses
npm run assets       # rebuild public/assets from raw assets/ (needs ffmpeg)
npm run art          # regenerate code-drawn pixel art (backdrops, UI kit, title, summon)
npm run music        # render the soundtrack from the code scores (needs ffmpeg)
npm run shots        # headless screenshots of the running game into .shots/
npm run trailer      # film and cut the teaser from the running game (needs ffmpeg)
npm run text         # list every line of text for translators (src/data/lang/catalog.json)
```

## Layout

```
assets/          raw source material (large; never imported by the game)
public/assets/   optimised shipped assets (generated, committed)
src/data/        ALL content and balance numbers (typed data, no logic)
src/engine/      pure deterministic game rules (no DOM/Pixi/timers):
                 battle, waves, stats, rewards, account (summon, ascend, ...)
src/game/        store, save, battle director, prologue director
src/render/      PixiJS battle scene
src/audio/       audio manager
src/ui/          React screens, widgets, styles (title, intro, tutorial,
                 heroes, summon, panels)
tools/           asset pipeline, art and music generators, simulator,
                 curve fitter, screenshots, teaser trailer
marketing/       the teaser trailer (made by `npm run trailer`)
docs/            design and technical docs (docs/design: UI proposals)
```

Import direction: `ui`, `render`, `audio` → `game` → `engine` → `data`.
Never the other way.

## Rules

### Keep it simple

- Smallest change that does the job. No speculative abstractions, no new
  dependency without a clear need.
- One obvious place for each thing. If you need a second copy, extract it.

### Balance is data

- No balance number outside `src/data/`. If you type a multiplier, a chance,
  a cost or a duration into engine/game/render/ui code, move it to data.
- A new champion, enemy, skill, status, gear set, stage or tree node is a data
  record. Add an engine primitive only when a design cannot be expressed with
  the existing ones.
- After a balance change run `npm test` and `npm run sim`, and log it under
  **Balance** in `CHANGELOG.md`. How the levers and tools work:
  `docs/BALANCE.md`.
- Rules about what the player owns (rewards, summoning, growth costs) go in
  `src/engine/account.ts`, so the game and the simulator share them; quests,
  challenges, the Path and events in `src/engine/quests.ts`, the Merchant in
  `src/engine/merchant.ts`. The engine never reads the clock: calendar rules
  take a `Clock` (`src/engine/calendar.ts`).

### Engine stays pure

- `src/engine` has no side effects, no `Math.random` (use the seeded RNG), no
  `Date.now`, no imports from outside `engine`/`data`.
- The engine returns events; the renderer animates them. Game logic never
  waits on an animation.

### Look and feel

- Follow `docs/ART_DIRECTION.md`. Pixel art only for generated art,
  `image-rendering: pixelated`, no browser-default UI.
- Every player action and every combat event gets visual and audio feedback.
- Text the player reads goes through `t()` / `tn()` / `<T>` with the English
  line as the key; data strings are wrapped where they are shown. Run
  `npm run text` after adding lines (`docs/ARCHITECTURE.md`, Text and languages).
- All animation timing goes through the scene clock so game speed applies.

### Assets

- Do not load anything from `assets/` at runtime. Add to the pipeline in
  `tools/` and ship from `public/assets/`.
- Generated art is reproducible: fixed seeds, committed outputs.
- Third-party assets must be licensed for commercial use; note the licence in
  `docs/CREDITS.md`.
- The music in `assets/music_and_sounds/background_music` is not cleared for
  release and must never ship. The game's music comes from `npm run music`.

### Offline first

- No network requests at runtime. No CDN fonts or scripts. Relative asset URLs.

## Workflow

1. Work in milestones from `ROADMAP.md`. One milestone = one playable build.
2. Before finishing work: `npm run typecheck && npm run lint && npm test && npm run build`.
3. Look at the result: run the game (or `npm run shots`) and check the screen
   you changed. UI that has not been looked at is not done.
4. Update `CHANGELOG.md` (and `ROADMAP.md` status) with user-visible changes.
5. Commit in small, descriptive commits. Do not commit `dist/`, `node_modules/`,
   `.shots/` or `.trailer/`.

## Definition of done for a feature

- Works end to end in the running game, saved and restored after reload.
- Numbers are in `src/data/`.
- Has feedback (animation + sound) and a tooltip or label that explains it.
- Engine changes have tests.
- Changelog updated.
