# Code-drawn pixel art

`npm run art` regenerates everything here into `public/assets/`. Outputs are
deterministic and committed. Shared helpers are in `lib/canvas.ts`.
Style rules: `docs/ART_DIRECTION.md`.

## backdrops/ -> public/assets/backdrops/

One folder per theme id: the ten stage themes (`plains`, `forest`, `desert`,
`cave`, `swamp`, `tundra`, `volcano`, `coast`, `graveyard`, `citadel`), the
training ground (`training`), the three chambers of the prologue's Vault
of Echoes (`vault_gate`, `vault_deep` and `vault`, the Warden's hall) and the
two raid arenas (`raid_forge`, The Worldforge; `raid_soul`, The Soulthrone).
`BACKDROP=id npm run art -- backdrops` renders a single theme.

From Cycle II on the renderer multiplies the sky layer and the land layers by
the cycle's light (`CYCLE_LOOKS` in `src/data/stages.ts`: Dusk, Night, Blood
Moon), so a theme is drawn once, in its own base light.

- Every layer is a **960x320** transparent PNG, **seamlessly tileable in x**.
- The walkable ground plane starts at **y = 170** (the horizon) and runs to the
  bottom edge. Units stand with their feet between roughly y = 200 and y = 305.
- Layers, back to front, with parallax factor (ground = 1):

  | file | factor | content |
  |---|---|---|
  | `sky.png` | 0 | opaque sky, sun/moon, static. Top row colour is extended upward by the renderer |
  | `far.png` | 0.1 | distant silhouettes (mountains, dunes, cave wall) |
  | `mid.png` | 0.3 | hills, tree line, mid formations |
  | `near.png` | 0.6 | large features right behind the horizon (trees, rocks, ruins) |
  | `ground.png` | 1 | opaque from y = 170 down: the textured floor with scattered details |
  | `fore.png` | 1.4 | sparse dark foreground shapes hugging the bottom edge |

- `backdrops.json`: per theme `{ name, layers: [{file, factor}], horizon,
  ambient: '#rrggbb' (light tint for units), shadow: '#rrggbb' (ground shadow
  colour), particles?: vfx id }`.

The renderer shows the image at about 3x, anchored to the bottom, so roughly
the lower 260 rows are visible.

A raid arena has the same layers but is never scrolled: the renderer shows it
at scroll 0, so its composition only has to work for layer x 0..568, and
the focal point (the furnace, the throne) frames the boss's head near x 440.

## ui/ -> public/assets/ui/

- `icons.png` + `icons.json`: one atlas, `{ name: {x, y, w, h} }`.
- `frames/*.png` + `frames.json`: 9-slice frames, `{ name: {w, h, slice} }`
  drawn at 1x. The UI shows them at 3x with `border-image`.
- `sprites/*.png`: loose sprites (training dummy, cursor, ...) and the five
  raid chests, closed and open (`raid_chest_<tier>`, `raid_chest_<tier>_open`,
  32x32). Review sheets of the chests go to `.shots/ui/`.
- Raid icons in the same atlas: the chests' 16x16 icons (`ui/icons-raids.ts`,
  which also holds the chest looks the sprites are drawn from), the Raid Key
  (`ui/icons-items.ts`) and the menu entry (`ui/icons-menu.ts`). The rows use
  the existing glyphs.

## story/ -> public/assets/story/

The illustrated panels that open and close the prologue (`gate`, `shatter`,
`raiders`, `vault`, `skies`, `banner`; the captions are in
`src/data/intro.ts`). `PANEL=id npm run art -- story` renders a single panel;
review images (start and end of the slide, 2x) go to `.shots/story/`.

- Every layer is **528x270**. The game shows a **480x270** window at **4x**
  and slides it right while a panel is up, each layer by `48 x factor`
  pixels.
- Layers, back to front: `back.png` (factor 0.25, opaque), `mid.png` (0.5),
  `front.png` (1) and an optional `glow.png` (0.5) that is screen-blended on
  top. A still panel (`skies`) has a back layer only and does not slide
  (factor 0); it is drawn for the window at x = 0.
- Safe area: the top bar covers about the first 18 rows and the caption box
  everything from y = 212 down, so subjects sit between y = 24 and y = 205,
  centred mid-slide (`centreOn` in `story/kit.ts`). The game adds the moving
  things (falling shards, snow, embers, motes, and the raiders on `skies`).
- `story.json`: `{ size, view, scale, panels: { id: { layers: [{ file,
  factor, blend? }] } } }`.
