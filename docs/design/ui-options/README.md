# UI style options

**Chosen: B — Glass & Ember** (after Milestone 2), and applied to every screen in
Milestone 3. The rules now live in `docs/ART_DIRECTION.md` §2; this folder is the
record of the choice.

Three directions for the game's interface, to choose from. Every screenshot is the
real game running with that style switched on, at 1920×1080, in the same battle
(Stage 2, wave 37, five champions). Layout and features are identical in all three;
only the look changes. All three stay pixel art: the same two fonts, hard pixel
edges, frames drawn by the art generator.

`overview.png` shows all three side by side. `current.png` is the Milestone 1 look
for comparison.

| | Battle | Window | Settings | Boss wave |
|---|---|---|---|---|
| **A  Gilded Ledger** | `a-battle.png` | `a-panel.png` | `a-settings.png` | `a-boss.png` |
| **B  Glass & Ember** | `b-battle.png` | `b-panel.png` | `b-settings.png` | `b-boss.png` |
| **C  Parchment & Iron** | `c-battle.png` | `c-panel.png` | `c-settings.png` | `c-boss.png` |

The tab strip at the top of the window shots ("Squad / Progress / Currency") is a
sample to show how tabs would look; no window has tabs yet. The hero cards are
shown in four different rarities so each card frame can be judged.

## A — Gilded Ledger

The current navy-and-gold look, cleaned up. The heavy triple bevel becomes one slim
gold line, panels are flat navy, corner studs become small diamonds, and the top
bar, side menu and hero bar only draw a line where they meet the battlefield. The
wave tracker is a single row, windows have more breathing room, buttons are flat
with a thin lip.

- **Good:** closest to what you already liked; classic RPG feel; everything is easy
  to read; lowest risk.
- **Trade-off:** the least "new" of the three. It is a refinement, not a new identity.

## B — Glass & Ember

The modern one. Near-black smoked-glass slabs with thin cool-blue corner brackets
instead of frames. Ember orange is reserved for what you act on: the main buttons,
the open menu entry, wave progress, the selected speed. Hero cards have no box, only
a lit top edge in the champion's rarity colour. Stage name and wave tracker float
on the battlefield without a plate, windows are slightly see-through so the fight
stays visible behind them, and titles use spaced capitals instead of blackletter.

- **Good:** the cleanest and most "2020s indie" of the three; the battlefield and
  the champion art get all the attention; rarity colours stand out strongly.
- **Trade-off:** less fantasy flavour in the interface itself (the blackletter font
  only remains on the logo and skill call-outs). The side menu and hero bar still
  take the same space as today; letting the battlefield run underneath them is
  possible but is extra work on the battle scene that I would do if you pick this.

## C — Parchment & Iron

The storybook one. Dark walnut boards bound in riveted iron hold light parchment
pages with ink text; buttons are gold-tooled leather; window titles and the stage
name hang on a crimson ribbon; the wave tracker fills in red ink.

- **Good:** the warmest and most distinctive; strongest "tabletop RPG" mood; light
  pages make long texts comfortable to read.
- **Trade-off:** the busiest of the three, and the light pages compete a little with
  the battlefield for attention. Rarity colours had to be darkened to stay readable
  on parchment, so they pop less than in A or B. Dark-themed stages (cave, swamp)
  will contrast strongly with the light panels.

## My recommendation

**A as the base, with B's ideas where they help.** A keeps the identity you already
liked and fixes what looked heavy. From B I would take the floating stage title and
wave tracker, and the rarity-lit hero cards. If you would rather have a clearly new
look, B is the stronger pick over C: it ages better and leaves more room for the
champion art, which is the star of the game.

You can also mix: tell me things like "A, but with B's hero cards and C's ribbon
titles" and I will build that.

## Where the styles live

The code and generated frames of all three proposals are kept in `skins.patch` in
this folder (made against the Milestone 1 build). B is now the game's only style:
its frames are drawn by `tools/art/ui/frames.ts` and its colours are the variables
in `src/ui/styles/base.css`.
