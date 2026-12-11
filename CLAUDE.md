# Pixel Raiders — Claude Code notes

@AGENTS.md

## Additional notes for Claude

- The owner tests after each milestone. Finish the milestone, summarise what to
  test, then wait for feedback. Fold answers from `USER_QUESTIONS.md` into the
  docs and data when they arrive.
- The raw `assets/` folder is ~550 MB. Do not read it wholesale; use the
  pipeline scripts and the generated index files.
- To see the game: start `npm run dev`, then use the screenshot script in
  `tools/shots.mjs` (Playwright + Chromium are preinstalled in cloud sessions).
  Review the screenshots before claiming a visual change works.
- Sprites are 32×32 stills with 8 directions. Heroes use `south-east`, enemies
  `south-west`, portraits `south`.
- VFX ids are `family/effect` (optionally `@variant`) from PVFX Foundry; the
  list with sizes and timing is in `public/assets/vfx/vfx.json`.
- Do not put model identifiers in commits, code or docs.
