import type { Song } from '../song.ts';
import { battle } from './battle.ts';
import { boss } from './boss.ts';
import { camp } from './camp.ts';
import { intro } from './intro.ts';
import { summon } from './summon.ts';
import { title } from './title.ts';

/** Every music track the game ships, by id. Files land in public/assets/audio/music/<id>.{ogg,mp3}. */
export const TRACKS: Record<string, () => Song> = { title, battle, boss, camp, intro, summon };
