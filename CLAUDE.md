# Pixel Raiders — Claude Code notes

@AGENTS.md

## Additional notes for Claude

- The owner tests after each milestone. Finish the milestone, open its pull
  request, summarise what to test, then **stop**. Never start the next
  milestone, or any other coding, until the owner says so, even if nothing was
  said about a break. Fold answers from `USER_QUESTIONS.md` into the docs and
  data when they arrive.
- The raw `assets/` folder is ~550 MB. Do not read it wholesale; use the
  pipeline scripts and the generated index files.
- To see the game: start `npm run dev`, then use the screenshot script in
  `tools/shots.mjs` (Playwright + Chromium are preinstalled in cloud sessions).
  Review the screenshots before claiming a visual change works.
- New champion art comes as `assets/Champions/<n> <NAME> <RARITY>` (for
  example `13 HERONAME EPIC`). Replace any placeholder champion of that rarity
  with it, using the name the owner gives, following "New champion art" in
  `docs/CONTENT.md` (rename map included, so saves keep their progress).
- Sprites are 32×32 or 64×64 stills with 8 directions. Heroes use `south-east`, enemies
  `south-west`, portraits `south`.
- VFX ids are `family/effect` (optionally `@variant`) from PVFX Foundry; the
  list with sizes and timing is in `public/assets/vfx/vfx.json`.
- Do not put model identifiers in commits, code or docs.
