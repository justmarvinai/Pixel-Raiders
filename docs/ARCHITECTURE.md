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

No backend. The production build is a folder of static files: `index.html`,
the hashed code in `bundle/` (served with a one-year cache by `vercel.json`,
since a new build gets new names) and the shipped assets from `public/assets`.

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
  intro.ts          the prologue script (story panels, chambers, dialogue,
                    the Warden's voice, fights with barks and the focus lesson)
  tutorial.ts       the guided tour steps and one-off tips
  quests.ts         lifetime counters, daily and weekly quests, challenge
                    chapters, the Path of the Raider
  events.ts         the five events and their four-week rotation
  merchant.ts       the Merchant's shelves and the camp upgrades
  skilltree.ts      the Skill Tree: its bonuses, prices and six branches, and
                    the constellation layout built from them
  rules.ts          the account rules that events and the tree change
  raids.ts          Raid Keys, the three rows, Fury, the raid bosses (stats,
                    kit, passive), thresholds and chests
  settings.ts       the default settings, the comfort strengths, the languages
  text.ts           the `Line` type for text from the engine, the translations
  lang/             catalog.json (every line, `npm run text`) and translations
  enemies.ts stages.ts statuses.ts currencies.ts features.ts fx.ts

src/engine/
  battle.ts         one fight: turn meter, skills, statuses, affinities, events
  waves.ts          builds the squad and the enemy pack for a wave
  stats.ts          champion stats and power from level, stars, awakening, gear;
                    the growth curve across stars (`growthLevel`, `heroXpNeed`)
  gear.ts           items: rolling drops, stat values, set bonuses and passives,
                    the Mass Sell / Mass Salvage filter (`matchesFilter`)
  progression.ts    wave, training and away rewards, XP, the retry rule
  account.ts        what the player owns and the rules for growing it:
                    rewards, summoning, ascension, awakening, skill upgrades,
                    gear (drops, equip, auto-equip, Auto Equip all by raw
                    stats, upgrade, enhance, awaken, lock, sell, salvage, the
                    items a mass filter picks), squad order, lifetime counters
  calendar.ts       local days and weeks, the German day, the hour, which
                    event runs on a day (all from a clock passed in)
  quests.ts         goals read from the account, quests and chests, period
                    rollover, challenges, the Path, event points and mods
  merchant.ts       shelves per hour and German day, prices, buying, camp
  skilltree.ts      learning, refunds and the reset, the shortest way to a
                    star, what the learned ranks add up to (stats, a battle
                    passive, power, account rules)
  raids.ts          Raid Keys over time, when a raid is open, the formation
                    (suggested, cleaned), the boss and the fight, the damage
                    of a try (`bossDamage`), its chest, settling a try the game
                    closed on

src/game/
  store.ts          the Zustand store; every action runs an account rule on a copy
  clock.ts          the wall clock and time zone for the calendar rules
  ticker.ts         every few seconds: a new day, week, event or shelf on time
  format.ts         number, duration and countdown formatting
  text.ts           t(), tn() and say(): text in the player's language
  save.ts           save format, migration, storage adapter
  director.ts       the endless battle: paces engine turns, grants rewards
  intro.ts          the prologue director (same engine and scene, no save)
                    and the dry run its test uses (`introBattle`)
  hud.ts            live battle state for the UI, toasts, tips
  raid.ts           the raid director: plays one try on the battle scene and
                    keeps its live state (`useRaid`: damage, damage by
                    champion, Fury, the result)

src/ui/
  App.tsx           routes screens, hotkeys, music, presence
  text.tsx          <T>: a translated line with React parts in it
  uiStore.ts        screen / window / modal state
  title/            studio ident and animated main menu (canvas scene, logo, menu)
  intro/            prologue (story player, dialogue, chamber cards) and the
                    starter choice
  tutorial/         guided tour overlay
  menu/             the full-screen menu shell (MenuScreen, BattleStrip, Esc and
                    Back), drop-downs and toggles, generated menu backdrops
  heroes/           Raiders menu (window id `heroes`): the roster with the
                    squad and drag and drop, the champion page (Overview,
                    Skills and Gear tabs)
  gear/             Inventory menu, item panel, the Mass Sell / Mass Salvage
                    filter panel, a champion's gear and picker, gear tiles,
                    comparisons
  summon/           Summon menu (the Sanctum scene and the ritual)
  quests/           Quests (Path, Daily, Weekly), Challenges and Events menus,
                    the Path tracker on the battle screen, the reveal when a
                    champion joins from the Path
  merchant/         Merchant menu: the three shelves and the camp upgrades
  skilltree/        Skill Tree menu: the constellation map (drag, zoom, the way
                    to a star) and the side panel (points, branches, totals,
                    reset)
  raids/            Raids menu (the list, a raid's page with the formation in
                    three rows, chests and rules) and the raid screen (arena,
                    damage against the chest ladder, Fury, the squad's cards,
                    the result)
  rewards.tsx       reward rows, the claim pop that rises from a button, a
                    ticking clock for countdowns
  AffinityInfo.tsx  the Affinities button and card on the battlefield
  panels/           modal panels (settings, help, testing tools, away report)
  background.ts     keeps the battle clock running in a hidden tab

tools/
  assets.ts         raw assets/ -> public/assets/
  art/              code-drawn art: backdrops, ui, title, summon
  audio/            the synthesiser, the scores of the seventeen music tracks, the
                    stings and the loudness check (`check.ts`)
  sim.ts            career simulator of a fresh account
  tune.ts           fits the enemy curve to pacing targets
  raids.ts          raid tuning: simulated accounts against both raid bosses
  text.ts           the text catalog for translators (`npm run text`)
  shots.mjs         headless screenshots
```

## The account

`src/engine/account.ts` holds every rule about what the player owns as pure
functions over a plain `Account` object (`player`, `currencies`, `heroes`,
`pity`, `gear`, `gearSeq`, `team`, `cleared`, the lifetime counters `stats`,
`quests`, `shop`, the camp `upgrades` and the Skill Tree's learned ranks
`tree`). The game store calls them on a copy of its state and
commits the result; the simulator calls the same functions on its own object.
Rules that can be refused come in pairs: `ascendCheck` returns `{ ok, reason,
cost }` for the UI, `ascend` performs it. Randomness (summoning, drops, upgrade
rolls) takes the seeded `Rng`; the store derives a fresh seed for each roll from
the save's creation time and counters.

The goals of Milestone 4 live next to it: `engine/quests.ts` (quests,
challenges, the Path, events) and `engine/merchant.ts`. A goal reads a
lifetime counter (`tally` bumps it inside the rules: summons, upgrades,
purchases...; the battle director bumps kills, waves, elites, bosses,
wipes, training rounds and dummies) or a measure of the account (waves
cleared, owned, squad power). A quest counts the part of a counter earned
since its day or week began (plus its training share, `QUEST_TRAINING_TALLY`),
so the save keeps the counters at the start of each period. Nothing in the
engine reads the time: the calendar rules take a `Clock` (`game/clock.ts`
makes one from the wall clock and the time zone), and `rollPeriods` /
`rollShop` start a new day, week, event or shelf when the clock has moved,
paying out what was finished but left unclaimed. `game/ticker.ts` runs that
every five seconds while the game is open.

The rules that events and the Skill Tree change are one `RuleMods` object
(`data/rules.ts`). `ruleMods(acc)` combines the running event's changes
(`eventMods`) with the tree's (`treeRules`), and every rule they touch takes
it as an argument: wave, training and away rewards (`applyRules`,
`trainingRewards`, `awayRewards`), the retry rule, summoning, gear drops and
upgrades. Rules with a chance in them (a share of a Starstone, say) round
with the seeded `Rng`, so a reload pays the same.

The Skill Tree (`engine/skilltree.ts`) is the learned ranks per node id.
Skill Points are a currency: one comes with every Commander level's gifts,
more from challenge tiers; learning spends them, a refund gives one back for
gold, the reset all of them for gems. `treeTotals` sums what the ranks give,
cached per tree object, so the copy-on-write store makes a new total only when
the tree changes. The totals reach a champion three ways: stats, which
`heroStats` adds like gear's; a passive every champion carries into battle
(`treePassive`, built by the wave builder: an aura of damage and healing
modifiers on itself, wave-start and on-kill triggers, immunities; Overdrive
starts the wave with no cooldowns); and a power bonus for those battle
effects (`treePowerBonus`), so squad power counts them.

Gear items live in one list, worn or not: an item's `owner` is the champion
wearing it. Rules copy an item before changing it, so the store's previous
state stays untouched. `heroPower` and `heroSpec` take a champion's worn items,
so the Raiders menu, the squad bar, the battle and the simulator all count
gear the same way. The battle reads gear when a wave is built, so a change
applies from the next wave.

## Screens, menus, modals

`src/ui/uiStore.ts` has three independent pieces of state:

- **screen**: `title` → `intro` → `starter` → `game`, and `game` ⇄ `raid`
  for a raid try. `enterGame()` leaves the title; a save that has not been
  started goes to the prologue, a started one straight to the battle (after
  settling a raid try the game closed on, see Raids below).
- **window**: the full-screen menu opened from the side menu (`heroes`,
  `summon`, `inventory`, `quests`, `challenges`, `merchant`, `events`,
  `skilltree`, `raids`), one at a time, while the battle keeps running (the
  Raids menu pauses it first). `heroFocus`, `itemFocus` and
  `questFocus` say which champion, item or tab it should open on.
- **modal**: a small panel on top of everything (settings, help, testing tools,
  credits, locked feature, a champion joining from the Path, the question to
  pause the march for the raids, the report of a settled raid try). Esc closes the
  modal first, then the menu.

Every menu is a `MenuScreen` (`src/ui/menu/Menu.tsx`): a backdrop (a generated
one from `menu/backdrop.ts`, or a scene such as the Sanctum), then a header
with the title, the `BattleStrip` (stage, wave, squad health, status) and the
close button. Every side-menu feature (Quests, Challenges, Merchant, Events,
and the Skill Tree to come) is a `MenuScreen` too. The battle screen stays mounted underneath, so its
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
the endless `BattleDirector`, `startIntro` runs the `IntroDirector`. The
director plays the beats of `src/data/intro.ts` in order and asks the UI
(`IntroUi`: story panels, chamber cards, dialogue, the Warden's voice, tips)
and the scene (`IntroSceneApi`: spotlight and emotes, speech bubbles, the
lesson arrow, the omen and quakes) for each one; the story panels are
images from `public/assets/story/`, laid out by `story.json`.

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

Skills cast by hand (Auto skills off) go through the engine too: the director
arms a hero's skill with `Battle.arm`, the engine casts it on that hero's next
turn it is ready (a move already on screen was decided before), and the armed
slots carry into the next wave's battle.

All scene animation runs on the scene clock (`src/render/clock.ts`), which Pixi's
ticker advances each frame. Browsers stop frames in a hidden tab, so while the
tab is hidden `src/ui/background.ts` advances the same clock from a worker
timer instead and the battle carries on, always at normal speed
(`BALANCE.hiddenSpeed`). Only if no worker can be started does hidden time fall
back to away rewards.

## Raids

A raid try is a battle like a wave, with its own director and screen:

```
Raids menu ─ beginRaid(id) ─▶ key spent, raids.active = { id, seed } (saved)
   │ fightRaid(id): screen 'raid'
   ▼
RaidScreen ─ BattleCanvas ─ RaidDirector (src/game/raid.ts)
   │  activeRaidBattle(): the formation as units, each with its row's
   │  passive; the boss with its kit, passive and Fury
   ├─ battle.nextTurn() → events → scene.play(events)   (as in the march)
   ├─ bossDamage(events): the damage of the try, by champion
   └─ at the end: endRaid(id, damage, killed) → chest, raids.active = null
        │ leaveRaid(): back to the Raids menu; closing it resumes the march
```

- **Pausing the march.** Opening the Raids menu while the march runs asks
  first (`raidPause` modal) and pauses the battle director; the march's
  canvas unmounts while the raid screen owns the scene, and comes back paused
  where it stood. The scene guards against a director that is still
  animating when its canvas goes (`clock.stopped`, the `destroyed` checks in
  `BattleScene`).
- **The engine.** A raid uses the same `Battle` with a few switches the march
  does not set: up to eight heroes in rows (the row decides who the targets
  `enemyFront`, `frontRow` and `backRow` hit; when a row has fallen, the next
  one is the front), a cap on the turns (`maxTurns`), the rank `raid` (a big
  unit for `isBig`: percent-of-max-HP damage is capped and boss damage
  bonuses apply), a status that multiplies damage (`dmgMult`, for Fury) and
  passives that block turn meter pushes (`immuneTm`). Fury is a passive
  trigger every 20 of the boss's own turns.
- **One try, one result.** The fight is deterministic: the try's seed and
  formation give the same events every time. The engine side counts the
  damage as the turns are resolved; the screen counts it again as each hit is
  shown, so the counter and the chest ladder move with the animation. Skip
  resolves the rest at once (`scene.skip`).
- **Crash safety.** The key is spent and the try saved as `raids.active`
  before the fight starts. If the game closes during it, `enterGame()` calls
  `settleRaid`: the same battle is resolved headless and paid, and the
  `raidReport` modal shows the result. So closing the tab can neither save a
  key nor reroll a chest.
- **Chests** (`finishRaid`): the damage picks the chest (`chestTier`), its
  drops and gear are rolled with an `Rng` seeded by the save and the try
  count; raid gear ignores the bag size and auto-sell. A kill records the
  German day (`Clock.berlinDay`), which closes the raid until it changes.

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
  `assets/`: `tools/audio` renders fifteen original tracks from code scores
  (one per stage theme, the Plains using `battle`) and a few one-off stings
  (`npm run music [-- id id]`), and the pipeline keeps those entries in
  `audio.json`. `npx tsx tools/audio/check.ts [id id]` measures the shipped
  tracks (loudness, true peak, loop seam, brightness, total size).
  `ONLY=id,id npm run assets -- audio` re-encodes single sounds.
- Stages (`src/data/stages.ts`): each theme names its backdrop, ambience,
  music, enemy pool and specials. `stageAt(n)` maps any stage number to a
  theme and a cycle, `cycleLook(cycle)` to the cycle's light, which the
  battle director hands the scene with each wave (`WaveIntro.look`); the
  backdrop tints its sky and land layers with it.
- Sound unlock: browsers keep audio locked until the first click or key. The
  start-up ident (`src/ui/title/Ident.tsx`) waits for that input while
  `audio.locked`, and `src/audio/audio.ts` restarts music or ambience that the
  browser refused on the next input.
- Backdrops, UI frames and icons, the main-menu scene and the summon scene:
  generated by `tools/art` (`npm run art -- backdrops|ui|title|summon`).
- Teaser trailer: `tools/trailer` (`npm run trailer`, with `npm run dev`
  running; needs ffmpeg) films the game itself in headless Chromium on a
  virtual clock (`page.js`): time, timers, animation frames, CSS animations and
  `Math.random` move only when the tool steps them, so a take is the same every
  run and smooth at 60 fps however slow the software renderer is. Each take
  gets a save made for it (a simulated Commander-100 account, its squad at full
  strength). `shots.ts` holds the takes, the cuts on the cue's beat grid and
  every word on screen; `score.ts` the cue (same synth as the music);
  `overlays.ts` draws the words in the game's pixel fonts; `edit.ts` rebuilds
  the game's sound effects from the sounds each take played, mixes them under
  the cue and cuts the picture. Working files go to `.trailer/` (ignored), the
  trailer to `marketing/trailer/`. Steps run alone too:
  `npm run trailer -- takes boss`, `-- music overlays edit`, `-- sheet`.

## Scaling and pixels

The whole game is a fixed 1920×1080 stage scaled to fit the window. The Pixi
canvas renders at device resolution (half the stage's with Light graphics,
scaled up pixelated) with nearest-neighbour textures, and sprite
scales are snapped so art pixels map to whole screen pixels where possible.

Unit sprites are 32×32. A sprite of another size would be handled by
**density** = sprite size / 32: the battle scene divides its draw scale by the
density, so a 64px unit would stand as tall as a 32px one with twice the
detail (the 64×64 Placeholder Champion used this until Milestone 3). In the
DOM, `UnitSprite` in `src/ui/kit.tsx`
draws at a whole-number scale, centres the art and crops any overflow in favour
of the head. Tints are applied in Pixi with a sprite tint and in the DOM with a
masked multiply overlay.

## Text and languages

0.0.1 ships in English, with every line the player reads in one catalogue so
other languages can follow (question A4). The English line is the key, gettext
style, with `{name}` slots for what changes:

- UI and game code calls `t('Reach Stage {n}', { n })` (`src/game/text.ts`), or
  `tn('{n} item', '{n} items', n)` for a count, and `<T text="Sold for {gold}"
  values={{ gold: <Gold /> }} />` (`src/ui/text.tsx`) when a slot holds React.
- Content in `src/data` stays plain English and is wrapped where it is shown:
  `t(def.name)`. Label records read before the language is set (the Raiders
  menu's rarity and role names) are getters, so each read is translated.
- The engine has no language: a refusal is a `Line` (`line('Already at +{level}',
  { level })`, `src/data/text.ts`) and the UI shows it with `say(reason)`.
- Numbers keep the en-US format and the K/M/B suffixes; the testing tools stay
  in English.

`npm run text` (`tools/text.ts`) collects the lines: the literal first argument
of every `t`, `tn`, `line` and `<T text>` call in `src`, and the text fields of
the records in `src/data` (names, descriptions, lore, tour and tip texts...). It
writes `src/data/lang/catalog.json` (each line with the files that use it).

To add a language: create `src/data/lang/<id>.json` holding `{}`, run `npm run
text` (it fills the file with every line, empty), translate the lines, import
the file in `TRANSLATIONS` (`src/data/text.ts`) and add the language to
`LANGUAGES` (`src/data/settings.ts`). An empty line falls back to English, so a
translation can ship half done; running the tool again adds new lines and
lists the ones the game no longer uses. Settings has the language picker.

## Settings

`settings` live in the save (`src/data/settings.ts` has the defaults): music,
effects and ambience volumes and mute, battle speed, damage numbers, Auto
skills, screen shake and flashes (Off, Low, Full: `STRENGTHS`), the tips and
guides, Light graphics (`LIGHT_GRAPHICS`: the battle canvas at half resolution,
scaled up pixelated, and at most 30 frames a second) and the language. The scene reads shake and flash strength each
frame; the UI passes them to CSS as `--shake` and `--flash`. A new game keeps
the settings of the save it replaces.

## Saving

`SaveStorage` interface with a `localStorage` implementation today. Saves are
versioned JSON. The Electron build will add a file-backed implementation
(Steam Cloud friendly) behind the same interface.

The current format is **version 11** (`src/game/save.ts`). `migrate` never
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
  is full), because the enemy curve counts on gear;
- version 5 adds the lifetime counters, quest, challenge, Path and event
  progress, the Merchant's sold offers and the camp upgrades. Each is checked
  against the data (counters are whole numbers, the Path index and the camp
  tiers stay in range, claimed ids are kept as a set). A save from before
  version 5 starts with zero counters and its first day, week and event begin
  when it is loaded, so quests count from then; goals that read the account
  (waves cleared, owned, squad power) are met at once and can be claimed;
- version 6 renames the last placeholder champions to the champions that
  took their art (`RENAMED_CHAMPIONS`), and adds the Merchant's wave shelf,
  the training counters and the Auto skills setting (new fields take their
  defaults);
- version 7 adds the Skill Tree: an older save gets the Skill Points its
  Commander levels and claimed challenge tiers would have paid;
- version 8 starts ascended champions again at level 1 of their star: a
  champion past its first star moves to the level of the new curve that is as
  strong as its old one (`levelForGrowth`, the part of a level kept as XP),
  blue stars above the gold ones are taken back with their Soulfire
  returned, and the Mass Sell and Mass Salvage filters are added (unknown
  values in a saved filter are dropped);
- version 9 adds the raids (`raids`: keys and when the next one started
  coming, best try and day of the last kill per raid, formations, the try
  in progress) and the Mythical rarity. Keys are clamped to the cap, unknown
  raids dropped, formations keep only owned champions, each once;
- version 10 adds the artifacts (`artifacts`: the collection and who wears
  what); unknown artifacts are dropped and a wearer must be owned;
- version 11 replaces screen shake on/off with a strength (on is Full) and
  adds flashes, tips and the language; a started save has the first-visit
  guides of the menus already open to it marked as seen.

**Backup and save files.** Before a save is replaced (an import, a new game
from the title, a wipe) or upgraded to a newer version, the old one is kept in
a backup slot (`pixel-raiders/backup`), and Settings can bring it back. Settings
also saves the game to a file (`pixel-raiders-<name>-<date>.txt`) or copies it
as text, both the save's JSON in base64 (`exportSave`); importing takes that
text, a file or plain JSON, runs it through `migrate` (`importSave`), and
refuses anything that is not a started save.

A new save has no champions and `flags.started = false`, which is what sends
the player through the prologue and the starter choice.

## Development hooks

In a dev build `window.__pr = { game, ui, hud, live }` exposes the three stores
and the live battle director and scene, so the screenshot scripts can set up a
situation (start a game, grant shards, open a window, arm a skill) without
clicking through it. It does not exist in production builds.

The in-game testing tools (key T, or the button in Help) are the player-facing
counterpart. They ship in development and Vercel preview builds; the release
build on Vercel (`VERCEL_ENV=production`, the `__TOOLS__` define in
`vite.config.ts`) hides them unless the page is opened with `?tools`.

## Electron readiness (post-0.0.1)

- No reliance on a server, service worker, or remote fonts/CDNs.
- All asset URLs are relative to the app base.
- Storage, fullscreen and quit go through small platform adapters.
