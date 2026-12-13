import type { Song } from '../song.ts';
import { battle } from './battle.ts';
import { boss } from './boss.ts';
import { camp } from './camp.ts';
import { intro } from './intro.ts';
import { summon } from './summon.ts';
import { title } from './title.ts';
import { forest } from './forest.ts';
import { desert } from './desert.ts';
import { cave } from './cave.ts';
import { swamp } from './swamp.ts';
import { tundra } from './tundra.ts';
import { volcano } from './volcano.ts';
import { coast } from './coast.ts';
import { graveyard } from './graveyard.ts';
import { citadel } from './citadel.ts';

/**
 * Every music track the game ships, by id. Files land in public/assets/audio/music/<id>.{ogg,mp3}.
 * `battle` is the Greenreach Plains theme; every other stage theme has a track named after its id.
 */
export const TRACKS: Record<string, () => Song> = { title, battle, boss, camp, intro, summon, forest, desert, cave, swamp, tundra, volcano, coast, graveyard, citadel };
