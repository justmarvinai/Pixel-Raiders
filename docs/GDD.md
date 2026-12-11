# Pixel Raiders — Game Design Document

Version 0.1 of the plan, targeting game release **0.0.1** (first full release).
Every number in this document is a *starting value*. All of them live in `src/data/`
and are tuned with the headless simulator (see `docs/BALANCE.md`).

Open decisions are listed in `USER_QUESTIONS.md`. Until answered, the
**recommended default** there is what this document describes.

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
| **Top bar** | Player portrait, name, level + XP bar, gold, gems, shard count, settings |
| **Side menu** (left) | Battle · Heroes · Summon · Inventory · Quests · Challenges · Events · Skill Tree |
| **Battlefield** (main) | Always-running battle. HUD: stage name, wave track (boss markers at 50/100), reward rate, boss HP bar, speed ×1/×2/×3, pause |
| **Hero bar** (bottom) | The 5 active champions: portrait, level, stars, HP, turn meter, skill cooldowns, buffs |

Feature screens open as framed windows over the battlefield area; the side menu
and top bar stay. The battle keeps running underneath. Summoning is a full
takeover scene.

---

## 4. Combat

Fully automatic, turn-meter based. Positioning follows
`Battle_Screen_Hero_Layout.png`: heroes staggered on the left facing right,
enemies staggered on the right facing left.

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
raw      = scalingStat × skillMultiplier          (ATK by default; DEF or HP for some)
mitigate = 1 − DEF / (DEF + K × (1 + attackerLevel × kPerLevel))
damage   = raw × mitigate × crit × element × buffs × variance(±5%)
```

### 4.5 Elements

Six elements. Advantage: +25% damage and +15% crit chance. Disadvantage: −20%
damage.

```
Fire ► Nature ► Storm ► Frost ► Fire          Light ◄► Shadow (strong vs each other)
```

Each stage theme has a dominant enemy element, which makes roster breadth
matter.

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
- Normal waves: 2–5 enemies drawn from the stage's enemy pool.
- Every 10th wave: an elite pack.
- **Wave 50:** mid-boss. **Wave 100:** stage boss. Bosses are large, have their
  own kits, get an intro, and drop Starstones.
- Clearing wave 100 advances to the next stage with a transition.
- Between waves the squad runs right (parallax scroll) and fully heals. Skill
  cooldowns carry over, so waves do not all open with a full volley.
  *(Carry-over HP is a tunable alternative, see questions.)*
- After the last authored theme, stages loop as higher **cycles** with palette
  variants and harder enemies. Progress is endless.

### 4.9 Training mode (the idle fallback)

If the squad wipes, the battle switches to **Training Mode**:

- The squad spars against training dummies at the training grounds.
- Rewards trickle in at a fraction of the last cleared wave's value
  (default 20% gold/XP, 10% gear chance).
- A **Retry Wave N** button is always available.
- **Auto-retry** (toggle, on by default) pushes again once team power has grown
  by a few percent since the wipe, or after a set number of training rounds,
  so progress never needs babysitting.

### 4.10 Away and offline progress

Time with the game closed or the tab hidden pays out training-rate rewards on
return, capped (default 8 h, extendable in the skill tree), with a
"While you were away" summary.

### 4.11 Presentation rules (see `docs/ART_DIRECTION.md`)

Champion sprites are single 32×32 stills, so all motion is code-driven:
anticipation, lunge with afterimages, hit-stop, white flash, knockback, squash
and stretch, camera shake and punch-in, sprite-sheet VFX from the VFX library,
arcing damage numbers, a trailing HP bar, loot that flies to the counters.
Speed ×1/×2/×3.

---

## 5. Champions

### 5.1 Rarity

| Rarity | Base ★ | Kit | Launch count |
|---|---|---|---|
| Common | 1★ | Basic | 6 |
| Rare | 2★ | Basic | 8 |
| Epic | 3★ | Basic + Skill | 11 |
| Legendary | 4★ | Basic + Skill + Passive | 15 |

40 champions at 0.0.1. The 12 champions with art are legendary; the remaining
28 use code-generated placeholder pixel heroes until art is supplied. Roster
details are in `docs/CONTENT.md`.

Each champion also has an **element** and a **role** (Attacker, Defender,
Support, Controller) used for filters and base-stat templates.

### 5.2 Level (1–100)

XP comes from battling (all active champions share wave XP; training mode gives
less). Level cap depends on stars:

| Stars | 1★ | 2★ | 3★ | 4★ | 5★ | 6★ |
|---|---|---|---|---|---|---|
| Max level | 10 | 25 | 40 | 65 | 80 | 100 |

XP potions drop as a way to catch up benched champions.

### 5.3 Ascension (yellow stars, up to 6★)

Costs **Starstones** (dropped by wave-50 and wave-100 bosses) plus gold. No
duplicate champions and no fodder. Requires the champion to be at the level cap
for its current star.

| To | 2★ | 3★ | 4★ | 5★ | 6★ |
|---|---|---|---|---|---|
| Starstones | 20 | 60 | 150 | 400 | 1000 |

Each star multiplies base stats and raises the level cap.

### 5.4 Awakening (blue stars, 0–6)

Costs **Soulfire**. Duplicate pulls convert to Soulfire automatically (by
rarity); stage bosses and events also drop it. Each blue star gives a flat
percentage to HP/ATK/DEF and a visible aura on the sprite.

### 5.5 Skill upgrades

Each skill has a fixed list of upgrade steps (for example +10% damage,
+10% effect chance, −1 cooldown). Upgrades cost **Tomes** of the champion's
rarity tier (Rare Tome for Common/Rare, Epic Tome, Legendary Tome). The player
chooses which skill to upgrade; nothing is random.

---

## 6. Summoning

| Shard | Common | Rare | Epic | Legendary | Pity |
|---|---|---|---|---|---|
| **Stone Shard** | 62% | 33% | 5% | — | — |
| **Arcane Shard** | — | 78% | 20% | 2% | Legendary within 60 |
| **Astral Shard** | — | — | 85% | 15% | Legendary within 12 |
| **Mythic Shard** | — | — | — | 100% | — |

Rates and pity counters are shown in the UI. Shards come from wave milestones,
bosses, quests, challenges, events and player levels. Pull ×1 or ×10.

The summon is a set-piece: altar scene, shard cracks, the beam colour escalates
with rarity (with fake-outs), flash, silhouette, reveal, stars slam in.
Skippable; ×10 shows a results board with per-card reveals.

---

## 7. Gear

### 7.1 Slots and sets

Six slots: **Weapon, Helmet, Chestplate, Gauntlets, Boots, Shield** (matching
the supplied art). Fourteen sets at launch, using the supplied icons:

| Set | Pieces | Bonus (starting design) |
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
- **Stars** (1–6): main-stat scale. Later stages drop higher stars.
- **Main stat** by slot: Weapon ATK · Helmet HP · Chestplate DEF · Gauntlets
  C.RATE/C.DMG/ATK%/ACC · Boots SPD/ATK%/HP%/DEF% · Shield HP%/DEF%/RES.
- **Substats:** up to 4, rolled from the stat pool.

### 7.3 Three upgrade tracks

| Track | Range | Cost | Effect |
|---|---|---|---|
| **Upgrade** | +0 … +20 | Gold | Main stat grows each level; at +5/+10/+15/+20 a substat is added or boosted. Always succeeds. |
| **Enhance** | 1★ … 6★ | Star Ore + gold | Raises the item's star tier. |
| **Awaken** | 0 … 6 blue ★ | Aether Crystals | Main-stat bonus per blue star; substat boosts at 3 and 6. |

Unwanted gear is sold for gold or salvaged for Star Ore (and a chance of Aether
Crystals from Epic+).

---

## 8. Player

- Player XP from every wave. Level cap **1000** in 0.0.1.
- **Each player level grants 1 Skill Point** for the skill tree. This is what
  gives player level real weight.
- Milestone levels grant shards and gems. Early levels gate features to pace
  onboarding (Summon → Gear → Quests → Skill Tree → Events).

---

## 9. Quests and challenges

- **Daily quests** (reset at local midnight) and **weekly quests**: short
  objectives (clear waves, beat bosses, upgrade gear, summon). Completing the
  full set opens a bonus chest.
- **Challenges:** long-term chapters that double as the guide through the game:
  Campaign, Collection, Power, Forge, Summoning, Mastery. Each tier pays out
  and points at what to do next.

---

## 10. Events

A deterministic local calendar. No server. A four-week rotation of timed
modifiers and score events with reward tracks, for example:

- **Gold Rush** — double gold from waves.
- **Summoner's Tide** — boosted legendary rate on Arcane Shards.
- **Forge Festival** — cheaper gear upgrades, double gear drops.
- **Champion Trials** — earn points by levelling/ascending for tiered rewards.
- **Boss Hunt** — points for boss kills.

Each shows a countdown and the next event in the schedule.

---

## 11. Skill tree

A large constellation map (target: 250–300 nodes, ~1200 total ranks), pannable
and zoomable. Branches:

- **Might** — damage, crit, element mastery
- **Aegis** — HP, DEF, shields, healing
- **Tempo** — SPD, turn meter, cooldowns
- **Fortune** — gold, XP, drop rates, boss loot
- **Summoning** — shard find, pity, Soulfire from duplicates
- **Vigil** — training-mode and offline gains

Node types: minor (multi-rank), notable (one big rank), and **keystones** that
change rules (for example "start each wave with 20% turn meter"). Refunding one
node costs gold; a full reset costs gems.

---

## 12. Economy overview

| Currency | Source | Sink |
|---|---|---|
| Gold | Waves, selling gear, quests | Gear upgrades, ascension fee, node refunds |
| Gems | Quests, challenges, events, levels | Merchant, full skill-tree reset |
| Shards ×4 | Milestones, bosses, quests, events | Summoning |
| Starstones | Bosses (waves 50/100) | Champion ascension |
| Soulfire | Duplicates, stage bosses, events | Champion awakening |
| Tomes ×3 | Bosses, challenges, events | Skill upgrades |
| Star Ore | Salvage, bosses | Gear enhancement |
| Aether Crystals | Stage bosses, events, salvage | Gear awakening |
| Skill Points | Player levels, challenges | Skill tree |

There is no energy system.

---

## 13. Audio

- Music: battle track on the battlefield, calm track in feature screens, with
  crossfades. Boss sting on boss waves.
- Ambience bed per stage theme (forest, cave, beach, sea …).
- SFX from the supplied library for combat; UI, coins, level-ups and summon
  stingers are synthesised where no asset exists.
- Separate volume sliders: master, music, SFX, ambience.

---

## 14. Saving

Local save, versioned with migrations. Autosave on a timer and on key events.
Export/import to a file. Storage sits behind an adapter so the Electron build
can switch to a save file (and Steam Cloud) without touching game code.

---

## 15. Release definition for 0.0.1

All of sections 3–14 implemented; 40 champions; 14 gear sets; 10 stage themes
with endless cycles; quests, challenges, events, skill tree; settings;
onboarding; balance pass with the simulator; runs as a static site on Vercel.
