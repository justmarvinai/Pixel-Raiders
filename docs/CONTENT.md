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

| # | Stage | Theme | Enemy affinity | Stage debuff | Ambience | Music |
|---|---|---|---|---|---|---|
| 1 | Greenreach Plains | Plains, day | Rift | Shock | Forest Day | *Into the Depths* (`battle`) |
| 2 | Whisperwood | Old forest | Guile | Poison | Forest Day, rain | *The Listening Trees* (`forest`) |
| 3 | Scorched Dunes | Desert | Might | Burn | Beach (wind) | *The Buried Crown* (`desert`) |
| 4 | Hollowdeep Caverns | Crystal cave | Arcana | Weaken | Cave | *The Glittering Dark* (`cave`) |
| 5 | Mirefen | Swamp | Guile | Slow | Forest Night, rain | *Where the Lanterns Drown* (`swamp`) |
| 6 | Frostspire Tundra | Snow and ice peaks | Arcana | Freeze (one turn) | Cave Storm (wind) | *Glass Wind* (`tundra`) |
| 7 | Emberfall | Volcano | Might | Armor Break | Cave with lava crackle (`volcano` mix) | *The Mountain Bleeds* (`volcano`) |
| 8 | Sunken Coast | Shore ruins and wrecks | Guile | Bleed | Sea | *Wreckers' Tide* (`coast`) |
| 9 | Gravemoor | Graveyard, night | Arcana | Curse | Forest Night | *Waltz of the Restless Dead* (`graveyard`) |
| 10 | Skyreach Citadel | Sky ruins, golden hour | Rift | Mark | Beach Storm (wind) | *Crown of the Sky* (`citadel`) |

The stage debuff is what the stage's Hexers (Ashen Cultist) and the sweeps of
its elite, mid-boss and boss inflict. Freeze skips a turn, so on Frostspire
it lasts one turn instead of the skill's two (`signatureTurns`). Every theme
has its own battle music; the wave-50 and wave-100 bosses share the boss
theme, and training plays the camp theme.

Stage 11+ repeats the themes as **Cycle II, III …** (`stageAt` in
`src/data/stages.ts`): "Greenreach Plains II" follows "Skyreach Citadel".
Each cycle has its own light (`CYCLE_LOOKS`): Day, Dusk, Night and Blood
Moon, then Day again. The backdrop multiplies its sky layer and its land
layers by the light's two colours. Enemies keep growing (the curve in
`src/data/scaling.ts`), and a toast names each new stage, with its light from
Cycle II on. Each backdrop is a set of code-generated, horizontally
tileable parallax layers.

## 3. Enemies

Normal enemies have the owner's art (`assets/Enemies/<Name>`, first batch
before Milestone 5). Elites, mid-bosses and stage bosses still use the
placeholder sprite (`placeholderenemie`), each in its own colour (`tint`
multiplies the sprite) and size, with its own name and kit. Enemy
definitions map to a sprite key, so new art drops in without engine changes:
`npm run assets -- sprites`, then point the record's `sprite` at the new id
and drop its `tint`.

Every stage mixes five roles; each role has one or more enemies, so a stage's
pool keeps the same make-up when its enemies change. Variants stay close to
their role's numbers and add at most one small rider.

| Role | Enemies | Role in a wave |
|---|---|---|
| Baseline melee | **Forsaken Footsoldier**; **Chain Wretch** (15% Slow) | Steady damage. One escorts each boss |
| Heavy | **Ironbound Thrall**; **Bloodfang Marauder** (hits harder, less armour) | Slow, high HP, hits hard |
| Critter | **Skitterfang** (two claws); **Mire Lurker** (25% Poison); **Bonebound Archer** (ranged) | Fast, low HP, crits |
| Hexer | **Ashen Cultist** | Applies the stage debuff |
| Mender | **Rotten Husk** (*Grave Bloom* heals the most wounded ally) | Priority target |
| Elite *(placeholder art)* | One per stage, named | Leads every 10th wave: a basic attack and a sweep of the whole squad with a 35% chance of the stage debuff |
| Mid-boss (wave 50) *(placeholder art)* | One per stage, named | Large: a basic attack, a sweep (45% stage debuff) and *Unshakable* (immune to Stun, Freeze and Provoke) |
| Stage boss (wave 100) *(placeholder art)* | One per stage, named | Larger: a basic attack, a sweep (50% stage debuff), a heavy blow on the squad's strongest attacker with a twist of its own, and *Tyrant* (immune to Stun, Freeze and Provoke, enrages below half HP) |
| Training Dummy | Code-drawn | Training mode only; does not fight back |

A rank's numbers are the same on every stage, so how hard a stage is lives in
the stage curve alone; the specials differ in name, colour and kit.

| Stage | Elite | Mid-boss (wave 50) | Stage boss (wave 100) and its blow |
|---|---|---|---|
| Greenreach Plains | Warleader | Garrow the Reaver | Stormcaller Varn: *Skyfall Strike*, 70% Armor Break |
| Whisperwood | Thornback Stalker (two claws) | Thornhide Alpha (20% chance to strike back) | The Rootmother: *Thorn Lance*, 70% two Poison stacks |
| Scorched Dunes | Dune Reaver | Sandscour Khet | Ashen Pharaoh Sutekh: *Curse of the Sands*, 60% Silence |
| Hollowdeep Caverns | Gloomcaller (ranged) | The Gloom Warden | Umbral Devourer: *Devour*, heals half the damage |
| Mirefen | Bog Brute | Bogfather Murl | The Drowned Matron: *Undertow*, turn meter −50% |
| Frostspire Tundra | Rimeguard Captain | Hrothgar Icebreaker | Ysvara, the Rime Queen (ranged): *Glacial Spear*, 70% Slow |
| Emberfall | Ashbound Ravager | Cinderjaw Gorrak | Magmaros, the Molten Heart: *Lava Lance*, 70% Burn |
| Sunken Coast | Tidebound Corsair | Captain Saltgrave | Kraag, Tyrant of the Tides: *Crushing Depths*, 35% Stun |
| Gravemoor | Bone Knight | Sexton Morrow | Mortheon the Unburied: *Soul Harvest*, 70% Mark |
| Skyreach Citadel | Sunsworn Templar | Aurel, the Gilded Sentinel | Ithriel, the Last Ascendant: *Divine Lance*, 70% Weaken |
| *Prologue* | Warleader | Garrow the Reaver | The Echo Warden: *Skullsplitter*, 70% Armor Break |

| Stage | Pool | Escort |
|---|---|---|
| Greenreach Plains | Footsoldier, Wretch, Archer, Marauder, Husk | Footsoldier |
| Whisperwood | Wretch, Skitterfang, Lurker, Cultist, Husk, Marauder | Wretch |
| Scorched Dunes | Footsoldier, Thrall, Marauder, Cultist, Archer, Husk | Footsoldier |
| Hollowdeep Caverns | Wretch, Cultist ×2, Skitterfang, Thrall, Husk | Wretch |
| Mirefen | Footsoldier, Thrall, Cultist, Husk ×2, Lurker | Footsoldier |
| Frostspire Tundra | Footsoldier, Wretch, Thrall, Archer, Cultist, Husk | Wretch |
| Emberfall | Footsoldier, Marauder, Thrall, Skitterfang, Cultist, Husk | Footsoldier |
| Sunken Coast | Wretch, Marauder, Lurker, Archer, Cultist, Husk | Wretch |
| Gravemoor | Footsoldier, Archer, Thrall, Cultist, Husk ×2 | Footsoldier |
| Skyreach Citadel | Footsoldier, Wretch, Marauder, Skitterfang, Archer, Cultist, Husk | Footsoldier |

## 4. Gear sets

Fourteen sets, six slots each, listed with bonuses in `docs/GDD.md` §7. All
icons are supplied in `assets/gear_sets`.

Every set can drop on every stage; each stage features three that drop three
times as often (`gearSets` in `src/data/stages.ts`), so every stage leans
towards its own sets:

| Stage | Featured sets |
|---|---|
| Greenreach Plains | Warcry, Swiftfoot, Bulwark |
| Whisperwood | Keen Eye, Truesight, Lifedrinker |
| Scorched Dunes | Ember Guard, Executioner, Relentless |
| Hollowdeep Caverns | Ironhide, Warding, Stunlock |
| Mirefen | Immortal, Retaliation, Warcry |
| Frostspire Tundra | Warding, Ironhide, Swiftfoot |
| Emberfall | Ember Guard, Stunlock, Executioner |
| Sunken Coast | Lifedrinker, Retaliation, Swiftfoot |
| Gravemoor | Immortal, Truesight, Keen Eye |
| Skyreach Citadel | Bulwark, Relentless, Warcry |

Every set is featured at least twice.

## 5. Status effects

Listed in `docs/GDD.md` §4.6. Each has a pixel icon, a colour and, where the
VFX library has one, a looping aura on the affected unit.

## 6. Goals, events and the Merchant

The source of truth is `src/data/quests.ts`, `src/data/events.ts` and
`src/data/merchant.ts`; the rules are in `src/engine/quests.ts` and
`src/engine/merchant.ts`.

| What | Content |
|---|---|
| Daily quests | 12, any 10 open the chest (clear 30 and 100 waves, defeat 120 and 400 enemies, beat 3 elites, play 20 minutes, gain 10 champion levels, summon 3, upgrade gear 3 times, enhance gear once, sell or salvage 5, buy from the Merchant) |
| Weekly quests | 5 (clear 400 waves, beat 4 bosses, summon 25, upgrade gear 30 times, open the daily chest on 4 days) and a chest |
| Challenges | 10 chapters, 116 tiers: Campaign (17), Collection (12), Power (12), Forge (12), Summoning (11), Mastery (13), Raids (10), Artifacts (10), Commander (9), Devotion (10) |
| Path of the Raider | 7 chapters, 62 steps: The Broken Banner (14, ends with Stage 3 and Raijaku), Storm over the Wilds (9, ends with Stage 7 and a Mythic Shard), The Echo of the Gate (7, ends with Stage 10 and two Mythic Shards), The Forge Beneath (8, ends with Stage 14 and the Hourglass of Haste), Relics of the Rift (8, ends with Stage 18 and two Mythic Shards), The Worldforge Falls (8, ends with Stage 24 and the Warlord's Banner), The Soul Throne (8, ends with Stage 30 and three Mythic Shards) |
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

## 8. Raids

The source of truth is `src/data/raids.ts`; the rules are in
`src/engine/raids.ts`, the design in `docs/GDD.md` §12.

| Raid | Opens at | Affinity | Pays | Arena, music, ambience |
|---|---|---|---|---|
| Ghor’Malag, the Worldbreaker | level 50 | a new one every day | Gold, Soulfire, gear 4★–6★, artifacts | The Worldforge (`raid_forge`), `music_raid_forge`, `volcano` |
| Xal’Veryth, the Devourer of Souls | level 100 | a new one every day | Starstones, Skill Tomes, gear 5★–6★, artifacts | The Soulthrone (`raid_soul`), `music_raid_soul`, `cave` |

**New raid boss.** The owner adds the art as `assets/Raids/<Name>, <title>/`
with the 8-direction 32×32 stills (`Still/<direction>.png`); `npm run assets`
ships it as `public/assets/units/<id>/`, where the id is the name before the
comma without punctuation (`Ghor'Malag, the Worldbreaker` → `ghormalag`). The
boss faces the formation with its `south-west` still. Then the raid is one
record in `RAIDS`: the boss (stats, basic attack, four skills, `opening`, a
passive), the level that opens it, its twelve-day affinity cycle
(`affinities`), the thresholds, what its chests pay and their stars, the tips
for its page, and an arena: a backdrop theme in
`tools/art/backdrops/themes/` (composed for a still view, the focal point
near x 440), a music track in `tools/audio/tracks/` and an ambience. The
raid's id is saved: keep it once released.

## 9. Artifacts

The source of truth is `src/data/artifacts.ts` (`ARTIFACTS`, `ARTIFACT_RULES`);
the rules are in `src/engine/artifacts.ts` and `src/engine/account.ts`, the
design in `docs/GDD.md` §7.5. Sixteen: four Rare (Merchant's Ledger, Scholar's
Lens, Thornhide Idol, Hex Doll), five Epic (Glass Heart, Bloodfang Charm,
Hourglass of Haste, Executioner's Brand, Warden's Bell), five Legendary
(Warlord's Banner, Phoenix Feather, Echo Mirror, Locket of the Lost,
Stormcaller Totem) and two Mythical (Crown of the Void, Worldheart Shard).

**New artifact.** One record in `ARTIFACTS`: its rarity, an icon drawn in
`tools/art/ui/icons-artifacts.ts` (`npm run art`), the lore, a hint on who
wears it well, the boons and banes in the player's words, and what it does
with the existing pieces: `stats` (as gear stats), a battle passive on every
front or only on the march (`march`) or in raids (`raid`), `places`, `gold`,
`xp`, and a `power` bonus for what the stats do not show.
`src/engine/artifacts.test.ts` checks that every artifact has one or two
boons and banes. The id is saved: keep it once released. Raid chests roll it
as soon as it exists.
