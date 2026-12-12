# Pixel Raiders — Art & Feel Direction

The goal is a directed indie RPG, not a web app and not generic AI output.
These rules apply to everything drawn in code and every animation.

## 1. Look

- **Dark fantasy storybook.** Deep navy and ink backgrounds, warm gold trim,
  parchment text, saturated accents reserved for rarity, affinities and damage.
- **Chunky sprites over finer backdrops.** Champions are 32×32 sprites shown
  large (about 6× at 1080p). Backdrops use a finer pixel (about 3×) so they sit
  behind the action, as in the battle-screen reference.
- **64×64 sprites stand the same height.** A 64px sprite (the Placeholder
  Champion, to judge whether future art moves to 64px) is drawn at about 3×, so
  it occupies the same space as a 32px champion with twice the detail. In
  cards and portraits it is drawn at a whole-number scale, centred, and
  cropped towards the head if it does not fit. Never scale a sprite by a
  fraction.
- **One placeholder, many champions.** The 28 champions without art share the
  Placeholder Champion and are told apart by a per-champion tint (multiply),
  light enough that the sprite's shading survives. Real art replaces the tint
  one champion at a time.
- **Supplied art is the star.** Champion sprites, gear icons and the VFX
  library carry the colour. UI chrome stays restrained so they pop.

### Core palette

| Use | Colours |
|---|---|
| Ink / deepest | `#0b0d1a` `#12152b` |
| Panel | `#1b2040` `#262d57` `#34407a` |
| Gold trim | `#7a4a1a` `#c8892a` `#f2c14e` `#fff0b0` |
| Parchment text | `#f4e9d0`, dim `#b9b2a0` |
| Positive / heal | `#3ecf6e` |
| Danger / damage | `#e5484d` |
| Info / mana | `#4fb3ff` |

| Rarity | Colour |
|---|---|
| Common | `#9aa3b2` |
| Rare | `#4f9dff` |
| Epic | `#b266ff` |
| Legendary | `#ffc640` |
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

- **Stage backdrops** (`tools/art/backdrops`): six parallax layers per theme.
  The **Vault of Echoes** (prologue) joins the stage themes: cold stone
  arches, torches and violet rift lightning, darker and more enclosed than any
  open-air stage.
- **Main menu** (`tools/art/title`): one dusk scene in many depth layers, the
  Raider camp on a cliff in front, the rift valley below, the broken Gate of
  Echoes on the horizon. The layers are separate so the screen can move them:
  parallax on the mouse, drifting clouds and mist, a pulsing gate with
  flickering rift light and floating shards, a campfire with embers, a waving
  banner, a swinging lantern. The logo assembles in three parts (word, sword,
  word). It must read as a place, not as a wallpaper behind a menu.
- **Sanctum of Echoes** (`tools/art/summon`): the summon chamber at backdrop
  density (640×360 at 3×). Static layers (hall, gate ring, dais) are full
  colour. Everything that is light is drawn **white** on its own layer
  (`tint: true` in `summon.json`: gate runes, floor runes, floor light, glow,
  beam, portal veil, burst, sparks) and is coloured at runtime and blended
  additively. That is what lets one set of art glow in the shard's colour
  while idle and climb through the rarity colours during a summon. The brazier
  flames are a full-colour strip and are always lit.

## 2. UI

The owner chose **B — Glass & Ember** from the three proposals in
`docs/design/ui-options/` (README there, `b-*.png`, and the working style in
`skins.patch`): near-black smoked-glass panels with thin cool-blue corner
brackets, ember orange only for what the player acts on, hero cards lit along
the top edge in their rarity colour, the stage name and wave tracker floating
on the battlefield, and spaced capitals for titles (blackletter stays on the
logo and skill call-outs). It is applied to every screen at the start of
Milestone 3; until then the rules below describe the current look.

- Frames are 9-slice pixel panels: dark fill, gold bevel, cut corners, small
  rivet/ornament details on primary windows.
- Buttons have four states (idle, hover, pressed, disabled) and physically
  depress by one art pixel.
- Type: **Jacquard 24** (blackletter pixel face) for titles and banners,
  **Jersey 10** for all other text and numbers. Both are pixel fonts and are
  only used at whole multiples of their pixel grid (Jersey 10 at 20/30/40 px,
  Jacquard 24 at 48/72/96 px) so glyph edges stay sharp. Fonts are bundled
  (no CDN).
- Every currency, stat, affinity, role and status has its own pixel icon.
- Rarity is always shown by frame colour *and* a second cue (stars, label).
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
| Reward | Coins burst from kills and fly to the counter; gear drops raise a rarity beam |

Rules:

- Nothing important happens without a visible and audible cue.
- Every battle animation honours the ×1/×2/×3 speed setting. Screens outside
  the battle (main menu, summon, windows) run in real time.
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
- **Prologue finale (Riftbreak):** the field dims, the boss roars, a rift
  opens, the squad is pulled in, white flash, black.
- **Main menu opening:** fade from black with a slow camera tilt, the logo
  assembles with a flash, then the menu slides in. Any key skips it.
- **Level-up / ascension / awakening:** dedicated burst, never just a number
  change.

## 4. Sound

- Layered: music bed, ambience bed, combat SFX, UI SFX.
- Music is original and generated from code scores (`npm run music`): one
  track each for the main menu, the prologue, battle, boss waves, camp and
  summoning. Music sits a little under the sound effects.
- Hits vary pitch slightly so repeats do not grate.
- Loudness scales down at ×2/×3 so fast play is not noisy.
