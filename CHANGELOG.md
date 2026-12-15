# Changelog

All notable changes to Pixel Raiders are recorded here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Sections used:
**Added**, **Changed**, **Fixed**, **Balance**, **Removed**.

## [0.0.1] — The first release

Pixel Raiders 0.0.1, the polish milestone (M7) and the first full release.
The player-facing release notes are in `RELEASE_NOTES.md`. Saves carry over
(save version 11); the save from before the update is kept as a backup.

### Added

- **Settings, rebuilt** in five groups (Sound, Battle, Comfort, Game, Save):
  - screen shake and full-screen flashes, each Off, Low or Full (shake was
    on or off; flashes are crits, a boss's arrival and the summon burst);
  - **Light graphics** for older computers: the battle is drawn at half
    resolution and 30 frames a second;
  - tips and menu guides on or off, and "Show them all again";
  - the language (English for 0.0.1; the text is ready for more).
- **Save files:** save the game to a file, copy it as text, or load one
  (a file, pasted text or plain JSON) in Settings. A **backup** keeps the
  save from before an import, a new game, a wipe or an update to a newer
  save version, and Settings brings it back.
- **Menu guides:** the first time the Inventory, Quests, Challenges,
  Merchant, Events, Skill Tree or Raids opens, a short guide points at its
  parts (Skip, Next, Got it). The side menu marks a newly opened menu **New**
  until its guide has been read, and the tip that announces a new menu has
  **Open** and **Later** buttons.
- **Help (H, or the info button on the top bar):** every guide to read
  again at any time (the basics, one topic per menu, good-to-know tips), the
  keys and the mouse, the credits, and a button to take the guided tour
  again.
- **Language-ready text:** every line the player reads goes through one
  catalogue, so other languages can be added without touching the screens.
  `npm run text` lists the lines (2,252 today) in
  `src/data/lang/catalog.json`; how to add a language is in
  `docs/ARCHITECTURE.md` (Text and languages).
- The version (v0.0.1) on the title screen and the battle screen.

### Changed

- The **Testing Tools** (T) stay in development and preview builds; the
  release build on Vercel hides them (add `?tools` to the address to get
  them).
- Raid Keys are explained as they work: one every 2 hours, up to 3.
- The game's code ships in `bundle/` with a year-long cache on Vercel
  (new builds get new file names), and the page has a description and
  sharing card text.

### Performance

- A long battle on the production build (Stage 16, a squad of eight, ×2,
  four minutes, the CPU slowed four times): the game's logic and the UI
  take 2–5% of the time, memory stays at 12–17 MB with no growth, and the
  page's elements and listeners hold steady. Drawing the battle is the
  only real cost on a weak graphics chip, which is what Light graphics
  halves (a quarter of the pixels, half the frames).

### Balance

- No balance changes. The simulator and the raid tool were run again as a
  check: the four starters clear Stages 1–10 in 12 to 28 minutes each at ×1
  without a wipe, and the raid damage stays inside the ranges in
  `docs/BALANCE.md`.

## [0.0.1-m6.7] — Teaser trailer

A 29-second teaser of the alpha, cut from the game itself:
`marketing/trailer/pixel-raiders-teaser-v0.0.1-ALPHA_01.mp4` (1080p, 60 fps,
AAC stereo). Nothing in the game changes.

### Added

- **Teaser trailer:** it opens on an alpha notice ("Alpha build ·
  v0.0.1-ALPHA_01 · Early footage of a game in development. It does not
  resemble the fully released version."), then shows the march with the full
  battle screen, endless waves, synergies (buffs, shields, skill cut-ins), a
  Legendary summon, Magmaros, the Molten Heart at wave 100, the Xal'Veryth raid
  and the menus (Raiders, gear, Skill Tree, artifacts). It ends on the title
  screen as the sword lands, with the tagline "Endless Autobattler + Hero
  Collector RPG" and the alpha notice again. A build mark ("ALPHA BUILD
  v0.0.1-ALPHA_01") stays in the corner over all the footage.
- **Its sound:** a teaser cut of the title theme, made with the game's own
  synth, with the game's own sound effects under it (no supplied music).
- **`npm run trailer`:** films the takes again in headless Chromium on a
  virtual clock and cuts them to the cue's beats (needs `npm run dev` and
  ffmpeg). The shot list, cuts and every word on screen are in
  `tools/trailer/shots.ts`.

## [0.0.1-m6.6] — Stars on the squad cards

The squad cards on the battle screen show how far each champion has grown.
Saves carry over (save version 10).

### Changed

- **Squad cards:** under the name, the champion's stars (gold, turning blue
  as it awakens) take the place of the rarity gem and word. The name and the frame still carry the rarity colour. The stars are
  an 8-pixel drawing of the usual star, so six fit beside the level.

## [0.0.1-m6.5] — The Event Shard

A welcome gift: every new game now starts with an **Event Shard –
Legendary**, so a new player's first summon is a Legendary. Saves carry over
(save version 10).

### Added

- **Event Shard – Legendary:** a new game gets one with the starter gift,
  right after the prologue. It calls one Legendary for sure, any the Gate can
  call (all but Raijaku, who joins only through the Path), and breaks after
  one use. So a new player's first summon is a Legendary, and Raijaku at the
  end of the Path's first chapter is the second.
  - At the Gate it is listed first, marked **Gift**, while it is held, with a
    single **Summon a Legendary** button. The guided tour has it broken
    first, and the Summon menu shows a badge while it waits.
  - It never drops, is never sold and leaves the bad-luck counts alone.
  - Saves from earlier builds do not get one; the Testing Tools (T) hand one
    out.

### Fixed

- The Gate's "Who can answer" no longer counts Raijaku, who answers no shard
  (Legendary 0 / 14, was 0 / 15).

### Balance

- **The Event Shard** speeds up the whole march, and the enemy curve was not
  refitted for it (question S5): with a Legendary from the first summon the
  typical account reaches Stage 10 at 2.9 h and the slow one at 3.4 h (3.5 h
  and 4.1 h in 0.0.1-m6.4), and the bosses take 1.5 minutes on wave 50 and
  2.1 on wave 100 (1.9 and 2.5). In 14 hours of real play the slow account
  clears Stage 116 and the typical one Stage 124 (94 and 105). Raids are no
  easier with it: careers with and without it deal the same damage on
  average.
- **Raids, measured on more careers** (`npm run raids -- --careers 4`, four
  per starter instead of one): the automatic formation kills Ghor'Malag in 4
  of 8 careers at Commander level 150 and 6 of 8 at level 300, with or
  without the Event Shard; the one career per starter measured for
  0.0.1-m6.4 never did. Xal'Veryth still never falls. Left as built until the
  owner's raid test (question R1).

## [0.0.1-m6.4] — Artifacts

The owner's batch after Ember. A new kind of gear, the **artifact**, comes
from raid chests: one per champion, strong boons with banes, made for
building around. The Path of the Raider grows to seven chapters, four
challenge chapters join, the daily quest list doubles, the chests pay more,
and the raid bosses change affinity every day. The prologue and the battle
screen get fixes, and ascension and gear upgrades cost more. Saves carry over
(save version 10).

### Added

- **Artifacts** (Inventory → Artifacts, and the seventh slot on a champion's
  Gear tab). Sixteen of them, Rare to Mythical, each with one or two strong
  boons and one or two banes, many of which change how a fight plays: the
  **Warlord's Banner** lifts every ally by 20% but its bearer fills two
  places in the squad and in raid formations; the **Phoenix Feather** rises
  once a fight; the **Echo Mirror** takes extra turns; the **Worldheart Shard**
  is a raid weapon that weakens its wearer on the march; the **Merchant's
  Ledger** trades damage for gold.
  - A champion wears one from **3 blue stars** on. Artifacts never level;
    they can be locked or sold.
  - Only raid chests hold them, the better chest the likelier (5% to 35%)
    and the rarer.
  - The Inventory tab lists the collection with filters and a **codex** of
    all sixteen; the panel shows what one does, who wears it well and
    **Wear on…**. The Gear tab's picker compares with what is worn.
  - Squad cards, the Raiders squad, roster tiles, raid formation places and
    champion tooltips show the worn artifact.
- **Path of the Raider, chapters IV–VII** (32 steps, from the first raid to
  Stage 30): raids, blue stars, artifacts and the higher ascensions. Chapter
  IV ends with the Hourglass of Haste and VI with the Warlord's Banner, each
  shown in its own reveal; V and VII end with Mythic Shards.
- **Challenges:** four new chapters, **Raids**, **Artifacts** (with the
  full codex as the last tier), **Commander** (levels 25 to 1000) and
  **Devotion** (chests opened, hours played), and longer **Campaign** (to
  Stage 100) and **Power** (to 200,000) ladders: 116 tiers in ten chapters.
- **Daily quests:** twelve a day instead of five, among them "Play for 20
  minutes", "Gain 10 champion levels" and "Buy something from the Merchant".
- **Raids:** each boss takes a new affinity every day at 0:00 German time,
  shown on the raid list, the boss page and in the Tactics. During a fight
  the boss's skills and passive sit under its health bar, with the turns
  until each is ready and the last one used lit; hover one for its text.
- **Testing tools (T):** blue stars for the chosen champion, and **One of
  each artifact**.

### Changed

- **Text font:** all UI text is set in Jersey 25, which reads much better in
  long lines than Pixelify Sans (no longer shipped).
- **Side menu:** the counts of new items and rewards sit on a round badge
  with the number centred.
- **Squad cards** are rarity plates like the Raiders cards: the champion
  stands in a well lit in its rarity colour, with a rarity gem and word under
  the name. Low health turns the bar red and pulses the card.
- **Stage track:** the old bone skull marks the warlord and the boss again.
- **Raiders menu:** the squad and the roster show the same champion tooltip as
  the battle screen.
- **Raids:** **Skip** and **Suggest** open once a boss has been killed: the
  first kill is fought by hand with your own formation, which starts from
  the march squad.
- **Quests:** any **ten** of the twelve daily quests open the daily chest.
- The Path page folds the finished chapters into one row of "the road ahead".

### Fixed

- **Prologue:** at "III — The Heart of the Vault" the Echo Warden's name card
  went on only with the Space bar; a click works too.
- **Prologue:** clicking quickly through the talk after a fight could leave
  the screen black for good. Fast clicks still work; each click now moves
  only its own line on.
- The Inventory's "New" tag no longer covers an item's "+20".
- The raid rules pane and the raid result fit the screen.

### Balance

- **Ascension** costs a fifth more: 12 / 36 / 96 / 240 / 600 Starstones
  (was 10 / 30 / 80 / 200 / 500) and 600 / 3,600 / 18,000 / 72,000 / 300,000
  Gold (was 500 / 3,000 / 15,000 / 60,000 / 250,000) for 2★ to 6★.
- **Starstones** drop only from the warlord (24 + 8 per stage, was 15 + 5)
  and the stage boss (36 + 12 per stage, was 35 + 10); the elites of every
  10th wave no longer drop them. A stage pays about what it did before, in
  two lumps, and the warlord's share is enough to ascend before the boss.
- **Gear upgrades** cost more the rarer the item: Gold ×1 Common, ×1.15 Rare,
  ×1.35 Epic, ×1.7 Legendary, ×2.2 Mythical.
- **Daily chest:** 60 Gems, an Arcane Shard and 20 Soulfire (was 40 Gems and
  an Arcane Shard). **Weekly chest:** 400 Gems, 2 Astral Shards, a Mythic
  Shard, 2 Epic Tomes, a Legendary Tome, 5 Aether Crystals and 100 Soulfire
  (was 150 Gems and an Astral Shard).
- **Ghor'Malag:** 50 / 115 / 215 / 350 / 750 Soulfire by chest (was 40 / 90
  / 170 / 280 / 600). Its first chest opens at 100k damage (was 250k): with
  dearer growth and an affinity that changes daily, a squad that has just
  reached level 50 did 90k to 540k, and the first raid should always pay.
- Measured with the career simulator (16 accounts, `docs/BALANCE.md`): the
  typical account reaches Stage 10 at 3.5 h (3.3 h before), Stage 20 at 7.0 h
  (6.8 h) and Stage 30 at 10.0 h (9.9 h); the slow one reaches Stage 10 at
  4.1 h (3.8 h). Squads wipe on stages 1 to 10 no more often than before.
- The later march is smoother: the weekly chest and the new challenge tiers
  pay Mythic Shards, Legendary Tomes and Skill Points. In 14 hours of real
  play the slow simulated account now clears Stage 94 (Stage 69 at the
  Milestone 6 measurement) and the typical one Stage 105 (93).

## [0.0.1-m6.3] — Ember

The whole game wears **Ember**, the look chosen from the second round of UI
concepts: dark forged iron cut into slanted blades with glowing ember edges,
words in a friendlier pixel font, and the battle across the whole screen.
No rules changed; saves carry over.

### Changed

- **Frames:** every frame is redrawn as forged iron. Buttons, tabs, menu
  items, nameplates and banners are blades that lean right; panels and
  windows are iron plates with an ember line; champion cards are plates lit in
  their rarity colour. Ember marks what you can act on (the main button, the
  open tab, the selected speed, your current pick); iron buttons are for
  secondary actions and red ones for destructive actions.
- **Type:** Pixelify Sans for words, in normal case, and Jersey 25 for
  numbers, also inside sentences: Pixelify draws its 5 like an S, so
  "Summon 25 champions" read "Summon 2S". Headings are bold ember words
  instead of spaced capitals, and every window's title sits on a forged
  nameplate at its top-left corner, with the close plate on the other corner.
- **Buttons:** one ember button per job: Collect (away rewards), Back to the
  Raids, Awaken (gear and champions) and Pause and enter (raid gate) are now
  ember; Stay and the formation's Clear are iron.
- **Battle screen:** the battle fills the whole screen, and the HUD floats on
  it.
  - Top left: the Commander plate with Squad power; the menu blades run down
    the left side. A glowing coal shows a count of what is waiting, and a
    locked feature shows the level that opens it.
  - Top centre: the stage banner, with the stage number, its name, the wave
    bar, and the next elite and boss.
  - Top right: the treasury, the income per minute and the next goal.
  - Bottom: the squad cards, each portrait breaking out of its card, with
    health, turn meter, skills and effects. Speed, auto skills and pause sit
    in the bottom-right corner.
- **Menus:** Raiders, Summon, Inventory, Skill Tree, Quests, Challenges,
  Events, Merchant, Raids, Settings and every window use the new frames,
  headings and number face. The summoning sanctum is now warm stone and dark
  iron under the rift sky.
- **Raid fight:** a nameplate top left; the boss's banner top centre, with its
  health, affinity, Fury and effects; and the battle screen's blades for
  speed, pause and Skip. The end of a try sits on an iron plate.
- **Main menu and first steps:**
  - The main menu items are warm ash with an ember marker.
  - The prologue runs full screen, with a nameplate for the chamber you are
    in, forged chamber marks, and the real squad cards along the bottom.
  - The starter pick and the guided tour are in ember. The tour's **Next**
    is an ember button beside an iron **Skip the tour**.

### Fixed

- A selected tab kept its hover frame under the mouse, so the lit tab went
  dark while you pointed at it.
- Mass Sell and Mass Salvage fit every filter and the Sell button without
  scrolling.
- A window's close button covered the end of its first line of text.
- The Skill Tree's "What the tree gives" list fades at its bottom edge instead
  of cutting a row in half.
- Entering the Raids from the gate window played the click sound twice.
- The testing tools keep each label on one line.

## [0.0.1-m6.2] — Raids

Raids are massive bosses fought away from the endless march. Two open with
the Commander's level: **Ghor'Malag, the Worldbreaker** at level 50 and
**Xal'Veryth, the Devourer of Souls** at level 100. A try costs a Raid Key
and is a survival race: eight champions in three rows against a boss that
grows angrier every 20 of its turns. The damage of one try earns a chest,
and every chest can hold the new red **Mythical** gear. Saves carry over.

### Added

- **The Raids menu** (side menu, from Commander level 50). Opening it while
  the march runs asks to pause the march; leaving it marches on.
  - **The raid list:** each raid shows its boss, best try and what it pays.
    Its tooltip tells the lore.
  - **The boss:** affinity, HP and every ability with its cooldown,
    including the passive.
  - **Tactics:** what this boss asks of the squad.
  - **The chest ladder:** what each chest needs and its Mythical chance.
    Hover a chest for everything it holds.
  - **The formation:** eight places in three rows. Drag champions in or
    click them (each goes to its role's row), right-click a place to empty
    it, or press *Suggest*. Arrows mark the champions whose affinity has
    the edge on the boss, or is weak against it.
- **Raid Keys.** One try costs one key. Keys come back by themselves, one
  every 2 hours, up to 3: three tries per 6 hours. There is no other way to
  get them. The side menu shows a badge when all three are in, because
  waiting longer wastes time.
- **Rows.** Placement matters:
  - **Front Row** (2 places) takes the boss's blows first: DEF +25%.
  - **Middle Row** (3 places) is safe from blows aimed at the front and
    the back: damage +10%.
  - **Back Row** (3 places) is out of reach of the basic attack: heals and
    shields +20%.

  Raid bosses aim skills at rows.
- **Fury.** Every 20 of its turns a raid boss gains a stack of Fury: its
  damage ×1.5 per stack (the stacks multiply) and SPD +10% per stack. A
  try ends when the squad falls, so the squad's endurance decides the
  damage.
- **Damage chests.** Each try is paid on its own damage; damage never adds
  up across tries:
  - four thresholds earn the **Iron**, **Silver**, **Royal** and **Golden
    Chest**;
  - the kill earns the **Mythic Hoard**, the best chest with the highest
    Mythical chance, and closes that raid until midnight, German time;
  - below the first threshold a try earns nothing.
- **Mythical gear** (red), the rarest and strongest gear in the game. It
  drops only from raid chests, has the best base stats (×1.25) and comes
  with all four substats unlocked. Chests hold one to three pieces of
  Epic, Legendary or Mythical gear. Raid gear never goes to auto-sell and
  ignores the bag limit.
- **Ghor'Malag, the Worldbreaker** (Might) in the Worldforge. It pays Gold
  and Soulfire.
  - *Obsidian Hammer* smashes the front row.
  - *Magma Cleave* burns the front row.
  - *Meteor Rain* stuns the back row.
  - *Worldbreaker Quake* hits everyone and pushes turn meters back.
  - *Chains of the Forge* silences and weakens the strongest attacker.
  - *Molten Heart*, its passive, erupts below half HP: every champion may
    Burn, and the boss gains a Fury stack.
- **Xal'Veryth, the Devourer of Souls** (Arcana) on the Soulthrone. He pays
  Starstones and Tomes.
  - *Soul Reap* curses the front row.
  - *Wailing Dirge* silences the whole squad.
  - *Devour* hunts the weakest champion and heals him on a kill.
  - *Grave Tide* curses the back row and pushes its turn meters back.
  - *Crown of Night* throws off his debuffs.
  - *Soul Halo*, his passive, takes a Soul from every champion that falls:
    +10% ATK each.
- **The raid arena.** The squad takes its rows, and the boss lands with a
  roar and its title. A Fury stack is announced with a red banner. The
  arena also shows:
  - the chest ladder filling as the damage climbs;
  - the boss's Fury and how soon the next stack comes;
  - what each champion has dealt to the boss, with their share of the
    total.

  Speed, pause and *Skip*, which fights the rest at once with the same
  result. The try ends with its chest opening.
- **A try is never lost.** If the game closes mid-fight, the try is fought
  to its end on the next start, with the same seed and formation, and its
  chest is shown.
- **Art and sound:**
  - two code-drawn arenas, the Worldforge (a forge in a volcano) and the
    Soulthrone (a bone throne in a halo of soul-fire);
  - the two raid bosses' sprites;
  - two new battle themes, *The Worldbreaker* and *Devourer of Souls*;
  - five chests, each closed and open;
  - icons for the Raid Key, the Raids menu, Fury and Devoured Souls.
- `npm run raids`: plays fresh accounts to a few Commander levels and fights
  every raid with the suggested formation, to tune the bosses.

### Changed

- The side menu's rows are a little shorter, so all nine menus fit.
- Mythical gear asks for a second click before it is sold or salvaged,
  like Epic and Legendary gear.

### Fixed

- The battle no longer throws an error when its screen closes in the
  middle of an animation.

### Balance

- **Ghor'Malag:** 8M HP. Chests at 250K, 1M, 3M and 5M damage.
- **Xal'Veryth:** 15M HP. Chests at 500K, 1.8M, 4.5M and 9M damage.
- Measured with `npm run raids`: fresh simulated accounts, with the
  suggested formation, auto-equipped and nothing tuned for the boss.
  - **Ghor'Malag:** the first chest at Commander level 50 (about 0.3M), the
    second or third at level 100 (2.5M–3.9M), and the third or fourth from
    level 150 (4.0M–7.0M).
  - **Xal'Veryth:** the first chest at level 100 (0.8M–1.3M), and the
    second by level 150 to 200 (2.1M–3.4M).
  - Neither boss falls to an untuned squad by level 300. The kill asks for
    a formation, sets and skills planned for that boss.
  - A try lasts 1.5 to 9 minutes at ×1.
- The march is untouched: `npm run sim` plays the same careers, wave for
  wave, as before the raids. The simulator does not raid, so a raiding
  player will be a little faster than its tables.

## [0.0.1-m6.1] — The Prologue, Reworked

The prologue now tells its story in pictures and walks through three
chambers of the Vault of Echoes, each with its own backdrop, title card,
talk and fight, before the Echo Warden and its Riftbreak, which are
unchanged. The raiders feel alive: the speaker steps forward with an emote,
everyone talks in their own voice, and they call out in speech bubbles as
they fight. A new game shows it; saves carry over untouched.

### Added

- **Illustrated story panels.** Four painted panels open the prologue (the
  Gate of Echoes in its golden age, its shattering, the Raiders marching on
  the rift-lands, the Vault in the snow) and two close it (four raiders
  falling into four skies, the banner). Each slides slowly in parallax
  layers under drifting motes, shards, embers, snow or sparks while its
  caption types out.
- **Three chambers**, each announced by a title card and marked in the top
  bar: **the Sealed Door**, **the Echoing Deep** (two new code-drawn
  backdrops) and **the Heart of the Vault**.
- **Living dialogue.** The speaker hops forward with an emote (a sparkle, a
  thought, an alarm, a flash of anger) while the others dim, and the text
  types out with a blip voice pitched for each raider.
- **Battle barks** in pixel speech bubbles: a greeting as a fight starts,
  a shout on a first skill, a quip on a kill or a hard hit, a cheer on the
  win.
- **A hands-on focus lesson.** Three turns into the second fight the battle
  holds and a bobbing gold arrow points at the Echo Mender, the enemy that
  heals the others, until the player clicks it.
- **The Warden speaks from the dark**: the field darkens and shakes as each
  of its lines lands, before the boss fight starts.
- The Warden fight plays the boss music. New sounds for typing, turning a
  story page and a chamber's title card.

### Changed

- The prologue's first fight lasts a little longer, so the turn meter can
  be read before it ends.
- The prologue and the starter choice set every text on the font's pixel
  grid (20, 30, 40 px), so no letter is blurred.

### Balance

- Prologue: the first fight's guards are tougher (enemy multiplier 9, was
  6.5): about 11 turns instead of 6, still an easy win. The other fights
  are unchanged.

## [0.0.1-m6] — Milestone 6: World and Balance

The world is complete: ten stage themes, each with its own backdrop, battle
music, ambience, enemy pool, stage debuff and a named elite, mid-boss and
boss. After Skyreach Citadel the themes come round again as Cycle II, III …,
each cycle in its own light. Past Stage 18 enemies now grow by a fixed
step, so a squad that has run out of gear stars and ascensions keeps
marching on its Skill Points: stages slowly grow longer, never hours. Saves
carry over.

This release also holds the changes made after the Milestone 5 test:
ascending starts a champion again at level 1, awakening follows the gold
stars, the Raiders and Inventory menus get tools for a big bag, the
battlefield explains the affinities, and every 10th wave drops a few
Starstones. The open questions of sections O and P took their defaults (most
fun with a small challenge, never too hard).

### Added

- **Five new stage themes**, so Stages 6–10 no longer repeat the first five:
  **Frostspire Tundra** (a snow plain under ice spires; the stage debuff is
  Freeze), **Emberfall** (a volcanic waste; Armor Break), **Sunken Coast**
  (drowned ruins and a wreck under an overcast sky; Bleed), **Gravemoor** (a
  moonlit graveyard; Curse) and **Skyreach Citadel** (marble ruins above the
  clouds at golden hour; Mark). Each has a code-drawn parallax backdrop with
  its own drifting particles (snow, embers, rain off the sea, restless
  spirits, sunbeams), an enemy pool, an affinity and three featured gear
  sets.
- **A named elite, mid-boss and boss for every theme**, thirty in all, from
  the Warleader, Garrow the Reaver and Stormcaller Varn of the Plains to the
  Sunsworn Templar, Aurel, the Gilded Sentinel and Ithriel, the Last
  Ascendant of the Citadel; the prologue's finale is the Echo Warden. Each
  has its own colour, name and kit: every one can sweep the whole squad
  with its stage's debuff, mid-bosses are Unshakable (immune to Stun, Freeze
  and Provoke), and every boss is a Tyrant (immune, enrages below half HP)
  with a heavy blow for the squad's strongest attacker and a twist of its
  own: Armor Break, two Poison stacks, Silence, a heal for half the damage,
  a turn-meter drain, Slow, Burn, Stun, Mark or Weaken. They keep the
  placeholder sprite until their art arrives.
- **Battle music for every theme**: nine new original tracks, written as
  code scores like the rest of the soundtrack. *The Listening Trees* (a
  wooden flute over harp, Whisperwood), *The Buried Crown* (oud and darbuka,
  Scorched Dunes), *The Glittering Dark* (glassy lead and crystal glints,
  Hollowdeep), *Where the Lanterns Drown* (a slow swamp shuffle, Mirefen),
  *Glass Wind* (glass mallets in a cold wind, Frostspire), *The Mountain
  Bleeds* (taiko and fuzz bass, Emberfall), *Wreckers' Tide* (a shanty
  march, Sunken Coast), *Waltz of the Restless Dead* (harpsichord, organ and
  choir, Gravemoor) and *Crown of the Sky* (brass, strings and choir,
  Skyreach Citadel). The Plains keep *Into the Depths*, and the bosses of
  every theme keep *The Warden Below*.
- **Ambience for the new themes**: storm wind howling through rock on
  Frostspire, the sea on the Sunken Coast, the night forest on Gravemoor
  and a beach storm's wind high on Skyreach. Emberfall has a new bed: the
  rumble of the caves with lava crackling close by, mixed from the supplied
  recordings.
- **Cycles in their own light.** Stage 11 is "Greenreach Plains II", and
  every cycle has a light of its own: Day, Dusk, Night and Blood Moon, then
  Day again; the backdrop's sky and land take its colours. The battle HUD,
  the menus' battle strip and the testing tools name the stage with its
  cycle, and a toast announces each new stage ("Stage 11: Greenreach Plains
  II, Dusk").

- **Auto Equip all** in the Raiders menu, under the squad's power (once the
  Inventory is open). It dresses the whole squad by raw stats: the bag and
  the gear the squad wears are shared out slot by slot, the biggest gain in
  power first. Set bonuses are ignored, so a set can break; champions
  outside the squad keep their gear. A pop says how many pieces changed and
  how much power the squad gained, or that it already wears the best.
- **Mass Sell** and **Mass Salvage** in the Inventory. Each opens a filter
  panel beside the bag: rarities, stars (up to), upgrade level (up to),
  slots, sets, main stats, and substats that keep an item whatever else
  matches (keep everything with Speed, say). Matching items are ticked in
  the bag, where a click changes the choice for one; worn and locked items
  are never touched. The panel shows how many are ticked and what they pay
  (Gold, or Star Ore and the Aether Crystals to expect), and its button sells
  or salvages them all, asking once more when Epic, Legendary, upgraded or
  awakened items are among them. Both filters are remembered; **Reset
  filters** goes back to Common and Rare items of up to 3★ that were never
  upgraded.
- **Affinities** button in the bottom-left corner of the battlefield. Its
  card shows the circle (Might beats Guile, Guile beats Arcana, Arcana beats
  Might; Rift is neutral), a table of whom each affinity is strong and weak
  against, what the edge is worth, the affinity of the stage's enemies, and
  the squad: a green arrow up for each champion with the edge there, a red
  arrow down for each at a disadvantage. A click elsewhere or Esc closes it.

### Changed

- **Stages 6–10 have themes of their own** instead of repeating the first
  five, so Cycle II begins at Stage 11. A save keeps its stage number and
  finds itself on the new theme.
- The elites, mid-bosses and bosses are records of their own instead of one
  shared elite, mid-boss and boss tinted for each stage (`enemyTint`,
  `bossName` and `midbossName` left the stage records). Every rank keeps the
  numbers it had, so a stage is as hard as its place in the curve.
- **Frostspire's Freeze lasts one turn** instead of the skill's two
  (`signatureTurns` on a stage): two frozen turns in a row would be no fun.
- Each stage plays its theme's music; training keeps the camp theme and the
  waves 50 and 100 the boss theme.
- `tools/audio/check.ts` takes track ids to measure only those, and the
  music's size budget grows to 26 MB for the fifteen tracks.
- **Steadier bass.** The synthesizer's sub oscillator now starts in step
  with the wave it supports. It used to start at zero, so the lowest tone of
  a bass note came out anywhere from full to 30 dB weaker on saw basses (one
  note in seven nearly lost it) and up to 7 dB weaker on square basses; now
  every note is even. The battle and boss themes were rendered again with
  the new tracks; the scores are unchanged.
- A boss or result banner whose title is too wide for the field drops a size,
  so a long name ("Ithriel, the Last Ascendant") stays clear of the Path
  tracker.
- At most six toasts show at once, the oldest making way, so the newest one
  (the new stage after a boss's big drop) is never pushed below the field.
- The testing tools jump ten stages at a time too, to reach the later cycles
  quickly.
- The tip shown when the squad first trains names the Skill Points among the
  ways to break through: an account that never spends them now slows down
  at Emberfall.
- **Ascending starts a champion again at level 1** of its new star. Level 1
  of a new star is already a little stronger than the old cap (the star's
  stat bonus comes at once), and the levels of a higher star cost less XP
  each, so a star costs the same XP as before: a 4★ Epic climbs levels 1–65
  for what levels 40–65 used to cost. The ascend card, the stars and the XP
  bar say so. A save keeps each champion's strength: an ascended champion
  moves to the level of its star that is as strong as its old one (a 4★ Epic
  at level 50 is now about level 27 of 65).
- **Awakening follows the gold stars:** a champion holds one blue star for
  every gold star, so a 3★ champion can be awakened three times. The awaken
  card says how many gold stars the next blue star needs. A save gets the
  Soulfire back for any blue star above that.
- **A few Starstones on every 10th wave.** The elite waves drop 2 Starstones
  in Stage 1, one more every second stage; the bosses of waves 50 and 100
  stay the main source, about four fifths. The tips, the tour, the
  Starstones description and the Fortune stars say so, and the tree's
  Starstone bonuses count for the elites too.
- The Inventory's **Mass Sell** and **Mass Salvage** replace "Sell or
  salvage many"; picking items one by one still works in either.
- The roster sort "Level" is now **Stars & level**, so a freshly ascended
  champion stays near the top.
- Kinship and Warm Welcome count level 1 of an ascended star as the old cap,
  so ascending does not lower the level newcomers join at.

### Balance

- **The curve past Stage 18 (question O2).** From Stage 19 enemies no longer
  grow 8% a stage but by a fixed step of 1% of Stage 19's strength
  (`LATE_GROWTH` in `scaling.ts`), and their ACC and RES by 3 a stage
  instead of 12. Measured with 16 simulated accounts over 14 hours of real
  play: a stage takes the typical account about 20 minutes at ×1 up to
  Stage 40, about 23 around Stage 55 and about 30 by Stage 80; the slower
  accounts need up to about an hour and a half for a hard stage. Stage 50
  falls after 16.8 hours at ×1 for the typical account (20.9 for the slow
  one), and the accounts end the 14 hours between Stages 58 and 130, at
  Commander levels 385 to 642. The median account spends 2% of its time
  training, the slowest 43%, mostly on the Might themes. Before, the wall
  came at Stage 21: stages of three hours and more, the slow account stuck
  at Stage 23, 69% of the time spent training.
- Why a fixed step: once gear stars and ascensions run out, Skill Points
  add a fixed bonus per point, a few points an hour, so growth by a share
  of the enemies' strength outruns any squad. In the simulator 3% a stage
  walled the slow accounts by Stage 27, 2% by Stage 33 and 1.5% by Stage 43,
  and ACC and RES at +12 a stage soon resisted nearly every debuff the squad
  cast.
- **Stages 1–10 with the new specials:** the ranks keep their numbers and
  the kits changed a little. Stage 10 falls after 3.3 hours at ×1 for the
  typical account (unchanged) and 3.8 for the slow one (3.7), every stage
  within two minutes of its target (Stage 7 the furthest: 26 minutes for
  the slow account against 24). No refit.
- Elite Starstones: `WAVE_DROPS.elite` pays 2 + 0.5 per stage, rounded down
  (`waveDrops` now rounds every rule down; only this one has fractions). Per
  stage that is 16 Starstones in Stage 1, 48 in Stage 10 and 88 in Stage 20,
  against 50, 185 and 335 from the two bosses.
- The level reset keeps the XP of a star and the strength per XP as they
  were (`growthLevel`, `heroXpNeed`), so it changes the pace only through
  the elite Starstones: Stage 10 after 3.3 hours at ×1 for the typical
  account, 3.7 for the slow one (3.4 and 3.9 before), every one of the first
  ten stages within its target, no wipe. Past Stage 10, where the curve is
  still provisional, earlier ascensions help more: Stage 20 after 6.9 hours
  instead of 7.8. No refit; Milestone 6 refits the curve past Stage 10.
  An account that never spends a Skill Point clears Stage 9 after 4.3 hours
  instead of 6.7.
- Champion Trials pays a point per champion level gained. An ascended star
  has more and cheaper levels, so late in the game a champion earns those
  points two to five times as fast (question P3).
- "Raise a champion to level 50" now asks for a 4★ champion at level 50 of
  its star: for any champion but a Legendary that is a little more growth
  than before (like the old level 59). The other level tiers (25, 80, 100)
  are where they were.

## [0.0.1-m5] — Milestone 5: The Skill Tree

Every Commander level now brings a Skill Point, and the **Skill Tree** is where
they go: a constellation of 277 stars in six branches that strengthens every
champion and changes the rules of the camp. It opens at Commander level 8. A
save from an earlier milestone arrives with a point for every level it has
gained and for the challenge tiers it has claimed. The tree is also the way
through the late walls: more Starstones from bosses, and a Starstone from
every training round. Saves carry over.

This release also holds the changes made after the Milestone 4 test: faster
battle speeds sooner, skills by hand, a gentler first boss, more at the
Merchant and the second art batch. Every open question took its default, with
one rule for all of them: the way that is most fun while still offering a
small challenge, never too hard.

### Added

- **The Skill Tree** (side menu, from Commander level 8). Six branches around
  the Commander's Star: **Might** (damage, crits, affinity and boss damage),
  **Aegis** (HP, defence, shields, healing), **Tempo** (speed, turn meter,
  counterattacks), **Fortune** (Gold, XP, gear drops, Starstones),
  **Summoning** (shards, better odds, earlier pity, Soulfire, newcomers at a
  higher level) and **Vigil** (training, retries, time away). Minor stars
  have five ranks and notables one big one; the 18 keystones change how the
  game plays, some for a price: Executioner, Berserker's Oath, Titan Hunter,
  Bulwark, Iron Will, Sanctuary, Ambush, Overdrive, Bloodrush, Treasure
  Hunter, Midas Touch, Boss Hunter, Fated Call, Kindred Souls, Warm Welcome,
  Iron Discipline, Veteran's Patience and Restless Camp.
- **Skill Points:** one with every Commander level, and 80 more from 29
  challenge tiers.
- **The Skill Tree menu.** Drag the map, zoom with the wheel or + and − (0
  shows the whole tree), or jump to a branch from the panel. Learned stars
  light up in their branch's colour, stars that can be learned now pulse,
  and hovering a far star marks the shortest way there and what it costs.
  Click learns a rank, Shift+click every rank the points allow; right-click
  takes one back for Gold, and **Reset tree** (click twice) returns every
  point for 100 Gems. Each has its own sound and flash and the bonus rises
  from the star; keystones ring out. The panel adds up everything the tree
  gives, with caps and downsides marked.
- Champion stats and squad power include the tree, and a stat's tooltip on
  the champion page says how much of it the tree gives. In battle every
  champion carries the tree's battle bonuses.
- A badge in the side menu counts the Skill Points to spend, a tip explains
  the tree when it opens (once, for saves already past level 8), and the
  testing tools add 25 points.

- **Skills by hand.** Turn **Auto skills** off (battle controls, Settings or
  the A key) and champions only basic-attack until you click a skill on their
  raider card. A ready skill blinks; an armed one is raised and burns, and is
  cast on that champion's next turn it is ready, in this wave or a later one,
  so an area skill can wait for a full wave. Click it again to take it back.
  The skill's tooltip says what a click does. Auto skills stay on by default,
  and enemies always decide for themselves.
- **Eleven new champions** with art of their own replace the last
  placeholders. Legendary: Ilyr, the Cathedral Colossus; Morpheth, the
  Dreaming Dread; Vhaless, the Silk Queen. Epic: Malviora, the Puppet
  Mistress; Lyrabelle, the Last Sonata; Inkara, the Ink Sorceress; Rhaegor,
  the Bone Executioner; Garron, the Gravity Warden; Kheprakk, the Sun Scarab.
  Rare: Corvin, the Gravekeeper; Sashira, the Dune Dancer. Their kits were
  reworked to fit the art (Vhaless poisons where Pyrrhax burned, Rhaegor
  executes, Sashira throws chakrams). Every champion now has art; saves keep
  the progress of the champions they replace.
- **The first enemies with art of their own**, each with its own attack:
  Forsaken Footsoldier, Chain Wretch (its hook can Slow), Ironbound Thrall,
  Bloodfang Marauder, Skitterfang (two quick claws), Mire Lurker (Poison),
  Bonebound Archer (shoots from afar), Ashen Cultist (casts the stage's
  debuff) and Rotten Husk (heals its pack). Each stage fields its own mix,
  and boss waves bring escorts from the stage. Elites, mid-bosses and bosses
  keep the placeholder until their art arrives.
- **The Merchant's wave shelf:** five offers that restock every 20 waves
  cleared (Stone Shards, Star Ore, Soulfire, tomes and Aether for Gold, an
  Arcane Shard for Gems); its tab counts the waves to go.

### Changed

- An event's changes and the tree's now go through the same rules, so they
  add up: the Gold of Gold Rush and the tree's Gold bonus multiply.
- **Battle speed ×2 unlocks once Stage 1 is cleared** (was: on reaching
  Stage 10) and **×3 once Stage 25 is cleared** (was: Stage 50). A toast
  announces each, and the locked buttons say which stage opens them.
- **Merchant:** the hourly shelf has five offers (was four) and the daily
  shelf ten (was four), from larger pools: Aether for Gold, Soulfire for
  Gems, and ten Stone Shards, three Rare Tomes, Soulfire, an Epic Tome, an
  Arcane Shard and a Legendary Tome for Gold. The menu has a tab per shelf
  with what is left and when it turns over.
- **Training counts for the daily and weekly quests:** a training round won
  counts as a wave and a dummy as an enemy, so the dailies keep paying while
  the squad builds up for a wall. Challenges, the Path and events still count
  only the march; the quest rows say what counts.
- The number on a skill icon of a raider card counts the turns until the
  skill is ready.
- An open tooltip follows what it describes (an armed skill, a cooldown).

### Fixed

- In training, the top bar of the full-screen menus showed broken images
  where the dummies should be.
- A tooltip could stay on screen after the element under it went away (a
  bought Merchant offer, a closed menu).

### Balance

- **The enemy curve prices in the Skill Tree.** Left alone, the tree made the
  first ten stages a quarter faster and Stages 11–25 cost no wipe at all. The
  bosses of Stages 2–10 were refitted (`npm run tune`) so that a player who
  spends their points keeps the pace approved after Milestone 4: Stage 10
  after about 3.4 hours of play at ×1 for a typical account and 3.9 for a
  slow one (Milestone 4: 3.7 and 4.0). The bosses of Stages 6–10 are a fifth
  to a half stronger; a player who never spends a point gets stuck around
  Stage 8. Boss fights take about 1.9 minutes on wave 50 and 2.4 on wave 100
  (were 2.0 and 2.7).
- **The late walls.** Starstones no longer stop a squad between Stages 13 and
  16: with Trophy Hunter, Boss Hunter and Iron Discipline accounts end with
  thousands to spare. Stages 11–17 take 18–30 minutes, 18 and 19 are small
  walls, and Stage 20 falls after about 7.8 hours at ×1 (10.5 in Milestone
  4). The next wall is the end of growth: by about Stage 18 the squad is at
  6★ level 100 with its gear at 6★ +20, and from Stage 21 a stage takes two
  to three hours. Milestone 6 refits the curve past Stage 10 (question O2).
- The simulator spends Skill Points: a fixed plan of notables and keystones
  by the shortest way, then the minors it has, then every star it can reach,
  the battle branches first (`--no-tree` to compare).
- **Shorter first bosses.** In Stages 1, 2 and 3 the bosses of waves 50 and
  100 have 60%, 80% and 90% of their HP (`EARLY_BOSS_HP`); from Stage 4 on
  nothing changes. In the simulator the first boss (Stage 1, wave 50) now
  takes about 1.4 minutes at ×1 instead of 2.2, and the Stage 1 boss 1.8
  instead of 3.2. A player who never touches gear no longer gets stuck at
  the end of Stage 1: one in ten such accounts needed an hour or more for
  Stage 1, now none needs more than about 35 minutes. The prologue plays
  exactly as before.
- **The new enemies** keep the strength of the old shapes where they take
  their place (the Footsoldier the grunt's, the Thrall the brute's, the
  Skitterfang the stalker's, the Cultist the hexer's, the Husk the
  mender's); the Wretch, Marauder, Lurker and Archer are new variations
  around them. With the old shapes' numbers in their place the simulator
  measures the same pace.
- **Pace in real time:** with ×2 from Stage 2, the first ten stages take
  about 2 hours of real time instead of 3.5. Details under "Pacing" in
  `docs/BALANCE.md`.
- The simulator's player now keeps the gold for an ascension that is ready
  before it shops: with the wave shelf restocking every 20 waves it had been
  spending that gold first.

## [0.0.1-m4] — Milestone 4: Quests, Challenges, Events and the Merchant

The march now has goals and a calendar. The **Path of the Raider** leads a
new player through the first hours one step at a time and ends its first
chapter with **Raijaku, Storm Oni**: a first Legendary that does not depend
on summon luck. Daily and weekly quests, six challenge chapters and five
rotating events pay out Gems, shards and materials, and the **Merchant** sells
what the drops do not bring, for Gems and Gold only. Time away pays more
through camp upgrades bought at the Merchant. Saves carry over.

This release also holds the pass made after the Milestone 3 test, when Heroes
and Inventory felt overwhelming: every feature in the side menu opens a
full-screen menu with an overview first and the details one level down,
Heroes became **Raiders**, and the squad can be arranged by drag and drop.

### Added

- **Path of the Raider.** A questline in three chapters (The Broken Banner,
  Storm over the Wilds, The Echo of the Gate, 30 steps) that shows one step
  at a time: clear waves and stages, summon, fill the squad, wear and upgrade
  gear, ascend, awaken, reach a Commander level or a squad power. A box under
  the income box on the battle screen shows the step, its progress and a
  Claim button; its tooltip says where to go and how. Chapter I ends with
  Stage 3 and Raijaku, who arrives with a reveal of his own (Add to squad,
  See in Raiders, Later); Chapters II and III end with Mythic Shards.
- **Quests** (Commander level 5): the Path with all its chapters, five daily
  and five weekly quests, and a chest for each full set. Dailies reset at
  local midnight and weeklies on Monday, with countdowns; anything finished
  but left unclaimed is paid out at the reset.
- **Challenges** (from the start): 68 long-term goals in six chapters —
  Campaign, Collection, Power, Forge, Summoning and Mastery — claimable in any
  order, with "Claim all". Each chapter says what to do for its next tier.
- **Events** (Commander level 12): five events on a fixed four-week local
  calendar. Gold Rush (double gold), Summoner's Tide (Arcane Shards call a
  Legendary twice as often), Champion Trials, Forge Festival (gear upgrades
  40% cheaper, twice the gear drops) and Boss Hunt. Each counts points for
  its own actions and has a reward track of eight tiers. The menu shows the
  running event, its rules, the track and the next four events with dates.
- **Merchant** (Commander level 10): an hourly shelf (turns over every full
  hour) and a daily shelf (turns over at 0:00 German time) with four offers
  each: shards, tomes, Star Ore, Aether and Soulfire for Gems or Gold. Gold
  prices follow what a wave pays where the squad stands, so the Merchant
  stays worth visiting. Each offer sells once per turnover.
- **Camp upgrades** at the Merchant, for Gems: "Longer watch" (the camp keeps
  marching for 1 h, up to 48 h, while the game is closed) and "Sharper
  sentries" (its share of battle income, 5% up to 20%).
- **Gems**, the reward currency: from every fifth Commander level, quests,
  challenges, the Path and events; spent at the Merchant.
- **Badges** on the side menu count the rewards waiting in Quests,
  Challenges and Events. Claimed rewards and purchases rise from the button
  with a sound; chests and the camp have their own.
- The **Commander tooltip** in the top bar shows what the next level brings
  and which menu opens next.
- **Drag and drop in Raiders.** Drag a champion onto a squad slot to put it
  in the squad (it takes that place, and whoever stood there goes to the
  bench) or to swap two members. Drop a squad member on a bench card to trade
  places, or on empty roster space to take it off the squad. The champion
  follows the pointer, the target lights up, and Esc lets go. A click still
  opens the champion, and the arrows still swap neighbours.
- **Affinity and role at a glance.** Every roster card and squad portrait
  shows its affinity (lower left) and role (lower right).

### Changed

- **Raijaku answers no shard** any more: he joins only through the Path.
- **Heroes is now Raiders**: the side menu, the menu title, the tooltips and
  the tour.
- **Full-screen menus.** Heroes and Inventory no longer open as windows over
  the battle. Like the Summoning Gate, each menu has its own backdrop and a
  header with its title, a strip that shows the running battle (stage, wave,
  the squad's health and what it is doing) and a close button. The battle
  keeps running behind a menu, out of earshot, and the menus play the camp
  music. Esc goes up one level (a picker, a champion, an open list) and then
  back to the battle.
- **Heroes.** The menu opens on the roster: the squad on top with bigger
  slots and swap arrows, then the champions as large cards. Filters are
  drop-downs (rarity, role, affinity, sort), and unsummoned champions only
  show when you tick "Show unsummoned". A click opens one page per champion:
  portrait, level, power and the squad button on the left, and three tabs on
  the right: **Overview** (stats, Ascend and Awaken, lore), **Skills** and
  **Gear**. The arrows at the top, or the arrow keys, go to the next champion.
- **A champion's gear.** The Gear tab shows the six slots, the active sets and
  what the gear adds. Clicking a slot turns the tab into the picker for that
  slot, ranked by power gain; "All gear" goes back.
- **Inventory.** The bag fills the left, with drop-down filters (slot, rarity,
  set), "Hide worn" and sorting. The right side shows the chosen item, or a
  short guide to the armoury and its materials. The item panel puts the
  workshop in tabs (Upgrade, Enhance, Awaken), so one action shows at a time,
  and "Equip on…" lists the champions with the power each would gain.
  Selling or salvaging many items at once is a mode you enter ("Sell or
  salvage many").
- **Battle screen.** The side menu shows what you can open in big rows; the
  features still locked sit small and grey at its foot, with the level that
  opens them. The Battle entry is gone: the battle is what you see when no
  menu is open. Hero cards drop the stars, role icon and slot number (stars,
  role and stats are in the portrait's tooltip). The permanent "Click an enemy
  to focus it" note moved into the Pause tooltip; the tour still teaches it.
  A currency you have none of is dimmed. The squad panel and empty squad slots
  open Heroes.
- **Tour.** "Fill the squad" first points at a champion to open, then at
  "Add to squad"; "Growing stronger" points at Ascend on the champion's page.

### Fixed

- Hovering a price shows the currency and what it is for in the game's own
  tooltip, not the browser's.

### Balance

- **What M4 adds to the pace**, measured with the simulator (every starter,
  two seeds): a player who claims everything and shops clears Stage 10
  after about 3.7 hours of play at ×1 instead of 4.05 (about 8% sooner) and,
  playing at ×2 from Stage 10, stands in Stage 13–14 after four hours
  instead of Stage 12. Raijaku joins after about 1.2–1.4 hours. The enemy
  curve is unchanged.
- **Warlords and stage bosses have 35% more HP** (warlord 55 → 74, stage
  boss 70 → 95 times the enemy base). With the new rewards the squads came
  to the bosses stronger and beat them in 1.4 and 1.9 minutes; they now take
  about 2 and 2.7 minutes again, as asked after Milestone 1 (2–5 minutes).
  The prologue's fights play exactly as before.
- **Rewards lean on Gems.** Shards from quests, challenges and the Path are
  few and come at milestones, so the first hour still runs on the waves:
  early challenge tiers pay Gems only, the Path's first chapter gives 5 Stone
  and 2 Arcane Shards. In all, the challenges pay 7,240 Gems, the Path 1,270,
  a full day of quests 90 and a full week 430.
- **Merchant prices**: an Arcane Shard 75 Gems (three for 200 on the daily
  shelf), an Astral Shard 400, a Mythic Shard 900. The camp upgrades cost
  150–2,500 Gems a tier (12,000 for all of them), so Gems stay scarce for
  weeks.
- **Power goals** follow the measured squad power: 10,000 in the Path's first
  chapter (between Stage 2 and 3), 28,000 in the second (Stage 6–7), and the
  Power challenge from 1,500 to 95,000. Squads currently top out between
  about 80,000 and 100,000, somewhere in Stage 19–24, before the skill tree.
- **Simulator** (`npm run sim`): now pays the gold enemies drop as they fall,
  as the game always has (about two thirds of all gold; `--no-kill-gold`
  for the old model), and plays the Milestone 4 systems: claims everything,
  buys the camp upgrades first and then shards, tomes and materials. Its
  calendar assumes three hours of play a day (`--day-hours`); `--no-rewards`
  plays without quests, challenges, Path, events and Merchant.

### Removed

- The Heroes and Inventory windows, the Battle entry of the side menu.

## [0.0.1-m3] — Milestone 3: Gear and Inventory

Champions now wear gear: six slots, fourteen sets, drops from the waves and a
workshop to upgrade, enhance and awaken it. The first batch of drawn champions
replaces eighteen placeholders, and every screen wears the chosen style,
Glass & Ember. Saves carry over: replaced champions keep their progress under
their new names, and a save from before gear finds the gear its cleared waves
would have dropped.

### Added

- **Gear.** Weapon, helmet, chestplate, gauntlets, boots and shield, in four
  rarities and 1–6 stars. An item has a main stat and up to four substats
  (rarer items start with more). Gear drops once the Inventory opens at
  Commander level 3: one normal wave in eight, every elite wave, two items
  from the wave-50 boss and three from the stage boss (a star higher). Each
  stage features a few sets that drop more often.
- **Fourteen sets.** Two-piece: Warcry, Ironhide, Immortal, Swiftfoot, Keen
  Eye, Executioner, Truesight, Warding. Four-piece: Bulwark, Ember Guard,
  Lifedrinker, Relentless, Retaliation, Stunlock. Besides stats they bring
  battle effects: healing over time, shields, burns, lifesteal, extra turns,
  counterattacks and stuns.
- **Upgrade, enhance, awaken.** Upgrade to +20 with Gold; from +8 an attempt
  can fail, but a failure never destroys or downgrades the item and raises
  the chance of the next attempt. A substat is added, or boosted, at +5, +10,
  +15 and +20. Enhancing raises the star tier with Star Ore and Gold;
  awakening adds blue stars with Aether Crystals.
- **Inventory window.** A bag of 300 items with filters (slot, rarity, set),
  sorting, materials, auto-sell for low rarities, locking, selling and
  salvaging one item or many at once (precious items ask for a second click),
  and Auto-equip for the squad.
- **Item panel.** Stats with the quality of every roll, set progress, who
  wears it, and the three workshop actions with their prices. "To +N"
  upgrades to the next substat level in one go.
- **Gear tab in the Heroes window.** Six slots, active sets and what the gear
  adds, with Auto-equip and Unequip all. Clicking a slot opens a picker
  ranked by power gain, with a full before/after comparison and the sets an
  item completes or breaks.
- **Drops in battle.** A pillar of light in the rarity colour, a sound by
  rarity and a toast with the item's art. The side menu counts new items.
- **Star Ore and Aether Crystals**, from salvaging gear, elites and bosses.
- **Gear hint at a wall.** When the squad is beaten with empty gear slots the
  bag could fill, the Training Grounds offer Auto-equip.
- **18 drawn champions** replace placeholders of the same rarity: Azhara,
  Bronzebark, Grimswick, Isolde and Seraphine (Epic); Darius, Elowen,
  Fenrik, Kaida, Myrr and Rikkit (Rare); Aldric, Borik, Flint, Murruk, Nemi,
  Runa and Tink (Common). Their kits keep the numbers of the champions they
  replace, with names, effects and lore that fit the art.
- **Starters:** Bronzebark, Seraphine, Isolde and Grimswick, and they speak in
  the prologue.
- **Studio ident.** The game opens on a short PALLY GAMES ident with its own
  sound. In a browser it waits for the first click or key press, because
  browsers do not let a page play sound before that; then the main menu
  follows with its music.
- **Main menu sound.** A night at the Raider camp (night sounds and the
  crackling fire), thunder that follows the rift's lightning, the rush of
  falling Gate shards, and a drawn sword when you leave for the march.
- PALLY GAMES in the credits and on the title screen.

### Changed

- **UI style B, Glass & Ember, on every screen:** smoked-glass panels with
  thin cool lines; ember marks actions, the current selection and progress;
  titles in spaced capitals. Battle, Heroes, Summon, prologue, starter pick,
  tour, main menu and panels.
- **Champion stats and power include gear** everywhere: the detail view, the
  collection, the squad bar and the battle. Stat tooltips say how much comes
  from gear.
- **Champion art** comes in folders named `<Rarity> <Name>` (for example
  `Epic Azhara`), 32×32 only. Champions still without art use Flint's sprite
  with a colour of their own; the 64×64 placeholder is retired.
- **Path of the Raider** (Milestone 4) will end with Raijaku, Storm Oni.
- **Main menu music** rewritten as an epic theme: brass, horns, choir, war
  drums and driving strings. It swells in with the opening and its first hit
  lands with the sword in the logo.
- **Hidden tab:** while the game's tab is not visible, the battle fights at
  normal speed (×1). The chosen speed returns when you come back.
- Locked menu entries say which Commander level or milestone opens them.
- **Balance tools:** `npm run sim` plays with gear (`--gear none|auto|full`
  compares habits) and prints the pacing table (`--table`). `npm run tune`
  aims at the approved pace and checks every stage against the next one, so
  a fitted boss cannot leave the next stage a wall.
- Save version 4.

### Fixed

- Battle sounds no longer play while the Summon screen is open; the stage
  ambience gives way to the Sanctum's music.
- The main menu was silent: its music was blocked by the browser until the
  first click, which usually left the menu straight away.
- Text in the Summon screen's chances panel no longer touches the frame.

### Balance

All gear numbers are in `src/data/gear.ts`; how they work is in
`docs/BALANCE.md`.

- **Enemy curve refitted for gear.** With gear, simulated squads were about
  four stages ahead after 3 hours (midway through Stage 10 instead of Stage 6
  on average), so stages 1–10 were refitted to the pace approved after
  Milestone 2: the typical account clears a stage in 22–29 minutes and
  reaches ×2 speed after about 4 hours (slower accounts 26–33 minutes and
  about 5 hours). Enemy multiplier at the start of stages 1–11: 0.55, 2.85,
  4.3, 6.0, 7.8, 8.7, 9.5, 10.3, 11.1, 11.9, 12.7 → 0.55, 3.21, 5.69, 6.49,
  8.01, 11.01, 11.53, 16.12, 16.5, 17.66, 21.39. It rises in steps, as squads
  do (gear star tiers, ascensions). A player who ignores gear meets walls
  early: the middle of Stage 4 after 3 hours instead of Stage 8.
- **Materials from waves:** elites drop 2 Star Ore (+1 per stage), the
  wave-50 boss 8 Star Ore (+4 per stage) and an Aether Crystal, the stage
  boss 20 Star Ore (+8 per stage) and 2 Aether Crystals (+1 per stage).
- **Away rewards** stay within 5–20% of active earnings: the share starts at
  5% and grows 5% → 7.5% → 10% → 12.5% → 15% → 20% with the upgrades that
  arrive in Milestone 4 (was 1% → 20%). The time cap is unchanged (1 h at the
  start, up to 48 h).
- The new champions keep the numbers of the placeholders they replace, so the
  roster swap does not change the pace.

## [0.0.1-m2] — Milestone 2: Champions and Summoning

The game now starts the way it is meant to: with a story, one champion and a
squad to build. Saves from the Milestone 1 test build start over (settings are
kept), because that build handed out every legendary.

### Added

- **Main menu.** An animated dusk scene: the Raider camp on a cliff, the rift
  valley and the broken Gate of Echoes, with moving clouds, mist, firelight, a
  waving banner and a logo that assembles itself. Continue, New Game, Settings
  and Credits; mouse or keyboard.
- **Prologue.** A short, skippable delve into the Vault of Echoes with four
  veteran raiders: narration, dialogue, three scripted fights with hints, and
  a finale against the Echo Warden that ends in the Riftbreak.
- **Starter choice.** Pick one of four Epic champions (attacker, defender,
  support or controller) to start with, name your Commander and receive your
  first shards.
- **Guided tour.** Step-by-step pointers through the wave tracker, the squad
  bar, pause and speed, the first summons, the Heroes window and filling the
  squad. Skippable at any step; continues where you left off after a reload.
  One-off tips explain training, Starstones and affinities when they first
  matter.
- **Heroes window.** Your collection with filters (rarity, affinity, role) and
  sorting, locked silhouettes for champions you have not summoned yet, a
  detail view with stats, skills and lore, and a squad strip to place and
  reorder up to five champions.
- **Champion growth.** Ascend with Starstones (bosses of waves 50 and 100
  only) to raise the level cap, awaken with Soulfire for blue stars, and
  upgrade skills with tomes. Each action shows its cost, says why it is
  refused, and has its own animation and sound.
- **40 champions.** 15 Legendary, 11 Epic, 8 Rare, 6 Common. Twelve
  legendaries have their own art; the other 28 use the Placeholder Champion
  with a colour of their own until their art arrives.
- **Summoning.** The Sanctum of Echoes with four shards (Stone, Arcane, Astral,
  Mythic), their chances and guarantee counters on screen, ×1 and ×10 summons,
  and a summon sequence whose light climbs through the rarity colours.
  Champions you already own come back as Soulfire. A header strip shows the
  running battle while you summon.
- **Affinities.** Might beats Guile, Guile beats Arcana, Arcana beats Might;
  Rift is neutral. Every champion, enemy and stage has one, shown by an icon.
  They replace the element wheel; elements now only colour skills.
- **Shards and materials from play.** Elite waves, both bosses of a stage and
  every player level pay shards; bosses also pay tomes and Soulfire. Drops
  appear as toasts on the battlefield.
- **Original music.** Six tracks made for the game: main menu, prologue,
  battle, boss waves, camp and summoning.
- **Hover help on the battlefield.** The buff and debuff icons above every
  fighter show what the effect does, how many stacks and how long.
- **64×64 sprites** are supported next to 32×32 and stand the same height.
- **Three interface style proposals** to choose from, with screenshots, in
  `docs/design/ui-options/`.
- **Testing tools (T):** grant Soulfire, shards and tomes, unlock every
  champion, unlock all speeds, end the tour.
- **Tooling.** `npm run sim` now plays a fresh account from the starter choice
  onward; `npm run tune` fits the enemy curve to pacing targets; `npm run
  music` renders the soundtrack. Tests for summoning, growth rules, rewards
  and saves.

### Changed

- **Pause** no longer freezes the picture: the current move finishes, then
  both sides hold their idle stance.
- **Battle speed** ×2 and ×3 are unlocked by progress instead of being
  available from the start. Locked buttons say which stage unlocks them.
- **A hidden browser tab keeps fighting.** Only closing the game counts as
  being away.
- **Away rewards** are now a small share of active earnings for a capped time,
  in upgradeable tiers; the upgrades arrive with Milestone 4.
- **Auto-retry** looks at how close the lost fight was: after a near win the
  squad retries almost at once, after a hopeless one it trains longer first.
- **A new game** has no champions until the starter choice; the Milestone 1
  roster of twelve legendaries is no longer handed out.
- The top bar shows the Commander's name, Starstones and Soulfire.
- The two music tracks that came with the repository are no longer shipped
  (not cleared for commercial use).

### Balance

All numbers are in `src/data/` (`balance.ts`, `scaling.ts`, `enemies.ts`,
`summon.ts`, `economy.ts`).

- **Measured pace** (simulator, fresh accounts, ×1): a stage takes about
  25–35 minutes, a normal wave about 13 s, the wave-50 boss about 2 minutes,
  the stage boss 2–4 minutes; ×2 speed arrives after roughly 4–5 hours. The
  table is in `docs/BALANCE.md`.
- **Enemy base** HP 260 → 210, ATK 220 → 260 (DEF 60, SPD 92 unchanged), and a
  new, much flatter stage curve (`STAGE_START_MULT`) fitted to a squad that
  starts with one Epic. Normal waves take about 10–20 s at ×1.
- **Wave sizes:** 1–2 enemies on waves 1–3, 2–3 up to wave 8, 3–4 up to wave
  60, 3–5 after that.
- **Boss fights last minutes.** Stage boss HP ×14 → ×70 and ATK ×0.95 → ×0.3;
  warlord HP ×10 → ×55 and ATK ×1.0 → ×0.35; elite HP ×4 → ×8 and ATK ×1.25 →
  ×0.85. Boss enrage starts after 300 turns (was 150) at +1.5% damage per turn (was +2%); the
  hard stop for a wave is 900 turns (was 400).
- **Champion XP** needed per level is now `40 + 12 × level²` (was
  `40 + 30 × level^1.55`): similar early on, slower at high levels, so levels
  stay close to the star caps instead of far ahead of them.
- **Training** pays 40% of the wave's XP (was 20%) and 25% of its gold (was
  20%), so a wall is broken sooner.
- **Auto-retry** needs between +3% and +30% squad power depending on how much
  of the enemy was left, or retries after 40 training rounds (was a fixed +3%
  or 12 rounds).
- **Affinity:** +25% damage and +15 crit chance with the advantage, −20%
  damage at a disadvantage.
- **Speed unlocks:** ×2 on reaching Stage 10, ×3 on reaching Stage 50.
- **Away rewards:** tier 0 is 1% of active earnings for at most 1 hour. Tiers
  go up to 48 hours and 20%.
- **Summon chances:** Stone 62% Common / 33% Rare / 5% Epic (an Epic within
  40); Arcane 79% Rare / 20% Epic / 1% Legendary (within 120); Astral 95% Epic
  / 5% Legendary (within 30); Mythic 90% Epic / 10% Legendary (within 12).
  Duplicates pay 2 / 6 / 30 / 150 Soulfire by rarity.
- **Ascension** costs 10 / 30 / 80 / 200 / 500 Starstones for 2★ to 6★, plus
  gold. **Awakening** costs the duplicate value of the rarity times 1 / 1.5 /
  2 / 3 / 4 / 6 per blue star, for +5% HP, ATK and DEF each. **Skill
  upgrades** cost one tome of the champion's tier and a rising gold fee.
- **Drops:** the wave-50 boss pays 15 Starstones (+5 per stage), the stage
  boss 35 (+10 per stage); shards, tomes and Soulfire as listed in
  `economy.ts`. Every player level pays a Stone Shard.
- **Starter:** the chosen Epic at level 1 plus 10 Stone Shards and 1 Arcane
  Shard.
- Pacing for this milestone is provisional; it will be refitted when gear and
  the skill tree add growth.

### Removed

- The element advantage wheel (replaced by affinities).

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
