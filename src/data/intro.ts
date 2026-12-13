import { MUSIC } from './fx';
import { STARTERS } from './starter';
import type { StageDef } from './types';

/**
 * The prologue: a scripted delve through three chambers of the Vault of
 * Echoes, framed by illustrated story panels. It sets the tone, teaches a
 * battle step by step and ends with the player choosing one of the four
 * raiders as a starter. Speakers are champion ids or 'warden' (the boss).
 */
export interface IntroLine {
  who: string;
  text: string;
  /** What the speaker shows on the field as the line starts (a PVFX `emotes/...` id). */
  emote?: string;
}

/** A full-screen illustrated panel (art from `npm run art -- story`) and its captions. */
export interface StoryPanel {
  /** Panel id in public/assets/story/story.json. */
  art: string;
  lines: string[];
  /** Moving particles drawn over the art. */
  particles?: StoryParticles;
  /** The panel holds still instead of sliding its layers. */
  still?: boolean;
  /** The four raiders fall through the panel, one per strip. */
  fallers?: boolean;
}

export type StoryParticles = 'motes' | 'shards' | 'embers' | 'snow' | 'sparks';

/** A short call a raider makes during a fight, shown in a speech bubble. */
export interface Bark {
  who: string;
  text: string;
  /**
   * start: as the fight begins; skill: their first skill of the fight; kill: their first takedown;
   * hurt: the first time they fall under half health; win: as the fight is won.
   */
  on: 'start' | 'skill' | 'kill' | 'hurt' | 'win';
}

/** The battle holds still until the player clicks an enemy to focus it. */
export interface FocusLesson {
  /** Index into the fight's enemies. */
  target: number;
  /** Turns played before the battle holds. */
  afterTurns: number;
  tip: string;
  /** Shown once the target is focused. */
  done: string;
}

export type IntroBeat =
  /** Illustrated story panels over the whole screen. */
  | { kind: 'story'; panels: StoryPanel[]; music?: string }
  /** The next chamber: a title card while the squad walks in. */
  | { kind: 'chamber'; numeral: string; name: string; backdrop: string }
  /** Dialogue over the scene. */
  | { kind: 'talk'; lines: IntroLine[] }
  /** The Warden speaks out of the dark: huge words over the field, and the vault shakes. */
  | { kind: 'voice'; lines: string[] }
  /** A fight. `tip` is shown while it runs. `until` ends it early (the finale never lets the squad win). */
  | {
      kind: 'fight';
      enemies: { id: string; name?: string }[];
      mult: number;
      tip?: string;
      until?: { turns: number; bossHpBelow: number };
      lesson?: FocusLesson;
      barks?: Bark[];
      music?: string;
    }
  /** The boss breaks the vault; the squad is thrown into the rift. */
  | { kind: 'cataclysm'; title: string; sub: string };

/** The vault as a pseudo-stage: enemy affinity and signature debuff (its fights are scripted, see the beats). */
export const INTRO_STAGE: StageDef = {
  id: 'vault',
  name: 'The Vault of Echoes',
  backdrop: 'vault',
  affinity: 'rift',
  signature: 'weaken',
  ambience: 'cave',
  music: MUSIC.intro,
  pool: ['footsoldier', 'skitterfang', 'cultist', 'husk'],
  escort: 'footsoldier',
  elite: 'warleader',
  midboss: 'garrow',
  boss: 'echo_warden',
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
      kind: 'story',
      music: MUSIC.intro,
      panels: [
        { art: 'gate', particles: 'motes', lines: ['Once, a single Gate joined every realm. Kings, beasts and gods walked through it like neighbours.'] },
        { art: 'shatter', particles: 'shards', lines: ['Then the Gate of Echoes shattered. Its shards rained down across the world, and where they fell the land tore open.'] },
        { art: 'raiders', particles: 'embers', lines: ['Those who march into the rift-lands to claim the shards are called Raiders.'] },
        { art: 'vault', particles: 'snow', lines: ['This is how you found yours.'] },
      ],
    },
    { kind: 'chamber', numeral: 'I', name: 'The Sealed Door', backdrop: 'vault_gate' },
    {
      kind: 'talk',
      lines: [
        { who: 'bronzebark', emote: 'emotes/happy-sparkles', text: 'The Vault of Echoes. Biggest shard anyone has ever heard of, and it is sitting right behind that door.' },
        { who: 'isolde', emote: 'emotes/thinking-dots', text: 'It is not sitting. It is listening. Stay close.' },
        { who: 'grimswick', emote: 'emotes/alert-exclaim', text: 'Then something heard us knock. Guards, coming down the stair.' },
      ],
    },
    {
      kind: 'fight',
      mult: 9,
      enemies: [{ id: 'footsoldier', name: 'Vault Guard' }, { id: 'skitterfang', name: 'Vault Crawler' }, { id: 'footsoldier', name: 'Vault Guard' }],
      tip: 'Your raiders fight on their own. Each one acts when the yellow turn meter under their health fills up.',
      barks: [
        { who: 'seraphine', on: 'start', text: 'Mind your footing. Then mind theirs.' },
        { who: 'bronzebark', on: 'skill', text: 'Fire in the hole!' },
        { who: 'grimswick', on: 'kill', text: 'Hush now.' },
        { who: 'bronzebark', on: 'win', text: 'Ha! Who is next?' },
      ],
    },
    {
      kind: 'talk',
      lines: [
        { who: 'seraphine', emote: 'emotes/lightbulb-idea', text: 'The seal is cracking open. The vault is letting us in.' },
        { who: 'grimswick', emote: 'emotes/sweat-drop', text: 'Letting us in, or swallowing us whole. Inside, quickly.' },
      ],
    },
    { kind: 'chamber', numeral: 'II', name: 'The Echoing Deep', backdrop: 'vault_deep' },
    {
      kind: 'talk',
      lines: [
        { who: 'isolde', emote: 'emotes/thinking-dots', text: 'The shard has grown into the stone. Every crystal down here is humming.' },
        { who: 'grimswick', emote: 'emotes/alert-exclaim', text: 'More of them ahead, and one is stitching the others back together.' },
        { who: 'seraphine', emote: 'emotes/anger-vein', text: 'Then that one falls first.' },
      ],
    },
    {
      kind: 'fight',
      mult: 4.5,
      enemies: [{ id: 'thrall', name: 'Vault Thrall' }, { id: 'husk', name: 'Echo Mender' }, { id: 'cultist', name: 'Echo Hexer' }, { id: 'footsoldier', name: 'Vault Guard' }],
      tip: 'The Echo Mender heals the others. Watch it work...',
      lesson: {
        target: 1,
        afterTurns: 3,
        tip: 'Click the Echo Mender to focus it: the whole squad attacks a focused enemy first.',
        done: 'Focused! Your raiders go for the Mender first. Click it again to let them choose.',
      },
      barks: [
        { who: 'isolde', on: 'start', text: 'Winter keeps. Stand fast.' },
        { who: 'seraphine', on: 'skill', text: 'En garde.' },
        { who: 'bronzebark', on: 'hurt', text: 'Just a scratch!' },
        { who: 'grimswick', on: 'win', text: 'The lantern is fed.' },
      ],
    },
    {
      kind: 'talk',
      lines: [
        { who: 'bronzebark', emote: 'emotes/happy-sparkles', text: 'Stitch THAT back together.' },
        { who: 'isolde', emote: 'emotes/question-mark', text: 'Quiet. The humming has stopped. Something below us is awake.' },
      ],
    },
    { kind: 'chamber', numeral: 'III', name: 'The Heart of the Vault', backdrop: 'vault' },
    {
      kind: 'talk',
      lines: [{ who: 'seraphine', emote: 'emotes/shock-lines', text: 'The shard. It is the size of a cathedral door.' }],
    },
    { kind: 'voice', lines: ['THE GATE REMEMBERS.', 'THE GATE DOES NOT FORGIVE.'] },
    {
      kind: 'talk',
      lines: [{ who: 'bronzebark', emote: 'emotes/anger-vein', text: 'Good. I was getting bored.' }],
    },
    {
      kind: 'fight',
      mult: 13,
      music: MUSIC.boss,
      enemies: [{ id: 'echo_warden' }],
      tip: 'Skills fire as soon as they are ready. Buffs and debuffs appear above each fighter: hover them to read what they do.',
      until: { turns: 16, bossHpBelow: 0.6 },
      barks: [
        { who: 'isolde', on: 'skill', text: 'Hold the line. I have you.' },
        { who: 'seraphine', on: 'hurt', text: 'It hits like a falling tower!' },
      ],
    },
    { kind: 'cataclysm', title: 'Riftbreak', sub: 'The Echo Warden' },
    {
      kind: 'story',
      music: MUSIC.intro,
      panels: [
        { art: 'skies', still: true, fallers: true, lines: ['The vault tore open like wet paper. Four raiders fell into four different skies.'] },
        {
          art: 'banner',
          particles: 'sparks',
          lines: ['But one thread of the old Gate held: a banner, and the hand that carried it. Yours, Commander.', 'A banner can call a raider back through the rift. It has strength for one.'],
        },
      ],
    },
  ] as IntroBeat[],
};

/** Display names for speakers that are not champions. */
export const INTRO_SPEAKERS: Record<string, { name: string; color: string }> = {
  warden: { name: 'The Echo Warden', color: '#c9a0ff' },
};

/** Each speaker's voice: the pitch of the soft blips that play while their words type out. */
export const INTRO_VOICES: Record<string, number> = {
  bronzebark: 0.78,
  seraphine: 1.3,
  isolde: 1.12,
  grimswick: 0.66,
};

/** How the prologue paces itself (ms unless noted). */
export const INTRO_TIMING = {
  /** Letters per second for dialogue and for story captions. */
  typeSpeed: 52,
  captionSpeed: 40,
  /** A chamber's title card: fade in, hold, fade out. */
  chamberIn: 450,
  chamberHold: 1500,
  chamberOut: 650,
  /** How long a raider's speech bubble stays up. */
  bark: 2200,
  /** The Warden's words: each line holds this long before the next can come. */
  voiceLine: 1200,
  /** A story panel's slow parallax slide. */
  panelSlide: 12000,
  /** One voice blip every this many letters. */
  blipEvery: 3,
};
