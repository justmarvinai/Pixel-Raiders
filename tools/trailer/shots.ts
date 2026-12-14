/**
 * The teaser, shot by shot: what to record (takes), how to cut it (cuts), what
 * to write over it (captions). Times are in seconds on the trailer's timeline,
 * which follows the cue (tools/trailer/score.ts): one bar is 2.4 s, one beat
 * 0.6 s, and every cut falls on one of them.
 */
import path from 'node:path';
import { BAR } from './score.ts';

export const ROOT = path.resolve(import.meta.dirname, '..', '..');
/** Working files: takes, music, overlays (ignored by git). */
export const WORK = path.join(ROOT, '.trailer');
/** The build the footage comes from, as the owner names it. */
export const BUILD = 'v0.0.1-ALPHA_01';
/** The finished trailer. */
export const OUTPUT = path.join(ROOT, 'marketing', 'trailer', `pixel-raiders-teaser-${BUILD}.mp4`);

export const FPS = 60;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const BEAT = BAR / 4;
/** Where the trailer starts to fade out, and its full length. */
export const END = 11 * BAR + 2.2;
export const LENGTH = END + 0.8;

const SQUAD_A = ['vaelzhor', 'kharzul', 'vesperion', 'zeroix', 'mordrakk'];
const SQUAD_B = ['raijaku', 'thalkor', 'solmara', 'sylvaris', 'nyxara'];

export type Scene =
  | { kind: 'battle'; stage: number; wave: number; team: string[] }
  | { kind: 'raid'; raid: number; team: string[] }
  | { kind: 'summon' }
  | { kind: 'menus'; windows: string[]; hold: number }
  | { kind: 'title' };

/** One recording: a moment of the game played on the virtual clock and saved as a clip. */
export interface Take {
  id: string;
  scene: Scene;
  /** Seconds of play after the scene is set up and before recording starts. */
  lead: number;
  /** Seconds recorded. */
  length: number;
  /** Hide the battle screen's menus and bars, for close-ups. */
  clean?: boolean;
  /** Other parts of the screen to hide (CSS selectors), to make room for a caption or the build mark. */
  hide?: string[];
  /** Game seconds per second of video (1: as the game plays). */
  rate?: number;
  /** Seed for the page's Math.random (particles, sound variants, summons). */
  seed?: number;
}

export const TAKES: Take[] = [
  { id: 'march', scene: { kind: 'battle', stage: 12, wave: 6, team: SQUAD_A }, lead: 0.2, length: 6, hide: ['.treasury'] },
  { id: 'waves', scene: { kind: 'battle', stage: 20, wave: 31, team: SQUAD_A }, lead: 0.2, length: 7, clean: true },
  { id: 'synergy', scene: { kind: 'battle', stage: 18, wave: 12, team: SQUAD_B }, lead: 0.2, length: 7, clean: true },
  { id: 'summon', scene: { kind: 'summon' }, lead: 0, length: 5.5, seed: 7 },
  { id: 'boss', scene: { kind: 'battle', stage: 17, wave: 100, team: SQUAD_B }, lead: 0, length: 9, clean: true },
  { id: 'raid', scene: { kind: 'raid', raid: 1, team: SQUAD_B }, lead: 0, length: 6, hide: ['.rs-squad'] },
  { id: 'menus', scene: { kind: 'menus', windows: ['heroes', 'inventory', 'skilltree', 'artifacts'], hold: 1.2 }, lead: 0, length: 4.8 },
  { id: 'title', scene: { kind: 'title' }, lead: 0, length: 9, rate: 1.125 },
];

/** A piece of a take on the timeline, framed. `zoom` 1.5 or 2 crops around (cx, cy), in screen pixels. */
export interface Cut {
  take: string;
  at: number;
  from: number;
  dur: number;
  zoom?: number;
  cx?: number;
  cy?: number;
}

export const CUTS: Cut[] = [
  { take: 'march', at: 1 * BAR, from: 0.9, dur: BAR },
  { take: 'waves', at: 2 * BAR, from: 0.3, dur: BAR, zoom: 1.5, cx: 1040, cy: 600 },
  { take: 'synergy', at: 3 * BAR, from: 2.9, dur: BAR, zoom: 1.5, cx: 1080, cy: 600 },
  { take: 'summon', at: 4 * BAR, from: 1.85, dur: BAR },
  // The boss fight whole, as it is announced, then closer in on the boss.
  { take: 'boss', at: 5 * BAR, from: 0.5, dur: BAR },
  { take: 'boss', at: 6 * BAR, from: 3.6, dur: BAR, zoom: 1.5, cx: 1300, cy: 600 },
  { take: 'raid', at: 7 * BAR, from: 0.5, dur: BAR },
  { take: 'menus', at: 8 * BAR, from: 0.5, dur: BEAT },
  { take: 'menus', at: 8 * BAR + BEAT, from: 1.7, dur: BEAT },
  { take: 'menus', at: 8 * BAR + 2 * BEAT, from: 2.9, dur: BEAT },
  { take: 'menus', at: 8 * BAR + 3 * BEAT, from: 4.1, dur: BEAT },
  // The logo is forged over the swell and the sword lands on the hit (the title screen's SWORD_AT, played at `rate`).
  { take: 'title', at: 9 * BAR, from: 0, dur: LENGTH - 9 * BAR },
];

export interface Caption {
  at: number;
  dur: number;
  title: string;
  sub: string;
  /** Top of the caption in screen pixels, where the shot needs it higher (above the battle screen's squad bar). */
  top?: number;
}

export const CAPTIONS: Caption[] = [
  { at: 1 * BAR, dur: BAR, title: 'Lead your Raiders', sub: 'A side-scrolling auto-battler', top: 724 },
  { at: 2 * BAR, dur: BAR, title: 'Battle endless waves', sub: '100 waves a stage, ten realms' },
  { at: 3 * BAR, dur: BAR, title: 'Forge synergies', sub: 'Affinities, buffs, debuffs, skill combos' },
  { at: 4 * BAR, dur: BAR, title: 'Summon legends', sub: 'Over 40 champions to collect' },
  { at: 5 * BAR, dur: 2 * BAR, title: 'Topple colossal bosses', sub: 'A boss at waves 50 and 100' },
  { at: 7 * BAR, dur: BAR, title: 'Conquer raids', sub: 'Bosses with millions of health' },
  { at: 8 * BAR, dur: BAR, title: 'Grow without limits', sub: 'Gear, artifacts, ascension, a skill tree' },
];

/** The card that opens the trailer, over black during the first swell. */
export const NOTICE = {
  title: 'Alpha build',
  lines: ['Early footage of a game in development.', 'It does not resemble the fully released version.'],
};
/** The build mark in the corner, over all the footage. */
export const WATERMARK = { at: 1 * BAR, until: 9 * BAR };
/** The end card over the title screen, from the hit: the tagline under the logo, then the alpha notice again. */
export const END_CARD = {
  at: 10 * BAR,
  tagline: 'Endless Autobattler + Hero Collector RPG',
  notice: 'Alpha footage: it does not resemble the fully released version.',
  studio: 'Pally Games',
};
