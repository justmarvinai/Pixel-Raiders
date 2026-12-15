# Pixel Raiders — Game Design Document

Version 0.2 of the plan, targeting game release **0.0.1** (first full release).
Every number in this document is a *starting value*. All of them live in `src/data/`
and are tuned with the headless simulator (see `docs/BALANCE.md`). Where this
document and the data disagree, the data is right.

Decisions are recorded in `USER_QUESTIONS.md`. Sections A–J there were answered
after Milestone 1 and this document describes the game with those answers.

---

## 1. Vision

**Pixel Raiders** is a single-player, offline, side-scrolling endless-wave
auto-battler fused with a hero-collection RPG.

You assemble a squad of up to five champions and watch them carve through an
endless march of waves. When they hit a wall, they fall back to the training
grounds and keep earning slowly while you summon, level, ascend, gear and
re-spec until they can push further.

**Pillars**

1. **The fight is the show.** The battlefield is always on screen and always
   worth watching: weighty hits, big numbers, screen shake, readable chaos.
2. **Every session moves a number.** A hero level, a +1 on a helmet, a new
   star, a skill point. There is always something affordable within minutes.
3. **Collecting is the long game.** ~40 champions at launch, each with a clear
   identity. Pulling a legendary is an event.
4. **Fair grind, no shop.** One-time purchase. No timers that exist to sell
   skips, no energy, no ads. Walls exist to give upgrades meaning.
5. **Built to be rebalanced.** Hundreds of heroes are planned. Content is data,
   balance is a handful of curves, and a simulator tells us how far a team gets.
6. **Fun first, with a small challenge, never too hard.** The owner's rule for
   every open choice: take the way that is most fun while still offering a
   small challenge, and never one that makes the game too hard.

**The world.** Once a single Gate joined every realm. Then the **Gate of
Echoes** shattered; its shards rained down across the world, and where they
fell the land tore open into rift-lands. Those who march in to claim the shards
are called **Raiders**. The player is the **Commander**: the one who carries a
banner woven from a thread of the old Gate. The banner can call raiders through
the rift, which is what summoning is, and shards are what it costs.

**Not in scope for 0.0.1:** multiplayer, PvP/arena, guilds, cloud accounts,
in-game purchases, Electron/Steam packaging (kept in mind, done after 0.0.1).

---

## 2. Core loop

```
        ┌───────────────────── push waves ─────────────────────┐
        │                                                      │
   fight wave ──win──► loot (gold, XP, gear, shards) ──► next wave
        │                                                      │
       lose                                              boss every 50
        │                                                      │
        ▼                                                      ▼
  TRAINING MODE  ◄──────── still too weak ────────   Starstones, tomes
  (slow gold/XP,                                     stage clear at 100
   rare gear)
        │
        └─► spend: level • ascend • awaken • gear • skills • skill tree • summon
                                  │
                                  └────────── retry the wave ──────────┘
```

### 2.1 A new game

0. **Studio ident.** A short PALLY GAMES ident with its own sound. Browsers do
   not let a page play sound before the player's first click or key press, so
   on the web the ident waits for that input ("Press any key or click to
   begin"); a desktop build plays it straight away. Any key moves on.
1. **Main menu.** An animated camp above the rift valley with the broken Gate
   on the horizon, scored by the epic main theme (its first hit lands with the
   sword in the logo), a night of crickets and campfire, thunder after the
   rift's lightning and the rush of falling Gate shards. Continue (if a game
   exists), New Game, Settings, Credits.
2. **Prologue** (skippable, about five minutes). Illustrated story panels
   open it: the Gate of Echoes that once joined every realm, its shattering,
   the Raiders who march into the rift-lands for its shards. Then four
   veteran raiders delve the **Vault of Echoes** for the largest shard ever
   found, through three chambers, each announced by a title card: **the
   Sealed Door** (the vault's guards come down the stair; the turn meter is
   explained), **the Echoing Deep** (an Echo Mender heals its pack; the fight
   holds while a gold arrow shows how a click focuses it) and **the Heart of
   the Vault**. The speaker of each line steps forward with an emote, the
   raiders call out in speech bubbles as they fight, and the Warden speaks
   from the dark before it wakes. The last fight is against the **Echo
   Warden** and cannot be won: its **Riftbreak** tears the vault open and two
   closing panels show the four falling into four different skies, and the
   banner that has strength to call one back.
3. **Starter choice.** The banner has strength to call one of them back. The
   player picks one of four **Epic** champions (an attacker, a defender, a
   support and a controller, listed in `src/data/starter.ts`), names the
   Commander and receives a few shards: ten Stone Shards, an Arcane Shard and
   an **Event Shard – Legendary** (§6).
4. **Guided tour.** The chosen champion starts the march alone at level 1. A
   step-by-step tour points at the wave tracker, the squad bar and the
   controls, then leads through the first summons (the Event Shard first),
   the Raiders menu and adding champions to the squad. It can be skipped at any step and its
   position is saved. Later, one-off tips explain training, Starstones and
   affinities the first time each comes up, and each later menu (Inventory,
   Quests, Challenges, Merchant, Events, Skill Tree, Raids) shows a short
   guide the first time it opens; the side menu marks it **New** until then.
   **Help** (key H) keeps every guide to read again, the keys and the credits,
   and can start the tour again.

The first Legendary comes at once: the starter gift's Event Shard calls one
for sure, so the first summon of the game is a Legendary. The second is
earned: the **Path of the Raider** questline (§9) ends its first chapter with
Stage 3 and Raijaku, a guaranteed Legendary.

### 2.2 Rhythm

- **Seconds:** watch turns resolve, mark a target, enjoy the kill.
- **Minutes:** clear waves, pick up drops, upgrade something.
- **Hours:** beat a boss, ascend a champion, finish dailies, open shards.
- **Days/weeks:** complete challenge chapters, fill the skill tree, chase gear
  sets, play scheduled events.

---

## 3. Screen layout

Fixed 1920×1080 stage scaled to the window (letterboxed), so it reads as a game,
not a web page. Layout follows `assets/visual_inspiration/Game_Main_Layout_Wireframe.png`.

| Region | Content |
|---|---|
| **Top bar** | Commander name, level + XP bar, gold, gems, Starstones, Soulfire, sound, fullscreen, help, settings |
| **Side menu** (left) | Raiders · Summon · Inventory · Quests · Challenges · Merchant · Events · Skill Tree · Raids; the ones not yet open sit small and grey under "Locked" with the level that opens them. A badge marks what is ready (rewards to claim, Raid Keys full) |
| **Battlefield** (main) | Always-running battle. HUD: stage name, wave track (boss markers at 50/100), reward rate, boss HP bar with the boss's affinity, loot toasts |
| **Hero bar** (bottom) | The 5 active champions: portrait, affinity, name, level, HP, turn meter, skill cooldowns and statuses (stars, role and stats in the portrait's tooltip); squad power; speed ×1/×2/×3 and pause |

Every side-menu feature opens a **full-screen menu**, as Summoning does: its
own backdrop, and a header with the menu's title, a strip that shows the
running battle (stage, wave, squad health, what the squad is doing) and the
way back. The battle keeps running underneath, out of earshot. Inside a menu,
Esc and "Back" go up one level (a champion back to the roster), and from the
top back to the battle.

Menus are built for overview: they open on a list (the roster, the bag), and
details live one level down (a champion's page with tabs, an item's panel) or
in tooltips. Filters are drop-downs; rare jobs such as selling many items are a
mode you enter.

Everything explains itself on hover: stats, currencies, skills, costs, locked
buttons, and the buff and debuff icons above every fighter on the field.

---

## 4. Combat

Automatic, turn-meter based. Positioning follows
`Battle_Screen_Hero_Layout.png`: heroes staggered on the left facing right,
enemies staggered on the right facing left.

**Auto skills** (on by default; toggle in the battle controls, Settings or
key **A**): champions cast each skill as soon as it is ready. With it off,
champions only basic-attack until the player clicks a skill on their card:
the skill is then *armed* and cast on that champion's next turn it is ready,
in this wave or a later one (an armed skill waits through Silence). Clicking
it again disarms it. This lets players hold an area skill for a full wave;
enemies always decide for themselves.

### 4.1 Stats

| Stat | Meaning |
|---|---|
| HP | Health |
| ATK | Scales most damage |
| DEF | Reduces damage taken |
| SPD | Turn meter fill rate |
| C.RATE | Critical hit chance (%) |
| C.DMG | Bonus damage on crit (%) |
| ACC | Helps debuffs land |
| RES | Helps resist debuffs |

**Power** is a single derived rating per champion (shown in UI, used for
auto-retry): a weighted product of offensive and defensive stats.

### 4.2 Turn order

Every unit has a turn meter (0–100%). Meters fill in proportion to SPD. When a
meter reaches 100% that unit acts and its meter resets. Ties go to the higher
meter, then higher SPD. Effects can add or remove turn meter.

### 4.3 Actions

On its turn a unit uses its highest-priority ready skill, otherwise its basic
attack. Skills have cooldowns in turns and optional use conditions
(for example "only heal if an ally is below 60%").

| Rarity | Kit |
|---|---|
| Common, Rare | Basic attack |
| Epic | Basic attack + one themed skill |
| Legendary | Basic attack + themed skill + passive |

### 4.4 Damage

```
S       = scalingStat in ATK terms             (ATK by default; DEF or HP for some skills)
raw     = S × skillMultiplier
damage  = raw × S / (S + DEF) × crit × affinity × buffs × variance(±5%)
```

Constants are in `BALANCE.combat`.

### 4.5 Affinities

Every champion and every enemy has one of four **affinities**. They decide who
has the upper hand:

```
Might ► Guile ► Arcana ► Might          Rift: neutral both ways
```

Attacking with the advantage: +25% damage and +15 crit chance. Attacking at a
disadvantage: −20% damage (`BALANCE.affinity`). Each stage's enemies share an
affinity (a few enemy types may override it), shown next to the stage boss and
on a pip above every unit, so roster breadth matters.

The **Affinities** button in the bottom-left corner of the battlefield opens a
card with the circle, who each affinity is strong and weak against, what the
edge is worth, the affinity of the current stage's enemies, and which squad
champions have the edge there (green, arrow up) or are at a disadvantage (red,
arrow down). A click anywhere else or Esc closes it.

A champion's **element** (Fire, Frost, Nature, Storm, Light, Shadow) is cosmetic
only: it colours skill tiles and effects and says nothing about advantage. A
poison caster and a fire brawler can share an affinity.

### 4.6 Status effects

Durations count the bearer's own turns. Damage-over-time ticks at the start of
the bearer's turn. Debuffs must pass a resist check
(`resist = clamp(3% + (RES − ACC)/400, 3%, 85%)`).

**Debuffs:** Burn, Poison, Bleed (stacking), Freeze (skip turn), Stun (skip
turn), Shock (chance to lose the turn), Slow (−SPD), Weaken (−ATK), Armor Break
(−DEF), Mark (+damage taken), Curse (−healing), Silence (basic attack only),
Provoke (must attack the provoker).

**Buffs:** Attack Up, Defense Up, Haste, Crit Up, Shield (absorb), Regen,
Counter, Reflect, Immunity, Fortify (cannot drop below 1 HP), Veil (not
targetable by single-target skills).

Percent-of-max-HP damage is capped against bosses by a multiple of the
attacker's ATK so it stays strong without trivialising them.

### 4.7 Targeting and marking

Default single-target rule: the player's **marked** enemy, else a provoker,
else the skill's own rule (random, lowest HP, highest ATK …). Click an enemy to
mark it, click again to clear. Marking is optional.

### 4.8 Waves, stages, bosses

- A **stage** is 100 **waves** in one themed location.
- Normal waves: 1–2 enemies on the first waves of a stage, growing to 3–5,
  drawn from the stage's enemy pool. A normal wave takes about 10–20 s at ×1.
- Every 10th wave: an elite pack, which drops Stone Shards and Star Ore.
- **Wave 50:** mid-boss (warlord), about 2 minutes. **Wave 100:** stage boss,
  about 2–4 minutes. Bosses are large, have their own kits, get an intro, and
  are the only march source of Starstones: 24 + 8 per stage at the warlord,
  36 + 12 per stage at the stage boss (`WAVE_DROPS` in
  `src/data/economy.ts`).
- The first bosses ease the player in: in Stages 1, 2 and 3 the bosses have
  60%, 80% and 90% of their HP (`EARLY_BOSS_HP`), so the very first one, on
  wave 50 of Stage 1, takes about 1.5 minutes. From Stage 4 they are full
  walls.
- Bosses are built the opposite way to normal enemies: huge HP and modest
  hits, so the fight is a race of minutes. After a set number of turns a boss
  **enrages** and its damage climbs every turn (`BALANCE.combat`), which ends a
  hopeless fight at around five minutes instead of dragging on.
- Clearing wave 100 advances to the next stage with a transition.
- Between waves the squad runs right (parallax scroll) and fully heals. Skill
  cooldowns carry over, so waves do not all open with a full volley.
- Each of the ten stage themes has its own enemy pool, its own **stage
  debuff** (Shock on the Plains, Freeze in the Tundra …) and its own named
  elite, mid-boss and boss. Their kits differ, their numbers do not: every
  special can sweep the whole squad with the stage debuff, and every boss
  has a heavy blow for the squad's strongest attacker with a twist of its own
  (Silence, a heal, a turn-meter drain …). A rank is equally strong on every
  stage, so a stage's difficulty lives in the enemy curve alone.
- After the last authored theme, stages loop as higher **cycles**: "Greenreach
  Plains II" follows "Skyreach Citadel". Each cycle has its own light (Day,
  Dusk, Night, Blood Moon, then Day again) and harder enemies, and a toast
  names every new stage. Progress is endless. Once a squad has run out of
  gear stars and ascensions (around Stage 18) enemies grow more slowly, so a
  finished squad keeps marching on its Skill Points: stages slowly grow
  longer, from about 20 minutes at ×1 to 30 by Stage 80, never hours
  (question O2).

### 4.9 Training mode (the idle fallback)

If the squad wipes, the battle switches to **Training Mode**:

- The squad spars against training dummies at the training grounds.
- Rewards trickle in at a fraction of the last cleared wave's value
  (`BALANCE.training`: gold and XP rates; no boss drops).
- A **Retry** button is always available.
- Training counts for the daily and weekly quests: a round won counts as a
  wave cleared, a dummy as an enemy defeated (`QUEST_TRAINING_TALLY`), so the
  dailies keep paying while the squad builds up. Challenges, the Path and
  events count only the march.
- **Auto-retry** (toggle, on by default) pushes again once squad power has
  grown enough since the wipe. How much is enough depends on how close the lost
  fight was: if the enemy was nearly dead a few percent will do, if the squad
  barely scratched it the squad waits for much more (`retryPowerGain` in
  `src/engine/progression.ts`, limits in `BALANCE.training.retryGain`). After a
  set number of training rounds it retries regardless, so a lucky run can
  happen. Progress never needs babysitting.

### 4.10 Away rewards

Only a **closed game** counts as time away. While the browser tab is merely
hidden (another tab, a minimised window) the battle keeps fighting on a
background beat at normal speed (×1): ×2 and ×3 are for watched play. The
chosen speed returns as soon as the tab is visible again.

On return from a closed game the squad has earned a small share of what it was
earning while played, for at most a capped time, shown in a "While you were
away" report. Both grow in tiers (`BALANCE.away`):

| Tier | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|---|
| Time cap | 1 h | 4 h | 8 h | 12 h | 18 h | 24 h | 32 h | 48 h |
| Share of active earnings | 5% | 7.5% | 10% | 12.5% | 15% | 20% | | |

A new game starts at tier 0 of both. Each tier is a camp upgrade bought with
Gems at the Merchant (§8): **Longer watch** raises the time cap, **Sharper
sentries** the share (prices in `CAMP`, `src/data/merchant.ts`; 12,000 Gems
for every tier). Away rewards are gold and XP only; boss materials are never
earned while away.

### 4.11 Pause and speed

- **Pause** does not freeze the picture. The move that is being played
  finishes, then both sides hold their idle stance until the player resumes.
- **Speed** ×2 and ×3 are earned: ×2 once Stage 1 is cleared, ×3 once Stage 25
  is cleared (`BALANCE.speeds`). Locked speed buttons say which stage unlocks
  them, and a toast announces the new speed.
- **Auto skills** can be turned off to cast skills by hand (§4).

### 4.12 Presentation rules (see `docs/ART_DIRECTION.md`)

Champion and enemy sprites are single 32×32 stills, so all motion is
code-driven:
anticipation, lunge with afterimages, hit-stop, white flash, knockback, squash
and stretch, camera shake and punch-in, sprite-sheet VFX from the VFX library,
arcing damage numbers, a trailing HP bar, loot that flies to the counters.
All of it honours the battle speed.

---

## 5. Champions

### 5.1 Rarity

| Rarity | Base ★ | Kit | Launch count |
|---|---|---|---|
| Common | 1★ | Basic | 7 |
| Rare | 2★ | Basic | 8 |
| Epic | 3★ | Basic + Skill | 11 |
| Legendary | 4★ | Basic + Skill + Passive | 15 |

41 champions at 0.0.1 (the first art batch brought a seventh Common). 30 have
their own supplied sprites: twelve Legendaries, five Epics, six Rares and all
seven Commons. The other 11 (3 Legendary, 6 Epic, 2 Rare) borrow Flint's
sprite with a tint of their own until their art arrives. New art arrives as
`assets/Champions/<Rarity> <Name>` and replaces a placeholder of that rarity;
saves keep the replaced champion's progress. Roster details and the rename
map are in `docs/CONTENT.md`.

Each champion also has an **affinity** (§4.5), a cosmetic **element** and a
**role** (Attacker, Defender, Support, Controller) used for filters and
base-stat templates. The player owns each champion once.

### 5.2 Level (1–100)

XP comes from battling: every champion in the squad earns the full wave XP,
benched champions earn none, training mode gives less. Level cap depends on
stars:

| Stars | 1★ | 2★ | 3★ | 4★ | 5★ | 6★ |
|---|---|---|---|---|---|---|
| Max level | 10 | 25 | 40 | 65 | 80 | 100 |

**Ascending starts a champion again at level 1** of its new star. On the star a
champion is summoned with, levels follow the plain growth curve. On every
higher star the levels 1 to cap stretch over the part of the curve between the
old cap and the new one (a 4★ champion at level 1 grows like the old level 40,
at level 65 like the old level 65), and each level costs proportionally less XP
(`heroXpNeed`), so climbing a star costs the same XP as before and level 1 of
a new star is already stronger than the old cap: the new star's stat bonus
comes at once. A save from before this rule keeps each champion's strength:
its level is converted on load.

A champion swapped into the squad late catches up quickly, because XP per wave
grows with the wave number.

### 5.3 Ascension (yellow stars, up to 6★)

Costs **Starstones** plus gold (`ASCEND` in `src/data/economy.ts`).
Starstones drop only from the wave-50 and wave-100 bosses (two fifths at the
warlord, three at the stage boss) and from Xal’Veryth’s chests. No duplicate
champions and no fodder. Requires the champion to be at the level cap for its
current star.

| To | 2★ | 3★ | 4★ | 5★ | 6★ |
|---|---|---|---|---|---|
| Starstones | 12 | 36 | 96 | 240 | 600 |
| Gold | 600 | 3,600 | 18,000 | 72,000 | 300,000 |

Each star multiplies base stats and raises the level cap, and the champion
starts the new star at level 1 (§5.2).

### 5.4 Awakening (blue stars, 0–6)

Costs **Soulfire**. A summon that calls a champion the player already owns pays
Soulfire instead (more for higher rarities); the bosses of waves 50 and 100
drop some too. Each blue star adds a flat percentage to HP/ATK/DEF. The cost of
each blue star is the duplicate value of the champion's rarity times a rising
factor (`AWAKEN`), so awakening a Common is cheap and a Legendary is not.

A champion holds **one blue star for every gold star** (`awakenCap`): a 3★
champion can be awakened three times, and the rest waits for its next
ascension. A save from before this rule gets the Soulfire back for any blue
star above the cap.

### 5.5 Skill upgrades

Each skill has a fixed list of upgrade steps (for example +10% damage,
+10% effect chance, −1 cooldown). Upgrades cost **Tomes** of the champion's
rarity tier (Rare Tome for Common/Rare, Epic Tome, Legendary Tome) plus a gold
fee that rises per step (`SKILL_UP`). The player chooses which skill to
upgrade; nothing is random. Passives are not upgraded.

### 5.6 Raiders menu

The menu of your champions is called **Raiders** (the owner's choice; the
company you lead is a band of raiders). It opens on the roster: the squad on top, where up to five champions
are placed and reordered (slot 1 stands in front), and below it the owned
champions as cards, with drop-downs to filter by rarity, role and affinity and
to sort. Champions not yet summoned appear on request ("Show unsummoned") as
locked silhouettes with the shards that can call them.

**Auto Equip all** (beside the squad, once the Inventory is open) dresses the
whole squad by raw stats: the bag and the gear the squad wears are shared out
slot by slot, the biggest gain in power first, set bonuses ignored, so a set
can break. Gear on champions outside the squad stays where it is. A pop says
how many pieces changed and how much power the squad gained.

Opening a champion shows one page: on the left the portrait, name, stars,
level, power and the squad button; on the right three tabs. **Overview** has
the stats, the Ascend and Awaken actions and the lore; **Skills** the skill
upgrades; **Gear** the six slots, active sets and what the gear adds, with a
picker for each slot. Arrow keys browse to the next champion.

---

## 6. Summoning

| Shard | Common | Rare | Epic | Legendary | Guarantee |
|---|---|---|---|---|---|
| **Stone Shard** | 62% | 33% | 5% | — | Epic within 40 |
| **Arcane Shard** | — | 79% | 20% | 1% | Legendary within 120 |
| **Astral Shard** | — | — | 95% | 5% | Legendary within 30 |
| **Mythic Shard** | — | — | 90% | 10% | Legendary within 12 |
| **Event Shard – Legendary** | — | — | — | 100% | one use |

Rates and guarantees are data (`src/data/summon.ts`) and are shown in the UI
together with the saved counter for each shard. Within a rarity every champion
is equally likely. A champion already owned comes back as Soulfire (§5.4).
Summon ×1 or ×10.

The **Event Shard – Legendary** is a gift, not a drop: a new game gets one in
the starter gift. It calls one Legendary for sure, any the Gate can call (all
but Raijaku, who joins only through the Path), and breaks after one use. It is
never dropped, sold or boosted and has no bad-luck count. At the Gate it is
listed first, marked Gift, only while held, and summons one at a time; the
Summon menu shows a badge while it waits. More gift shards for later events
are data (`EVENT_SHARDS`).

**Where shards come from** (`src/data/economy.ts`):

- the starter gift after the prologue (ten Stone, an Arcane and the Event
  Shard – Legendary);
- every player level (a Stone Shard each, better shards on round levels);
- elite waves (Stone);
- the wave-50 boss (Stone and Arcane) and the stage boss (Arcane and Astral,
  a Mythic on every fifth stage);
- later: quests, challenges and events; the Path of the Raider questline
  hands out the first Legendary outright (§9).

The summon is a set-piece in the **Sanctum of Echoes**: the chosen shard floats
in the gate ring, cracks, the runes light and a beam builds in the colour of
the best champion in the pull, stepping up rarity by rarity, then the burst and
the reveal. A single summon shows one large card; ×10 flips cards onto a results
board with a summary of new champions and Soulfire. Click or Space skips to the
result.

---

## 7. Gear

### 7.1 Slots and sets

Six slots: **Weapon, Helmet, Chestplate, Gauntlets, Boots, Shield** (matching
the supplied art). Fourteen sets at launch, using the supplied icons. A set's
stats count once per full set worn (three Warcry pairs give +45% ATK); its
battle effect counts once:

| Set | Pieces | Bonus |
|---|---|---|
| Warcry | 2 | +15% ATK |
| Ironhide | 2 | +15% DEF |
| Immortal | 2 | +15% HP, heal 3% each turn |
| Swiftfoot | 2 | +12% SPD |
| Keen Eye | 2 | +12% C.RATE |
| Executioner | 2 | +20% C.DMG |
| Truesight | 2 | +40 ACC |
| Warding | 2 | +40 RES |
| Bulwark | 4 | Start each wave with a shield worth 20% HP; +10% DEF |
| Ember Guard | 4 | Attackers have 25% chance to be Burned; −15% damage from Burning enemies |
| Lifedrinker | 4 | Heal for 25% of damage dealt |
| Relentless | 4 | 18% chance of an extra turn |
| Retaliation | 4 | 30% chance to counterattack when hit |
| Stunlock | 4 | 18% chance to Stun on hit |

### 7.2 Item anatomy

- **Rarity** (Common → Legendary): number of starting substats (0–3).
  **Mythical** (red), the fifth and rarest rarity, drops only from raids
  (§12): all four substats from the start, main stat and substats ×1.25.
- **Stars** (1–6): main-stat scale. Later stages drop higher stars.
- **Main stat** by slot: Weapon ATK · Helmet HP · Chestplate DEF · Gauntlets
  C.RATE/C.DMG/ATK%/ACC · Boots SPD/ATK%/HP%/DEF% · Shield HP%/DEF%/RES.
- **Substats:** up to 4, rolled from the stat pool.

### 7.3 Three upgrade tracks

| Track | Range | Cost | Effect |
|---|---|---|---|
| **Upgrade** | +0 … +20 | Gold, more for rarer gear (×1 Common, ×1.15 Rare, ×1.35 Epic, ×1.7 Legendary, ×2.2 Mythical) | Main stat grows each level; at +5/+10/+15/+20 a substat is added or boosted. Higher levels can fail (see below). |
| **Enhance** | 1★ … 6★ | Star Ore + gold | Raises the item's star tier. |
| **Awaken** | 0 … 6 blue ★ | Aether Crystals | Main-stat bonus per blue star; substat boosts at 3 and 6. |

**Failures must not frustrate.** An upgrade may fail at higher levels, but a
failure never destroys or downgrades the item, and every failure raises the
chance of the next attempt until it succeeds.

Unwanted gear is sold for gold or salvaged for Star Ore (and a chance of Aether
Crystals from Epic+).

### 7.4 Drops and the Inventory

- Gear drops once the **Inventory** opens at Commander level 3 (a few
  minutes into the first stage): one normal wave in eight drops an item,
  every elite wave one, the wave-50 boss two and the stage boss three, a star
  above the stage's usual tier. Better waves roll better rarities.
- Stars follow the stage: mostly 1★ in stage 1, half a star more per stage,
  centred on 6★ from stage 11 on. Each stage features a few sets that drop
  three times as often (`StageDef.gearSets`), so every stage leans towards its
  own sets.
- The bag holds 300 unworn items; a drop that does not fit is sold on the
  spot. Auto-sell can sell Common, up to Rare or up to Epic drops as they
  fall. Locked items cannot be sold or salvaged.
- **Auto-equip** dresses a champion (or the whole squad, earlier squad places
  choosing first) in the strongest gear in the bag, completing four-piece sets
  where the bag allows. When the squad is beaten with empty slots the bag could
  fill, the Training Grounds offer it. **Auto Equip all** in the Raiders menu
  is the raw-stats version for the whole squad (§5.6).
- Gear changes apply from the next wave.
- The **Inventory menu** shows the bag with drop-down filters (slot, rarity,
  set) and sorting; the selected item opens in a panel beside it, with the
  workshop actions (Upgrade, Enhance, Awaken) in tabs.
- **Mass Sell** and **Mass Salvage** open a filter panel beside the bag:
  rarities, stars (at most), upgrade level (at most), slots, sets, main stats,
  and substats that keep an item whatever else matches. Matching items are
  ticked in the bag, where a click changes the choice for one; worn and locked
  items are never touched. The panel shows the payout (Gold, or Star Ore and
  the expected Aether Crystals), and asks once more when Epic, Legendary,
  upgraded or awakened items are among them. Each filter is saved. The
  defaults take Common and Rare items of up to 3★ that were never upgraded.
- A save from before gear receives, once, the gear its cleared waves would
  have dropped, newest waves first, as much as the bag holds.

The supplied gear icons are painted rather than pixel art. The pipeline
reduces them to 48×48 with a small palette, so they sit with the rest of the
game while each still reads as the original (`docs/ART_DIRECTION.md`).

### 7.5 Artifacts

An **artifact** is a seventh piece a champion can wear, one at a time, from
**3 blue stars** on (`ARTIFACT_RULES`, `src/data/artifacts.ts`; rules in
`src/engine/artifacts.ts` and `src/engine/account.ts`). It never levels,
enhances or awakens. Each gives one or two strong **boons** and takes
something back with one or two **banes**, and many of them change how a fight
plays rather than a number. That makes the questions of a build: which
champion carries which artifact, which gear makes up for the bane, and which
squad gets the most from it.

- **Where they come from.** For now only raids: every raid chest can hold
  one, the better the chest the likelier (5% for the Iron Chest, 8%, 12%,
  20%, 35% for the Mythic Hoard) and the rarer. The chest rolls a rarity, then
  any artifact of that rarity, so every artifact of a rarity is equally
  likely. The Path of the Raider gives two (§9).

| Chest | Rare | Epic | Legendary | Mythical |
|---|---|---|---|---|
| Iron | 70% | 25% | 5% | |
| Silver | 62% | 28% | 9% | 1% |
| Royal | 54% | 31% | 12% | 3% |
| Golden | 45% | 33% | 17% | 5% |
| Mythic Hoard | 36% | 34% | 22% | 8% |

- **Wearing.** On a champion's Gear tab in Raiders (the artifact slot, with a
  picker that compares with what is worn) or from the artifact in the
  Inventory (**Wear on…**). An artifact on another champion moves over. Changes
  reach the battle from the next wave. Artifacts count in squad power.
- **The Inventory** has a Gear / Artifacts tab: the collection with a rarity
  filter, sorting and "hide worn", a **codex** of all sixteen kinds (found or
  not, with what each does), and a panel with what the artifact does, who
  wears it well, lock and sell (Rare 3,000 gold to Mythical 100,000; worn and
  locked artifacts cannot be sold).
- **Seen in play.** The squad cards, the Raiders squad, roster tiles, raid
  formation places and champion tooltips show the worn artifact.

| Artifact | Rarity | Boons | Banes |
|---|---|---|---|
| Merchant's Ledger | Rare | +25% gold from waves, training and time away while in the squad (Ledgers add up) | Deals 20% less damage |
| Scholar's Lens | Rare | Double champion XP | ATK and DEF −15% |
| Thornhide Idol | Rare | 30% chance to strike back when hit; DEF +20% | SPD −20% |
| Hex Doll | Rare | Enemies that hit it are Weakened for 2 turns | Takes 20% more damage |
| Glass Heart | Epic | ATK +40%, Crit Damage +40% | HP −35% |
| Bloodfang Charm | Epic | Heals for 20% of its damage; 30% chance to Bleed | Takes 15% more damage |
| Hourglass of Haste | Epic | Starts every fight with a full turn meter; SPD +15% | DEF −25% |
| Executioner's Brand | Epic | +60% damage to enemies below 30% HP; a kill fills half its turn meter | All its damage −15% |
| Warden's Bell | Epic | Every fight starts with the enemies Provoked onto it for 2 turns (not bosses); DEF +30% | ATK −40% |
| Warlord's Banner | Legendary | All allies, the wearer too: HP, ATK, DEF and SPD +20% | Fills 2 places in the squad and in raid formations |
| Phoenix Feather | Legendary | Once a fight below 25% HP: heals half its HP and cannot fall below 1 HP for 2 turns | HP −20%, DEF −15% |
| Echo Mirror | Legendary | After its turn: 30% chance to take another at once | ACC −40 |
| Locket of the Lost | Legendary | Once a fight, the first ally to fall comes back with 40% HP | HP −15%, ATK −25% |
| Stormcaller Totem | Legendary | Every 3rd turn: lightning on all enemies for 150% ATK, 50% chance to Shock | HP −20% |
| Crown of the Void | Mythical | At each of its turns: all enemies Weakened and Marked for 2 turns | Cannot be healed (shields work); HP −25% |
| Worldheart Shard | Mythical | In raids: damage +50%, Crit Rate +25% | On the march: damage −30% |

- **The Warlord's Banner** is the "leader" artifact: four champions 20%
  stronger, or five as they are? A squad with a bearer holds four champions
  (five places); a raid formation seven.
- A save that breaks a rule is mended on load: an artifact on a champion
  below 3 blue stars goes back to the collection, and a squad over its places
  is trimmed from the back.

---

## 8. Player

- Player XP from every wave. Level cap **1000** in 0.0.1.
- **Each player level grants 1 Skill Point** for the skill tree. This is what
  gives player level real weight.
- Every level grants a Stone Shard; every fifth level 20 Gems and an Arcane
  Shard, and round levels add better shards and tomes (`PLAYER_LEVEL_GIFTS`).
  The Commander tooltip shows what the next level brings.
- Early levels gate later features to pace onboarding: Challenges from the
  start, the Inventory at Commander level 3, Quests at 5, the Skill Tree at 8,
  the Merchant at 10, Events at 12 and Raids at 50 (`FEATURES`). Locked features sit small
  at the foot of the side menu with the level that opens them.
- The Commander's name is entered at the starter choice.
- **Merchant**: sells for Gems and Gold, never for money. Three rotating
  shelves: a **wave** shelf of 5 offers that restocks every 20 waves cleared,
  an **hourly** shelf of 5 that turns over every full hour and a **daily**
  shelf of 10 that turns over at 0:00 German time (Europe/Berlin). Offers are
  shards, tomes and materials, each sold once per turnover. Gold prices are counted in waves: one wave of gold is what a
  normal wave pays at the furthest point reached, so prices grow with the
  march and gold always has a use. The shelves are seeded per account and
  period, so a reload shows the same offers. The Merchant also sells the
  **camp upgrades** for away rewards (§4.10).

---

## 9. Quests and challenges

Every goal reads a lifetime counter the save keeps (waves, kills, summons,
upgrades and so on) or the state of the account (waves cleared, champions
owned, squad power, best gear). Quests count the part of a counter earned in
their day or week. Rewards are mostly **Gems**; shards come seldom and at
milestones, so the waves stay the main source of champions.

- **Daily quests** (reset at local midnight): twelve short objectives (clear
  waves, defeat enemies, beat elites, play for a while, level champions,
  summon, upgrade and enhance gear, sell or salvage, shop at the Merchant),
  and **any ten** of them open the daily chest (60 Gems, an Arcane Shard and
  20 Soulfire). **Weekly quests** (reset on Monday): five bigger ones, all
  five open the weekly chest, the richest regular reward (400 Gems, 2 Astral
  Shards, a Mythic Shard, 2 Epic Tomes, a Legendary Tome, 5 Aether Crystals,
  100 Soulfire). Whatever was finished but left unclaimed is paid out at the
  reset; nothing is lost. Training rounds and dummies count towards the wave
  and enemy quests (§4.9). A clock change is not guarded against: it only
  moves the reset.
- **Challenges:** long-term chapters that double as the guide through the game:
  Campaign (to Stage 100), Collection, Power (to 200,000), Forge, Summoning,
  Mastery, Raids (tries and kills), Artifacts (found, worn, kinds, the full
  codex), Commander (levels 25 to 1000) and Devotion (daily and weekly chests
  opened, hours played): 116 tiers in `CHALLENGES`. Open from the start;
  tiers can be claimed in any order, and each chapter says what to do for its
  next tier.
- **Path of the Raider:** the progression questline, seven chapters and 62
  steps shown one at a time, with a tracker on the battle screen (the step,
  its progress, Claim, and a hint on where to go). Its first chapter walks a
  new player through the first hours (clear waves and bosses, summon, ascend,
  fill the squad) and ends with Stage 3 and a **guaranteed Legendary**, the
  second after the starter gift's Event Shard, so neither of a new player's
  first two Legendaries depends on summon luck. The reward is a champion who
  is a real prize without carrying the squad alone:
  **Raijaku, Storm Oni**. His lightning is the most visible kit in the game,
  but it lands on random targets, his stuns are chances and he cannot heal,
  so he lifts a squad without replacing it. Most of the new art champions are
  attackers and defenders, so a flashy storm attacker feels new where another
  defender would not. Raijaku answers no shard: he joins only through the
  Path. Chapters II and III follow the stages to Stage 10. Chapters IV to VII
  (Stage 11 to 30) bring in the raids, blue stars, artifacts and the higher
  ascensions; IV ends with the **Hourglass of Haste** and VI with the
  **Warlord's Banner** (§7.5), each shown in its own reveal, and V and VII
  with Mythic Shards. The champion, the artifacts and the steps are data
  (`PATH`).

---

## 10. Events

A deterministic local calendar. No server. A four-week rotation that started
on Monday 5 January 2026 (`EVENT_ROTATION`), in local days. Events open at
Commander level 12; an account counts points only from then.

| Event | Days | Rule change | Points for |
|---|---|---|---|
| **Gold Rush** | 4 | double gold from waves and enemies | waves, elites, bosses |
| **Summoner's Tide** | 3 | Arcane Shards call a Legendary twice as often | summons, more for better shards |
| **Champion Trials** | 7 | — | champion levels, ascensions, awakenings, skill upgrades |
| **Forge Festival** | 7 | gear upgrades 40% cheaper, twice the gear drops | upgrades, enhancing, gear awakening, selling |
| **Boss Hunt** | 7 | — | bosses, elites |

Each event has a reward track of eight tiers. The menu shows the countdown,
the rules, the track and the next four events with their dates. Tiers reached
but not claimed when an event ends are paid out.

---

## 11. Skill tree

A constellation of **277 stars and 1212 ranks** on a starry map that can be
dragged and zoomed (38% to 140%). It opens at Commander level 8.

- **Points:** every Commander level gives a Skill Point (with its other
  gifts), and 80 more come from challenge tiers. Levels gained before the
  tree existed count too. One point learns one rank.
- **Learning:** a star can be learned once one next to it is, starting from
  the Commander's Star in the middle. Hovering any star marks the shortest
  way to it and its price in points. Click learns a rank, Shift+click every
  rank the points allow.
- **Refund and reset:** right-click takes one rank back for 40 Gold per
  Commander level (as long as the rest stays connected); the full reset
  returns every point for 100 Gems.
- **Branches**, every one the same shape (a trunk, an inner notable in a ring
  of minors, then three arms each with a notable and a keystone at the end),
  and two bridge minors to each neighbour:
  - **Might** (upper left): ATK, crits, damage, affinity and boss damage.
  - **Aegis** (upper right): HP, DEF, damage taken, healing, shields.
  - **Tempo** (right): SPD, Accuracy, turn meter at the start of waves and on
    kills, counterattacks.
  - **Fortune** (lower right): Gold, XP, gear drops, Starstones from bosses.
  - **Summoning** (lower left): shards from elites and bosses, better top
    rarity, earlier pity, Soulfire, new champions joining at a higher level.
  - **Vigil** (left): training Gold and XP, Starstones from training, easier
    retries, time-away rewards (on top of the camp upgrades of §4.10).
- **Node types:** minors (5 ranks, small steps), notables (one rank, a big
  step) and **keystones** that change how the game plays or pay for a big
  bonus with a downside: Executioner, Berserker's Oath, Titan Hunter, Bulwark,
  Iron Will, Sanctuary, Ambush, Overdrive, Bloodrush, Treasure Hunter, Midas
  Touch, Boss Hunter, Fated Call, Kindred Souls, Warm Welcome, Iron
  Discipline, Veteran's Patience and Restless Camp (`docs/CONTENT.md` §7).
- **Every champion** gets the tree's stats and battle bonuses, and squad power
  counts them. Account bonuses stack with the running event (Gold multiplies;
  the pity cut, the retry ease and the newcomer level have caps).
- **The late walls:** most Starstones drop from bosses, and a squad held at a
  boss earns none while it trains, so from about Stage 13 a squad at its level
  caps stops growing at a boss it cannot beat. The tree
  is the way through: power from points that keep coming with Commander
  levels while it trains, more Starstones from bosses (Trophy Hunter, Boss
  Hunter) and a Starstone from every training round (Iron Discipline).

---

## 12. Raids

Raids are giant bosses fought away from the march, one try at a time, for
chests of the best loot in the game. Two raids for now, opened by Commander
level: **Ghor’Malag, the Worldbreaker** at level 50 and **Xal’Veryth, the
Devourer of Souls** at level 100 (`src/data/raids.ts`, rules in
`src/engine/raids.ts`).

- **Entering.** The Raids menu sits in the side menu. Opening it asks to
  pause the march; the march waits where it stands (and earns nothing) while
  the player is in the raids, and resumes on the way out. The menu lists the
  raids (locked ones with their level), and a raid's page shows its boss,
  lore, kit, rows, chest ladder, the best try and the formation.
- **Raid Keys.** A try costs one Raid Key. Keys come only with time: one every
  2 hours, at most 3 held, so 3 every 6 hours and 12 a day for a player who
  spends them. Time spent full is lost. All raids share the keys. There is no
  other source and nothing to buy.
- **The formation.** Up to 8 champions in three rows, arranged by drag and
  drop. The first formation is the march squad, placed by role (defenders in
  front, supports and controllers at the back); **Suggest**, which picks the
  strongest eight of the whole roster for the boss, opens once that boss has
  been killed. The formation is kept per raid. A Warlord's Banner bearer
  fills two places (§7.5). Where a champion stands matters:

| Row | Places | Effect |
|---|---|---|
| Front | 2 | Takes the boss’s basic attack and the sweeps aimed at the front; DEF +25% |
| Middle | 3 | Safe from the attacks aimed at the front and the back row; damage +10% |
| Back | 3 | Out of reach of the basic attack, but some skills sweep it; heals and shields +20% |

  When every champion of a row has fallen, the next row becomes the front.
- **The fight.** Champions use their skills as soon as they are ready (auto
  skills are always on in a raid). Each boss has a basic attack, four skills
  on cooldowns that open one by one, and a passive; several skills strike a
  whole row. Both bosses shrug off stuns and turn meter pushes, but each has
  debuffs it does not resist.
- **Fury.** Every 20 of its turns the boss gains a stack of Fury: its damage
  ×1.5 per stack (the stacks multiply) and +10% SPD. A raid is a survival race:
  the longer the squad stands, the more damage it does, until Fury overwhelms
  it. A try at ×1 lasts about 2 to 9 minutes; speed ×2/×3 works as in the
  march, and **Skip** (fight to the end at once) opens once the boss has been
  killed: the first kill is fought out by hand. A safety net ends any try
  after 6000 turns.
- **Damage and chests.** Only the damage of the try itself counts; tries never
  add up. Damage is the HP the boss loses, to hits, reflected damage and damage
  over time (what its shields absorb does not count). Four thresholds earn the
  Iron, Silver, Royal and Golden Chest; the kill earns the **Mythic Hoard**.
  Below the first threshold a try earns nothing. Every try with enough damage
  pays, as often as there are keys. The raid's page keeps the best try.
- **The kill** pays the Mythic Hoard and closes that raid until the daily
  reset at 0:00 German time (Europe/Berlin). The other raid stays open. The
  first kill of a boss also opens Skip and Suggest for it, for good.
- **A new affinity every day.** At 0:00 German time each boss takes the next
  affinity of its own twelve-day cycle (`affinities`), so the champions with
  the edge change from day to day. The raid list, the boss page and the
  Tactics name today's affinity and who has the upper hand; a try saved
  mid-fight keeps the affinity it started with.
- **Chests** pay the raid’s currencies and 1 to 3 gear pieces of Epic,
  Legendary or Mythical rarity, at the raid’s stars, and may hold an
  **artifact** (§7.5). Raid gear goes into the bag even when it is full, and
  auto-sell never takes it.

| Chest | Pieces | Epic | Legendary | Mythical |
|---|---|---|---|---|
| Iron | 1 | 79% | 20% | 1% |
| Silver | 1–2 | 65% | 32% | 3% |
| Royal | 2 | 45% | 48% | 7% |
| Golden | 2–3 | 25% | 63% | 12% |
| Mythic Hoard (kill) | 3 | | 75% | 25% |

- **Mythical gear** (red) is the rarest and strongest gear: main stat and
  substats ×1.25, and all four substats from the start. Only raids drop it.
  Selling or salvaging a Mythical piece asks twice.
- **The arena.** The boss towers on the right of its own arena (backdrop,
  battle theme and ambience), the formation stands in its three rows on the
  left. The screen shows the damage of the try against the chest ladder, the
  turns until the next Fury, the boss's skills and passive under its health
  bar (each with its turns until ready, the one it just used lit; hovering
  one shows its whole text), and a card per champion with HP, turn meter,
  statuses and the damage it has done.
- **Safe from crashes.** The try is saved when its key is spent. If the game
  closes mid-fight, the try is fought out on the next start with the same
  formation and seed, and paid; a report shows what it earned.

### 12.1 Ghor’Malag, the Worldbreaker (level 50)

A new affinity every day (Might, Arcana, Guile or Rift). HP 8,000,000, ATK
2600, DEF 1300, SPD 112. Thresholds 100k / 1M / 3M / 5M, then the kill.
Chests pay 15,000 to 250,000 Gold and 50 to 750 Soulfire, gear of 4★ to 6★.

- **Obsidian Hammer** (basic): a champion in the front row; may Armor Break.
- **Magma Cleave**: the whole front row; may Burn.
- **Meteor Rain**: the back row, twice; may Stun.
- **Worldbreaker Quake**: every champion; turn meters −30%.
- **Chains of the Forge**: the champion with the highest ATK; Silence and Weaken.
- **Molten Heart** (passive): immune to Burn, Stun, Freeze, Shock, Provoke,
  Silence and turn meter pushes. Below half HP it erupts: every champion may
  Burn and it gains a stack of Fury.

### 12.2 Xal’Veryth, the Devourer of Souls (level 100)

A new affinity every day (Might, Arcana, Guile or Rift). HP 15,000,000, ATK
3400, DEF 1500, SPD 124. Thresholds 500k / 1.8M / 4.5M / 9M, then the kill. Chests pay 60 to
700 Starstones and Skill Tomes (Rare, Epic, Legendary), gear of 5★ to 6★.

- **Soul Reap** (basic): a sweep across the front row; may Curse.
- **Wailing Dirge**: every champion; may Silence.
- **Devour**: the weakest champion, much harder below 30% HP; a kill heals him
  1% and feeds him a Soul.
- **Grave Tide**: the back row; may Curse, turn meters −25%.
- **Crown of Night**: throws off up to 3 debuffs and gains Defense Up.
- **Soul Halo** (passive): immune to Poison, Bleed, Stun, Freeze, Shock,
  Provoke and turn meter pushes. Every champion that falls gives him a Soul:
  ATK +10% each, up to 8.

### 12.3 Difficulty

Raids should ask for planning, never for pain: which champions, which rows,
which sets (shields and DEF in front, Lifedrinker or healers for the long
haul, Warding and cleansers against the debuffs, revives against Xal’Veryth),
which affinity, and the debuffs each boss does not resist. Champion pairs with
a shared synergy, planned for later releases, are meant to shine here. The
target, measured with `npm run raids` (an automatic formation of the strongest
champions, `docs/BALANCE.md`): the first chest when a raid opens, Ghor’Malag’s
Royal or Golden Chest by level 150 to 200, Xal’Veryth’s Silver Chest by then.
The automatic formation never kills either boss: the kill belongs to a squad
built for it.

---

## 13. Economy overview

| Currency | Source | Sink |
|---|---|---|
| Gold | Waves, defeated enemies, selling gear and artifacts, Ghor’Malag’s chests | Gear upgrades, ascension fee, Merchant, node refunds |
| Gems | Quests, challenges, the Path, events, every fifth level | Merchant shelves and camp upgrades, full skill-tree reset |
| Shards ×4 | Starter gift, player levels, elite waves, bosses, quests, challenges, the Path, events, Merchant | Summoning |
| Event Shard – Legendary | Starter gift only (one) | Summoning |
| Starstones | Bosses (waves 50/100), Xal’Veryth’s chests | Champion ascension |
| Soulfire | Duplicate summons, bosses, quests, events, Merchant, Ghor’Malag’s chests | Champion awakening |
| Tomes ×3 | Bosses, player levels, quests, challenges, the Path, events, Merchant, Xal’Veryth’s chests | Skill upgrades |
| Star Ore | Salvage, elites, bosses, quests, challenges, events, Merchant | Gear enhancement |
| Aether Crystals | Bosses, challenges, events, Merchant, salvaging Epic, Legendary and Mythical gear | Gear awakening |
| Skill Points | Player levels, challenges | Skill tree |
| Raid Keys | Time only: one every 2 hours, at most 3 | Raid tries (§12) |

There is no energy system: the march never waits for anything. Raid Keys
pace only the raids.

---

## 14. Audio

- Music: seventeen original tracks, written as code scores and rendered by the
  project's own synthesiser (`npm run music`): main menu, prologue, a battle
  theme for each of the ten stage themes, boss waves, camp (training) and
  summoning, and one for each raid arena, with crossfades between them. The
  main menu theme is the epic statement of the leitmotif (brass, horns, choir,
  war drums); its opening swell breaks exactly when the sword lands in the
  logo. The two tracks supplied with the repository are not cleared for
  commercial use and are not shipped.
- One-off sounds made with the same synthesiser (`tools/audio/stings.ts`): the
  studio ident, the rift's thunder and the falling shard of the main menu.
- Main menu ambience: a night at the camp, mixed by the asset pipeline from
  the supplied night ambience and campfire loop.
- Browsers block sound until the first click or key press. The start-up ident
  waits for it, and any music the browser refused starts on the next input.
- Ambience bed per stage theme (forest, rain, cave, beach, sea, storm wind,
  and lava crackling in a cave for Emberfall), mixed by the asset pipeline
  from the supplied recordings.
- SFX from the supplied library for combat; UI, coins, level-ups and summon
  stingers are synthesised where no asset exists.
- Separate volume sliders: music, SFX, ambience, and a mute.

---

## 15. Saving

Local save, versioned with migrations. Autosave on a timer and on key events.
The save holds the whole account: Commander, currencies, champions, squad,
summon guarantee counters, run position, settings, tour progress and the
raids (Raid Keys, best tries, kills, formations and the try in progress).
Settings saves it to a file or as text and loads it back, and a backup keeps
the save from before an import, a new game, a wipe or an update. Storage sits
behind an adapter so the Electron build can switch to a save file (and Steam
Cloud) without touching game code.

**Settings:** music, effects and ambience volumes, battle speed, damage
numbers, Auto skills, screen shake and flashes (Off, Low, Full), tips and
guides, Light graphics for older computers, and the language. 0.0.1 is in
English, with all text in one catalogue so other languages can follow
(`docs/ARCHITECTURE.md`).

---

## 16. Release definition for 0.0.1

All of sections 3–15 implemented; 41 champions; 14 gear sets; 10 stage themes
with endless cycles; quests, challenges, events, skill tree; settings;
onboarding; balance pass with the simulator; runs as a static site on Vercel.
