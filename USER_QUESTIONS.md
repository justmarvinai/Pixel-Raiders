# Pixel Raiders — Questions for you

Everything I need to know to build the game exactly as you picture it.

**How to answer:** write on the `Answer:` line (or just tell me in chat). Leave
it blank to accept the **Default**. Development continues on the defaults in
the meantime, and I fold your answers in at the start of the next milestone.

**Status:** sections A–J were answered after Milestone 1, section L after
Milestone 2, sections M and N before Milestone 5; all answers are recorded
below. For sections M and N you chose every default, with one rule for all
open choices: take the way that is **most fun while still offering a small
challenge, but never too hard** (now pillar 6 in `docs/GDD.md`). Under that
rule the defaults of sections O and P were taken when Milestone 6 started.
Section Q is open: the questions after Milestone 6, and section R about
the Raids.

---

## A. Scope and platform

**A1 ⭐ Tech stack.** TypeScript + Vite + React for UI, PixiJS (WebGL) for the
battlefield, Zustand for state. Static build: runs on Vercel Hobby with no
backend and drops into Electron later.
Default: yes.
Answer: Default accepted.

**A2. Screen shape.** Fixed 16:9 stage (1920×1080) scaled to the window,
letterboxed on other ratios. Ultrawide and Steam Deck (16:10) tuned with the
Steam build.
Default: yes.
Answer: Default accepted.

**A3. Touch / mobile.** Desktop mouse only for 0.0.1.
Default: desktop only.
Answer: Default accepted.

**A4. Language.** English only for 0.0.1, with all text centralised so German
or others can be added later.
Default: English, localisation-ready.
Answer: Default accepted.

**A5. Version labels.** Milestone builds are `0.0.1-m1`, `-m2` … and the first
full release is `0.0.1`.
Default: yes.
Answer: Default accepted.

---

## B. Combat

**B1 ⭐ HP between waves.** Options: (a) full heal every wave, so each wave is
a clean power check (skill cooldowns still carry over so waves do not all open
with every skill at once); (b) HP also carries over with partial recovery, so
sustain matters and wipes come from attrition.
Default: (a). It gives a clear wall and is far easier to balance.
Answer: Default accepted.

**B2. Battle speed.** ×1, ×2, ×3, all available from the start.
Default: yes.
Answer: Not from the start. ×2 and ×3 unlock with progress (owner's example: ×2 at Stage 10, ×3 at Stage 50 or 100). **Done in M2:** ×2 at Stage 10, ×3 at Stage 50, set in `BALANCE.speeds`. See the new question L1 about how long that takes.

**B3. Target marking.** Click an enemy to mark it; single-target attacks focus
it until it dies or you click again. AoE and random-target skills ignore it.
Default: yes.
Answer: Default accepted.

**B4. Formation.** Positions are visual only in 0.0.1 (no front/back row
rules).
Default: visual only.
Answer: Default accepted.

**B5 ⭐ Elements.** Six elements: Fire ► Nature ► Storm ► Frost ► Fire, and
Light ◄► Shadow. Advantage +25% damage and +15% crit chance, disadvantage −20%
damage. Each stage has a dominant enemy element.
Default: yes, with these names.
Answer: No element wheel. Use affinities in the spirit of collection RPGs, own design. **Done in M2:** four affinities, Might ► Guile ► Arcana ► Might, and neutral Rift. Elements stay only as the colour of a champion's skills (GDD §4.5).

**B6. Leader/aura skills.** None as a separate system in 0.0.1; legendary
passives cover team-wide effects.
Default: none.
Answer: Default accepted.

**B7. Wave length.** Target 6–15 s for a normal wave at ×1 and 30–60 s for a
boss.
Default: yes.
Answer: Normal waves a little longer; bosses 2–5 minutes. **Done in M2:** normal waves about 10–20 s at ×1, wave-50 bosses about 2 min, stage bosses about 2–4 min, a hopeless boss fight ends by about 5 min (enrage).

**B8 ⭐ Defeat.** A wipe sends the squad straight to Training Mode on the same
wave (no knock-back to earlier waves). A Retry button is always there, and
Auto-retry (on by default) pushes again once team power has grown ~3%.
Default: yes.
Answer: Default accepted.

**B9. Farming earlier stages.** No stage select in 0.0.1; training mode is the
farm.
Default: no stage select.
Answer: Default accepted.

**B10. Boss stall protection.** Bosses soft-enrage (growing damage) after a
long fight (about two minutes at x1) so fights cannot run forever.
Default: yes.
Answer: Default accepted.

**B11. Pause.** A pause button on the battlefield.
Default: yes.
Answer: Yes, but pausing must not freeze the picture: the running action finishes, then both sides idle. **Done in M2.**

**B12. Enemies per wave.** 2–5 on normal waves; boss waves are a boss plus up
to 2 adds.
Default: yes.
Answer: Default accepted.

---

## C. Champions and progression

**C1 ⭐ Starting roster.** All supplied art is legendary, so a strict start
would show placeholder heroes for hours. Proposal: the tutorial lets you pick
**1 of 3 legendary starters** (Vael'Zhor, Solmara, Thal'Kor), adds 2 Commons,
and hands over 10 Stone Shards + 1 Arcane Shard.
Default: yes.
Answer: Start with one Epic picked from four after a short scripted prologue. No legendaries at the start. **Done in M2** (GDD §2 and §5).

**C2. Roster split.** 6 Common, 8 Rare, 11 Epic, 15 Legendary = 40.
Default: yes.
Answer: Default accepted.

**C3. The 12 legendaries.** Elements, roles and kit identities are proposed in
`docs/CONTENT.md`. Do you have your own lore, titles, elements or abilities in
mind for any of them?
Default: use my proposals.
Answer: Use my proposals, fitted to how each champion looks. **Kept.**

**C4. Placeholder champion names.** The 28 champions without art have proposed
names in `docs/CONTENT.md`. Replace any?
Default: use my proposals.
Answer: Default accepted.

**C5. Champion XP.** Each active champion gets the full wave XP; benched ones
get none. XP potions drop for catch-up.
Default: yes.
Answer: Default accepted.

**C6. Ascension.** Starstones (from wave-50 and wave-100 bosses) plus gold;
the champion must be at its level cap. No duplicates or fodder.
Default: yes.
Answer: Default accepted.

**C7 ⭐ Awakening (blue stars).** Costs generic **Soulfire**. Duplicate pulls
convert to Soulfire automatically, so duplicates are never wasted and you never
need a *specific* duplicate.
Default: yes.
Answer: Default accepted.

**C8. Awakening effect.** Stat bonus per blue star plus a visible aura. No
per-champion awakening perks in 0.0.1.
Default: stats + aura.
Answer: Default accepted.

**C9. Skill upgrades.** You choose the skill; each has fixed upgrade steps.
Tomes in three tiers (Rare, Epic, Legendary).
Default: yes.
Answer: Default accepted.

**C10. One copy per champion.** You own each champion once.
Default: yes.
Answer: Default accepted.

**C11. Lore blurbs.** I write a short blurb (1–2 sentences) per champion.
Default: yes.
Answer: Default accepted.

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
Answer: Legendary chance: Arcane 1%, Astral 5%, Mythic 10%. **Done in M2** (`src/data/summon.ts`).

**D2. Pity visible.** Counters shown on the summon screen.
Default: yes.
Answer: Default accepted.

**D3. Skipping.** The summon animation can be skipped; ×10 has "reveal all".
Default: yes.
Answer: Default accepted.

**D4. Rate-up banners.** Only through the scheduled Summoner's Tide event.
Default: yes.
Answer: Default accepted.

---

## E. Gear

**E1. Upgrade failures.** Upgrades always succeed; only the gold cost rises.
Default: no failure chance.
Answer: Failures may exist but must not frustrate. **Plan for M3:** a failed upgrade never destroys or downgrades the item, and each failure raises the next chance until it succeeds.

**E2 ⭐ Where sets drop.** All 14 sets can drop anywhere; each stage boosts the
drop rate of 3 featured sets.
Default: yes.
Answer: Default accepted.

**E3. Set bonuses.** Proposed in `docs/GDD.md` §7.1 (eight 2-piece sets, six
4-piece sets). Any set you imagined differently?
Default: use my proposals.
Answer: Default accepted.

**E4. Inventory cap.** 300 items, with an auto-sell filter by rarity.
Default: yes.
Answer: Default accepted.

**E5. Unequipping.** Free.
Default: free.
Answer: Default accepted.

**E6. Substat rerolls.** Not in 0.0.1.
Default: no.
Answer: Default accepted.

**E7. Gear icon style.** The supplied gear icons are painted, not pixel art.
I use them as they are (downscaled) inside pixel frames, as the highlight art.
The alternative is to pixelate them to match.
Default: use as supplied.
Answer: As proposed, and the icons may be pixelated a little as long as they still read as the original. **Plan for M3.**

---

## F. Player, quests, events

**F1 ⭐ What player level is for.** Each player level gives **1 Skill Point**
for the skill tree; milestone levels give shards and gems; early levels unlock
features step by step.
Default: yes.
Answer: Default accepted.

**F2. Unlock pacing.** Summon Lv 1 · Gear Lv 3 · Quests Lv 5 · Skill Tree
Lv 8 · Events Lv 12. Challenges from the start.
Default: yes.
Answer: Default accepted.

**F3 ⭐ Gems and a Merchant.** Add an earnable-only rare currency (Gems) and a
small Merchant with daily rotating offers (shards, tomes, materials). Gems also
pay for a full skill-tree reset. No real-money path, ever.
Default: yes.
Answer: Yes. The Merchant gets an hourly and a daily rotating shop; the daily shop turns over at 0:00 German time (Europe/Berlin). **Plan for M4.**

**F4. Player identity.** Name entered on first launch; avatar is one of your
champions' portraits.
Default: yes.
Answer: Default accepted.

**F5. Resets.** Dailies at local midnight, weeklies on Monday.
Default: yes.
Answer: Default accepted.

**F6. Events.** Four-week local rotation: Gold Rush, Summoner's Tide, Forge
Festival, Champion Trials, Boss Hunt. Any event types you specifically want?
Default: these five.
Answer: Default accepted.

**F7. Clock changes.** The game does not try to detect system-clock changes.
Default: ignore.
Answer: Default accepted.

**F8 ⭐ Offline rewards.** Time away pays training-rate rewards, capped at 8 h
(extendable in the skill tree). A hidden browser tab counts as away.
Default: yes.
Answer: Small rewards for time away, with upgrades: cap 1 h → 4 → 8 → 12 → 18 → 24 → 32 → 48 h, rate 1% → 2% → 5% → 7.5% → 10% → 20% of active earnings. **Done in M2** at the first tier (1 h, 1%); the upgrades arrive with the player progression systems in M4. See question L2.

---

## G. Skill tree

**G1. Size and branches.** 250–300 nodes in six branches (Might, Aegis, Tempo,
Fortune, Summoning, Vigil) with minor, notable and keystone nodes.
Default: yes.
Answer: Default accepted.

**G2. Reset costs.** Refund one node for gold (scales with player level); full
reset for gems.
Default: yes.
Answer: Default accepted.

---

## H. UI, art, animation

**H1 ⭐ Feature screens.** Heroes, Inventory, Quests etc. open as framed
windows over the battlefield area while the battle keeps running underneath.
Summoning is a full-screen scene.
Default: yes.
Answer: Yes, plus a header strip on the Summon screen that shows the running battle. **Done in M2.**

**H2. Colour direction.** Dark navy and ink with gold trim and parchment text,
as in your mockup.
Default: yes.
Answer: Good, but it can look more modern while keeping the pixel RPG feel; propose a few designs to choose from. **Done in M2:** three options in `docs/design/ui-options/`. See question L3.

**H3. Fonts.** Bundled open-licence pixel fonts. Do you have a specific font in
mind?
Default: my pick.
Answer: Default accepted.

**H4 ⭐ Sprite animation frames.** The champion exports are single stills
(`animations` is empty in `metadata.json`), so I animate them in code. Will you
export real animations later (idle, attack, hit, death)? If so the loader will
pick them up from `metadata.json` automatically.
Default: stills now, animation-ready loader.
Answer: I animate the stills in code. **Kept.**

**H5. Facing.** Heroes use the `south-east` sprite, enemies `south-west`,
portraits are cropped from `south`.
Default: yes.
Answer: Default accepted.

**H6. Portrait art.** Cropped from sprites for now. Will you supply separate
portrait art later?
Default: cropped.
Answer: No separate portraits or frames planned. **Kept.**

**H7. Logo.** I build a pixel-art title logo. Do you already have one?
Default: I make one.
Answer: The generated logo stays for now.

**H8. Enemy art.** Until more arrives I tint and scale the placeholder. For new
enemies please keep the champion folder format
(`assets/Enemies/<n> <Name>/Still/<direction>.png`). Bosses can be 64×64.
Roughly how many enemies and bosses do you plan to supply for 0.0.1?
Default: placeholder variants; 64×64 bosses welcome.
Answer: Roughly 10–20 enemies and 10–20 bosses for 0.0.1, not fixed.

**H9. Accessibility.** Settings for screen-shake and flash intensity.
Default: yes.
Answer: Default accepted.

---

## I. Audio

**I1. Music.** Two tracks exist. The combat track plays on the battlefield, the
calm track on the title and in feature screens. Will you add more (boss, title,
per-biome)?
Default: use the two.
Answer: Do not ship the two supplied tracks (made with a free-tier generator, not cleared for commercial use). Sound effects are CC0. **Done in M2:** the supplied tracks are out of the pipeline; six original tracks are synthesised by `npm run music`.

**I2. Missing sounds.** UI clicks, coins, level-ups and summon stingers are
synthesised in code where no asset fits.
Default: yes.
Answer: Default accepted.

---

## J. Tech and operations

**J1. Vercel.** I add the config; you import the repo in Vercel (framework:
Vite, output `dist`). Branch pushes then give you preview links to test each
milestone.
Default: yes.
Answer: Default accepted.

**J2. Raw asset size.** The repo is ~550 MB, mostly WAV audio. The game ships
optimised copies (tens of MB). Leave the raw files in the repo, or move them to
Git LFS?
Default: leave as is.
Answer: Default accepted.

**J3. Saves.** Local save with export/import to a file. No accounts.
Default: yes.
Answer: Default accepted.

**J4. Telemetry.** None.
Default: none.
Answer: Default accepted.

**J5. Dev tools.** A cheat/testing panel (set levels, jump waves, grant
currency) available in dev and preview builds via a hotkey, removed for Steam.
Default: yes.
Answer: Default accepted.

**J6 ⭐ Pacing targets.** Stage 1 in 45–90 min, Stage 3 in 8–12 h, all ten
themes in 80–120 h, endless cycles beyond.
Default: yes.
Answer: As recommended. **Note:** the speed-unlock example (×2 at Stage 10) only makes sense with shorter stages than this default, so M2 is paced at roughly 25–35 min per stage. See question L1.

**J7. Merging.** I develop on the working branch. Do you want a pull request
into `main` after each milestone you approve?
Default: PR per approved milestone, opened when you ask.
Answer: A pull request after each milestone. **Done from M2 on.**

**J8 ⭐ Asset licences.** The champion and enemy sprites, the gear art and all
music, ambience and sound effects came with the repo without a licence note.
Where are they from, and are they cleared for a commercial Steam release?
`docs/CREDITS.md` lists what I could verify myself (VFX packs, fonts, code
libraries) and marks the rest as unconfirmed.
Default: none — I need your answer before the Steam build.
Answer: Champions (self-made), sound effects, VFX and art assets are cleared for commercial use; the music is not. Licence and readme files inside the packs are respected (`docs/CREDITS.md`).

---

## K. Anything else

Ideas, references, things you love or hate in similar games:

Answer (after Milestone 1), all built in Milestone 2 unless noted:

- A **Placeholder Champion** (64×64) stands in for every champion without art.
  It carries all 25 non-legendary champions, each with its own tint; real art
  is swapped in per champion when you upload it. (Retired in Milestone 3:
  champions without art now borrow Flint's 32×32 sprite with a tint.)
- A **guided tour** in and after the prologue.
- A short scripted **prologue dungeon** with four Epic raiders, then the choice
  of one of them as starter.
- **Away earnings stay small** (see F8).
- **×2 and ×3 unlock later** (see B2 and L1).
- A uniquely **animated main menu**.
- **Buff and debuff icons** above fighters can be hovered to read what they do.
- **Pause** lets the running action finish and then idles instead of freezing.
- Always a **break between milestones**: no further coding until you say so.

Answer (after Milestone 2), built before Milestone 3 unless noted:

- **New champion art** arrives in folders named with the rarity, for example
  `13 HERONAME EPIC`. Each one replaces one of the placeholder champions of that
  rarity (any of them); names are given with the upload. The pipeline reads the
  rarity from the folder name and saves keep a replaced champion's progress
  (see `docs/CONTENT.md`, "New champion art").
- **First Legendary sooner**, through a progression questline, and not an
  overpowered one (Milestone 4, see L5).

Answer (at the start of Milestone 3), all built in Milestone 3:

- Champion folders are now named **`<Rarity> <Name>`** (for example
  `Epic Azhara`); the 18 new champions replaced placeholders of their rarity.
- Champions and enemies are **32×32**.
- **No battle sounds on the Summon screen.**
- The Path of the Raider Legendary is chosen from the new art (see L5).

---

## L. Open questions after Milestone 2

**L1 ⭐ Speed unlocks and stage length.** You gave "×2 at Stage 10, ×3 at Stage
50 or 100" as an example, and separately accepted the pacing default "Stage 1
in 45–90 min, Stage 3 in 8–12 h". Those two do not fit together: at that pacing
×2 would arrive after roughly 100 hours. I followed your example and made
stages short instead: a stage takes about 25–35 minutes right now, so a new
player reaches **×2 after about 4–5 hours**. Stage 50 (×3) is out of reach
until gear and the skill tree exist; with Milestone 2's systems squads top out
somewhere between Stage 13 and 20.
Is that the feel you want, or should ×2 come earlier (for example Stage 5,
about 2 hours)?
Default: keep ×2 at Stage 10 and ×3 at Stage 50.
Answer: Fine as it is. ×2 stays at Stage 10, ×3 at Stage 50.
Changed before Milestone 5, at your request: ×2 unlocks once Stage 1 is cleared, ×3 once Stage 25 is cleared.

**L2. Away rate.** You wrote "5–20% of normal earnings" and also the upgrade
ladder 1% → 2% → 5% → 7.5% → 10% → 20%. I built the ladder, so a new player
starts at 1% for at most 1 hour. Should the first step be 5% instead?
Default: the ladder as written (start at 1%, 1 hour).
Answer: Your recommendation. → The share now stays inside the 5–20% you named: 5% → 7.5% → 10% → 12.5% → 15% → 20%; the time ladder (1 h → 48 h) is unchanged.

**L3 ⭐ UI style.** Three proposals are in `docs/design/ui-options/`
(`overview.png` shows them side by side, `README.md` explains each):
**A Gilded Ledger** (the current look, refined), **B Glass & Ember** (modern,
dark glass, thin lines), **C Parchment & Iron** (warm storybook). You can also
mix ("A with B's hero cards"). The chosen style is applied to every screen at
the start of Milestone 3.
Default: A as the base with B's floating stage title and rarity-lit hero cards.
Answer: **B — Glass & Ember.** Applied to every screen at the start of Milestone 3.

**L4. Battle in a hidden tab.** While the game's browser tab is in the
background the battle now keeps running at normal earnings; only a closed game
(or closed browser) counts as "away". The battle sounds keep playing in the
background too. Is that right, or should a hidden tab be silent, or count as
away?
Default: keeps fighting, sound stays on.
Answer: While the player is not in the tab, the battle always fights at base speed (×1). → Done; the chosen speed returns when the tab is visible again. Sound was not mentioned, so it stays on.

**L5. Summon generosity.** A new player has about 42 summons by the end of
Stage 1 and owns 2–5 Epics by then; all Epics are usually collected around
Stage 5–10. Legendaries are rare: many accounts have none after ten stages
(about 325 summons), the lucky ones one or two. Quests, events and the
Merchant will add more sources in Milestone 4. Shard sources are in
`src/data/economy.ts`. Too generous, too stingy, or right?
Default: keep until the later sources exist, then tune.
Answer: Players should get a first Legendary a bit sooner, through the challenges or a progression questline, and it should not be overpowered. → Planned for Milestone 4 (quests and challenges): the first chapter of a "Path of the Raider" questline ends with a Legendary, see `ROADMAP.md` M4 and `docs/GDD.md`.

Decided after the first art batch (start of Milestone 3): the questline's Legendary is **Raijaku, Storm Oni** — a showy lightning attacker whose damage is spread over random targets, with chance-based stuns and no healing, so he is a real prize without carrying the squad. (Thal'Kor, the earlier proposal, is a defender, and the new art already brings several.)

**L6. Studio name for the credits.** The Credits screen names no author yet.
What name should it show?
Default: none shown.
Answer: **PALLY GAMES.** Shown in a short studio ident at start-up, on the title screen and in the credits.

**L7. Music.** Six original tracks are synthesised by the project itself
(title, battle, boss, camp, prologue, summon). I can only measure them, not
hear them. Tell me which ones you like or dislike and in what way (too busy,
too quiet, wrong mood) and I will rework them.
Default: keep.
Answer: Sounds fine so far, but the main menu had no music and should be more epic, with sound effects that fit the scene. → The menu music never started because browsers block sound until the first click; the game now opens on the PALLY GAMES ident, which waits for that click. The title theme was rewritten as an epic piece and the menu has night-camp ambience, thunder with the rift lightning and the rush of falling Gate shards.

---

## M. Open questions after Milestone 3

**M1 ⭐ How much gear matters.** Gear now carries a large share of a squad's
strength, as in other hero collectors. The enemy curve is fitted to a player who
equips gear and upgrades it, so the pace stays where you approved it after
Milestone 2 (a stage in about 25–35 minutes, ×2 after about 4–5 hours). After
3 hours from a new account, the simulator's typical player reaches the middle
of Stage 8 working their gear, late Stage 7 if they only press Auto-equip, and
the middle of Stage 4 if they never touch gear, with walls arriving early. The
Training Grounds point at Auto-equip when the squad is beaten with empty slots.
Is that the weight you want for gear, or should it matter less?
Default: keep gear this central.
Answer: Default. Gear stays this central.

**M2. Drop amounts.** One normal wave in eight drops an item, every elite wave
one, the wave-50 boss two and the stage boss three, a star higher; bosses roll
better rarities. That is about 24 items per stage, close to one a minute at
×1. Upgrading costs Gold only; enhancing costs Star Ore (salvage, elites and
bosses) and Gold; awakening costs Aether Crystals (bosses, and salvaged Epic
and Legendary items). The numbers are in `src/data/gear.ts` and
`src/data/economy.ts`. Too many drops, too few, or right?
Default: keep until quests, events and the Merchant add their rewards.
Answer: Default. The drop amounts stay; the full balance pass (Milestone 6) looks at them again.

**M3. Champions still without art.** Eleven champions still borrow Flint's
sprite with a tint: the Legendaries Orvane, Ysolde and Pyrrhax; the Epics
Cindra, Mirelle, Thornwick, Voltrik, Auriel and Malrek; the Rares Rilka and
Vex. Keep them summonable until their art arrives, or hold them back?
Default: keep them; each takes its art when you send it.
Answer: Settled by the second art batch (before Milestone 5): all eleven were replaced by the new champions, so every champion now has art of its own. Flint keeps the stone sprite as his own.

**M4. Windows over the battle.** The Heroes and Inventory windows sit on the
battlefield while the fight goes on; with the glass style you can see the
stage title through their headers (the Summon screen covers the battle). Fine,
or should a window hide the battle completely?
Default: as it is.
Answer: Every feature in the side menu should open its own menu, as Summon does, and the screens should feel much less overwhelming. → **Done before Milestone 4:** Heroes and Inventory are full-screen menus like the Summoning Gate (the battle shows only as a strip in their header), both were reorganised for overview, and the battle screen was thinned out. The rules are in `docs/ART_DIRECTION.md` under "Calm menus".

**M5. Enemy and boss art.** None has arrived yet, so enemies still use the
tinted placeholder. When you send it: one folder per enemy or boss,
`assets/Enemies/<Name>`, with a `Still` folder of eight directions like the
champions (enemies face `south-west`), but without a rarity in the name. Which
ones become bosses is decided in the data. Is that convenient?
Default: yes.
Answer: Default. The first nine enemies arrived as `assets/Enemies/<Name>` and are in the game (before Milestone 5); elites, mid-bosses and bosses still use the placeholder until their art arrives.

**M6. Past Stage 10.** The fitted pace ends at Stage 10. After it, enemies grow
8% a stage and squads still climb, but walls arrive: a stage takes 30 minutes
to 3 hours at ×1 (half that at ×2). Within one to two days of play squads top
out between Stage 20 and 26, with gear at 6★ +20 and gold piling up; the
longest walls are the Hollowdeep bosses (Arcana, and they Weaken the squad).
The Merchant (Milestone 4) and the skill tree (Milestone 5) add growth and
something to spend gold on, and the curve is refitted with them. Fine to leave
it until then?
Default: leave it until the skill tree.
Answer: Default. The curve past Stage 10 is refitted with the skill tree.

---

## N. Open questions after Milestone 4

**N1 ⭐ Pace with the new rewards.** A player who claims every quest,
challenge, Path step and event tier and uses the Merchant now reaches Stage 10
after about 3.7 hours of play at ×1 instead of 4.05 (about 8% sooner) and,
playing at ×2 from Stage 10, stands in Stage 13–14 after four hours instead of
Stage 12. The new rewards also made the
bosses fall in under 2 minutes, so warlords and stage bosses got 35% more HP
and take about 2 and 2.7 minutes again, within the 2–5 minutes you asked for.
Is that boost for playing the goals right, or should the enemy curve be refitted
so the pace stays exactly where Milestone 3 had it?
Default: keep the boost.
Answer: Default. The boost stays. Separately, the first boss fights were too long for you, so the bosses of Stages 1–3 now have 60%, 80% and 90% of their HP (before Milestone 5).

**N2 ⭐ "Champions" inside the menus.** The side menu, the menu title, the
tooltips and the tour now say **Raiders**. One fighter is still called a
"champion" ("Own 20 champions", "Summon 5 champions", "the champion's page",
"Add to squad"). Should every "champion" become "raider" as well, or is
"Raiders" the name of your band and its menu, and a champion one of them?
Default: Raiders for the band and the menu, champion for one fighter.
Answer: Default. Raiders for the band and the menu, champion for one fighter.

**N3. Raijaku's timing.** He joins at the end of Stage 3, after about
1.2–1.4 hours of play for the simulated player (a real player takes a little
longer). The plan said 1.5–2 hours. Keep him at Stage 3, or move him to the end
of Stage 4 (about 1.6 hours)?
Default: Stage 3.
Answer: Default. Raijaku stays at the end of Stage 3.

**N4. Gems or shards.** Quests, challenges, the Path and events pay mostly
Gems; shards from them are few and come at milestones, because more early
shards made the first hours much faster (each one is a chance at an Epic).
Gems buy shards and materials at the Merchant and the camp upgrades for time
away (12,000 Gems for every tier). Should goals hand out more shards directly?
Default: keep Gems as the main reward.
Answer: Default. Gems stay the main reward.

**N5. Merchant unlock.** Your list of unlock levels did not name the Merchant;
it opens at Commander level 10, around the end of Stage 1. Fine?
Default: level 10.
Answer: Default. The Merchant opens at level 10.

**N6. One calendar for everyone.** Every player sees the same event on the
same day: the rotation started on Monday 5 January 2026 (Gold Rush 4 days,
Summoner's Tide 3, then Champion Trials, Forge Festival and Boss Hunt a week
each), so on 12 December 2026 Summoner's Tide is running. Fine, or should a
new game always start with a particular event?
Default: one calendar for everyone.
Answer: Default. One calendar for everyone.

**N7. Quests while stuck at a wall.** When a squad wipes, it trains against
dummies until the next push. Training rounds count neither as waves nor as
kills, so a player who is stuck at a boss cannot finish "Clear 30 waves" or
"Defeat 120 enemies" that day, nor open the daily chest. In the first ten
stages this almost never happens; past Stage 18 it can last a day. Should
training rounds and dummies count for the daily and weekly quests (not for the
challenges), so the dailies keep paying while a player builds up?
Default: count them for the daily and weekly quests only.
Answer: Default → done before Milestone 5: a training round won counts as a wave and a dummy as an enemy for the daily and weekly quests (the quest rows say so); challenges, the Path and events count only the march.

---

## O. Open questions after Milestone 5

**O1 ⭐ The tree and the pace.** The tree is strong: every Commander level
gives a point, and by Stage 10 a player has about 80. Left alone it made the
first ten stages a quarter faster, and Stages 11–25 cost no wipe at all. So
the enemies of Stages 2–10 were refitted: a player who spends their points
keeps the pace you approved after Milestone 4 (Stage 10 after about 3.4 hours
of play at ×1), and one who never spends a point gets stuck around Stage 8.
Keep it that way, or should the tree make the game faster (part of the way,
or all of it)?
Default: keep the approved pace; the tree is priced in.
Answer: Default (taken at the start of Milestone 6, under your rule for open choices). The tree is priced in: a player who spends their points keeps the approved pace.

**O2 ⭐ The end of growth.** With the tree, Starstones no longer stop a squad.
The next wall is the end of growth: by about Stage 18 (some 7 hours of play
at ×1) the squad is at 6★ level 100 with fully upgraded gear, while enemies
keep growing 8% a stage, so from Stage 21 a stage takes two to three hours of
training and retrying. Milestone 6 refits the curve past Stage 10. Which do
you prefer: (a) enemies grow more slowly past the first twenty stages, so a
finished squad keeps marching on its Skill Points, each stage a little longer
than the last; or (b) the march stays steep and the end of growth is a real
wall that new Legendaries, awakening and the tree have to break?
Default: (a), stages getting slowly longer (about 30–60 minutes each at ×1),
never hours.
Answer: Default (a), taken at the start of Milestone 6. From Stage 19 enemies grow by a fixed step, so a finished squad keeps marching on its Skill Points: stages slowly grow longer, about 20 minutes at ×1 at first and 30 by Stage 80, never hours (see `docs/BALANCE.md` and question Q1).

**O3. Refund and reset prices.** Taking one rank back costs 40 Gold per
Commander level (2,000 Gold at level 50, 8,000 at level 200), and the whole
tree back costs 100 Gems. Fine?
Default: yes.
Answer: Default (taken at the start of Milestone 6). 40 Gold per Commander level for one rank, 100 Gems for the whole tree.

**O4. Keystones with a price.** Five keystones pay for a big bonus with a
downside: Berserker's Oath (+20% damage dealt, +10% taken), Bulwark (+15% HP
and DEF, −10% SPD), Iron Will (immune to Stun and Freeze, −8% ATK), Bloodrush
(+20% turn meter per kill, −5% DEF) and Midas Touch (+40% Gold, −15% champion
XP). The other thirteen are pure gains. Keep the trade-offs, or make every
keystone a pure gain?
Default: keep the trade-offs; taking a rank back is cheap.
Answer: Default (taken at the start of Milestone 6). The five keystones keep their trade-offs.

---

## P. Open questions from the changes before Milestone 6

**P1 ⭐ What ascending feels like.** A champion now starts its new star at
level 1, as you asked. I made level 1 of the new star a little *stronger*
than the old cap (the new star's stat bonus comes at once), and each level of
a higher star cost less XP, so climbing a star takes as long as before and
ascending never makes the squad weaker. The other way is a real step back:
level 1 stats of the new star and full XP per level, which would make every
ascension cost hours of weaker fights. Keep it as built?
Default: keep it; ascending is always an upgrade.
Answer: Default (taken at the start of Milestone 6). Ascending is always an upgrade: level 1 of the new star is a little stronger than the old cap.

**P2. Two auto-equip buttons.** The Inventory keeps its **Auto-equip squad**
(the strongest gear for each squad champion in squad order, set bonuses
included), and the Raiders menu has the new **Auto Equip all** (raw stats
only, the biggest gain first, sets may break). Keep both, or remove the one in
the Inventory?
Default: keep both; one completes sets, the other goes by raw numbers.
Answer: Default (taken at the start of Milestone 6). Both buttons stay: Auto-equip squad completes sets, Auto Equip all goes by raw numbers.

**P3. Champion Trials and the level reset.** The event pays a point per
champion level gained. A higher star now has more levels, each cheaper, so
late in the game a champion earns those points two to five times as fast and
the event's track is easier to finish. Keep it, or pay level points by
strength gained so the track stays as it was?
Default: keep it; an event that gets easier late is fine.
Answer: Default (taken at the start of Milestone 6). Champion Trials keeps paying a point per level gained.

---

## Q. Open questions after Milestone 6

**Q1 ⭐ The endless march.** Past Stage 18 enemies now grow by a fixed step
instead of 8% a stage, so a squad that has run out of gear stars and
ascensions keeps going on its Skill Points. In the simulator a stage takes
the typical account about 20 minutes at ×1 up to Stage 40, 23 around Stage
55 and about 30 by Stage 80 (a third of that in real time at ×3); the slower
accounts need up to an hour and a half for a hard one, never hours. Walls
are rare and come mostly on the Might themes (Scorched Dunes and Emberfall
in the later cycles), where Arcana champions have the edge. Is that the
right feel for the endless part, or would you like it steeper (more
training, more need to rebuild the squad) or gentler?
Default: keep it as built until your test.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices). The endless march stays as built.

**Q2. Art for the elites, mid-bosses and bosses.** The thirty specials still
use the placeholder knight, each in its own colour. When their art comes,
the pipeline of the normal enemies takes it: a folder `assets/Enemies/<Name>`
named as in `docs/CONTENT.md` §3 (for example `assets/Enemies/Stormcaller
Varn`) with the 8-direction stills, and the record drops its colour.
Default: yes; until then they keep their colours on the placeholder.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices). 0.0.1 ships with the 31 specials (30 plus the Echo Warden) on
the coloured placeholder; the list of the missing models went to you with the
0.0.1 summary, and each one drops in as soon as its folder arrives.

**Q3. Boss music.** Every stage theme now has its own battle music, and the
waves 50 and 100 share one boss theme. Should each theme's bosses get a
variation of their stage's music instead?
Default: keep the one boss theme: an instant "boss!" signal, and the
download stays small.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices). One boss theme.

**Q4. Cycle lights.** From Stage 11 the themes come round in another light:
Day, Dusk, Night, Blood Moon, then Day again. Is the light enough variety, or
should later cycles also bring weather (rain, snow, fog)?
Default: the four lights; weather can come later.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices). The four lights.

---

## R. Open questions about the Raids

Raids were built on your description; where it left a choice open, I took the
default below. Each can change with a data edit after your test.

**R1 ⭐ How hard the raids are.** Measured with `npm run raids` (a formation
picked by power, gear by Auto-equip, no planning): Ghor’Malag pays its first
chest at level 50, the Silver or Royal Chest at 100 and the Royal or Golden
Chest by 150 to 200; Xal’Veryth pays the Iron Chest at 100 and the Silver
Chest by 150 to 200. Neither boss falls to that formation at any level: the
kill (the Mythic Hoard) is meant for a squad built for the boss. A try lasts
1.5 to 9 minutes at ×1. Too hard, too easy, or right?
Default: keep it as built until your test (`docs/BALANCE.md`, Raids).
Update (Event Shard): that was measured on one career per starter. On four
careers per starter (`npm run raids -- --careers 4`) the formation does kill
Ghor’Malag: in 4 of 8 careers at level 150, 5 of 8 at 200 and 6 of 8 at
300, and from level 150 every career earns the Royal Chest or better. Whose
roster it is decides: one career kills it with Sylvaris and does 2.9M
without her. The Event Shard is not the cause; without it the same careers
do as much. Xal’Veryth still never falls. If Ghor’Malag should hold out
against a squad nobody planned, its HP would have to go from 8M to about
18M; 12M only moves the kills some 50 levels later.
Default: still as built until your test.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices). As built.

**R2. One set of keys for all raids.** The 3 keys every 6 hours are shared:
a key can go to either raid. Or should each raid have its own keys?
Default: shared. One clock to watch, and a player picks the raid that pays
what they need.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices). Shared keys (now one every 2 hours, up to 3).

**R3. What counts as damage.** The HP the boss loses in the try: hits,
reflected damage and damage over time. What its own shields absorb does not
count.
Default: as described.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices).

**R4. Auto skills in raids.** In a raid the champions always use their skills
as soon as they are ready, even with Auto skills off in the march, so a try
is decided by the formation, the gear and the sets, and Skip gives the same
result as watching. Should raids allow casting by hand?
Default: always auto. A raid is theorycrafting before the fight, not clicking
during it.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices). Always auto.

**R5. The rows.** Front Row (2): takes the basic attack and the sweeps aimed
at the front, DEF +25%. Middle Row (3): out of reach of the attacks aimed at
the front and the back row, damage +10%. Back Row (3): out of reach of the
basic attack, heals and shields +20%, but some skills strike it. When a row
has fallen, the next one is the front.
Default: as described.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices).

**R6. Fury.** Every 20 of its turns the boss gains a stack: its damage ×1.5
per stack (the stacks multiply) and +10% SPD. Most tries end at the second to
fifth stack.
Default: as described.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices).

**R7. Mythical gear.** Main stat and substats ×1.25 and all four substats
from the start; 1% to 12% of the pieces in the Iron to Golden Chest are
Mythical, 25% in the Mythic Hoard. Selling or salvaging one asks twice; it is
not locked by itself.
Default: as described.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices).

**R8. What the raids pay.** You chose Gold and Soulfire for the first raid.
For Xal’Veryth I picked Starstones and Skill Tomes (Rare, Epic, Legendary),
the materials a late squad runs short of.
Default: Starstones and Tomes.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices). Starstones and Tomes.

**R9. Quests and challenges for raids.** The game already counts raid tries
and kills, but no quest or challenge asks for them yet.
Default: add a daily quest ("Use a Raid Key") and a challenge chapter with
the polish milestone, not now.
Update (artifacts batch): the Raids challenge chapter and raid steps in the
Path (chapters IV to VII) are in. Still no daily raid quest: raids open at
Commander level 50, and a daily that a newer player cannot finish would make
ten of twelve harder for them.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices). No daily raid quest.

## S. Open questions from the artifacts batch and the Event Shard

Built on your description; where it left a choice open, I took the default
below. Each can change with a data edit after your test.

**S1 ⭐ Two artifacts from the Path.** You wrote that artifacts come only from
raids, and every raid chest can hold one (5% in the Iron Chest to 35% in the
Mythic Hoard). The Path of the Raider also gives two fixed ones: the
Hourglass of Haste at the end of chapter IV and the Warlord's Banner at the
end of VI. Without the first, chapter V's "Wear an artifact" step would wait
on a 5% roll for days. Keep them, or make artifacts strictly raid-only (the
two rewards become Mythic Shards and that step moves after the first
artifact found)?
Default: keep them.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices). Both Path artifacts stay.

**S2. How often artifacts drop.** 5%, 8%, 12%, 20% and 35% per chest from
Iron to the Mythic Hoard; the better the chest, the rarer the artifact
(`ARTIFACT_RULES` in `src/data/artifacts.ts`). With a few tries a day, a new
raider finds the first one in a few days. More, fewer, or right?
Default: as built.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices).

**S3. Twelve daily quests, any ten.** You asked for ten quests to open the
daily chest instead of five. There are twelve to choose from, so a day with
no gear to upgrade or no Merchant visit still opens it.
Default: twelve, any ten.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices).

**S4. The Event Shard for saves that already exist.** New players get the
Event Shard – Legendary with the starter gift, as you asked. A save that
began before this build has already passed the starter pick, so it gets
none (to test one there, Testing Tools → the Event Shard's +1). Should
existing saves get one once as well?
Default: no, it is a welcome gift for new players.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices). New players only.

**S5 ⭐ The faster start.** The Event Shard's Legendary speeds up the whole
march. In the simulator Stage 10 falls after 2.9 hours for the typical
account and 3.4 for the slow one (3.5 and 4.1 before), the bosses on waves
50 and 100 take 1.5 and 2.1 minutes (1.9 and 2.5), and in 14 hours of real
play the slow account reaches Stage 116 instead of 94. As with Milestone 4's
rewards (N1), I kept the faster pace and did not refit the enemy curve: a
first Legendary should feel strong. Keep it, or refit Stages 2–10 so the
first hours take as long as before (the Legendary then sets the pace instead
of beating it)?
Default: keep the faster start.
Answer: Default (taken at the start of Milestone 7, under your rule for open choices). The faster start stays.

---

## T. Open questions from Milestone 7 (0.0.1)

Built with the defaults below. Each can change after your test.

**T1 ⭐ Testing tools in the release.** The Testing Tools (key T) stay in the
development and preview builds. On the release site (the Vercel production
deployment) they are hidden, so a player cannot hand themselves Gems; add
`?tools` to the address to get them there anyway. Keep them hidden in the
release?
Default: hidden in the release, `?tools` for you.

**T2. Menu guides for saves that already exist.** Every menu now has a short
guide the first time it opens. A save from before 0.0.1 has already seen the
menus open to it, so it gets the guides only for menus it has not reached
yet. Settings → Tips → "Show them all again" brings every guide back.
Default: as built.

**T3. Light graphics.** A new option in Settings → Battle for older
computers: the battle is drawn at half resolution (the pixel art stays
whole, only the small text is coarser) and at 30 frames a second. Off by
default.
Default: off by default; the player turns it on.
