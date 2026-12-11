# Pixel Raiders — Art & Feel Direction

The goal is a directed indie RPG, not a web app and not generic AI output.
These rules apply to everything drawn in code and every animation.

## 1. Look

- **Dark fantasy storybook.** Deep navy and ink backgrounds, warm gold trim,
  parchment text, saturated accents reserved for rarity, elements and damage.
- **Chunky sprites over finer backdrops.** Champions are 32×32 sprites shown
  large (about 6× at 1080p). Backdrops use a finer pixel (about 3×) so they sit
  behind the action, as in the battle-screen reference.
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

## 2. UI

- Frames are 9-slice pixel panels: dark fill, gold bevel, cut corners, small
  rivet/ornament details on primary windows.
- Buttons have four states (idle, hover, pressed, disabled) and physically
  depress by one art pixel.
- Type: **Jacquard 24** (blackletter pixel face) for titles and banners,
  **Jersey 10** for all other text and numbers. Both are pixel fonts and are
  only used at whole multiples of their pixel grid (Jersey 10 at 20/30/40 px,
  Jacquard 24 at 48/72/96 px) so glyph edges stay sharp. Fonts are bundled
  (no CDN).
- Every currency, stat, element, role and status has its own pixel icon.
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
- Every animation honours the ×1/×2/×3 speed setting.
- Screen shake and flashes have an intensity setting (accessibility).
- 60 fps on integrated graphics is the budget.

### Set-pieces

- **Boss intro:** music dips, warning banner, boss drops in, roar shockwave.
- **Stage clear:** slow-motion final blow, banner, march into the next biome.
- **Summon:** altar, shard crack, escalating beam, flash, silhouette, reveal,
  stars. The colour can upgrade mid-animation.
- **Level-up / ascension / awakening:** dedicated burst, never just a number
  change.

## 4. Sound

- Layered: music bed, ambience bed, combat SFX, UI SFX.
- Hits vary pitch slightly so repeats do not grate.
- Loudness scales down at ×2/×3 so fast play is not noisy.
