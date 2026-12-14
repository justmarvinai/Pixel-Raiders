# Pixel Raiders — Art & Feel Direction

The goal is a directed indie RPG, not a web app and not generic AI output.
These rules apply to everything drawn in code and every animation.

## 1. Look

- **Forged iron over a dark-fantasy world.** The interface is dark iron cut
  into slanted blades with glowing ember edges, like a forge or a war camp;
  ember orange marks what the player acts on. Saturated colour is reserved for
  rarity, affinities and damage, and the world itself (backdrops, champions,
  effects) carries the rest.
- **Chunky sprites over finer backdrops.** Champions are 32×32 sprites shown
  large (about 6× at 1080p). Backdrops use a finer pixel (about 3×) so they sit
  behind the action, as in the battle-screen reference.
- **32×32 for every unit.** Champions and enemies are 32×32 (the owner's
  choice). In cards and portraits a sprite is drawn at a whole-number scale,
  centred, and cropped towards the head if it does not fit. Never scale a
  sprite by a fraction. (The pipeline still accepts 64×64 art, drawn at half
  the scale so it stands the same height, should that ever return.)
- **One placeholder, many champions.** Champions without art yet (11 of 41)
  share Flint's sprite, the placeholder model, and are told apart by a
  per-champion tint (multiply), light enough that the sprite's shading
  survives. Real art replaces the tint one champion at a time
  (`docs/CONTENT.md`, "New champion art").
- **Supplied art is the star.** Champion sprites, gear icons and the VFX
  library carry the colour. UI chrome stays restrained so they pop.
- **Gear icons are pixelated to fit.** The supplied gear paintings are reduced
  in the pipeline to 48×48 with a 40-colour palette and no dithering, shown at
  1×, 2× and 3×, so they read as pixel art but stay recognisably the originals.
  Set emblems become 32×32 with 16 colours and a dark outline.

### Core palette

| Use | Colours |
|---|---|
| Ink / deepest | `#0d0a08` `#16110e` |
| Iron, dark to light: plates, blades, tracks | `#1d1814` `#2a221c` `#3d3229` `#5a4a3b` |
| Ember: actions, the current selection, progress, headings | `#4a1c0b` `#9c3a12` `#f0712c` `#ffcf9a`, dark text on it `#1f0e05` |
| Brass: sub-headings, information | `#3a2a14` `#8a6a3a` `#dcb46a` `#f6e2b8` |
| Gold: currency, stars, the boss's crown | `#ffc44d` |
| Text (ash) | `#eadfcb`, muted `#a8987f`, faint `#6b5b4a` |
| Positive / heal | `#8fe36a` |
| Danger / damage | `#ff6b5a` |
| Info / mana | `#4fb3ff` |

| Rarity | Colour |
|---|---|
| Common | `#c9d0dc` |
| Rare | `#6bb8ff` |
| Epic | `#c79bff` |
| Legendary | `#ffc857` |
| Mythical (gear and artifacts) | `#ff4b4b` |
| Awakened (blue star) | `#4fe0ff` |

| Affinity | Colour | Icon |
|---|---|---|
| Might | `#e0503c` | `af_might` |
| Guile | `#4cc46a` | `af_guile` |
| Arcana | `#4c9cf0` | `af_arcana` |
| Rift | `#a56cf0` | `af_rift` |

Affinity is always shown as icon plus colour (a pip above units on the field,
a badge on cards), never colour alone. Source: `src/data/affinities.ts`.

| Shard | Colour |
|---|---|
| Stone `#b9c2cf` · Arcane `#4c9cf0` · Astral `#b46cff` · Mythic `#ffb52e` |

Element colours remain for skill tiles and effects only (cosmetic):

| Element | Colour |
|---|---|
| Fire `#ff6b3d` · Frost `#6fd3ff` · Nature `#6fd36f` · Storm `#ffe14f` · Light `#fff2b8` · Shadow `#a070ff` |

### Pixel-art rules for generated art

- Limited ramps (4–6 shades per hue), hue-shifted shadows, no pure greys.
- One light direction (top-left) across UI frames and backdrops.
- Dithering only for large gradients (skies, fog), using ordered patterns.
- Dark outline on interactive UI and on sprites; none on far backdrop layers.
- Atmospheric perspective: far layers are lighter, cooler and lower contrast.
- No blur, no soft gradients, no anti-aliased edges on pixel art.
  `image-rendering: pixelated` everywhere.

### Generated scenes

- **Stage backdrops** (`tools/art/backdrops`): six parallax layers per theme,
  one theme per stage of the first cycle, each with a palette of its own: the
  green Plains, the deep greens of Whisperwood, the ochre Dunes, the crystal
  blues of Hollowdeep, the murky teal of Mirefen, the white and blue-violet
  of Frostspire, the charcoal and lava of Emberfall, the slate sea of the
  Sunken Coast, the moonlit indigo of Gravemoor and the ivory and gold of
  Skyreach. The ground band where units stand stays calm and mid-valued on
  every theme, so dark enemies and bright champions both read. Later cycles
  reuse the art under another light (`CYCLE_LOOKS`), so each theme is drawn
  once, in its own base light.
  The **Vault of Echoes** (prologue) joins the stage themes in three
  chambers that go deeper and stranger: **the Sealed Door** (`vault_gate`,
  the great sealed door at the foot of the stair, torchlit), **the Echoing
  Deep** (`vault_deep`, a flooded cavern where rift crystal has grown into
  the stone) and the Warden's hall (`vault`: cold stone arches, torches and
  violet rift lightning). All three are darker and more enclosed than any
  open-air stage.
- **Story panels** (`tools/art/story`): the prologue opens and closes with
  painted panels in three or four parallax layers that slowly slide while
  the caption types out beneath, with drifting CSS particles (golden motes,
  falling shards, embers, snow, rift sparks). Same palette discipline as the
  title scene: banded light, dithered edges, no gradients.
- **Main menu** (`tools/art/title`): one dusk scene in many depth layers, the
  Raider camp on a cliff in front, the rift valley below, the broken Gate of
  Echoes on the horizon. The layers are separate so the screen can move them:
  parallax on the mouse, drifting clouds and mist, a pulsing gate with
  flickering rift light and floating shards, a campfire with embers, a waving
  banner, a swinging lantern. The logo assembles in three parts (word, sword,
  word). It must read as a place, not as a wallpaper behind a menu.
- **Sanctum of Echoes** (`tools/art/summon`): the summon chamber at backdrop
  density (640×360 at 3×), in warm stone and dark iron under the purple rift
  sky. Static layers (hall, gate ring, dais) are full colour. Everything that is light is drawn **white** on its own layer
  (`tint: true` in `summon.json`: gate runes, floor runes, floor light, glow,
  beam, portal veil, burst, sparks) and is coloured at runtime and blended
  additively. That is what lets one set of art glow in the shard's colour
  while idle and climb through the rarity colours during a summon. The brazier
  flames are a full-colour strip and are always lit.

## 2. UI

The style is **Ember**, chosen by the owner from the second round of concepts
in `docs/design/ui-concepts/` (`c2-ember.png`, a fantasy take on Shatter) and
applied to every screen after the Raids milestone. Frames are drawn by
`tools/art/ui/frames.ts` (`npm run art`) and listed with their sizes in
`public/assets/ui/frames.json`; colours are the CSS variables at the top of
`src/ui/styles/base.css`.

- **Forged blades.** Buttons, tabs, menu items, nameplates and banners are
  iron blades that lean right, all cut at one angle (the slant is a third of
  the height), lit along the top and edged in ember. A blade is always shown
  at exactly three times its frame height (a 20-pixel button is 60 px tall),
  so its rows never repeat into stripes; a bigger button uses the bigger
  frame (`button_l`), never a stretched one.
- **Iron plates for everything else.** Panels and windows are dark iron
  plates with a lit top edge and an ember line along the bottom. Boxes inside
  them are insets (`inset`, `well`) or nothing at all.
- **Ember means "act here".** Ember orange is kept for the main button, the
  open tab, the selected speed, the current selection (outline, glow, the
  tutorial ring), progress bars and headings. Iron buttons are for secondary
  actions, red for destructive ones. Brass is for sub-headings and
  information.
- **Glow means "look here".** A menu blade with something waiting gets an
  ember edge and a round ember badge on its tip, the count centred in ink.
  Few things glow at once.
- **Rarity lights the card.** Champion cards are iron plates lit in the rarity
  colour; Legendary squad cards have a gold edge, and a card on low health
  turns its top edge red.
- **Artifacts are objects, framed by rarity.** Each of the sixteen artifact
  icons is a 16×16 drawing of the thing it is named after
  (`tools/art/ui/icons-artifacts.ts`), shown at 2× in a small frame of its
  rarity colour wherever it is worn (squad cards, roster tiles, raid places)
  and at 8–9× on a rarity plate when one is revealed. The rarest carry their
  rarity in the drawing too: the Crown of the Void in deep purple, the
  Worldheart Shard in Mythical red.
- **The battlefield is the whole screen.** The battle is drawn edge to edge
  and the HUD floats on it in forged pieces: the commander and the menu blades
  down the left, the stage banner (stage number, name, wave bar, next elite
  and boss) at the top centre, currencies and the next goal top right, the
  squad cards along the bottom with each portrait breaking out of its card,
  and the battle controls (speed, auto skills, pause) bottom right. Raids and
  the prologue use the same pieces: a nameplate top left (`hud-plate`),
  controls top right, the squad cards at the bottom.
- **Window titles are nameplates.** A window's title sits on a forged
  nameplate that straddles its top-left corner; the close plate sits on the
  top-right corner, level with it, so it never covers the text.
- **One ember button per job.** The main action of a window, panel or tab is
  ember (Collect, Fight, Upgrade, Pause and enter); secondary actions are iron
  (Stay, Suggest, Clear, To +5), and a list of repeated actions (Buy on every
  shelf, the skill upgrades) stays iron so the page is not a wall of orange.
  Destructive choices (reset, start over, remove from the squad) are red, and
  a window that asks about one offers the safe choice in ember.

### Calm menus

Added after the Milestone 3 test, where Heroes and Inventory felt
overwhelming. These rules apply to every menu, the ones to come included.

- **One thing on screen.** A side-menu feature opens a full-screen menu with a
  quiet backdrop of its own; the battle shows only as the one-line strip in
  the header.
- **Overview first, detail on demand.** A menu opens on a list (the roster,
  the bag). A card carries only what you need to pick it (art, name, level,
  stars); the rest is one level down (a champion's page, an item's panel) or
  in a tooltip.
- **One work area at a time.** Tabs split a page (Overview / Skills / Gear;
  Upgrade / Enhance / Awaken) instead of stacking every section.
- **Controls stay out of the way.** Filters are drop-downs, not rows of chips;
  a rare job (selling many items) is a mode you enter; small actions are text
  links. Ember pulses only for the one thing the player should do now.
- **Up one level.** "Back" links and Esc climb one level; the close button
  and Esc at the top return to the battle.
- **The battle screen shows the fight.** Name, stars, level, health, turn
  meter, skills and statuses on the hero cards; role and stats in tooltips.
  The cards' stars are an 8-pixel drawing of the usual star (`star_small`),
  so six fit beside the level.
  Locked features sit small and grey at the foot of the side menu, and a
  currency you have none of is dimmed.
- Buttons are blades with four states: idle, hover (brighter, ember glow),
  pressed (the label drops 3 px) and disabled (grey iron, faint label).
- Type: **Jersey 25** for words and numbers, in normal case: 22 px body
  text; names, headings and buttons are set apart by colour (headings ember,
  sub-headings brass), not by a fake bold. It replaced Pixelify Sans, which
  was hard to read in long lines. The text face (`Raider Text` in
  `base.css`) is Jersey 25 set 4% larger, with the line metrics the layout
  was built on. Numbers (`.num`) are a touch larger than the words around
  them. No spaced capitals. In the battle scene, labels and damage numbers use
  **Jersey 10** and the skill call-outs **Jacquard 24** (blackletter), which
  also names the champion in a summon reveal; the logo and the studio ident
  are their own art. The battle-scene fonts are drawn at whole multiples of
  their pixel grid so glyph edges stay sharp. Fonts are bundled (no CDN).
- Every currency, stat, affinity, role and status has its own pixel icon.
- Rarity is always shown by frame colour *and* a second cue: the name in the
  rarity colour, or a label.
- No browser defaults visible anywhere: custom cursor, custom scrollbars,
  custom tooltips, no text selection, no context menu.

## 3. Motion

Sprites are stills, so character is conveyed through timing.

| Principle | In practice |
|---|---|
| Anticipation | Lean back and squash 80–120 ms before a strike |
| Commitment | Fast lunge with afterimages; ease-out on arrival |
| Impact | 50–90 ms hit-stop, white flash on the target, VFX at contact |
| Reaction | Knockback slide, squash, shake; bigger for crits and big hits |
| Follow-through | Hop back to formation with a small settle bounce |
| Idle life | Breathing scale, slight bob, per-unit phase offsets |
| Camera | Shake scaled to damage; punch-in and backdrop dim for signature skills |
| Feedback | Damage numbers arc and pop; crits are larger, gold, with a burst |
| Reward | Coins burst from kills and fly to the counter; gear drops raise a pillar of light in the rarity colour (Common grey, Rare blue, Epic violet, Legendary gold, Mythical red) over the fallen enemies, staggered when several drop |

Rules:

- Nothing important happens without a visible and audible cue.
- Every battle animation honours the ×1/×2/×3 speed setting. Screens outside
  the battle (main menu, menus) run in real time.
- Screen shake and flashes have an intensity setting (accessibility).
- 60 fps on integrated graphics is the budget.

### Set-pieces

- **Boss intro:** music dips, warning banner, boss drops in, roar shockwave.
- **Stage clear:** slow-motion final blow, banner, march into the next biome.
- **Summon:** the shard rises into the gate ring and cracks, the runes light,
  the veil spins up and the beam builds. The light starts in a low rarity
  colour and steps up, one beat and one shake per step, to the best rarity in
  the pull, so a legendary is felt before it is seen. Then the burst and the
  reveal: one large card, or cards flipping onto a results board. Skippable.
- **Prologue staging:** each chamber opens with a title card. In dialogue
  the speaker hops forward with an emote and the others dim; in battle the
  raiders call out in pixel speech bubbles; the focus lesson points a bobbing
  gold arrow at its target. The Echo Warden speaks before it is seen: the
  field darkens and shakes with each of its lines.
- **Prologue finale (Riftbreak):** the field dims, the boss roars, a rift
  opens, the squad is pulled in, white flash, black.
- **Main menu opening:** fade from black with a slow camera tilt, the logo
  assembles with a flash, then the menu slides in. Any key skips it.
- **Level-up / ascension / awakening:** dedicated burst, never just a number
  change.
- **Raid entrance:** the arena does not scroll. The formation stands in its
  three rows, then the boss lands: dust, a white flash, the ground shakes,
  a roar and its banner.
- **Fury:** the boss roars, flashes red, the field flashes and shakes, and a
  red banner says how many stacks it has and what they do.
- **Raid chest:** at the end the try's chest stands alone, closed; it bursts
  open behind slowly turning rays (gold, red for the Mythic Hoard), the loot
  rises out of it one piece at a time, and a Mythical piece gets its own
  sound. A kill gets its own title.

### Raids

- **Arenas, not roads.** A raid arena is one composed view (`raid_forge`, The
  Worldforge: an obsidian forge in a volcano, its furnace behind the boss;
  `raid_soul`, The Soulthrone: a ruined cathedral in a starless dark, a throne
  of bone in turquoise soul-fire). Drawn like the stage backdrops, but shown
  still: the focal point frames the boss's head.
- **The boss towers.** Raid bosses are 32×32 art shown at 2.6 times a
  champion's size, and the champions stand a size smaller than in the march
  (5 screen pixels to the art pixel instead of 6) so eight fit in three rows.
  Both stay on whole-pixel scales.
- **Mythical is red.** `#ff4b4b`, hotter than the red of buttons and
  debuffs, used only for Mythical gear: its tile, its name and its place
  in a chest's loot. The ladder of chests (Iron, Silver, Royal, Golden, Mythic
  Hoard) is drawn in code (`raid_chest_<tier>` and `_open`, 32×32), each a
  step richer than the last.

## 4. Sound

- Layered: music bed, ambience bed, combat SFX, UI SFX.
- Music is original and generated from code scores (`npm run music`): one
  track each for the main menu, the prologue, battle, boss waves, camp and
  summoning. Music sits a little under the sound effects.
- Hits vary pitch slightly so repeats do not grate.
- Loudness scales down at ×2/×3 so fast play is not noisy.
