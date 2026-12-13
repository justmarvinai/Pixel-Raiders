# Code-drawn pixel art

`npm run art` regenerates everything here into `public/assets/`. Outputs are
deterministic and committed. Shared helpers are in `lib/canvas.ts`.
Style rules: `docs/ART_DIRECTION.md`.

## backdrops/ -> public/assets/backdrops/

One folder per theme id: the ten stage themes (`plains`, `forest`, `desert`,
`cave`, `swamp`, `tundra`, `volcano`, `coast`, `graveyard`, `citadel`), the
training ground (`training`) and the Path of the Raider's vault (`vault`).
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

## ui/ -> public/assets/ui/

- `icons.png` + `icons.json`: one atlas, `{ name: {x, y, w, h} }`.
- `frames/*.png` + `frames.json`: 9-slice frames, `{ name: {w, h, slice} }`
  drawn at 1x. The UI shows them at 3x with `border-image`.
- `sprites/*.png`: loose sprites (training dummy, cursor, ...).
