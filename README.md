# Pixel Raiders

A single-player, offline, side-scrolling endless-wave auto-battler with hero
collection. Static web build now, Steam (Electron) after 0.0.1.

## Play it locally

```bash
npm install
```

```bash
npm run dev
```

Then open the address the dev server prints. For the production build:

```bash
npm run build
```

```bash
npm run preview
```

## Put it on Vercel

Import the repository in Vercel and keep the detected settings (framework
**Vite**, build `npm run build`, output `dist`; they are also in
`vercel.json`). Every push to a branch then gets its own preview link.
The raw `assets/` folder is left out of the upload by `.vercelignore`; the game
only needs `public/assets/`.

## Where things are

| Read this | For |
| --- | --- |
| `ROADMAP.md` | Milestones and what is in each |
| `CHANGELOG.md` | What changed, including balance |
| `USER_QUESTIONS.md` | Design questions, the answers given so far and what is still open |
| `docs/GDD.md` | The game design |
| `docs/CONTENT.md` | Champions, enemies, stages, gear sets |
| `docs/BALANCE.md` | How the numbers work and how to change them |
| `docs/ART_DIRECTION.md` | Look and feel rules |
| `docs/ARCHITECTURE.md` | How the code is organised |
| `docs/CREDITS.md` | Asset sources and licences |
| `docs/design/ui-options/` | Three interface style proposals to choose from |
| `AGENTS.md` | Rules for anyone (human or AI) changing the code |

All balance numbers live in `src/data/`. After changing them run `npm test`
and `npm run sim`; `npm run tune` refits the enemy curve to the pacing targets.

## How a game starts

Main menu → a short prologue (skippable) → choose one of four Epic starter
champions and name your Commander → a guided tour through the first waves, the
first summons and the squad. After that the squad marches on its own; you
summon, level, ascend and awaken to push further.

## Testing a milestone build

Press **T** in the game for the testing tools: set champion levels and stars,
jump to any stage and wave, grant gold, Starstones, Soulfire, shards and tomes,
unlock every champion, unlock all battle speeds, end the tour.

Keys: **Space** pause · **1 2 3** speed (×2 and ×3 unlock with progress) ·
**A** auto skills on/off · **R** retry the wave · **M** mute · **F** fullscreen ·
**T** testing tools · **Esc** close a window.
