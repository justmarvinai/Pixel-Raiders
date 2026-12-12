# Pixel Raiders — Content Plan (0.0.1)

Names, kits and numbers are starting designs. The source of truth once
implemented is `src/data/`. Champions marked **art** have their own sprites in
`assets/Champions`; the rest share the supplied Placeholder Champion sprite
with a per-champion tint until their art arrives.

## 1. Champion roster (40)

The source of truth is `src/data/champions/` (`legendary.ts`, `epic.ts`,
`rare.ts`, `common.ts`). Every champion has an **affinity** (combat advantage:
Might ► Guile ► Arcana ► Might, Rift is neutral) and an **element** (cosmetic:
the colour of its skill tiles and effects). The two are independent.

Champions marked **art** have their own sprite. The other 28 share the
**Placeholder Champion** sprite (`placeholderchampion`, 64×64) and are told
apart by a per-champion `tint` until their art is supplied.

### New champion art

Art arrives in `assets/Champions/` as one folder per champion, named
`<number> <NAME> <RARITY>`, for example `13 HERONAME EPIC` (rarity COMMON, RARE,
EPIC or LEGENDARY), with the eight still directions in `Still/` (32×32 or
64×64). Each new champion takes the place of one placeholder champion of the
same rarity.

1. `npm run assets -- sprites` copies the art to `public/assets/units/<id>/`
   and records its size and rarity in `units.json`.
2. Pick the placeholder champion of that rarity whose role, affinity and
   element fit the art best. Its record in `src/data/champions/<rarity>.ts`
   gets the new id (the unit id), name, title and lore, `sprite` set to the
   unit id, no `tint`, and skill names and effects that match the look. The
   kit's numbers stay, unless the art calls for a different role (then
   rebalance and run `npm run sim`).
3. Add the old id to `RENAMED_CHAMPIONS` in `src/data/champions/renamed.ts`:
   saves keep the champion with all its levels, stars and skills.
4. Starters and the prologue name champions by id: update
   `src/data/starter.ts` and `src/data/intro.ts` if the replaced champion
   appears there.
5. `npm test` checks that every sprite exists, that art made for a rarity is
   used by a champion of that rarity, and that every rename points at a
   current champion.

Affinity spread — Legendary 4 Might / 4 Guile / 4 Arcana / 3 Rift · Epic 3/3/3/2 ·
Rare 2/2/2/2 · Common 2/2/2/0.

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
| 10 | **Raijaku**, Storm Oni *(art)* | Might | Storm | Attacker | Chain lightning, Stun chances, gains turn meter from ally crits |
| 11 | **Ossyrian**, Jackal of the Dunes *(art)* | Guile | Shadow | Controller | Mark and Curse on all enemies; kills feed the squad turn meter and HP |
| 12 | **Zero-IX**, Siege Automaton *(art)* | Rift | Storm | Attacker | Missile barrages on random targets, self shield, immune to Poison/Bleed |
| 13 | **Orvane**, the Dawn Bastion | Might | Light | Defender | DEF-scaling AoE that Provokes everyone, Reflect and Defense Up on himself; team Fortify the first time he drops below half HP each wave |
| 14 | **Ysolde**, Choir of Stars | Arcana | Light | Controller | Pushes enemy turn meters back, AoE Silence; squad starts each wave with Crit Up and crits grant turn meter |
| 15 | **Pyrrhax**, Ashen Wyrmcaller | Guile | Fire | Attacker | Crits Burn; AoE that hits wounded targets 50% harder; Attack Up and turn meter whenever a Burning enemy dies |

### Epic (11) — Basic + Skill, base 3★

The first four are the **starter choices** (one per affinity and role); each can
fight alone and has a signature cut-in.

| Champion | Affinity | Element | Role | Basic | Skill |
|---|---|---|---|---|---|
| **Brakka**, Emberfist *(starter)* | Might | Fire | Attacker | Hit, 35% Burn | *Forgefire Slam* (4): AoE damage, 65% Burn |
| **Halvard**, Frostbrand *(starter)* | Arcana | Frost | Defender | DEF-scaling hit, 30% Slow | *Hold the Pass* (4): DEF-scaling blow, 60% Freeze, 75% Provoke on all enemies, Defense Up on himself |
| **Elowen**, Briarheart *(starter)* | Guile | Nature | Support | Hit, 40% Regen on the most wounded ally | *Thornbloom* (4): AoE damage, heals the squad 10%, Regen for all |
| **Morwen**, Grave Whisper *(starter)* | Rift | Shadow | Controller | Hit, heals herself for 25% of the damage | *Last Rites* (4): AoE damage, 65% Armor Break, 65% Curse |
| **Cindra**, Ash Dancer | Guile | Fire | Controller | Two hits, 30% Weaken | *Cinder Waltz* (3): three strikes on random enemies, 70% Weaken, 50% Burn |
| **Mirelle**, Tidecaller | Arcana | Frost | Support | Hit, cleanses one debuff from the most wounded ally | *Cleansing Tide* (4): heals the squad 18%, cleanses 2 debuffs each |
| **Thornwick**, the Bramble Hermit | Guile | Nature | Controller | Hit, 50% Poison | *Strangleroot* (3): heavy hit, 3 stacks of Poison (85%) |
| **Voltrik**, the Live Wire | Might | Storm | Attacker | Hit, 25% Shock | *Short Circuit* (3): very heavy single hit, 75% Shock |
| **Zephyra**, Galeblade | Rift | Storm | Attacker | Two fast hits | *Tailwind Flurry* (3): three hits, Haste on herself |
| **Auriel**, Sister of the Dawn Abbey | Arcana | Light | Support | Hit, small shield on the most wounded ally | *Aegis Hymn* (4): shields the squad for 24% of her max HP, 3 turns |
| **Malrek**, Dusk Reaver | Might | Shadow | Attacker | Hit, 35% Bleed | *Open Veins* (3): two hits, 2 stacks of Bleed (80%) |

Numbers in brackets are skill cooldowns in turns.

### Rare (8) — Basic only, base 2★

| Champion | Affinity | Element | Role | Basic |
|---|---|---|---|---|
| **Tobin**, Ember Squire | Might | Fire | Attacker | Hit, 20% Burn |
| **Sahir**, Dune Lancer | Guile | Fire | Attacker | Hit that ignores 20% of DEF |
| **Rilka**, Icefang Hunter | Arcana | Frost | Attacker | Hit, 25% Slow; higher crit rate |
| **Fenn**, Mosscloak Ranger | Guile | Nature | Attacker | Two arrows, 20% Poison |
| **Orla**, Bog Witch | Arcana | Nature | Controller | Hit, 30% Weaken |
| **Pim**, Sparkwright | Rift | Storm | Support | Hit, +12% turn meter for the most wounded ally |
| **Alden**, Temple Guard | Might | Light | Defender | DEF-scaling hit, 25% Provoke |
| **Vex**, Cutpurse | Rift | Shadow | Attacker | Hit; on a crit gains 20% turn meter; high crit rate |

### Common (6) — Basic only, base 1★

| Champion | Affinity | Element | Role | Basic |
|---|---|---|---|---|
| **Garrick**, Militia Recruit | Might | Light | Defender | DEF-scaling hit |
| **Wren**, Village Archer | Guile | Nature | Attacker | Plain hit |
| **Odo**, Apprentice Mage | Arcana | Fire | Attacker | Hit, 15% Burn |
| **Hobb**, Tavern Brawler | Might | Storm | Attacker | Hit, 10% Stun |
| **Lysa**, Novice Acolyte | Arcana | Frost | Support | Weak hit, heals the most wounded ally for 4% |
| **Nib**, Street Urchin | Guile | Shadow | Attacker | Two quick hits |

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

## 5. Status effects

Listed in `docs/GDD.md` §4.6. Each has a pixel icon, a colour and, where the
VFX library has one, a looping aura on the affected unit.
