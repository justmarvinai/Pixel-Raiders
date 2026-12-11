# Pixel Raiders — Questions for you

Everything I need to know to build the game exactly as you picture it.

**How to answer:** write on the `Answer:` line. Leave it blank to accept the
**Default**. Development continues on the defaults in the meantime, and I fold
your answers in at the start of the next milestone. Questions marked ⭐ shape a
lot of later work, so those are the ones worth answering first.

---

## A. Scope and platform

**A1 ⭐ Tech stack.** TypeScript + Vite + React for UI, PixiJS (WebGL) for the
battlefield, Zustand for state. Static build: runs on Vercel Hobby with no
backend and drops into Electron later.
Default: yes.
Answer:

**A2. Screen shape.** Fixed 16:9 stage (1920×1080) scaled to the window,
letterboxed on other ratios. Ultrawide and Steam Deck (16:10) tuned with the
Steam build.
Default: yes.
Answer:

**A3. Touch / mobile.** Desktop mouse only for 0.0.1.
Default: desktop only.
Answer:

**A4. Language.** English only for 0.0.1, with all text centralised so German
or others can be added later.
Default: English, localisation-ready.
Answer:

**A5. Version labels.** Milestone builds are `0.0.1-m1`, `-m2` … and the first
full release is `0.0.1`.
Default: yes.
Answer:

---

## B. Combat

**B1 ⭐ HP between waves.** Options: (a) full heal every wave, so each wave is
a clean power check (skill cooldowns still carry over so waves do not all open
with every skill at once); (b) HP also carries over with partial recovery, so
sustain matters and wipes come from attrition.
Default: (a). It gives a clear wall and is far easier to balance.
Answer:

**B2. Battle speed.** ×1, ×2, ×3, all available from the start.
Default: yes.
Answer:

**B3. Target marking.** Click an enemy to mark it; single-target attacks focus
it until it dies or you click again. AoE and random-target skills ignore it.
Default: yes.
Answer:

**B4. Formation.** Positions are visual only in 0.0.1 (no front/back row
rules).
Default: visual only.
Answer:

**B5 ⭐ Elements.** Six elements: Fire ► Nature ► Storm ► Frost ► Fire, and
Light ◄► Shadow. Advantage +25% damage and +15% crit chance, disadvantage −20%
damage. Each stage has a dominant enemy element.
Default: yes, with these names.
Answer:

**B6. Leader/aura skills.** None as a separate system in 0.0.1; legendary
passives cover team-wide effects.
Default: none.
Answer:

**B7. Wave length.** Target 6–15 s for a normal wave at ×1 and 30–60 s for a
boss.
Default: yes.
Answer:

**B8 ⭐ Defeat.** A wipe sends the squad straight to Training Mode on the same
wave (no knock-back to earlier waves). A Retry button is always there, and
Auto-retry (on by default) pushes again once team power has grown ~3%.
Default: yes.
Answer:

**B9. Farming earlier stages.** No stage select in 0.0.1; training mode is the
farm.
Default: no stage select.
Answer:

**B10. Boss stall protection.** Bosses soft-enrage (growing damage) after a
long fight (about two minutes at x1) so fights cannot run forever.
Default: yes.
Answer:

**B11. Pause.** A pause button on the battlefield.
Default: yes.
Answer:

**B12. Enemies per wave.** 2–5 on normal waves; boss waves are a boss plus up
to 2 adds.
Default: yes.
Answer:

---

## C. Champions and progression

**C1 ⭐ Starting roster.** All supplied art is legendary, so a strict start
would show placeholder heroes for hours. Proposal: the tutorial lets you pick
**1 of 3 legendary starters** (Vael'Zhor, Solmara, Thal'Kor), adds 2 Commons,
and hands over 10 Stone Shards + 1 Arcane Shard.
Default: yes.
Answer:

**C2. Roster split.** 6 Common, 8 Rare, 11 Epic, 15 Legendary = 40.
Default: yes.
Answer:

**C3. The 12 legendaries.** Elements, roles and kit identities are proposed in
`docs/CONTENT.md`. Do you have your own lore, titles, elements or abilities in
mind for any of them?
Default: use my proposals.
Answer:

**C4. Placeholder champion names.** The 28 champions without art have proposed
names in `docs/CONTENT.md`. Replace any?
Default: use my proposals.
Answer:

**C5. Champion XP.** Each active champion gets the full wave XP; benched ones
get none. XP potions drop for catch-up.
Default: yes.
Answer:

**C6. Ascension.** Starstones (from wave-50 and wave-100 bosses) plus gold;
the champion must be at its level cap. No duplicates or fodder.
Default: yes.
Answer:

**C7 ⭐ Awakening (blue stars).** Costs generic **Soulfire**. Duplicate pulls
convert to Soulfire automatically, so duplicates are never wasted and you never
need a *specific* duplicate.
Default: yes.
Answer:

**C8. Awakening effect.** Stat bonus per blue star plus a visible aura. No
per-champion awakening perks in 0.0.1.
Default: stats + aura.
Answer:

**C9. Skill upgrades.** You choose the skill; each has fixed upgrade steps.
Tomes in three tiers (Rare, Epic, Legendary).
Default: yes.
Answer:

**C10. One copy per champion.** You own each champion once.
Default: yes.
Answer:

**C11. Lore blurbs.** I write a short blurb (1–2 sentences) per champion.
Default: yes.
Answer:

---

## D. Summoning

**D1 ⭐ Shards and rates.**

| Shard | Common | Rare | Epic | Legendary | Pity |
|---|---|---|---|---|---|
| Stone | 62% | 33% | 5% | — | — |
| Arcane | — | 78% | 20% | 2% | Legendary within 60 |
| Astral | — | — | 85% | 15% | Legendary within 12 |
| Mythic | — | — | — | 100% | — |

Default: these names and rates (tuned later with playtime data).
Answer:

**D2. Pity visible.** Counters shown on the summon screen.
Default: yes.
Answer:

**D3. Skipping.** The summon animation can be skipped; ×10 has "reveal all".
Default: yes.
Answer:

**D4. Rate-up banners.** Only through the scheduled Summoner's Tide event.
Default: yes.
Answer:

---

## E. Gear

**E1. Upgrade failures.** Upgrades always succeed; only the gold cost rises.
Default: no failure chance.
Answer:

**E2 ⭐ Where sets drop.** All 14 sets can drop anywhere; each stage boosts the
drop rate of 3 featured sets.
Default: yes.
Answer:

**E3. Set bonuses.** Proposed in `docs/GDD.md` §7.1 (eight 2-piece sets, six
4-piece sets). Any set you imagined differently?
Default: use my proposals.
Answer:

**E4. Inventory cap.** 300 items, with an auto-sell filter by rarity.
Default: yes.
Answer:

**E5. Unequipping.** Free.
Default: free.
Answer:

**E6. Substat rerolls.** Not in 0.0.1.
Default: no.
Answer:

**E7. Gear icon style.** The supplied gear icons are painted, not pixel art.
I use them as they are (downscaled) inside pixel frames, as the highlight art.
The alternative is to pixelate them to match.
Default: use as supplied.
Answer:

---

## F. Player, quests, events

**F1 ⭐ What player level is for.** Each player level gives **1 Skill Point**
for the skill tree; milestone levels give shards and gems; early levels unlock
features step by step.
Default: yes.
Answer:

**F2. Unlock pacing.** Summon Lv 1 · Gear Lv 3 · Quests Lv 5 · Skill Tree
Lv 8 · Events Lv 12. Challenges from the start.
Default: yes.
Answer:

**F3 ⭐ Gems and a Merchant.** Add an earnable-only rare currency (Gems) and a
small Merchant with daily rotating offers (shards, tomes, materials). Gems also
pay for a full skill-tree reset. No real-money path, ever.
Default: yes.
Answer:

**F4. Player identity.** Name entered on first launch; avatar is one of your
champions' portraits.
Default: yes.
Answer:

**F5. Resets.** Dailies at local midnight, weeklies on Monday.
Default: yes.
Answer:

**F6. Events.** Four-week local rotation: Gold Rush, Summoner's Tide, Forge
Festival, Champion Trials, Boss Hunt. Any event types you specifically want?
Default: these five.
Answer:

**F7. Clock changes.** The game does not try to detect system-clock changes.
Default: ignore.
Answer:

**F8 ⭐ Offline rewards.** Time away pays training-rate rewards, capped at 8 h
(extendable in the skill tree). A hidden browser tab counts as away.
Default: yes.
Answer:

---

## G. Skill tree

**G1. Size and branches.** 250–300 nodes in six branches (Might, Aegis, Tempo,
Fortune, Summoning, Vigil) with minor, notable and keystone nodes.
Default: yes.
Answer:

**G2. Reset costs.** Refund one node for gold (scales with player level); full
reset for gems.
Default: yes.
Answer:

---

## H. UI, art, animation

**H1 ⭐ Feature screens.** Heroes, Inventory, Quests etc. open as framed
windows over the battlefield area while the battle keeps running underneath.
Summoning is a full-screen scene.
Default: yes.
Answer:

**H2. Colour direction.** Dark navy and ink with gold trim and parchment text,
as in your mockup.
Default: yes.
Answer:

**H3. Fonts.** Bundled open-licence pixel fonts. Do you have a specific font in
mind?
Default: my pick.
Answer:

**H4 ⭐ Sprite animation frames.** The champion exports are single stills
(`animations` is empty in `metadata.json`), so I animate them in code. Will you
export real animations later (idle, attack, hit, death)? If so the loader will
pick them up from `metadata.json` automatically.
Default: stills now, animation-ready loader.
Answer:

**H5. Facing.** Heroes use the `south-east` sprite, enemies `south-west`,
portraits are cropped from `south`.
Default: yes.
Answer:

**H6. Portrait art.** Cropped from sprites for now. Will you supply separate
portrait art later?
Default: cropped.
Answer:

**H7. Logo.** I build a pixel-art title logo. Do you already have one?
Default: I make one.
Answer:

**H8. Enemy art.** Until more arrives I tint and scale the placeholder. For new
enemies please keep the champion folder format
(`assets/Enemies/<n> <Name>/Still/<direction>.png`). Bosses can be 64×64.
Roughly how many enemies and bosses do you plan to supply for 0.0.1?
Default: placeholder variants; 64×64 bosses welcome.
Answer:

**H9. Accessibility.** Settings for screen-shake and flash intensity.
Default: yes.
Answer:

---

## I. Audio

**I1. Music.** Two tracks exist. The combat track plays on the battlefield, the
calm track on the title and in feature screens. Will you add more (boss, title,
per-biome)?
Default: use the two.
Answer:

**I2. Missing sounds.** UI clicks, coins, level-ups and summon stingers are
synthesised in code where no asset fits.
Default: yes.
Answer:

---

## J. Tech and operations

**J1. Vercel.** I add the config; you import the repo in Vercel (framework:
Vite, output `dist`). Branch pushes then give you preview links to test each
milestone.
Default: yes.
Answer:

**J2. Raw asset size.** The repo is ~550 MB, mostly WAV audio. The game ships
optimised copies (tens of MB). Leave the raw files in the repo, or move them to
Git LFS?
Default: leave as is.
Answer:

**J3. Saves.** Local save with export/import to a file. No accounts.
Default: yes.
Answer:

**J4. Telemetry.** None.
Default: none.
Answer:

**J5. Dev tools.** A cheat/testing panel (set levels, jump waves, grant
currency) available in dev and preview builds via a hotkey, removed for Steam.
Default: yes.
Answer:

**J6 ⭐ Pacing targets.** Stage 1 in 45–90 min, Stage 3 in 8–12 h, all ten
themes in 80–120 h, endless cycles beyond.
Default: yes.
Answer:

**J7. Merging.** I develop on the working branch. Do you want a pull request
into `main` after each milestone you approve?
Default: PR per approved milestone, opened when you ask.
Answer:

**J8 ⭐ Asset licences.** The champion and enemy sprites, the gear art and all
music, ambience and sound effects came with the repo without a licence note.
Where are they from, and are they cleared for a commercial Steam release?
`docs/CREDITS.md` lists what I could verify myself (VFX packs, fonts, code
libraries) and marks the rest as unconfirmed.
Default: none — I need your answer before the Steam build.
Answer:

---

## K. Anything else

Ideas, references, things you love or hate in similar games:

Answer:
