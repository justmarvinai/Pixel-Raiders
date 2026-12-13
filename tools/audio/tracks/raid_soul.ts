/**
 * "Devourer of Souls" - raid theme for Xal'Veryth. A Phrygian, 108 BPM.
 *
 * A void cathedral. An organ never stops: sixteenths that swing between a held
 * note and the theme's sigh, over a bass that throbs in eighths. The theme is a
 * chorale for voices and horns over a bass that sinks a whole octave, one step a
 * bar (A G F Eb D C Bb), each chord a plain triad sliding down after the last,
 * until the bass falls the Phrygian half step onto A, which comes up major: the
 * halo. Its melody is one sigh, a neighbour note and a fall, sung lower and lower
 * (E F E, C D C, A Bb A) before it rises to the cadence. The Eb on the way down
 * is the Locrian flat fifth; it comes back in the turnaround.
 * In the void the organ stops and the floor goes: the choir swings between minor
 * chords a major third apart (A minor and F minor over a held C, D minor and Bb
 * minor over a held F), the strings shiver and a wraith sings above.
 *
 *   bars  1-4   the halo     Am Bb/A Am Bb/A          the knell, the organ fades in; the pulse wakes
 *   bars  5-12  A            Am Gm F Eb Dm C Bb A     the chorale on voices and horns
 *   bars 13-20  A'           the same                 brass takes the theme, the wraith above it, the choir
 *   bars 21-28  B            Am/C Fm/C Am/C Fm/C / Dm/F Bbm/F Dm/F Bbm/F
 *                                                     the void: no organ, half time, strings shivering, the wraith's song
 *   bars 29-36  the scythe   F F Gm Gm Ab Ab Bb Bb    the build: the sigh climbs a step every two bars, drums gather
 *   bars 37-44  A''          as A                     everything: brass and voices, the wraith higher, war drums
 *   bars 45-48  turnaround   Eb Bb Eb Bb              the Locrian Eb strikes on every beat; a run falls onto the top
 *
 * Loudness target -16.5 LUFS, as the stage boss theme. 48 bars, 106.7 s.
 */
import { BELL, BRASS, CHOIR, CRASH, DRONE, HORN, SNARE, SNARE_BODY, SWELL, TAIKO, TAIKO_SKIN, TIMPANI, TOM } from '../patches.ts';
import { Song } from '../song.ts';
import type { Patch } from '../synth.ts';

/** Pipe organ: two square ranks a few cents apart, speaking fast and holding. */
const ORGAN: Patch = {
  wave: 'pulse',
  duty: 0.5,
  unison: { voices: 2, cents: 4, width: 0.5 },
  env: [0.015, 0.1, 0.9, 0.12],
  lowpass: { hz: 1800, q: 0.7, keyTrack: 0.3 },
  highpass: 110,
};
/** Voices singing a line: quicker to speak than the pad choir, with the same "ah" in the filter. */
const VOICES: Patch = {
  wave: 'pulse',
  duty: 0.35,
  pwm: { depth: 0.1, rate: 0.37 },
  unison: { voices: 3, cents: 10, width: 0.55 },
  env: [0.12, 0.3, 0.85, 0.5],
  vibrato: { rate: 4.8, cents: 12, delay: 0.3 },
  lowpass: { hz: 1700, q: 2.2, keyTrack: 0.2 },
  highpass: 220,
};
/** The wraith: a hollow sine that wavers like a theremin. */
const WRAITH: Patch = {
  wave: 'sine',
  fm: { ratio: 1, index: 0.7, decay: 20 },
  env: [0.2, 0.4, 0.85, 0.6],
  vibrato: { rate: 5.2, cents: 24, delay: 0.2 },
};
/** Strings in tremolo: soft-edged saws, re-bowed every thirty-second note so the chord shivers. */
const TREMOLO: Patch = {
  wave: 'saw',
  unison: { voices: 3, cents: 10, width: 0.7 },
  env: [0.02, 0.1, 0.7, 0.06],
  lowpass: { hz: 1400, q: 0.7, keyTrack: 0.3 },
  highpass: 150,
};
/** A deep bell that is slightly wrong: its first overtone sits a tritone above the note, then fades. */
const KNELL: Patch = { wave: 'sine', fm: { ratio: 2.41, index: 1.6, decay: 0.7 }, env: [0.002, 3, 0, 2.5] };
/** Bass that throbs: a narrow pulse over a sine, its filter snapping shut on each note. */
const GRAVE: Patch = {
  wave: 'pulse',
  duty: 0.3,
  env: [0.004, 0.16, 0.6, 0.06],
  sub: 0.6,
  lowpass: { hz: 320, q: 1, envHz: 800, envTime: 0.08, keyTrack: 0.3 },
  highpass: 30,
};
/** The soul clock: a dry tick. */
const CLOCK: Patch = { wave: 'noise', noiseRate: 6000, env: [0.001, 0.025, 0, 0.02], highpass: 1200, lowpass: { hz: 3800, q: 2 } };

interface Harmony {
  /** The note the bass throbs on. */
  bass: string;
  /** War drum tuning: the bass note, between G1 and F#2. */
  drum: string;
  /** Choir chord. */
  pad: string;
  /** The organ's figure: the held note, a chord tone, its upper neighbour, a second chord tone. */
  organ: string[];
}
const h = (bass: string, drum: string, pad: string, organ: string): Harmony => ({ bass, drum, pad, organ: organ.split(' ') });

// The chorale: the bass sinks an octave by step, every chord a plain triad.
const Am = h('A2', 'A1', '[A3 C4 E4]', 'A3 E4 F4 C4');
const Gm = h('G2', 'G1', '[G3 Bb3 D4]', 'G3 D4 E4 Bb3');
const F = h('F2', 'F2', '[A3 C4 F4]', 'A3 C4 D4 F4');
const Eb = h('Eb2', 'Eb2', '[G3 Bb3 Eb4]', 'G3 Bb3 C4 Eb4');
const Dm = h('D2', 'D2', '[A3 D4 F4]', 'A3 D4 Eb4 F4');
const C = h('C2', 'C2', '[G3 C4 E4]', 'G3 C4 D4 E4');
const Bb = h('Bb1', 'Bb1', '[F3 Bb3 D4]', 'F3 Bb3 C4 D4');
const A = h('A1', 'A1', '[A3 C#4 E4]', 'A3 C#4 D4 E4');
/** In the chorale the choir leaves out the note the melody's sigh leans on (E under E F E, A under A Bb A). */
const AmT: Harmony = { ...Am, pad: '[A3 C4 A4]' };
const DmT: Harmony = { ...Dm, pad: '[F3 D4 F4]' };
/** The halo's shimmer: Bb major over the A that the organ will not leave. */
const BbA = h('A2', 'A1', '[Bb3 D4 F4]', 'A3 D4 Eb4 F4');
// The void: minor chords a major third apart, over a note they share.
const AmC = h('C2', 'C2', '[C4 E4 A4]', 'C4 E4 F4 A4');
const FmC = h('C2', 'C2', '[C4 F4 Ab4]', 'C4 F4 G4 Ab4');
const DmF = h('F2', 'F2', '[D4 F4 A4]', 'F3 A3 Bb3 D4');
const BbmF = h('F2', 'F2', '[Db4 F4 Bb4]', 'F3 Bb3 C4 Db4');
// The scythe: the bass climbs F G Ab Bb, the choir rises with it.
const Fs = h('F2', 'F2', '[C4 F4 A4]', 'F3 C4 D4 A3');
const Gs = h('G2', 'G1', '[D4 G4 Bb4]', 'G3 D4 E4 Bb3');
const Abs = h('Ab2', 'Ab1', '[Eb4 Ab4 C5]', 'Ab3 C4 Db4 Eb4');
const Bbs = h('Bb2', 'Bb1', '[F4 Bb4 D5]', 'Bb3 D4 Eb4 F4');

export function raidSoul(): Song {
  const s = new Song({
    id: 'raid_soul',
    name: 'Devourer of Souls',
    bpm: 108,
    beatsPerBar: 4,
    bars: 48,
    key: 'A Phrygian (the Locrian Eb, the Phrygian-dominant C# at cadences; Ab and Db in the void)',
    scale: ['A', 'Bb', 'C', 'C#', 'D', 'Eb', 'E', 'F', 'G', 'Ab'],
    lufs: -16.5,
    tail: 12,
    fx: { delayBeats: 0.75, delayFeedback: 0.32, delayLevel: 0.7, reverbSize: 0.88, reverbDamp: 0.45, reverbLevel: 1.3, lowpassHz: 10000 },
  });

  const theme = [AmT, Gm, F, Eb, DmT, C, Bb, A];
  const prog: Harmony[] = [
    ...[Am, BbA, Am, BbA],
    ...theme,
    ...theme,
    ...[AmC, FmC, AmC, FmC, DmF, BbmF, DmF, BbmF],
    ...[Fs, Fs, Gs, Gs, Abs, Abs, Bbs, Bbs],
    ...theme,
    ...[Eb, Bb, Eb, Bb],
  ];
  const section = (bar: number) => (bar <= 4 ? 'intro' : bar <= 12 ? 'a1' : bar <= 20 ? 'a2' : bar <= 28 ? 'b' : bar <= 36 ? 'scythe' : bar <= 44 ? 'a3' : 'turn');

  const voices = s.track('voices', VOICES, { gain: 0.16, pan: -0.05, delay: 0.12, reverb: 0.5 });
  const brass = s.track('brass', BRASS, { gain: 0.2, pan: 0.08, delay: 0.1, reverb: 0.4 });
  const horn = s.track('horns', HORN, { gain: 0.15, pan: -0.25, reverb: 0.45 });
  const wraith = s.track('wraith', WRAITH, { gain: 0.16, pan: 0.2, delay: 0.25, reverb: 0.55 });
  const organ = s.track('organ', ORGAN, { gain: 0.14, pan: 0.15, delay: 0.1, reverb: 0.4 });
  const choir = s.track('choir', CHOIR, { gain: 0.05, reverb: 0.65 }, { gate: 1 });
  const strings = s.track('tremolo strings', TREMOLO, { gain: 0.12, pan: -0.2, reverb: 0.45 }, { gate: 1 });
  const bell = s.track('bells', BELL, { gain: 0.13, pan: 0.3, delay: 0.3, reverb: 0.6 });
  const knell = s.track('knell', KNELL, { gain: 0.2, pan: -0.1, delay: 0.15, reverb: 0.7 }, { gate: 1 });
  const bass = s.track('bass', GRAVE, { gain: 0.15, reverb: 0.05 });
  const drone = s.track('drone', DRONE, { gain: 0.08, reverb: 0.4 }, { gate: 1 });
  const taiko = s.track('war drum', TAIKO, { gain: 0.3, reverb: 0.35 }, { drum: 'A1' });
  const skin = s.track('drum skin', TAIKO_SKIN, { gain: 0.15, reverb: 0.3 }, { drum: 'C5' });
  const snare = s.track('snare', SNARE, { gain: 0.28, pan: 0.06, reverb: 0.45 }, { drum: 'C5' });
  const snareBody = s.track('snare body', SNARE_BODY, { gain: 0.2, pan: 0.06, reverb: 0.3 }, { drum: 'A3' });
  const clock = s.track('clock', CLOCK, { gain: 0.4, pan: 0.35, reverb: 0.25 }, { drum: 'C5' });
  const tom = s.track('toms', TOM, { gain: 0.2, pan: -0.2, reverb: 0.35 }, { drum: 'A2' });
  const timp = s.track('timpani', TIMPANI, { gain: 0.28, pan: -0.15, reverb: 0.5 }, { gate: 1 });
  const crash = s.track('crash', CRASH, { gain: 0.22, pan: 0.1, reverb: 0.55 }, { drum: 'C5' });
  const swell = s.track('swell', SWELL, { gain: 0.26, reverb: 0.55 }, { drum: 'C5', gate: 1 });

  const boom = (bar: number, pattern: string, c: Harmony, vel = 1) => {
    taiko.grid(bar, pattern, { vel, note: c.drum });
    skin.grid(bar, pattern, { vel: vel * 0.9 });
  };
  const hit = (bar: number, pattern: string, vel = 1) => {
    snare.grid(bar, pattern, { vel });
    snareBody.grid(bar, pattern, { vel });
  };
  /** Thirty-second notes on each note of a chord, each voice a hair late, like a section that does not bow together. */
  const shiver = (bar: number, pad: string, beats: number, vel: number) => {
    pad
      .slice(1, -1)
      .split(' ')
      .forEach((n, k) => strings.line(bar, Array(beats * 8).fill(`${n}:.125`).join(' '), { vel, offset: k * 0.03 }));
  };

  prog.forEach((c, i) => {
    const bar = i + 1;
    const sec = section(bar);
    const [p, x, y, z] = c.organ;
    // The organ: a held note under a sigh (x up to its neighbour y and back), then down to z.
    const figure = `${p}:.25> ${x}:.25 ${p}:.25 ${y}:.25 ${p}:.25 ${x}:.25 ${p}:.25 ${z}:.25`;
    const throb = `${c.bass}:.5> ${c.bass}:.5< ${c.bass}:.5 ${c.bass}:.5< ${c.bass}:.5> ${c.bass}:.5< ${c.bass}:.5 ${c.bass}:.5<`;

    if (sec === 'intro') organ.line(bar, `${figure} ${figure}`, { vel: 0.6 + bar * 0.1 });
    if (sec === 'a1' || sec === 'a2' || sec === 'a3' || sec === 'scythe') organ.line(bar, `${figure} ${figure}`, { vel: sec === 'scythe' ? 0.8 + (bar - 29) * 0.03 : sec === 'a1' ? 0.9 : 1 });

    if ((sec === 'intro' && bar >= 3) || sec === 'a1' || sec === 'a2' || sec === 'a3') bass.line(bar, throb, { vel: sec === 'intro' ? 0.7 + (bar - 3) * 0.1 : 1 });
    if (sec === 'b') bass.line(bar, throb, { vel: 0.7 });
    if (sec === 'scythe') bass.line(bar, throb, { vel: 0.8 + (bar - 29) * 0.03 });

    // Choir: soft behind the chorale, the whole floor in the void, rising with the scythe, doubled at the top.
    if (sec === 'intro') choir.line(bar, `${c.pad}:4`, { vel: 0.55 + bar * 0.1 });
    if (sec === 'a2') choir.line(bar, `${c.pad}:4`, { vel: 0.7 });
    if (sec === 'b') choir.line(bar, `${c.pad}:4`, { vel: 1 });
    if (sec === 'scythe') choir.line(bar, `${c.pad}:4`, { vel: 0.8 + (bar - 29) * 0.04 });
    if (sec === 'a3') {
      choir.line(bar, `${c.pad}:4`, { vel: 0.95 });
      choir.line(bar, `${c.pad}:4`, { vel: 0.4, transpose: 12 });
    }
    if (sec === 'b') shiver(bar, c.pad, 4, 0.9);
    if (sec === 'a2') shiver(bar, c.pad, 4, 0.5);
    if (sec === 'a3') shiver(bar, c.pad, 4, 0.75);

    // Drums.
    if (sec === 'a1') {
      boom(bar, 'X.......X.......', c);
      if (bar % 4 !== 0) hit(bar, '........X.......', 0.8);
      clock.grid(bar, 'x.x.x.x.x.x.x.x.', { vel: 0.6 });
    }
    if (sec === 'a2') {
      boom(bar, 'X.....x.X.......', c);
      if (bar % 4 !== 0) hit(bar, '........X.....o.', 0.85);
      clock.grid(bar, 'xoxoxoxoxoxoxoxo', { vel: 0.6 });
    }
    if (sec === 'b') {
      boom(bar, 'X.........x.....', c, 0.8);
      if (bar % 4 !== 0) hit(bar, '........x.......', 0.5);
    }
    if (sec === 'a3') {
      boom(bar, 'X.x...x.X.x...x.', c);
      if (bar % 4 !== 0) hit(bar, '....x.......x...', 0.9);
      clock.grid(bar, 'xoxoxoxoxoxoxoxo', { vel: 0.7 });
      tom.grid(bar, '......x.......x.', { vel: 0.5 });
    }
  });

  // ------------------------------------------------------------ the halo (intro)
  knell.line(1, 'A2:4', { vel: 1 });
  timp.line(1, 'A2:4', { vel: 0.7 });
  crash.line(1, 'C5:4', { vel: 0.6 });
  drone.line(1, 'A1:12', { vel: 1 });
  boom(3, 'X.......X.......', Am, 0.8);
  boom(4, 'X.......X...x.x.', BbA, 0.85);
  clock.grid(3, 'x.x.x.x.x.x.x.x.', { vel: 0.4 });
  clock.grid(4, 'x.x.x.x.x.x.x.x.', { vel: 0.5 });
  hit(4, '........oooxxxXX', 0.6);
  swell.line(4, 'r:1 C5:3', { vel: 0.8 });
  bell.line(2, 'r:2 A5:1 Bb5:1 | A5:4 |', { vel: 0.6 });
  // The wraith, far off: the halo's A and Bb.
  wraith.line(3, 'A5:4 | Bb5:2 A5:2 |', { vel: 0.6 });

  // ------------------------------------------------------------ A, A' and A'': the chorale
  // The sigh sung lower and lower over the falling bass, then lifting to the halo.
  const chorale = `E5:2 F5:1 E5:1 | E5:1 D5:1 Bb4:2 | C5:2 D5:1 C5:1 | C5:1 Bb4:1 G4:2 |
    A4:2 Bb4:1 A4:1 | G4:1 C5:1 E5:2 | F5:1.5 E5:.5 D5:2 | C#5:4 |`;
  voices.line(5, chorale);
  horn.line(5, chorale, { vel: 0.8, transpose: -12 });
  brass.line(13, chorale);
  voices.line(13, chorale, { vel: 0.7 });
  horn.line(13, chorale, { vel: 0.7, transpose: -12 });
  // The wraith above A': it hangs around the halo's A and Bb, then doubles the cadence.
  wraith.line(13, 'A5:4 | Bb5:4 | A5:2 C6:2 | Bb5:4 | A5:4 | G5:2 C6:2 | D6:4 | C#6:4 |', { vel: 0.9 });
  brass.line(37, chorale, { vel: 1.05 });
  voices.line(37, chorale, { vel: 1 });
  horn.line(37, chorale, { vel: 0.85, transpose: -12 });
  wraith.line(37, 'E6:4 | D6:4 | C6:4 | Bb5:4 | A5:2 D6:2 | E6:4 | F6:2 D6:2 | E6:4 |', { vel: 0.85 });
  // Bells catch the first note of each bar in A, an octave up (and the suspended E's fall to D).
  bell.line(5, 'E6:4 | E6:1 D6:3 | C6:4 | C6:4 | A5:4 | G5:4 | F6:4 | C#6:4 |', { vel: 0.45 });

  // ------------------------------------------------------------ B: the void
  wraith.line(21, 'E5:3 A5:1 | Ab5:3 F5:1 | E5:2 C5:1 E5:1 | F5:4 | A5:3 D6:1 | Db6:3 Bb5:1 | A5:2 F5:1 A5:1 | Bb5:2 Db6:1 C6:1 |');
  knell.line(21, 'C3:4', { vel: 0.8 });
  knell.line(25, 'F2:4', { vel: 0.8 });
  bell.line(22, 'r:2 Ab5:1 G5:1 | r:4 | r:2 Ab5:1 G5:1 |', { vel: 0.4 });
  bell.line(26, 'r:2 Db6:1 C6:1 | r:4 | r:2 Db6:1 C6:1 |', { vel: 0.4 });

  // ------------------------------------------------------------ the scythe: the build
  brass.line(29, 'C5:3 D5:1 | C5:4 | D5:3 E5:1 | D5:4 | Eb5:3 F5:1 | Eb5:4 | F5:3 G5:1 | F5:4 |', { vel: 0.95 });
  horn.line(29, 'F4:4 | A4:4 | G4:4 | Bb4:4 | Ab4:4 | C5:4 | Bb4:4 | D5:4 |', { vel: 0.7 });
  boom(29, 'X.......X.......', Fs, 0.85);
  boom(30, 'X.......X.......', Fs, 0.85);
  boom(31, 'X...x...X...x...', Gs, 0.9);
  boom(32, 'X...x...X...x...', Gs, 0.9);
  boom(33, 'X.x.X.x.X.x.X.x.', Abs, 0.9);
  boom(34, 'X.x.X.x.X.x.X.x.', Abs, 0.95);
  boom(35, 'X.x.X.x.X.x.X.x.', Bbs, 1);
  boom(36, 'X.x.X.x.XxXxXXXX', Bbs, 1);
  hit(29, '........x.......', 0.6);
  hit(30, '........x.......', 0.6);
  hit(31, '....x.......x...', 0.65);
  hit(32, '....x.......x...', 0.7);
  hit(33, '....x.......x.x.', 0.75);
  hit(34, '....x.......x.x.', 0.8);
  hit(35, '..x...x...x.x.x.', 0.7);
  hit(36, 'xxxxxxxxxxxxXXXX', 0.6);
  for (const bar of [31, 32, 33, 34, 35]) clock.grid(bar, 'x.x.x.x.x.x.x.x.', { vel: 0.5 + (bar - 31) * 0.05 });
  tom.grid(34, '........x.x.x.x.', { vel: 0.7 });
  const roll = 'Bb2:.25 Bb2:.25 Bb2:.25 Bb2:.25 Bb2:.25 Bb2:.25 Bb2:.25 Bb2:.25';
  timp.line(36, roll, { vel: 0.28 });
  timp.line(36, roll, { vel: 0.42, offset: 2 });
  swell.line(36, 'r:1 C5:3', { vel: 1 });

  // ------------------------------------------------------------ turnaround: the Locrian Eb
  for (const [bar, c] of [[45, Eb], [46, Bb], [47, Eb], [48, Bb]] as const) {
    choir.line(bar, `${c.pad}:4`, { vel: 1 });
    choir.line(bar, `${c.pad}:4`, { vel: 0.45, transpose: 12 });
    if (bar < 48) {
      bass.line(bar, `${c.bass}:1> ${c.bass}:1 ${c.bass}:1 ${c.bass}:1>`);
      organ.line(bar, `${c.pad}:1s> ${c.pad}:1s ${c.pad}:1s ${c.pad}:1s>`, { vel: 0.9 });
      boom(bar, 'X...X...X...X...', c);
      hit(bar, 'X...X...X...X...', 0.75);
    }
  }
  brass.line(45, 'G5:2 Bb5:1 G5:1 | F5:2 D5:1 Bb4:1 | Eb5:1 G5:1 Bb5:1 Eb6:1 |');
  voices.line(45, 'G5:2 Bb5:1 G5:1 | F5:2 D5:1 Bb4:1 | Eb5:1 G5:1 Bb5:1 Eb6:1 |', { vel: 0.8 });
  horn.line(45, 'Eb4:4 | D4:4 | Eb4:4 | D4:4 |', { vel: 0.8 });
  // The scythe falls: a run down onto the Bb, which sinks to the A at the top of the loop.
  brass.line(48, 'D6:1 F5:.25 E5:.25 D5:.25 C5:.25 Bb4:.25 A4:.25 G4:.25 F4:.25 E4:.25 D4:.25 C4:.25 Bb3:.25', { vel: 0.95 });
  bass.line(48, 'Bb1:2> Bb1:.5 Bb1:.5 Bb1:.5 Bb1:.5');
  boom(48, 'X.......X.x.x.xx', Bb);
  tom.grid(48, '........x.x.xxxx', { note: 'D3', vel: 0.85 });
  hit(48, '....x...xxxxXXXX', 0.7);
  swell.line(48, 'r:1 C5:3', { vel: 0.9 });

  // ------------------------------------------------------------ fills, cymbals, timpani, knells
  hit(8, '........X...x.xx', 0.8);
  hit(12, '........X.x.xxxx', 0.85);
  tom.grid(12, '............x.x.', { note: 'D3', vel: 0.75 });
  hit(16, '........X...x.xx', 0.85);
  hit(20, '........X.x.xxxx', 0.9);
  tom.grid(20, '........x.x.x.x.', { note: 'D3', vel: 0.8 });
  swell.line(20, 'r:1 C5:3', { vel: 0.8 });
  hit(24, '........x...x.x.', 0.45);
  hit(28, '........x.x.xxxx', 0.55);
  hit(40, '....x.......x.xx', 0.95);
  hit(44, '....x.....x.xxxx', 1);
  tom.grid(44, '........x.x.xxxx', { note: 'D3', vel: 0.9 });
  swell.line(44, 'r:1 C5:3', { vel: 0.85 });
  for (const [bar, vel] of [[5, 0.9], [13, 1], [21, 0.7], [29, 0.75], [37, 1.15], [41, 0.9], [45, 1]] as const) crash.line(bar, 'C5:4', { vel });
  for (const [bar, note] of [[5, 'A2'], [9, 'D2'], [13, 'A2'], [17, 'D2'], [37, 'A2'], [41, 'D2'], [45, 'Eb2'], [47, 'Eb2']] as const) timp.line(bar, `${note}:4`, { vel: 0.85 });
  for (const [bar, note, vel] of [[5, 'A2', 0.8], [13, 'A2', 0.8], [37, 'A2', 0.9], [45, 'Eb3', 0.9]] as const) knell.line(bar, `${note}:4`, { vel });

  return s;
}
