# Pixel Raiders — Credits and Licences

Everything that ships in the game, where it comes from, and under which terms.
Update this file whenever an asset or dependency is added.

Pixel Raiders is a game by **PALLY GAMES**. The in-game credits
(`src/ui/title/panels.tsx`) take the studio name from `STUDIO` in
`src/data/features.ts`.

## Made for Pixel Raiders

| What | Where | Notes |
| --- | --- | --- |
| Stage backdrops and the two raid arenas | `public/assets/backdrops/` | Code-drawn pixel art, reproducible with `npm run art -- backdrops` |
| UI frames, icons, cursor, logo, coin, training dummy, raid chests | `public/assets/ui/` | Code-drawn pixel art, reproducible with `npm run art -- ui` |
| Main-menu scene and logo parts | `public/assets/title/` | Code-drawn pixel art, reproducible with `npm run art -- title` |
| Summoning chamber, shards and summon effects | `public/assets/summon/` | Code-drawn pixel art, reproducible with `npm run art -- summon` |
| Prologue story panels | `public/assets/story/` | Code-drawn pixel art, reproducible with `npm run art -- story` |
| UI sounds (clicks, coins, level-up, victory, defeat) | `src/audio/audio.ts` | Synthesised at runtime with zzfx |
| Music (title, intro dungeon, a battle theme for each of the ten stage themes, boss, camp, summoning, the two raid arenas) | `public/assets/audio/music/` | Original compositions written as code scores and rendered by our own synth, reproducible with `npm run music` (`tools/audio/`) |
| Studio ident sting, rift thunder, falling shard | `public/assets/audio/stings/` | Made with the same synth (`tools/audio/stings.ts`), reproducible with `npm run music` |
| Teaser trailer | `marketing/trailer/` | Filmed from the game with `npm run trailer` (`tools/trailer/`): only the game's own footage and sound effects, an original cue from our synth (`tools/trailer/score.ts`), words in Jersey 25 and Jersey 10. None of the supplied music |
| Game design, code, balance data | `src/`, `docs/` | — |

## Supplied by the project owner

These came with the repository under `assets/`. The owner has confirmed
(`USER_QUESTIONS.md`, J8) that the champion sprites are self-made and that the
sprites, gear art, ambience and sound effects are cleared for commercial use.
The supplied music is not (see below). Licence and readme files inside the
packs are respected.

| What | Raw location | Shipped as |
| --- | --- | --- |
| Champion sprites (all 41 champions, 8 directions, 32×32; Flint's doubles as the placeholder model) | `assets/Champions/` | `public/assets/units/` |
| Enemy sprites (9 enemies, 8 directions, 32×32) and the placeholder enemy used by elites and bosses | `assets/Enemies/` | `public/assets/units/` |
| Raid boss sprites (Ghor’Malag and Xal’Veryth, 8 directions, 32×32) | `assets/Raids/` | `public/assets/units/` |
| Gear set art | `assets/gear_sets/` | `public/assets/gear/` |
| Ambience and sound effects | `assets/music_and_sounds/` | `public/assets/audio/ambience/`, `public/assets/audio/sfx/`. Confirmed by the owner as CC0 and safe for commercial use. The main-menu bed `camp_night` is a mix of the "Forest Night" ambience and the "Torch Loop" sound, and the Emberfall bed `volcano` one of the "Cave" ambience and the same "Torch Loop". |

The two tracks in `assets/music_and_sounds/background_music/` are **not shipped**:
they are not cleared for commercial use. The asset pipeline skips them and the
game's music is generated instead (see above).

## Third-party art

| What | Author | Licence | Notes |
| --- | --- | --- | --- |
| PVFX Foundry effect sheets (`assets/vfx/pvfx-foundry/`) | Studio Deimos | CC0 1.0 Universal | Credit not required; given anyway: "VFX from PVFX Foundry by Studio Deimos". The dedication covers the sprite sheets and manifests only. |
| Free Pixel Effects Pack (`assets/vfx/Free Pixel Effects Pack/`) | Davit Masia and CodeManu | Public domain | Not shipped yet; kept as source material. |

## Fonts

| Font | Use | Licence |
| --- | --- | --- |
| Jersey 25 | UI text and numbers | SIL Open Font License 1.1 |
| Jersey 10 | Battle numbers and labels | SIL Open Font License 1.1 |
| Jacquard 24 | Skill call-outs in battle, the champion name in a summon reveal | SIL Open Font License 1.1 |

All are bundled from the `@fontsource` packages; no font is loaded from a CDN.

## Software

| Library | Use | Licence |
| --- | --- | --- |
| PixiJS | Battle renderer | MIT |
| React, React DOM | Interface | MIT |
| Zustand | State | MIT |
| Howler | Audio playback | MIT |
| zzfx | Synthesised UI sounds | MIT |

Build tools (Vite, TypeScript, Vitest, ESLint, sharp, Playwright) are not part
of the shipped game.
