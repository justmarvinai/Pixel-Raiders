# Pixel Raiders — Architecture

## Stack

| Concern | Choice | Why |
|---|---|---|
| Language | TypeScript (strict) | Data-heavy game; types catch content mistakes |
| Build | Vite | Static output, fast, works as-is on Vercel and inside Electron |
| UI | React | The game is UI-heavy (collection, gear, quests, tree) |
| Battle rendering | PixiJS (WebGL) | Additive blending, tinting, many sprites, smooth 60 fps |
| State | Zustand | Tiny, no boilerplate, usable from non-React code |
| Audio | Howler (files) + synthesised UI sounds | Reliable looping, fading, pooling |
| Tests | Vitest | Engine is pure TS and fully testable |
| Tooling scripts | Node + tsx, sharp, ffmpeg | Asset pipeline, art and music generators, balance simulator and curve fitter |

No backend. The production build is a folder of static files.

## Layers

```
src/data      Content and balance. Plain typed objects. No logic.
   │
src/engine    Pure game rules. No DOM, no Pixi, no timers, no globals.
   │          Deterministic given a seed. Runs in Node (tests, simulator).
   │
src/game      The running game: store, save/load, rewards, progression,
   │          the battle director that paces engine turns in real time.
   │
src/render    Pixi battle scene. Turns engine events into animation.
src/audio     Sound.
src/ui        React screens and widgets. Reads the store, calls game actions.
```

Dependencies only point upward in this list: `ui`/`render` may import `game`,
`engine`, `data`; `engine` imports only `data`; `data` imports nothing.

## Where things are

```
src/data/
  balance.ts        global knobs: combat, affinities, waves, training, away, speeds
  scaling.ts        enemy curve, reward and XP curves
  champions/        the roster, one file per rarity (+ shared upgrade steps)
  affinities.ts     the four affinities (names, icons, colours)
  summon.ts         shards, rates, guarantees, duplicate values
  economy.ts        ascension, awakening and skill costs; wave and level drops
  gear.ts           gear slots, stats, sets, upgrade/enhance/awaken prices, drops
  starter.ts        starter champions and the starter gift
  intro.ts          the prologue script (narration, dialogue, fights)
  tutorial.ts       the guided tour steps and one-off tips
  enemies.ts stages.ts statuses.ts currencies.ts features.ts fx.ts

src/engine/
  battle.ts         one fight: turn meter, skills, statuses, affinities, events
  waves.ts          builds the squad and the enemy pack for a wave
  stats.ts          champion stats and power from level, stars, awakening, gear
  gear.ts           items: rolling drops, stat values, set bonuses and passives
  progression.ts    wave, training and away rewards, XP, the retry rule
  account.ts        what the player owns and the rules for growing it:
                    rewards, summoning, ascension, awakening, skill upgrades,
                    gear (drops, equip, auto-equip, upgrade, enhance, awaken,
                    lock, sell, salvage)

src/game/
  store.ts          the Zustand store; every action runs an account rule on a copy
  save.ts           save format, migration, storage adapter
  director.ts       the endless battle: paces engine turns, grants rewards
  intro.ts          the prologue director (same engine and scene, no save)
  hud.ts            live battle state for the UI, toasts, tips

src/ui/
  App.tsx           routes screens, hotkeys, music, presence
  uiStore.ts        screen / window / modal state
  title/            studio ident and animated main menu (canvas scene, logo, menu)
  intro/            prologue and starter choice
  tutorial/         guided tour overlay
  menu/             the full-screen menu shell (MenuScreen, BattleStrip, Esc and
                    Back), drop-downs and toggles, generated menu backdrops
  heroes/           Raiders menu (window id `heroes`): the roster with the
                    squad and drag and drop, the champion page (Overview,
                    Skills and Gear tabs)
  gear/             Inventory menu, item panel, a champion's gear and picker,
                    gear tiles, comparisons
  summon/           Summon menu (the Sanctum scene and the ritual)
  panels/           modal panels (settings, testing tools, away report)
  background.ts     keeps the battle clock running in a hidden tab

tools/
  assets.ts         raw assets/ -> public/assets/
  art/              code-drawn art: backdrops, ui, title, summon
  audio/            the synthesiser, the scores of the six music tracks and the stings
  sim.ts            career simulator of a fresh account
  tune.ts           fits the enemy curve to pacing targets
  shots.mjs         headless screenshots
```

## The account

`src/engine/account.ts` holds every rule about what the player owns as pure
functions over a plain `Account` object (`player`, `currencies`, `heroes`,
`pity`, `gear`, `gearSeq`). The game store calls them on a copy of its state and
commits the result; the simulator calls the same functions on its own object.
Rules that can be refused come in pairs: `ascendCheck` returns `{ ok, reason,
cost }` for the UI, `ascend` performs it. Randomness (summoning, drops, upgrade
rolls) takes the seeded `Rng`; the store derives a fresh seed for each roll from
the save's creation time and counters.

Gear items live in one list, worn or not: an item's `owner` is the champion
wearing it. Rules copy an item before changing it, so the store's previous
state stays untouched. `heroPower` and `heroSpec` take a champion's worn items,
so the Raiders menu, the squad bar, the battle and the simulator all count
gear the same way. The battle reads gear when a wave is built, so a change
applies from the next wave.

## Screens, menus, modals

`src/ui/uiStore.ts` has three independent pieces of state:

- **screen**: `title` → `intro` → `starter` → `game`. `enterGame()` leaves the
  title; a save that has not been started goes to the prologue, a started one
  straight to the battle.
- **window**: the full-screen menu opened from the side menu (`heroes`,
  `summon`, `inventory`), one at a time, while the battle keeps running.
  `heroFocus` and `itemFocus` say which champion or item it should open on.
- **modal**: a small panel on top of everything (settings, testing tools,
  credits, locked feature). Esc closes the modal first, then the menu.

Every menu is a `MenuScreen` (`src/ui/menu/Menu.tsx`): a backdrop (a generated
one from `menu/backdrop.ts`, or a scene such as the Sanctum), then a header
with the title, the `BattleStrip` (stage, wave, squad health, status) and the
close button. A new side-menu feature (Quests, Challenges, Events, Skill Tree)
is a `MenuScreen` too. The battle screen stays mounted underneath, so its
toasts and rate sampling carry on; `audio.battleQuiet` holds back the battle's
sounds and stage ambience while any menu is open, and menus play
`MENU_SOUND` (the Sanctum its own music).

Inside a menu, Esc goes up one level before it closes the menu: each menu
calls `useEscapeBack` once with what "back" means at its current depth (the
gear picker back to the Gear tab, a champion back to the roster), on the
document in the capture phase, ahead of the game's own Esc on the window. An
open drop-down (`menu/Select.tsx`) closes first: it listens on the window in
the capture phase, which runs before the document.

The prologue reuses `BattleCanvas` with a different driver: `startBattle` runs
the endless `BattleDirector`, `startIntro` runs the `IntroDirector`.

## Battle flow

```
BattleDirector (src/game)
   │  owns a Battle (src/engine) and a BattleScene (src/render)
   │
   ├─ battle.nextTurn()  →  TurnEvent[]   (instant, deterministic)
   ├─ scene.play(events) →  Promise       (animation, honours game speed)
   └─ on events: grant rewards, update HUD state in the store
```

Because the engine resolves a turn instantly and independently of rendering,
the same code runs:

- on screen, paced by animations;
- headless in the **balance simulator** (`npm run sim`) and the curve fitter
  (`npm run tune`);
- in unit tests.

Pausing is a hold, not a freeze: the director waits before the next turn, the
scene clock keeps running, so the current move finishes and units keep idling.

All scene animation runs on the scene clock (`src/render/clock.ts`), which Pixi's
ticker advances each frame. Browsers stop frames in a hidden tab, so while the
tab is hidden `src/ui/background.ts` advances the same clock from a worker
timer instead and the battle carries on, always at normal speed
(`BALANCE.hiddenSpeed`). Only if no worker can be started does hidden time fall
back to away rewards.

## Content as data

A champion, enemy, skill, status effect, gear set, stage or skill-tree node is
a data record. Skills and passives are composed from a small set of effect
primitives (`damage`, `heal`, `applyStatus`, `shield`, `turnMeter`, `cleanse`,
`revive`, …) with targets, chances and scaling. Adding a hero means adding a
record, not code. New primitives are added to the engine only when a design
truly needs one.

Each skill also carries a presentation block (animation kind, VFX ids, SFX,
shake) that the renderer interprets.

## Assets

```
assets/           Raw source material. Never loaded by the game.
tools/            Pipeline + generators (run locally: npm run assets, npm run art)
public/assets/    Optimised, shipped assets. Generated, but committed so the
                  Vercel build needs no ffmpeg/sharp step.
```

- Champion/enemy sprites: copied per direction; `units.json` records each
  sprite's size, the bounds of its art and, for champions, the rarity from the
  folder name (`Epic Azhara`). Output for folders that are gone is removed.
  Champion ids that change when a placeholder gets its own art are mapped in
  `src/data/champions/renamed.ts` per save version, which the save migration
  follows.
- Gear icons: the 1254px paintings are reduced to 48px PNGs with a 40-colour
  palette, so they read as pixel art next to the rest of the game; set emblems
  to 32px with a dark outline.
- VFX: PVFX Foundry `lit/grid` sheets plus one compact `vfx.json` index
  (frame size, count, timing, pivot, loop). Loaded lazily.
- Audio: WAV sources (ambience, SFX) encoded to OGG + MP3; ambience beds can
  be mixed from several recordings (`AMBIENCE_MIXES`). Music is not taken from
  `assets/`: `tools/audio` renders six original tracks from code scores and a
  few one-off stings (`npm run music`), and the pipeline keeps those entries in
  `audio.json`. `ONLY=id,id npm run assets -- audio` re-encodes single sounds.
- Sound unlock: browsers keep audio locked until the first click or key. The
  start-up ident (`src/ui/title/Ident.tsx`) waits for that input while
  `audio.locked`, and `src/audio/audio.ts` restarts music or ambience that the
  browser refused on the next input.
- Backdrops, UI frames and icons, the main-menu scene and the summon scene:
  generated by `tools/art` (`npm run art -- backdrops|ui|title|summon`).

## Scaling and pixels

The whole game is a fixed 1920×1080 stage scaled to fit the window. The Pixi
canvas renders at device resolution with nearest-neighbour textures, and sprite
scales are snapped so art pixels map to whole screen pixels where possible.

Unit sprites are 32×32. A sprite of another size would be handled by
**density** = sprite size / 32: the battle scene divides its draw scale by the
density, so a 64px unit would stand as tall as a 32px one with twice the
detail (the 64×64 Placeholder Champion used this until Milestone 3). In the
DOM, `UnitSprite` in `src/ui/kit.tsx`
draws at a whole-number scale, centres the art and crops any overflow in favour
of the head. Tints are applied in Pixi with a sprite tint and in the DOM with a
masked multiply overlay.

## Saving

`SaveStorage` interface with a `localStorage` implementation today. Saves are
versioned JSON. The Electron build will add a file-backed implementation
(Steam Cloud friendly) behind the same interface.

The current format is **version 4** (`src/game/save.ts`). `migrate` never
throws and always returns a complete save:

- anything that is not an object, or has no usable version, becomes a new game;
- a **version 1** save (the Milestone 1 test build, which handed out every
  legendary) starts over but keeps its settings;
- any later save is filled up with defaults for missing fields, loses
  champions that no longer exist, gets its squad repaired, and has its battle
  speed clamped to what it has unlocked;
- champions renamed since the save's version (a placeholder that got its own
  art) carry their progress, squad place and gear to the new id (version 3);
- gear is validated item by item: unknown slots, sets or stats are dropped,
  numbers clamped, and items whose owner is gone return to the bag
  (version 4);
- a started save from before version 4 receives, once, the gear its cleared
  waves would have dropped (`backfillGear`, newest waves first until the bag
  is full), because the enemy curve counts on gear.

A new save has no champions and `flags.started = false`, which is what sends
the player through the prologue and the starter choice.

## Development hooks

In a dev build `window.__pr = { game, ui, hud }` exposes the three stores, so
the screenshot scripts can set up a situation (start a game, grant shards, open
a window) without clicking through it. It does not exist in production builds.
The in-game testing tools (T) are the player-facing counterpart.

## Electron readiness (post-0.0.1)

- No reliance on a server, service worker, or remote fonts/CDNs.
- All asset URLs are relative to the app base.
- Storage, fullscreen and quit go through small platform adapters.
