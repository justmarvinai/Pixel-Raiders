# Pixel Raiders — Content Plan (0.0.1)

Names, kits and numbers are starting designs. The source of truth once
implemented is `src/data/`. Champions marked **art** have their own sprites in
`assets/Champions`; the rest borrow Flint's sprite with a per-champion tint
until their art arrives.

## 1. Champion roster (41)

The source of truth is `src/data/champions/` (`legendary.ts`, `epic.ts`,
`rare.ts`, `common.ts`). Every champion has an **affinity** (combat advantage:
Might ► Guile ► Arcana ► Might, Rift is neutral) and an **element** (cosmetic:
the colour of its skill tiles and effects). The two are independent.

Champions marked **art** have their own sprite (30 of 41). The other 11 share
Flint's sprite, the placeholder model, and are told apart by a per-champion
`tint` until their art is supplied.

### New champion art

Art arrives in `assets/Champions/` as one folder per champion, named
`<Rarity> <Name>`, for example `Epic Azhara` or `Legendary Thal'Kor`, with the
eight still directions in `Still/` at 32×32. The `metadata.json` next to them
holds the prompt the art was drawn from: read it for the look when writing the
kit and lore. Each new champion takes the place of one placeholder champion of
the same rarity.

1. `npm run assets -- sprites` copies the art to `public/assets/units/<id>/`
   (the name without spaces or punctuation, lower case: `Zero-IX` -> `zeroix`)
   and records its size and rarity in `units.json`. Units whose folder is gone
   are removed.
2. Pick the placeholder champion of that rarity whose role and theme fit the
   art best. Its record in `src/data/champions/<rarity>.ts` gets the new id,
   name, title and lore, `sprite` set to the id, no `tint`, and skill names,
   descriptions and effects (`fx`) that match the look. The kit's numbers
   stay, unless the art calls for a different role (then rebalance and run
   `npm run sim`). Keep the affinity spread below.
3. List the old id under the next save version in `RENAMED_CHAMPIONS`
   (`src/data/champions/renamed.ts`) and raise `SAVE_VERSION` in
   `src/game/save.ts`: saves move the champion's levels, stars and skills to
   the new one. Renames apply once per version, so a later champion may reuse
   an old id (the Rare Elowen took the name of the Epic placeholder that
   became Isolde).
4. Starters and the prologue name champions by id: update
   `src/data/starter.ts` and `src/data/intro.ts` if the replaced champion
   appears there.
5. `npm test` checks that every sprite exists, that art made for a rarity is
   used by a champion of that rarity, that champions without art use the
   placeholder with a tint of their own, and that every rename points at a
   champion of the same rarity.

Champions still waiting for art use `PLACEHOLDER_SPRITE`
(`src/data/champions/placeholder.ts`): Flint's art, tinted per champion.

Affinity spread — Legendary 4 Might / 4 Guile / 4 Arcana / 3 Rift · Epic 3/3/3/2 ·
Rare 2/2/2/2 · Common 2/2/2/1.

### Legendary (15) — Basic + Skill + Passive, base 4★

| # | Champion | Affinity | Element | Role | Identity |
|---|---|---|---|---|---|
| 1 | **Vael'Zhor**, the Hollow Executioner *(art)* | Rift | Shadow | Attacker | Finisher. Ignores DEF, extra turn on kill, hits harder on wounded targets |
| 2 | **Solmara**, Sunfire Priestess *(art)* | Arcana | Fire | Support | AoE Burn that heals the squad for a share of damage dealt |
| 3 | **Mordrakk**, the Molten Colossus *(art)* | Might | Fire | Defender | DEF-scaling bruiser. Provokes, burns whoever hits him |
| 4 | **Nyxara**, Frostveil Assassin *(art)* | Guile | Frost | Attacker | Fast multi-hit crits, Slow and Freeze, Haste on kill |
| 5 | **Thal'Kor**, Tidewarden *(art)* | Might | Frost | Defender | Team shields and Defense Up, Weaken on basic, allies take less damage |
| 6 | **Aetheryn**, Celestial Arbiter *(art)* | Arcana | Light | Support | Team heal, cleanse, Attack Up; revives the first fallen ally each wave |
| 7 | **Vesperion**, the Plague Alchemist *(art)* | Guile | Nature | Controller | Poison stacker; poisons spread when a victim dies; Curse |
| 8 | **Khar'Zul**, Crystal Tyrant *(art)* | Rift | Shadow | Attacker | AoE nuker with Armor Break; grows ATK every turn |
| 9 | **Sylvaris**, Elder Grovekeeper *(art)* | Arcana | Nature | Support | Regen and shields, Slow on basic, passive top-up heals |
| 10 | **Raijaku**, Storm Oni *(art)* | Might | Storm | Attacker | Chain lightning, Stun chances, gains turn meter from ally crits. Joins only through the Path of the Raider (end of Chapter I), never from a shard |
| 11 | **Ossyrian**, Jackal of the Dunes *(art)* | Guile | Shadow | Controller | Mark and Curse on all enemies; kills feed the squad turn meter and HP |
| 12 | **Zero-IX**, Siege Automaton *(art)* | Rift | Storm | Attacker | Missile barrages on random targets, self shield, immune to Poison/Bleed |
| 13 | **Orvane**, the Dawn Bastion | Might | Light | Defender | DEF-scaling AoE that Provokes everyone, Reflect and Defense Up on himself; team Fortify the first time he drops below half HP each wave |
| 14 | **Ysolde**, Choir of Stars | Arcana | Light | Controller | Pushes enemy turn meters back, AoE Silence; squad starts each wave with Crit Up and crits grant turn meter |
| 15 | **Pyrrhax**, Ashen Wyrmcaller | Guile | Fire | Attacker | Crits Burn; AoE that hits wounded targets 50% harder; Attack Up and turn meter whenever a Burning enemy dies |

### Epic (11) — Basic + Skill, base 3★

The four marked starters are the **starter choices** (one per role); each can
fight alone and has a signature cut-in.

| Champion | Affinity | Element | Role | Basic | Skill |
|---|---|---|---|---|---|
| **Bronzebark**, the Siege Engineer *(art, starter)* | Might | Fire | Attacker | Cannon shot, 35% Burn | *Siege Barrage* (4): AoE damage, 65% Burn |
| **Seraphine**, the Mirror Duelist *(art, starter)* | Rift | Light | Defender | DEF-scaling thrust, 30% Weaken | *Hall of Mirrors* (4): DEF-scaling blow, 60% Stun, 75% Provoke on all enemies, Reflect and Defense Up on herself |
| **Isolde**, the Winter Regent *(art, starter)* | Arcana | Frost | Support | Hit, 40% Regen on the most wounded ally | *Court of Winter* (4): AoE damage, 30% Slow, heals the squad 10%, Regen for all |
| **Grimswick**, the Hollow Harvest *(art, starter)* | Rift | Shadow | Controller | Scythe hit, heals himself for 25% of the damage | *Lantern of Dread* (4): AoE damage, 65% Armor Break, 65% Curse |
| **Azhara**, the Crimson Talon *(art)* | Guile | Storm | Attacker | Two fast arrows | *Falcon Dive* (3): three arrows, Haste on herself |
| **Cindra**, Ash Dancer | Guile | Fire | Controller | Two hits, 30% Weaken | *Cinder Waltz* (3): three strikes on random enemies, 70% Weaken, 50% Burn |
| **Mirelle**, Tidecaller | Arcana | Frost | Support | Hit, cleanses one debuff from the most wounded ally | *Cleansing Tide* (4): heals the squad 18%, cleanses 2 debuffs each |
| **Thornwick**, the Bramble Hermit | Guile | Nature | Controller | Hit, 50% Poison | *Strangleroot* (3): heavy hit, 3 stacks of Poison (85%) |
| **Voltrik**, the Live Wire | Might | Storm | Attacker | Hit, 25% Shock | *Short Circuit* (3): very heavy single hit, 75% Shock |
| **Auriel**, Sister of the Dawn Abbey | Arcana | Light | Support | Hit, small shield on the most wounded ally | *Aegis Hymn* (4): shields the squad for 24% of her max HP, 3 turns |
| **Malrek**, Dusk Reaver | Might | Shadow | Attacker | Hit, 35% Bleed | *Open Veins* (3): two hits, 2 stacks of Bleed (80%) |

Numbers in brackets are skill cooldowns in turns.

### Rare (8) — Basic only, base 2★

| Champion | Affinity | Element | Role | Basic |
|---|---|---|---|---|
| **Rikkit**, the Powder Rat *(art)* | Guile | Fire | Attacker | Bomb, 20% Burn |
| **Kaida**, the Wandering Fist *(art)* | Might | Storm | Attacker | Palm strike that ignores 20% of DEF |
| **Rilka**, Icefang Hunter | Arcana | Frost | Attacker | Hit, 25% Slow; higher crit rate |
| **Fenrik**, the Ashpelt Tracker *(art)* | Guile | Nature | Attacker | Two crossbow bolts, 20% Bleed |
| **Myrr**, the Spore Sage *(art)* | Rift | Nature | Controller | Spores, 30% Weaken |
| **Elowen**, the Lantern Medic *(art)* | Arcana | Light | Support | Staff hit, heals the most wounded ally for 6% |
| **Darius**, the Unchained *(art)* | Might | Shadow | Defender | DEF-scaling hit, 25% Provoke |
| **Vex**, Cutpurse | Rift | Shadow | Attacker | Hit; on a crit gains 20% turn meter; high crit rate |

### Common (7) — Basic only, base 1★

| Champion | Affinity | Element | Role | Basic |
|---|---|---|---|---|
| **Flint**, the Granite Mason *(art)* | Might | Nature | Defender | DEF-scaling hit |
| **Runa**, the Hill Shepherd *(art)* | Guile | Nature | Attacker | Sling stone |
| **Nemi**, the Candle Witch *(art)* | Arcana | Fire | Attacker | Hit, 15% Burn |
| **Borik**, the Tavern Brawler *(art)* | Might | Storm | Attacker | Hit, 10% Stun |
| **Aldric**, the Old Standard *(art)* | Arcana | Light | Support | Weak hit, heals the most wounded ally for 4% |
| **Tink**, the Scrap Goblin *(art)* | Guile | Shadow | Attacker | Two quick hits |
| **Murruk**, the Bog Spear *(art)* | Rift | Nature | Attacker | Spear jab, 15% Poison |

Rare and Common basics carry at most one small themed rider so every champion
has a reason to exist early without needing a skill.

## 2. Stages (10 themes, then endless cycles)

| # | Stage | Theme | Enemy element | Ambience |
|---|---|---|---|---|
| 1 | Greenreach Plains | Plains, day | Storm | Forest Day |
| 2 | Whisperwood | Forest | Nature | Forest Day |
| 3 | Scorched Dunes | Desert | Fire | Beach (wind) |
| 4 | Hollowdeep Caverns | Crystal cave | Shadow | Cave |
| 5 | Mirefen | Swamp | Nature | Forest Night |
| 6 | Frostspire Tundra | Snow | Frost | Cave Storm (wind) |
| 7 | Emberfall | Volcano | Fire | Cave |
| 8 | Sunken Coast | Shore ruins | Frost | Sea |
| 9 | Gravemoor | Graveyard, night | Shadow | Forest Night |
| 10 | Skyreach Citadel | Sky ruins | Light | Beach |

Stage 11+ repeats the themes as **Cycle II, III …** with palette/time-of-day
variants and stronger enemies. Each backdrop is a set of code-generated,
horizontally tileable parallax layers.

## 3. Enemies

Only the placeholder enemy sprite exists today. Until more art arrives, enemy
types are distinguished by tint, scale, name and kit. Enemy definitions map to
a sprite key so new art drops in without code changes.

| Archetype | Role in a wave |
|---|---|
| Grunt | Baseline melee |
| Brute | Slow, high HP, hits hard |
| Stalker | Fast, low HP, crits |
| Hexer | Applies the stage's signature debuff |
| Mender | Heals allies, priority target |
| Elite | Stronger variant with a skill; leads every 10th wave |
| Mid-boss (wave 50) | Large, one boss skill |
| Stage boss (wave 100) | Larger, two skills and a passive, themed to the stage |
| Training Dummy | Training mode only; does not fight back |

## 4. Gear sets

Fourteen sets, six slots each, listed with bonuses in `docs/GDD.md` §7. All
icons are supplied in `assets/gear_sets`.

Every set can drop on every stage; each stage features three that drop three
times as often (`gearSets` in `src/data/stages.ts`), so every stage leans
towards its own sets. The five themes built so far (stages 6–10 repeat them
until their own themes arrive):

| Stage | Featured sets |
|---|---|
| Greenreach Plains | Warcry, Swiftfoot, Bulwark |
| Whisperwood | Keen Eye, Truesight, Lifedrinker |
| Scorched Dunes | Ember Guard, Executioner, Relentless |
| Hollowdeep Caverns | Ironhide, Warding, Stunlock |
| Mirefen | Immortal, Retaliation, Warcry |

Every set is featured at least once; the themes still to come pick their own
three.

## 5. Status effects

Listed in `docs/GDD.md` §4.6. Each has a pixel icon, a colour and, where the
VFX library has one, a looping aura on the affected unit.

## 6. Goals, events and the Merchant

The source of truth is `src/data/quests.ts`, `src/data/events.ts` and
`src/data/merchant.ts`; the rules are in `src/engine/quests.ts` and
`src/engine/merchant.ts`.

| What | Content |
|---|---|
| Daily quests | 5 (clear 30 waves, defeat 120 enemies, summon 3, upgrade gear 3 times, sell or salvage 5) and a chest |
| Weekly quests | 5 (clear 400 waves, beat 4 bosses, summon 25, upgrade gear 30 times, open the daily chest on 4 days) and a chest |
| Challenges | 6 chapters, 68 tiers: Campaign (11), Collection (12), Power (9), Forge (12), Summoning (11), Mastery (13) |
| Path of the Raider | 3 chapters, 30 steps: The Broken Banner (14, ends with Stage 3 and Raijaku), Storm over the Wilds (9, ends with Stage 7 and a Mythic Shard), The Echo of the Gate (7, ends with Stage 10 and two Mythic Shards) |
| Events | Gold Rush (4 days), Summoner's Tide (3), Champion Trials (7), Forge Festival (7), Boss Hunt (7): a four-week rotation, eight reward tiers each |
| Merchant | Hourly shelf: 4 of 7 offers. Daily shelf: 4 of 8 offers. Two camp upgrades with 7 and 5 tiers |

A new goal, step or event is a data record; a goal can read any lifetime
counter (`TALLY_IDS`) or account measure (`StateMeasure`). A new kind of goal
needs a counter or a measure in the engine first.
