/**
 * "The Buried Crown" - Scorched Dunes battle theme. E Phrygian dominant (Hijaz), 120 BPM.
 *
 * An oud over a drone, a darbuka in a maqsum groove and big drums. The hook snakes up
 * and down the Hijaz step F-G# in eighths grouped 3+3+2, then rests on a long tremolo
 * note. The A sections stand on a pedal E, the melody alone pulling towards F, D and A;
 * the middle section moves: a reed sings the broad tune over the bass falling A G# F E.
 *
 *   bars  1-4   intro      E                          drone and drums; the oud stirs
 *   bars  5-12  A          E pedal                    the oud's hook
 *   bars 13-20  B          Am E/G# F E / Am E/G# Dm E the reed's tune, horns, half-time drums
 *   bars 21-28  A'         E pedal                    the reed shadows the oud an octave down, jingles
 *   bars 29-32  break      E                          drums, bass and drone alone, a run into B'
 *   bars 33-40  B'         as B                       oud and reed together, strings driving underneath
 *   bars 41-44  turnaround F E F E                    unison runs, hits on E, back to the drone
 */
import { BASS_DRIVE, DRONE, HORN, STRINGS, TAIKO, TAIKO_SKIN } from '../patches.ts';
import { Song } from '../song.ts';
import type { Patch } from '../synth.ts';

/** Oud: a fretless pluck, dark and woody, with a nasal bite on the attack and the string settling into tune. */
const OUD: Patch = {
  wave: 'saw',
  env: [0.002, 0.42, 0.1, 0.18],
  pitchDrop: { semis: 0.3, time: 0.03 },
  lowpass: { hz: 650, q: 1.5, envHz: 2600, envTime: 0.15, keyTrack: 0.6 },
  highpass: 120,
};
/** Reed: a nasal double reed with a wide, quick vibrato. */
const REED: Patch = {
  wave: 'pulse',
  duty: 0.16,
  env: [0.06, 0.15, 0.85, 0.16],
  vibrato: { rate: 5.8, cents: 16, delay: 0.25 },
  lowpass: { hz: 1700, q: 1.4, keyTrack: 0.35 },
  highpass: 220,
};
/** Darbuka: the deep "doum" in the middle of the skin and the sharp "tek" at its rim. */
const DOUM: Patch = { wave: 'sine', env: [0.001, 0.25, 0, 0.12], pitchDrop: { semis: 7, time: 0.035 } };
const TEK: Patch = { wave: 'noise', noiseRate: 12000, env: [0.001, 0.035, 0, 0.03], highpass: 1200, lowpass: { hz: 3000, q: 1.8 } };
/** Riq jingles. */
const JINGLE: Patch = { wave: 'noise', noiseRate: 20000, env: [0.002, 0.09, 0, 0.06], highpass: 5000, lowpass: { hz: 8500, q: 0.7 } };
/** Finger cymbals: a bright, inharmonic ting. */
const ZILL: Patch = { wave: 'sine', fm: { ratio: 2.71, index: 1.4, decay: 0.25 }, env: [0.001, 1.3, 0, 0.9] };

/** Oud tremolo: every note of a beat or more becomes sixteenths, the down strokes a little stronger. */
const tremolo = (text: string) =>
  text
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => {
      const m = /^([A-G][#b]?\d):(\d*\.?\d+)([s<>]*)$/.exec(tok);
      if (!m || Number(m[2]) < 1) return tok;
      return Array.from({ length: Math.round(Number(m[2]) / 0.25) }, (_, k) => `${m[1]}:.25${k === 0 ? m[3] : k % 2 ? '<' : ''}`).join(' ');
    })
    .join(' ');

interface Harmony {
  root: string;
  /** The note the bass leans on between roots: a step below or a fifth, never a semitone against the chord. */
  lean: string;
  /** Upper note for the strings. */
  fifth: string;
  horn: string;
}

const E: Harmony = { root: 'E2', lean: 'D2', fifth: 'B2', horn: '[G#3 B3 E4]' };
const F: Harmony = { root: 'F2', lean: 'C2', fifth: 'C3', horn: '[A3 C4 F4]' };
const Dm: Harmony = { root: 'D2', lean: 'C2', fifth: 'A2', horn: '[A3 D4 F4]' };
const Am: Harmony = { root: 'A2', lean: 'E2', fifth: 'E3', horn: '[A3 C4 E4]' };
/** E over G#: the bass on its way down from A to E. */
const EG: Harmony = { root: 'G#2', lean: 'E2', fifth: 'B2', horn: '[G#3 B3 E4]' };

export function desert(): Song {
  const s = new Song({
    id: 'desert',
    name: 'The Buried Crown',
    bpm: 120,
    beatsPerBar: 4,
    bars: 44,
    key: 'E Phrygian dominant (Hijaz)',
    scale: ['E', 'F', 'G#', 'A', 'B', 'C', 'D'],
    lufs: -17,
    fx: { delayBeats: 0.75, delayFeedback: 0.25, delayLevel: 0.6, reverbSize: 0.6, reverbDamp: 0.55, reverbLevel: 0.9, lowpassHz: 10000 },
  });

  // The A sections are a pedal on E: the oud alone turns it towards F, D and A.
  const a = [E, E, E, E, E, E, E, E];
  const b = [Am, EG, F, E, Am, EG, Dm, E];
  const prog: Harmony[] = [E, E, E, E, ...a, ...b, ...a, E, E, E, E, ...b, F, E, F, E];
  const section = (bar: number) =>
    bar <= 4 ? 'intro' : bar <= 12 ? 'a' : bar <= 20 ? 'b' : bar <= 28 ? 'a2' : bar <= 32 ? 'break' : bar <= 40 ? 'b2' : 'turn';

  const oud = s.track('oud', OUD, { gain: 0.32, pan: -0.1, delay: 0.15, reverb: 0.3 });
  const reed = s.track('reed', REED, { gain: 0.17, pan: 0.2, delay: 0.12, reverb: 0.35 });
  const horn = s.track('horns', HORN, { gain: 0.08, pan: -0.15, reverb: 0.4 }, { gate: 0.9 });
  const strings = s.track('low strings', STRINGS, { gain: 0.15, pan: 0.15, reverb: 0.2 });
  const drone = s.track('drone', DRONE, { gain: 0.08, reverb: 0.3 }, { gate: 1 });
  const bass = s.track('bass', BASS_DRIVE, { gain: 0.19 }, { gate: 0.8 });
  const taiko = s.track('taiko', TAIKO, { gain: 0.26, reverb: 0.3 }, { drum: 'E2' });
  const stick = s.track('taiko skin', TAIKO_SKIN, { gain: 0.2, pan: -0.05, reverb: 0.25 }, { drum: 'C5' });
  const doum = s.track('doum', DOUM, { gain: 0.22, pan: 0.12, reverb: 0.15 }, { drum: 'B2' });
  const tek = s.track('tek', TEK, { gain: 0.36, pan: 0.2, reverb: 0.15 }, { drum: 'C5' });
  const riq = s.track('riq', JINGLE, { gain: 0.2, pan: -0.35, reverb: 0.2 }, { drum: 'C5' });
  const zill = s.track('finger cymbals', ZILL, { gain: 0.06, pan: 0.4, delay: 0.3, reverb: 0.4 }, { drum: 'E6' });

  const big = (bar: number, pattern: string, vel = 1) => {
    taiko.grid(bar, pattern, { vel });
    stick.grid(bar, pattern, { vel });
  };
  /** Darbuka: doums, teks and ghost taps on the rim. */
  const darbuka = (bar: number, d: string, t: string, ghosts: string, vel = 1) => {
    doum.grid(bar, d, { vel });
    tek.grid(bar, t, { vel });
    tek.grid(bar, ghosts, { vel: vel * 0.8 });
  };

  prog.forEach((h, i) => {
    const bar = i + 1;
    const sec = section(bar);
    const r = h.root;
    // The bass walks like a camel: DUM . . da DUM . da da; every fourth bar it stumbles down and back.
    const walk = `${r}:1 r:.5 ${r}:.5 ${r}:1 ${h.lean}:.5 ${r}:.5`;
    const stumble = `${r}:1 r:.5 ${r}:.5 B1:.5 C2:.5 D2:.5 ${r}:.5`;

    if (sec === 'intro' && bar >= 3) bass.line(bar, walk, { vel: 0.85 });
    if (sec === 'a' || sec === 'a2' || sec === 'break') bass.line(bar, bar % 4 === 0 ? stumble : walk);
    if (sec === 'b') bass.line(bar, `${r}:2.5 ${r}:.5 ${h.lean}:.5 ${r}:.5`, { vel: 0.9 });
    if (sec === 'b2') bass.line(bar, walk);
    if (sec === 'b' || sec === 'b2') horn.line(bar, `${h.horn}:4`, { vel: sec === 'b' ? 0.9 : 0.75 });
    if (sec === 'b2') strings.line(bar, `${r}:.5> ${r}:.5 ${h.fifth}:.5 ${r}:.5 ${r}:.5> ${r}:.5 ${h.fifth}:.5 ${r}:.5`, { transpose: 12 });

    // Drums.
    if (sec === 'intro') {
      big(bar, bar === 4 ? 'X.....x.X...x.xx' : 'X.....x.X.......', 0.75 + 0.05 * bar);
      if (bar >= 3) darbuka(bar, 'X.......X.......', '..x...x.....x...', '', 0.8);
    }
    if (sec === 'a' || sec === 'a2') {
      big(bar, bar === 12 || bar === 28 ? 'X.........x.x.xx' : 'X.........x.....');
      darbuka(bar, 'X.......X.....x.', '..x...x.....x...', sec === 'a2' ? '...o.o.o.o.o...o' : '.....o.o.....o..');
      if (sec === 'a2') riq.grid(bar, '..x...x...x...x.');
    }
    if (sec === 'b') {
      big(bar, bar === 20 ? 'X.......X...x.xx' : 'X.......X.......', 0.9);
      darbuka(bar, 'X...............', '........x.......', '..o...o.....o.o.', 0.8);
    }
    if (sec === 'break') {
      big(bar, bar === 32 ? 'X..x..x.X.x.XXXX' : 'X..x..x...x.....');
      darbuka(bar, 'X.x.....X.x.....', '...x..x....x.x..', 'oo..o..oo...o..o', 1.05);
      riq.grid(bar, 'x.x.x.x.x.x.x.x.', { vel: 0.8 });
    }
    if (sec === 'b2') {
      big(bar, bar === 40 ? 'X.....x.X.x.x.xx' : 'X.....x.X.......');
      darbuka(bar, 'X.......X.....x.', '..x...x.....x...', '...o.o.o.o.o...o');
      riq.grid(bar, '..x...x...x...x.');
    }
    if (sec === 'turn') {
      if (bar === 42) big(bar, 'X.....X.....X...');
      else if (bar === 44) big(bar, 'X.....X.....X.xx', 0.9);
      else big(bar, 'X.........x.....');
      darbuka(bar, 'X.......X.....x.', '..x...x.....x...', '...o.o.o.o.o...o');
    }
  });

  // The drone is the sand under everything but the reed's tune.
  for (const bar of [1, 5, 9, 21, 25, 29]) drone.line(bar, '[E2 B2]:16', { vel: bar === 1 ? 0.85 : 1 });
  // Finger cymbals at the doors of each section.
  for (const bar of [5, 13, 21, 33, 41]) zill.line(bar, 'E6:1 r:.5 E6:.5', { vel: 0.9 });
  // Turnaround bass: a walk on F, the three hits on E, F again, then a turn around E to settle.
  bass.line(41, 'F2:1 r:.5 F2:.5 F2:1 C2:.5 F2:.5');
  bass.line(42, 'E2:.5 r:1 E2:.5 r:1 E2:.5 r:.5');
  bass.line(43, 'F2:1 r:.5 F2:.5 F2:1 C2:.5 F2:.5');
  bass.line(44, 'E2:.5 F2:.5 E2:.5 D2:.5 E2:2');

  // ------------------------------------------------------------------ melody

  // Intro: the oud stirs low, then leads into the hook.
  oud.line(3, tremolo('E4:.5 F4:.5 G#4:.5 F4:.5 E4:2 | r:2 G#4:.5 A4:.5 B4:.5 D5:.5 |'), { vel: 0.85 });

  // A: the snaking hook, a long tremolo answer, the hook on the flat second, and a climb to D.
  const themeA = `E5:.5> F5:.5 G#5:.5 A5:.5> G#5:.5 F5:.5 G#5:.5> E5:.5 | B5:1.5 A5:.5 G#5:1 F5:.5 E5:.5 |
    F5:.5> G#5:.5 A5:.5 C6:.5> A5:.5 G#5:.5 A5:.5> F5:.5 | E5:2 r:1 B4:.5 D5:.5 |
    E5:.5> F5:.5 G#5:.5 B5:.5> A5:.5 G#5:.5 A5:.5> C6:.5 | D6:1.5 C6:.5 B5:1 A5:.5 G#5:.5 |
    A5:.5> G#5:.5 F5:.5 E5:.5> F5:.5 G#5:.5 A5:.5> B5:.5 | G#5:1 F5:.5 E5:2.5 |`;
  oud.line(5, tremolo(themeA));
  oud.line(21, tremolo(themeA), { vel: 1.05 });
  // The reed shadows it an octave down, held where the oud trembles.
  reed.line(21, themeA, { transpose: -12, vel: 0.75 });

  // B: the reed's broad tune over the falling bass.
  const themeB = `E5:1 A5:1 C6:2 | B5:1.5 A5:.5 G#5:2 | A5:1.5 G#5:.5 F5:1 A5:1 | G#5:1 F5:1 E5:2 |
    C6:1 B5:.5 A5:.5 C6:2 | D6:1.5 C6:.5 B5:2 | F5:1 A5:1 D6:1.5 C6:.5 | B5:1 A5:.5 G#5:.5 F5:1 E5:1 |`;
  reed.line(13, themeB);
  // The oud answers in the long notes.
  oud.line(14, 'r:2 E5:.25 F5:.25 E5:.25 D5:.25 E5:1 |', { vel: 0.75 });
  oud.line(16, 'r:2 B4:.5 C5:.5 B4:.5 G#4:.5 |', { vel: 0.75 });
  oud.line(18, 'r:2 F5:.25 E5:.25 D5:.25 C5:.25 B4:1 |', { vel: 0.75 });

  // Break: the oud rushes up into B'.
  oud.line(32, 'E4:.25 F4:.25 G#4:.25 A4:.25 B4:.25 C5:.25 D5:.25 E5:.25 F5:.5> E5:.5> r:1 |', { vel: 0.95 });
  reed.line(32, 'r:2 F5:.5> E5:.5> r:1 |', { vel: 0.9 });

  // B': oud and reed together.
  reed.line(33, themeB, { vel: 1.05 });
  oud.line(33, tremolo(themeB), { vel: 0.95 });

  // Turnaround: the snake falls, three hits on E, falls again from higher, and settles on E.
  const turn = `A5:.5> G#5:.5 F5:.5 G#5:.5> F5:.5 E5:.5 F5:.5> D5:.5 | E5:.5> r:1 E5:.5> r:1 E5:.5> r:.5 |
    C6:.5> B5:.5 A5:.5 B5:.5> A5:.5 G#5:.5 A5:.5> F5:.5 | G#5:.5> F5:.5 E5:.5> D5:.5 E5:2 |`;
  oud.line(41, tremolo(turn));
  reed.line(41, turn, { vel: 0.85 });

  return s;
}
