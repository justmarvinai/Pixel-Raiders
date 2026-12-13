import { STARTERS } from './starter';
import type { StageDef } from './types';

/**
 * The prologue: a short scripted delve that sets the tone, shows how a battle
 * works and ends with the player choosing one of the four raiders as a starter.
 * Speakers are champion ids, 'warden' (the boss) or 'narrator'.
 */
export interface IntroLine {
  who: string;
  text: string;
}

export type IntroBeat =
  /** Full-screen narration on black. */
  | { kind: 'narration'; lines: string[] }
  /** Dialogue over the scene. */
  | { kind: 'talk'; lines: IntroLine[] }
  /** A fight. `tip` is shown while it runs. `until` ends it early (the finale never lets the squad win). */
  | { kind: 'fight'; enemies: { id: string; name?: string }[]; mult: number; tip?: string; until?: { turns: number; bossHpBelow: number } }
  /** The boss breaks the vault; the squad is thrown into the rift. */
  | { kind: 'cataclysm'; title: string; sub: string };

/** The vault as a pseudo-stage: enemy affinity, signature debuff and tint. */
export const INTRO_STAGE: StageDef = {
  id: 'vault',
  name: 'The Vault of Echoes',
  backdrop: 'vault',
  affinity: 'rift',
  signature: 'weaken',
  ambience: 'cave',
  enemyTint: 0x9fc8ff,
  pool: ['footsoldier', 'skitterfang', 'cultist', 'husk'],
  escort: 'footsoldier',
  elite: 'elite',
  midboss: 'midboss',
  boss: 'boss',
  midbossName: 'Vault Sentinel',
  bossName: 'The Echo Warden',
  gearSets: [],
};

export const INTRO = {
  /** Formation order. */
  squad: STARTERS,
  /** The raiders arrive as veterans (the player's own copy starts at level 1). Check changes with a dry run of the fights. */
  level: 50,
  stars: 4,
  beats: [
    {
      kind: 'narration',
      lines: [
        'Once, a single Gate joined every realm. Kings, beasts and gods walked through it like neighbours.',
        'Then the Gate of Echoes shattered. Its shards rained down across the world, and where they fell the land tore open.',
        'Those who march into the rift-lands to claim the shards are called Raiders.',
        'This is how you found yours.',
      ],
    },
    {
      kind: 'talk',
      lines: [
        { who: 'bronzebark', text: 'The Vault of Echoes. Biggest shard anyone has ever heard of, and it is sitting right under our boots.' },
        { who: 'isolde', text: 'It is not sitting. It is listening. Stay close.' },
      ],
    },
    {
      kind: 'fight',
      mult: 6.5,
      enemies: [{ id: 'footsoldier', name: 'Vault Guard' }, { id: 'skitterfang', name: 'Vault Crawler' }, { id: 'footsoldier', name: 'Vault Guard' }],
      tip: 'Your raiders fight on their own. Each one acts when the yellow turn meter under their health fills up.',
    },
    {
      kind: 'talk',
      lines: [
        { who: 'grimswick', text: 'More of them, and one is stitching the others back together.' },
        { who: 'seraphine', text: 'Then that one falls first.' },
      ],
    },
    {
      kind: 'fight',
      mult: 4.5,
      enemies: [{ id: 'thrall', name: 'Vault Thrall' }, { id: 'husk', name: 'Echo Mender' }, { id: 'cultist', name: 'Echo Hexer' }, { id: 'footsoldier', name: 'Vault Guard' }],
      tip: 'Click an enemy to focus it: the whole squad attacks that target first. Try the Echo Mender.',
    },
    {
      kind: 'talk',
      lines: [
        { who: 'seraphine', text: 'The shard. It is the size of a cathedral door.' },
        { who: 'warden', text: 'THE GATE REMEMBERS. THE GATE DOES NOT FORGIVE.' },
        { who: 'bronzebark', text: 'Good. I was getting bored.' },
      ],
    },
    {
      kind: 'fight',
      mult: 13,
      enemies: [{ id: 'boss', name: 'The Echo Warden' }],
      tip: 'Skills fire as soon as they are ready. Buffs and debuffs appear above each fighter: hover them to read what they do.',
      until: { turns: 16, bossHpBelow: 0.6 },
    },
    { kind: 'cataclysm', title: 'Riftbreak', sub: 'The Echo Warden' },
    {
      kind: 'narration',
      lines: [
        'The vault tore open like wet paper. Four raiders fell into four different skies.',
        'But one thread of the old Gate held: a banner, and the hand that carried it. Yours, Commander.',
        'A banner can call a raider back through the rift. It has strength for one.',
      ],
    },
  ] as IntroBeat[],
};

/** Display names for speakers that are not champions. */
export const INTRO_SPEAKERS: Record<string, { name: string; color: string }> = {
  warden: { name: 'The Echo Warden', color: '#c9a0ff' },
  narrator: { name: '', color: '#e8dcc0' },
};
