# Pixel Raiders — Content Plan (0.0.1)

Names, kits and numbers are starting designs. The source of truth once
implemented is `src/data/`. Every champion has its own sprite from
`assets/Champions`; a champion added before its art arrives borrows Flint's
sprite with a tint of its own.

## 1. Champion roster (41)

The source of truth is `src/data/champions/` (`legendary.ts`, `epic.ts`,
`rare.ts`, `common.ts`). Every champion has an **affinity** (combat advantage:
Might ► Guile ► Arcana ► Might, Rift is neutral) and an **element** (cosmetic:
the colour of its skill tiles and effects). The two are independent.

All 41 champions have their own sprite: the owner's first batch replaced 18
placeholders in Milestone 3 and the second batch the last 11 before
Milestone 5. A new champion added before its art exists shares Flint's sprite,
the placeholder model, and is told apart by a `tint` of its own.

### New champion art

Art arrives in `assets/Champions/` as one folder per champion, named
`<Rarity> <Name>`, for example `Epic Azhara` or `Legendary Thal'Kor`, with the
eight still directions in `Still/` at 32×32. The `metadata.json` next to them
holds the prompt the art was drawn from: read it for the look when writing the
kit and lore. Each new champion takes the place of one placeholder champion of
the same rarity. No placeholder is left since the second batch, so further art
means new champions: the roster counts, the affinity spread and the summon
odds then change together (`src/data/data.test.ts` checks the first two).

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

A champion waiting for art uses `PLACEHOLDER_SPRITE`
(`src/data/champions/placeholder.ts`): Flint's art, tinted per champion. None
is waiting today.

Affinity spread — Legendary 4 Might / 4 Guile / 4 Arcana / 3 Rift · Epic 3/3/3/2 ·
Rare 2/2/2/2 · Common 2/2/2/1.

### Legendary (15) — Basic + Skill + Passive, base 4★

| # | Champion | Affinity | Element | Role | Identity |
|---|---|---|---|---|---|
| 1 | **Vael'Zhor**, the Hollow Executioner | Rift | Shadow | Attacker | Finisher. Ignores DEF, extra turn on kill, hits harder on wounded targets |
| 2 | **Solmara**, Sunfire Priestess | Arcana | Fire | Support | AoE Burn that heals the squad for a share of damage dealt |
| 3 | **Mordrakk**, the Molten Colossus | Might | Fire | Defender | DEF-scaling bruiser. Provokes, burns whoever hits him |
| 4 | **Nyxara**, Frostveil Assassin | Guile | Frost | Attacker | Fast multi-hit crits, Slow and Freeze, Haste on kill |
| 5 | **Thal'Kor**, Tidewarden | Might | Frost | Defender | Team shields and Defense Up, Weaken on basic, allies take less damage |
| 6 | **Aetheryn**, Celestial Arbiter | Arcana | Light | Support | Team heal, cleanse, Attack Up; revives the first fallen ally each wave |
| 7 | **Vesperion**, the Plague Alchemist | Guile | Nature | Controller | Poison stacker; poisons spread when a victim dies; Curse |
| 8 | **Khar'Zul**, Crystal Tyrant | Rift | Shadow | Attacker | AoE nuker with Armor Break; grows ATK every turn |
| 9 | **Sylvaris**, Elder Grovekeeper | Arcana | Nature | Support | Regen and shields, Slow on basic, passive top-up heals |
| 10 | **Raijaku**, Storm Oni | Might | Storm | Attacker | Chain lightning, Stun chances, gains turn meter from ally crits. Joins only through the Path of the Raider (end of Chapter I), never from a shard |
| 11 | **Ossyrian**, Jackal of the Dunes | Guile | Shadow | Controller | Mark and Curse on all enemies; kills feed the squad turn meter and HP |
| 12 | **Zero-IX**, Siege Automaton | Rift | Storm | Attacker | Missile barrages on random targets, self shield, immune to Poison/Bleed |
| 13 | **Ilyr**, the Cathedral Colossus | Might | Light | Defender | DEF-scaling AoE that Provokes everyone, Reflect and Defense Up on himself; team Fortify the first time he drops below half HP each wave |
| 14 | **Morpheth**, the Dreaming Dread | Arcana | Shadow | Controller | Pushes enemy turn meters back, AoE Silence; squad starts each wave with Crit Up and crits grant turn meter |
| 15 | **Vhaless**, the Silk Queen | Guile | Nature | Attacker | Poison in pairs of stacks; crits Poison; AoE that hits wounded targets 50% harder; Attack Up and turn meter whenever a Poisoned enemy dies |

### Epic (11) — Basic + Skill, base 3★

The four marked starters are the **starter choices** (one per role); each can
fight alone and has a signature cut-in.

| Champion | Affinity | Element | Role | Basic | Skill |
|---|---|---|---|---|---|
| **Bronzebark**, the Siege Engineer *(starter)* | Might | Fire | Attacker | Cannon shot, 35% Burn | *Siege Barrage* (4): AoE damage, 65% Burn |
| **Seraphine**, the Mirror Duelist *(starter)* | Rift | Light | Defender | DEF-scaling thrust, 30% Weaken | *Hall of Mirrors* (4): DEF-scaling blow, 60% Stun, 75% Provoke on all enemies, Reflect and Defense Up on herself |
| **Isolde**, the Winter Regent *(starter)* | Arcana | Frost | Support | Hit, 40% Regen on the most wounded ally | *Court of Winter* (4): AoE damage, 30% Slow, heals the squad 10%, Regen for all |
| **Grimswick**, the Hollow Harvest *(starter)* | Rift | Shadow | Controller | Scythe hit, heals himself for 25% of the damage | *Lantern of Dread* (4): AoE damage, 65% Armor Break, 65% Curse |
| **Azhara**, the Crimson Talon | Guile | Storm | Attacker | Two fast arrows | *Falcon Dive* (3): three arrows, Haste on herself |
| **Malviora**, the Puppet Mistress | Guile | Fire | Controller | Two string lashes, 30% Weaken | *Danse Macabre* (3): three strikes on random enemies, 70% Weaken, 50% Slow |
| **Lyrabelle**, the Last Sonata | Arcana | Light | Support | Hit, cleanses one debuff from the most wounded ally | *Sonata of Renewal* (4): heals the squad 18%, cleanses 2 debuffs each |
| **Inkara**, the Ink Sorceress | Guile | Shadow | Controller | Hit, 50% Poison | *Killing Glyph* (3): heavy hit, 3 stacks of Poison (85%) |
| **Rhaegor**, the Bone Executioner | Might | Fire | Attacker | Hit, 20% Stun | *Executioner's Verdict* (3): very heavy single hit, 50% more below half HP |
| **Garron**, the Gravity Warden | Arcana | Storm | Support | Hit, small shield on the most wounded ally | *Event Horizon* (4): shields the squad for 24% of his max HP, 3 turns |
| **Kheprakk**, the Sun Scarab | Might | Light | Attacker | Hit, 35% Bleed | *Judgement of the Scarab* (3): two hits, 2 stacks of Bleed (80%) |

Numbers in brackets are skill cooldowns in turns.

### Rare (8) — Basic only, base 2★

| Champion | Affinity | Element | Role | Basic |
|---|---|---|---|---|
| **Rikkit**, the Powder Rat | Guile | Fire | Attacker | Bomb, 20% Burn |
| **Kaida**, the Wandering Fist | Might | Storm | Attacker | Palm strike that ignores 20% of DEF |
| **Corvin**, the Gravekeeper | Arcana | Shadow | Attacker | Shovel hit, 25% Slow; higher crit rate |
| **Fenrik**, the Ashpelt Tracker | Guile | Nature | Attacker | Two crossbow bolts, 20% Bleed |
| **Myrr**, the Spore Sage | Rift | Nature | Controller | Spores, 30% Weaken |
| **Elowen**, the Lantern Medic | Arcana | Light | Support | Staff hit, heals the most wounded ally for 6% |
| **Darius**, the Unchained | Might | Shadow | Defender | DEF-scaling hit, 25% Provoke |
| **Sashira**, the Dune Dancer | Rift | Storm | Attacker | Chakram; on a crit gains 20% turn meter; high crit rate |

### Common (7) — Basic only, base 1★

| Champion | Affinity | Element | Role | Basic |
|---|---|---|---|---|
| **Flint**, the Granite Mason | Might | Nature | Defender | DEF-scaling hit |
| **Runa**, the Hill Shepherd | Guile | Nature | Attacker | Sling stone |
| **Nemi**, the Candle Witch | Arcana | Fire | Attacker | Hit, 15% Burn |
| **Borik**, the Tavern Brawler | Might | Storm | Attacker | Hit, 10% Stun |
| **Aldric**, the Old Standard | Arcana | Light | Support | Weak hit, heals the most wounded ally for 4% |
| **Tink**, the Scrap Goblin | Guile | Shadow | Attacker | Two quick hits |
| **Murruk**, the Bog Spear | Rift | Nature | Attacker | Spear jab, 15% Poison |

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

Normal enemies have the owner's art (`assets/Enemies/<Name>`, first batch
before Milestone 5). Elites, mid-bosses and stage bosses still use the
placeholder sprite, told apart by tint, scale, name and kit, and only the
placeholder takes the stage's `enemyTint`. Enemy definitions map to a sprite
key, so new art drops in without engine changes: `npm run assets -- sprites`,
then point the record's `sprite` at the new id.

Every stage mixes five roles; each role has one or more enemies, so a stage's
pool keeps the same make-up when its enemies change. Variants stay close to
their role's numbers and add at most one small rider.

| Role | Enemies | Role in a wave |
|---|---|---|
| Baseline melee | **Forsaken Footsoldier**; **Chain Wretch** (15% Slow) | Steady damage. One escorts each boss |
| Heavy | **Ironbound Thrall**; **Bloodfang Marauder** (hits harder, less armour) | Slow, high HP, hits hard |
| Critter | **Skitterfang** (two claws); **Mire Lurker** (25% Poison); **Bonebound Archer** (ranged) | Fast, low HP, crits |
| Hexer | **Ashen Cultist** | Applies the stage's signature debuff |
| Mender | **Rotten Husk** (*Grave Bloom* heals the most wounded ally) | Priority target |
| Elite *(placeholder art)* | Warleader | Stronger variant with a skill; leads every 10th wave |
| Mid-boss (wave 50) *(placeholder art)* | One per stage, named | Large, one boss skill |
| Stage boss (wave 100) *(placeholder art)* | One per stage, named | Larger, two skills and a passive |
| Training Dummy | Code-drawn | Training mode only; does not fight back |

| Stage | Pool | Escort |
|---|---|---|
| Greenreach Plains | Footsoldier, Wretch, Archer, Marauder, Husk | Footsoldier |
| Whisperwood | Wretch, Skitterfang, Lurker, Cultist, Husk, Marauder | Wretch |
| Scorched Dunes | Footsoldier, Thrall, Marauder, Cultist, Archer, Husk | Footsoldier |
| Hollowdeep Caverns | Wretch, Cultist ×2, Skitterfang, Thrall, Husk | Wretch |
| Mirefen | Footsoldier, Thrall, Cultist, Husk ×2, Lurker | Footsoldier |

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
| Merchant | Wave shelf: 5 of 7 offers, restocked every 20 waves cleared. Hourly shelf: 5 of 9 offers. Daily shelf: 10 of 14 offers. Two camp upgrades with 7 and 5 tiers |

A new goal, step or event is a data record; a goal can read any lifetime
counter (`TALLY_IDS`) or account measure (`StateMeasure`). A new kind of goal
needs a counter or a measure in the engine first.

## 7. Skill Tree

The source of truth is `src/data/skilltree.ts`; the rules are in
`src/engine/skilltree.ts`. 277 stars and 1212 ranks: the Commander's Star in
the middle and six branches of 46 stars, two of which bridge to the next
branch. In all 24 notables and 18 keystones of one rank and 234 minors of
five.

| Branch | Notables | Keystones |
|---|---|---|
| Might | Warrior's Heart, Deadly Precision, Overwhelm, Elemental Mastery | Executioner (+35% damage below 30% HP), Berserker's Oath (+20% damage dealt, +10% taken), Titan Hunter (+25% against elites and bosses) |
| Aegis | Thick Skin, Stone Wall, Lifeblood, Warden's Grace | Bulwark (+15% HP and DEF, −10% SPD), Iron Will (immune to Stun and Freeze, −8% ATK), Sanctuary (a 12% shield at the start of each wave) |
| Tempo | Fleet Foot, Head Start, Riposte, Chain Reaction | Ambush (+30% turn meter at each wave's start), Overdrive (skills ready every wave, +4% SPD), Bloodrush (+20% turn meter per kill, −5% DEF) |
| Fortune | Lucky Coin, Keen Eye, Quick Study, Trophy Hunter | Treasure Hunter (a piece of gear from every elite and boss wave), Midas Touch (+40% Gold, −15% champion XP), Boss Hunter (+40% Starstones from elites and bosses) |
| Summoning | Gatekeeper, Fated, Star-Touched, Open Arms | Fated Call (pity 25% sooner), Kindred Souls (double Soulfire from duplicates), Warm Welcome (new champions join at 30% of your best one's level; on an ascended star, level 1 counts as the old cap) |
| Vigil | Drillmaster, Sparring Partners, Patient Mind, Night Watch | Iron Discipline (a Starstone every training round), Veteran's Patience (retries need half the power gain), Restless Camp (+50% away rewards, 4 hours longer) |

Every branch has the same shape (see the comment at the top of the file), so
a branch is a record: the bonus of its trunk, of the ring around its inner
notable and of its three arms, four notables and three keystones. The map is
built from that record. Node ids are saved: keep them when the layout changes,
and a node that disappears is refunded on load (`cleanTree`).

- **New bonus:** add it to `TreeBonusId` and `TREE_BONUS` (how it reads, its
  icon, its group in the summary, the name of a minor that gives it, its
  weight in squad power if it acts in battle), then make the engine read it:
  a stat in `treeStats`, an in-battle effect in `treePassive`, an account
  rule in `treeRules` and `RuleMods`. Tests cover each.
- **New notable or keystone:** change the branch record. A keystone should
  change how the game plays, or pay for a big bonus with a downside.
