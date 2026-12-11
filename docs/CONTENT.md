# Pixel Raiders — Content Plan (0.0.1)

Names, kits and numbers are starting designs. The source of truth once
implemented is `src/data/`. Champions marked **art** have sprites in
`assets/Champions`; the rest use a code-generated placeholder hero.

## 1. Champion roster (40)

### Legendary (15) — Basic + Skill + Passive, base 4★

| # | Champion | Element | Role | Identity |
|---|---|---|---|---|
| 1 | **Vael'Zhor**, the Hollow Executioner *(art)* | Shadow | Attacker | Finisher. Ignores DEF, extra turn on kill, hits harder on wounded targets |
| 2 | **Solmara**, Sunfire Priestess *(art)* | Fire | Support | AoE Burn that heals the squad for a share of damage dealt |
| 3 | **Mordrakk**, the Molten Colossus *(art)* | Fire | Defender | DEF-scaling bruiser. Provokes, burns whoever hits him |
| 4 | **Nyxara**, Frostveil Assassin *(art)* | Frost | Attacker | Fast multi-hit crits, Slow and Freeze, Haste on kill |
| 5 | **Thal'Kor**, Tidewarden *(art)* | Frost | Defender | Team shields and Defense Up, Weaken on basic, guards wounded allies |
| 6 | **Aetheryn**, Celestial Arbiter *(art)* | Light | Support | Team heal, cleanse, Attack Up; revives the first fallen ally each wave |
| 7 | **Vesperion**, the Plague Alchemist *(art)* | Nature | Controller | Poison stacker; poisons spread when a victim dies; Curse |
| 8 | **Khar'Zul**, Crystal Tyrant *(art)* | Shadow | Attacker | AoE nuker with Armor Break; grows ATK every turn |
| 9 | **Sylvaris**, Elder Grovekeeper *(art)* | Nature | Support | Regen and shields, Slow on basic, passive top-up heals |
| 10 | **Raijaku**, Storm Oni *(art)* | Storm | Attacker | Chain lightning, Stun chances, gains turn meter from ally crits |
| 11 | **Ossyrian**, Jackal of the Dunes *(art)* | Shadow | Controller | Mark and Curse on all enemies; kills feed the squad turn meter and HP |
| 12 | **Zero-IX**, Siege Automaton *(art)* | Storm | Attacker | Missile barrages on random targets, self shield, immune to Poison/Bleed |
| 13 | **Orvane**, the Dawn Bastion | Light | Defender | Provoke plus Reflect; team Fortify once per wave |
| 14 | **Ysolde**, Choir of Stars | Light | Controller | Turn-meter manipulation, Silence, Crit Up for allies |
| 15 | **Pyrrhax**, Ashen Wyrmcaller | Fire | Attacker | Detonates Burns for burst damage; Burn on crit |

### Epic (11) — Basic + Skill, base 3★

| Champion | Element | Role | Skill theme |
|---|---|---|---|
| Brakka Emberfist | Fire | Attacker | Burn |
| Cindra, Ash Dancer | Fire | Controller | Weaken + Burn |
| Halvard Frostbrand | Frost | Defender | Freeze, Provoke |
| Mirelle Tidecaller | Frost | Support | Heal + cleanse |
| Thornwick | Nature | Controller | Poison |
| Elowen Briarheart | Nature | Support | Regen |
| Voltrik | Storm | Attacker | Shock |
| Zephyra Galeblade | Storm | Attacker | Haste, extra hit |
| Sister Auriel | Light | Support | Shield |
| Malrek, Dusk Reaver | Shadow | Attacker | Bleed |
| Morwen, Grave Whisper | Shadow | Controller | Curse + Armor Break |

### Rare (8) — Basic only, base 2★

Tobin, Ember Squire (Fire, Attacker) · Sahir, Dune Lancer (Fire, Attacker) ·
Rilka, Icefang Hunter (Frost, Attacker) · Fenn, Mosscloak Ranger (Nature,
Attacker) · Orla, Bog Witch (Nature, Controller) · Pim, Sparkwright (Storm,
Support) · Alden, Temple Guard (Light, Defender) · Vex, Cutpurse (Shadow,
Attacker)

### Common (6) — Basic only, base 1★

Garrick, Militia Recruit (Light, Defender) · Wren, Village Archer (Nature,
Attacker) · Odo, Apprentice Mage (Fire, Attacker) · Hobb, Tavern Brawler
(Storm, Attacker) · Lysa, Novice Acolyte (Frost, Support) · Nib, Street Urchin
(Shadow, Attacker)

Rare and Common basics still carry a small themed rider (for example a 15%
Burn chance) so every champion has a reason to exist early.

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
