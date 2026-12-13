/**
 * "The Worldbreaker" - raid theme for Ghor'Malag. C minor, 128 BPM.
 *
 * A titan at his anvil inside the volcano. Every bar is struck twice: on one
 * and three a war drum, the anvil and the bass land together, and before each
 * blow the bass winds up in two quick sixteenths. Low brass drives eighths
 * under it. Over the forge the champions' theme fights its way up: it leaps a
 * minor sixth and is beaten back down, leaps again over Ab and is beaten back
 * again, then climbs past the top of its leap. The titan's own chord is the
 * Phrygian Db, a half step above home: it opens the loop, fills the forge's
 * heartbeat in the middle and drives the turnaround. The B section is the
 * champions' hymn, which breaks through into C major before the titan answers.
 *
 *   bars  1-4   the anvil    Cm Cm Db/C Cm                  hammer blows and lava; a horn far off; the drive wakes
 *   bars  5-12  A            Cm Cm Ab Bb / Cm Eb Ab-Bb Cm   the theme on brass over the hammer riff
 *   bars 13-20  A'           the same chords                the lead takes it, brass in thirds below, choir; closes on C
 *   bars 21-28  B            Ab Bb Eb Cm / Ab Bb Ab-Bb C    half time: the hymn on brass and horns, lifting into C major
 *   bars 29-36  the heart    Db/C Cm Db/C Cm / Ab Bb Db Db  the forge's heartbeat and the theme turned Phrygian; the build
 *   bars 37-44  A''          as A                           the theme in full: lead and brass in octaves, war drums
 *   bars 45-52  B'           as B                           the hymn at full force
 *   bars 53-56  turnaround   Db/C Cm Db Db                  blows in half-note triplets, then a run up into the top
 *
 * Loudness target -16.5 LUFS, as the stage boss theme. 56 bars, 105.0 s.
 */
import { BRASS, CHOIR, CRASH, HORN, SNARE, SNARE_BODY, SWELL, TAIKO, TAIKO_SKIN, TIMPANI, TOM } from '../patches.ts';
import { Song, midi, noteName } from '../song.ts';
import type { Patch } from '../synth.ts';

/** The anvil: a struck steel block. Phase modulation at an inharmonic ratio gives the clang, which rings out into a plain tone. */
const ANVIL: Patch = { wave: 'sine', fm: { ratio: 2.76, index: 1.8, decay: 0.12 }, env: [0.001, 0.5, 0, 0.4] };
/** The hammer's face meeting the steel: a bright, short burst of noise. */
const CLANK: Patch = { wave: 'noise', noiseRate: 12000, env: [0.001, 0.04, 0, 0.03], highpass: 1800, lowpass: { hz: 6000, q: 0.9 } };
/** Low brass blast: the filter flares open on the attack and sinks back, so a held chord roars and then smoulders. */
const BLAST: Patch = {
  wave: 'saw',
  unison: { voices: 3, cents: 9, width: 0.5 },
  env: [0.03, 0.7, 0.7, 0.5],
  lowpass: { hz: 420, q: 1.3, envHz: 1500, envTime: 0.6, keyTrack: 0.25 },
  highpass: 60,
};
/** Low brass in short, hard eighths: the drive under the theme. */
const DRIVE: Patch = {
  wave: 'saw',
  unison: { voices: 2, cents: 7, width: 0.35 },
  env: [0.006, 0.16, 0.45, 0.07],
  lowpass: { hz: 650, q: 1.1, envHz: 1600, envTime: 0.08, keyTrack: 0.3 },
  highpass: 80,
};
/** Magma bass: a dark saw with a sine under it and a filter that growls on each note. */
const MAGMA: Patch = {
  wave: 'saw',
  env: [0.004, 0.2, 0.65, 0.08],
  sub: 0.55,
  lowpass: { hz: 300, q: 1.2, envHz: 1100, envTime: 0.07, keyTrack: 0.3 },
  highpass: 30,
};
/** The champions' lead: a small section of bright saws that sings over the brass. */
const HERO: Patch = {
  wave: 'saw',
  unison: { voices: 3, cents: 7, width: 0.5 },
  env: [0.02, 0.2, 0.8, 0.2],
  vibrato: { rate: 5.6, cents: 12, delay: 0.25 },
  lowpass: { hz: 2000, q: 0.9, envHz: 1500, envTime: 0.15, keyTrack: 0.35 },
  highpass: 220,
};
/** Lava moving under the floor: very low filtered noise. */
const LAVA: Patch = { wave: 'noise', env: [1.2, 1, 0.8, 2], lowpass: { hz: 150, q: 1.3 }, highpass: 28 };

interface Harmony {
  /** Bass note. */
  root: string;
  /** Root and fifth for the low brass. */
  power: string;
  /** Close chord for the choir. */
  pad: string;
  /** War drum tuning: the root, between G1 and F#2. */
  drum: string;
}
const h = (root: string, power: string, pad: string, drum = root): Harmony => ({ root, power, pad, drum });

const Cm = h('C2', '[C3 G3]', '[G3 C4 Eb4]');
const Ab = h('Ab1', '[Ab2 Eb3]', '[Ab3 C4 Eb4]');
const Bb = h('Bb1', '[Bb2 F3]', '[Bb3 D4 F4]');
const Eb = h('Eb2', '[Eb3 Bb3]', '[G3 Bb3 Eb4]');
const Db = h('Db2', '[Db3 Ab3]', '[Ab3 Db4 F4]');
/** The titan's chord: Db over the C that it will not let go of. */
const DbC = h('C2', '[Ab3 Db4]', '[Ab3 Db4 F4]');
const C = h('C2', '[C3 G3]', '[G3 C4 E4]');
/** C minor with a bare fifth in the choir, where the theme leans on D: the bar where it is beaten back. */
const C5 = h('C2', '[C3 G3]', '[G3 C4 G4]');
/** C minor without its fifth in the choir, under the hymn's Ab sinking to G. */
const CmH = h('C2', '[C3 G3]', '[C4 Eb4 C5]');

const up = (n: string) => noteName(midi(n) + 12);

export function raidForge(): Song {
  const s = new Song({
    id: 'raid_forge',
    name: 'The Worldbreaker',
    bpm: 128,
    beatsPerBar: 4,
    bars: 56,
    key: 'C minor (Aeolian, with the Phrygian Db and a C major to break through)',
    scale: ['C', 'D', 'Eb', 'E', 'F', 'G', 'Ab', 'Bb', 'Db'],
    lufs: -16.5,
    fx: { delayBeats: 0.75, delayFeedback: 0.22, delayLevel: 0.55, reverbSize: 0.8, reverbDamp: 0.55, reverbLevel: 1, lowpassHz: 10000 },
  });

  const theme = [Cm, C5, Ab, Bb, Cm, Eb, [Ab, Bb], Cm];
  const hymn = [Ab, Bb, Eb, CmH, Ab, Bb, [Ab, Bb], C];
  // One or two chords per bar.
  const prog: Harmony[][] = [
    ...[Cm, Cm, DbC, Cm],
    ...theme,
    ...theme,
    ...hymn,
    ...[DbC, Cm, DbC, Cm, Ab, Bb, Db, Db],
    ...theme,
    ...hymn,
    ...[DbC, Cm, Db, Db],
  ].map((c) => (Array.isArray(c) ? c : [c]));
  const section = (bar: number) =>
    bar <= 4 ? 'intro' : bar <= 12 ? 'a1' : bar <= 20 ? 'a2' : bar <= 28 ? 'b' : bar <= 36 ? 'heart' : bar <= 44 ? 'a3' : bar <= 52 ? 'b2' : 'turn';

  const lead = s.track('lead', HERO, { gain: 0.28, pan: 0.05, delay: 0.16, reverb: 0.3 });
  const brass = s.track('brass', BRASS, { gain: 0.27, pan: -0.08, delay: 0.1, reverb: 0.35 });
  const horn = s.track('horns', HORN, { gain: 0.17, pan: -0.25, delay: 0.08, reverb: 0.4 });
  const choir = s.track('choir', CHOIR, { gain: 0.05, reverb: 0.6 }, { gate: 1 });
  const blast = s.track('low brass', BLAST, { gain: 0.14, reverb: 0.3 }, { gate: 1 });
  const drive = s.track('drive', DRIVE, { gain: 0.17, pan: 0.1, reverb: 0.2 });
  const bass = s.track('bass', MAGMA, { gain: 0.2, reverb: 0.04 });
  const anvil = s.track('anvil', ANVIL, { gain: 0.15, pan: 0.3, delay: 0.1, reverb: 0.4 }, { drum: 'C6' });
  const clank = s.track('clank', CLANK, { gain: 0.16, pan: 0.3, reverb: 0.3 }, { drum: 'C5' });
  const taiko = s.track('war drum', TAIKO, { gain: 0.28, reverb: 0.3 }, { drum: 'C2' });
  const skin = s.track('drum skin', TAIKO_SKIN, { gain: 0.18, pan: -0.05, reverb: 0.25 }, { drum: 'C5' });
  const snare = s.track('snare', SNARE, { gain: 0.28, pan: 0.06, reverb: 0.32 }, { drum: 'C5' });
  const snareBody = s.track('snare body', SNARE_BODY, { gain: 0.2, pan: 0.06 }, { drum: 'G3' });
  const tom = s.track('toms', TOM, { gain: 0.22, pan: -0.2, reverb: 0.3 }, { drum: 'G2' });
  const timp = s.track('timpani', TIMPANI, { gain: 0.3, pan: -0.15, reverb: 0.42 }, { gate: 1 });
  const crash = s.track('crash', CRASH, { gain: 0.24, pan: 0.1, reverb: 0.5 }, { drum: 'C5' });
  const swell = s.track('swell', SWELL, { gain: 0.28, reverb: 0.5 }, { drum: 'C5', gate: 1 });
  const lava = s.track('lava', LAVA, { gain: 0.7, reverb: 0.3 }, { drum: 'C3', gate: 1 });

  /** A blow of the hammer: war drum (tuned to the chord), anvil and the stick on the skin. */
  const blow = (bar: number, pattern: string, halves: Harmony[], vel = 1) => {
    const [a, b] = [pattern.slice(0, 8), pattern.slice(8)];
    taiko.grid(bar, a + '.'.repeat(b.length), { vel, note: halves[0].drum });
    taiko.grid(bar, '.'.repeat(a.length) + b, { vel, note: halves[1].drum });
    skin.grid(bar, pattern, { vel: vel * 0.9 });
  };
  const strike = (bar: number, pattern: string, vel = 1) => {
    anvil.grid(bar, pattern, { vel });
    clank.grid(bar, pattern, { vel });
  };
  const hit = (bar: number, pattern: string, vel = 1) => {
    snare.grid(bar, pattern, { vel });
    snareBody.grid(bar, pattern, { vel });
  };

  prog.forEach((chords, i) => {
    const bar = i + 1;
    const sec = section(bar);
    const halves = chords.length === 2 ? chords : [chords[0], chords[0]];
    const next = prog[(i + 1) % prog.length][0];
    const per = (f: (c: Harmony, k: number) => string) => (chords.length === 2 ? halves.map(f).join(' ') : f(chords[0], -1));

    // The hammer riff: a blow on one and three, each wound up by two sixteenths (the last one already the next chord).
    const riff = halves.map((c, k) => `${c.root}:1.5> ${c.root}:.25 ${(k === 0 ? halves[1] : next).root}:.25`).join(' ');
    const eighths = halves.map((c) => `${c.power}:.5> ${c.power}:.5< ${c.power}:.5 ${c.power}:.5<`).join(' ');
    const held = per((c, k) => `${c.power}:${k < 0 ? 4 : 2}`);
    const pad = per((c, k) => `${c.pad}:${k < 0 ? 4 : 2}`);

    if (sec === 'a1' || sec === 'a2' || sec === 'a3') {
      bass.line(bar, riff);
      drive.line(bar, eighths, { vel: sec === 'a1' ? 0.9 : 1 });
      if (sec !== 'a1') choir.line(bar, pad, { vel: sec === 'a2' ? 0.75 : 0.95 });
      if (sec === 'a3') choir.line(bar, pad, { vel: 0.4, transpose: 12 });
      blow(bar, sec === 'a1' ? 'X.....x.X.....x.' : sec === 'a2' ? 'X.....x.X.x...x.' : 'X.x...x.X.x...x.', halves);
      strike(bar, sec === 'a3' ? 'X.......X.....o.' : 'X.......X.......');
      if (bar % 4 !== 0) hit(bar, sec === 'a1' ? '....x.......x...' : '....x.......x..o', sec === 'a1' ? 0.85 : 0.95);
      if (sec === 'a3') tom.grid(bar, '..o...x...o...x.', { vel: 0.6 });
    }
    if (sec === 'b' || sec === 'b2') {
      blast.line(bar, held, { vel: sec === 'b' ? 0.8 : 1 });
      choir.line(bar, pad, { vel: sec === 'b' ? 1 : 1.1 });
      if (sec === 'b2' || bar >= 25) choir.line(bar, pad, { vel: sec === 'b' ? 0.35 : 0.5, transpose: 12 });
      if (sec === 'b') {
        bass.line(bar, per((c, k) => (k < 0 ? `${c.root}:3> ${c.root}:.5 ${up(c.root)}:.5` : `${c.root}:1.5> ${c.root}:.5`)), { vel: 0.95 });
        drive.line(bar, halves.map((c) => `${c.power}:1 ${c.power}:1<`).join(' '), { vel: 0.75 });
        blow(bar, 'X.........x.....', halves, 0.9);
        strike(bar, 'X...............', 0.9);
        if (bar % 4 !== 0) hit(bar, '........X.......', 0.85);
      } else {
        bass.line(bar, riff);
        drive.line(bar, eighths);
        blow(bar, 'X.....x.X.x...x.', halves);
        strike(bar, 'X.......X.......');
        if (bar % 4 !== 0) hit(bar, '....x.......x..o', 0.95);
      }
    }
  });

  // ------------------------------------------------------------ the anvil (intro)
  crash.line(1, 'C5:4', { vel: 0.9 });
  lava.line(1, 'C3:16', { vel: 0.9 });
  bass.line(1, 'C2:2> r:2');
  blast.line(1, '[C3 G3 C4]:3', { vel: 1 });
  brass.line(1, '[G4 C5 Eb5]:1s> r:3', { vel: 0.9 });
  blow(1, 'X...............', [Cm, Cm]);
  strike(1, 'X.......X.......');
  blow(2, 'X.......X.......', [Cm, Cm], 0.8);
  strike(2, 'X.......X.......', 0.85);
  choir.line(2, '[G3 C4 Eb4]:4 | [Ab3 Db4 F4]:4 |', { vel: 0.6 });
  bass.line(3, 'C2:.5 C2:.5 C2:.5 C2:.5 C2:.5 C2:.5 C2:.5 C2:.5', { vel: 0.85 });
  blast.line(3, '[Db3 Ab3]:3', { vel: 0.8 });
  blow(3, 'X.....x.X.....x.', [Cm, Cm], 0.85);
  strike(3, 'X.......X.......', 0.9);
  bass.line(4, 'C2:1.5> C2:.25 C2:.25 C2:1.5> C2:.25 C2:.25', { vel: 0.95 });
  drive.line(4, '[C3 G3]:.5> [C3 G3]:.5< [C3 G3]:.5 [C3 G3]:.5< [C3 G3]:.5> [C3 G3]:.5< [C3 G3]:.5 [C3 G3]:.5<', { vel: 0.8 });
  blow(4, 'X.....x.X.x.x.xx', [Cm, Cm], 0.9);
  strike(4, 'X.......X.......');
  hit(4, '........x.x.xxxx', 0.7);
  swell.line(4, 'r:1 C5:3', { vel: 0.8 });
  // A horn far off: the theme's leap, then the titan's answer in Db.
  horn.line(2, 'G3:1 Eb4:1.5 D4:.5 C4:1 | Ab3:1 F4:1.5 Eb4:.5 Db4:1 | Db4:.5 Eb4:.5 Db4:1 C4:2 |', { vel: 0.7 });

  // ------------------------------------------------------------ A and A'
  const themeHead = `G4:1 Eb5:1.5 D5:.5 C5:1 | D5:.5 Eb5:.5 D5:1 G4:2 | Ab4:1 F5:1.5 Eb5:.5 C5:1 | D5:.5 Eb5:.5 F5:1 D5:2 |
    G4:1 Eb5:1.5 F5:.5 G5:1 | Bb5:1.5 Ab5:.5 G5:1 Eb5:1 |`;
  const themeOpen = `${themeHead} C6:1.5 Bb5:.5 Ab5:.5 G5:.5 F5:1 | G5:3 r:1 |`;
  const themeClosed = `${themeHead} C6:1.5 Bb5:.5 Ab5:.5 G5:.5 F5:.5 D5:.5 | Eb5:1.5 D5:.5 C5:2 |`;
  // The second voice, a third (sometimes a fourth) below.
  const thirds = `Eb4:1 C5:1.5 Bb4:.5 G4:1 | Bb4:.5 C5:.5 Bb4:1 Eb4:2 | Eb4:1 C5:1.5 C5:.5 Ab4:1 | Bb4:.5 C5:.5 D5:1 Bb4:2 |
    Eb4:1 C5:1.5 D5:.5 Eb5:1 | G5:1.5 F5:.5 Eb5:1 Bb4:1 | Ab5:1.5 G5:.5 F5:.5 Eb5:.5 D5:.5 Bb4:.5 | C5:1.5 Bb4:.5 G4:2 |`;
  brass.line(5, themeOpen);
  lead.line(13, themeClosed);
  brass.line(13, thirds, { vel: 0.85 });
  horn.line(13, 'C4:4 | C4:4 | C4:4 | D4:4 | Eb4:4 | Eb4:4 | C4:2 D4:2 | C4:4 |', { vel: 0.5 });
  lead.line(37, themeOpen, { vel: 1.05 });
  brass.line(37, themeOpen, { vel: 1, transpose: -12 });
  horn.line(37, thirds, { vel: 0.7 });

  // ------------------------------------------------------------ B and B': the hymn
  const hymn1 = `C5:1.5 Eb5:.5 Ab5:2 | G5:1 F5:1 D5:2 | Eb5:1.5 G5:.5 Bb5:2 | Ab5:1 G5:1 Eb5:2 |
    C6:2 Bb5:1 Ab5:1 | D6:2 C6:1 Bb5:1 | C6:1 Ab5:1 Bb5:1 D6:1 | E6:4 |`;
  brass.line(21, hymn1);
  horn.line(21, hymn1, { vel: 0.8, transpose: -12 });
  lead.line(45, hymn1, { vel: 1.05 });
  brass.line(45, hymn1, { vel: 1, transpose: -12 });
  horn.line(45, 'Ab4:4 | Bb4:4 | G4:4 | Eb4:4 | Ab4:4 | F4:4 | Ab4:2 F4:2 | G4:4 |', { vel: 0.7 });

  // ------------------------------------------------------------ the heart
  const heartBass = 'C2:.75> C2:.25< r:1 C2:.75> C2:.25< r:1';
  for (const bar of [29, 30, 31, 32]) {
    bass.line(bar, heartBass);
    blow(bar, 'X..x....X..x....', [Cm, Cm], 0.85);
    strike(bar, 'X...............', 0.6);
  }
  // Db over C holds for a bar and a half, then sinks onto C minor with the melody.
  for (const bar of [29, 31]) {
    choir.line(bar, `${DbC.pad}:6 ${Cm.pad}:2`, { vel: 0.7 });
    blast.line(bar, `${DbC.power}:6 ${Cm.power}:2`, { vel: 0.7 });
  }
  lava.line(29, 'C3:16', { vel: 0.8 });
  // The theme's leap turned Phrygian: up to the third of Db, down to Db, and Db sinks to C.
  horn.line(29, 'Ab3:1 F4:1.5 Eb4:.5 Db4:1 | Db4:.5 Eb4:.5 Db4:1 C4:2 |', { vel: 0.9 });
  brass.line(31, 'Ab4:1 F5:1.5 Eb5:.5 Db5:1 | Db5:.5 Eb5:.5 Db5:1 C5:2 |', { vel: 0.85 });
  // The build: the drive and the riff come back, everything climbs to a Db major seventh.
  for (const bar of [33, 34, 35, 36]) {
    const c = prog[bar - 1][0];
    const v = 0.75 + (bar - 33) * 0.08;
    bass.line(bar, `${c.root}:.5> ${c.root}:.5 ${c.root}:.5 ${c.root}:.5 ${c.root}:.5> ${c.root}:.5 ${c.root}:.5 ${c.root}:.5`, { vel: v });
    drive.line(bar, `${c.power}:.5> ${c.power}:.5< ${c.power}:.5 ${c.power}:.5< ${c.power}:.5> ${c.power}:.5< ${c.power}:.5 ${c.power}:.5<`, { vel: v });
    choir.line(bar, `${c.pad}:4`, { vel: 0.8 + (bar - 33) * 0.08 });
    strike(bar, 'X.......X.......', v);
  }
  blow(33, 'X...x...X...x...', [Ab, Ab], 0.8);
  blow(34, 'X...x...X...x...', [Bb, Bb], 0.85);
  blow(35, 'X.x.X.x.X.x.X.x.', [Db, Db], 0.9);
  blow(36, 'X.x.X.x.XxXxXXXX', [Db, Db], 0.95);
  hit(33, '....x.......x...', 0.7);
  hit(34, '....x.......x...', 0.75);
  hit(35, 'x.x.x.x.x.x.x.x.', 0.55);
  hit(36, 'xxxxxxxxxxxxXXXX', 0.65);
  // A roll that grows: the second half harder. (Sixteenths on a ringing kettle pile up, so it starts soft.)
  const roll = 'Db2:.25 Db2:.25 Db2:.25 Db2:.25 Db2:.25 Db2:.25 Db2:.25 Db2:.25';
  timp.line(36, roll, { vel: 0.28 });
  timp.line(36, roll, { vel: 0.42, offset: 2 });
  lead.line(33, 'Ab4:1 F5:1.5 Eb5:.5 C5:1 | D5:.5 Eb5:.5 F5:1 D5:2 | Db5:1 F5:1 Ab5:1 Db6:1 | C6:4 |', { vel: 0.95 });
  brass.line(33, 'Eb4:1 C5:1.5 C5:.5 Ab4:1 | Bb4:.5 C5:.5 D5:1 Bb4:2 | Ab4:1 Db5:1 F5:1 Ab5:1 | Ab5:4 |', { vel: 0.8 });

  // ------------------------------------------------------------ turnaround
  // Blows in half-note triplets against the four, the band in unison.
  for (const [bar, c] of [[53, DbC], [54, Cm]] as const) {
    bass.line(bar, `${c.root}:4/3> ${c.root}:4/3> ${c.root}:4/3>`);
    drive.line(bar, `${c.power}:4/3> ${c.power}:4/3> ${c.power}:4/3>`);
    brass.line(bar, `${c.pad}:4/3s> ${c.pad}:4/3s> ${c.pad}:4/3s>`, { transpose: 12, vel: 0.9 });
    choir.line(bar, `${c.pad}:4`, { vel: 1 });
    taiko.grid(bar, 'X...X...X...', { note: c.drum });
    skin.grid(bar, 'X...X...X...');
    anvil.grid(bar, 'X...X...X...');
    clank.grid(bar, 'X...X...X...');
  }
  crash.line(53, 'C5:4');
  blast.line(55, '[Db3 Ab3]:4', { vel: 1 });
  choir.line(55, '[Ab3 Db4 F4]:8', { vel: 1 });
  choir.line(55, '[Ab3 Db4 F4]:8', { vel: 0.45, transpose: 12 });
  bass.line(55, 'Db2:1.5> Db2:.25 Db2:.25 Db2:1.5> Db2:.25 Db2:.25 | Db2:2> F2:.5 G2:.5 Ab2:.5 Bb2:.5 |');
  lead.line(55, 'Ab4:1 F5:1.5 Eb5:.5 Db5:1 | Db5:3 r:1 |', { vel: 0.95 });
  brass.line(55, 'Ab3:1 F4:1.5 Eb4:.5 Db4:1 | Db4:2 F4:.5 G4:.5 Ab4:.5 Bb4:.5 |');
  blow(55, 'X.....x.X.....x.', [Db, Db]);
  blow(56, 'X...............', [Db, Db]);
  strike(55, 'X.......X.......');
  strike(56, 'X...............');
  tom.grid(56, '........xxxxXXXX', { note: 'C3', vel: 0.85 });
  hit(56, '....x.x.xxxxXXXX', 0.8);
  swell.line(56, 'r:1 C5:3', { vel: 0.9 });

  // ------------------------------------------------------------ fills, cymbals, timpani
  hit(8, '....x.......x.xx', 0.85);
  hit(12, '....x.....x.xxxx', 0.9);
  tom.grid(12, '............x.x.', { note: 'C3', vel: 0.8 });
  hit(16, '....x.......x.xx', 0.9);
  hit(20, '....x.....x.xxxx', 0.95);
  tom.grid(20, '........x.x.x.x.', { note: 'C3', vel: 0.85 });
  timp.line(20, 'C2:.5 C2:.5 C2:.25 C2:.25 C2:.25 C2:.25 G2:.25 G2:.25 G2:.25 G2:.25 G2:.25 G2:.25 G2:.25 G2:.25', { vel: 0.5 });
  hit(24, '........x...x.xx', 0.75);
  hit(28, '........x.x.xxxx', 0.8);
  tom.grid(28, 'x...x...x.x.x.x.', { vel: 0.7 });
  hit(40, '....x.......x.xx', 0.95);
  hit(44, '....x.....x.xxxx', 1);
  tom.grid(44, '........x.x.xxxx', { note: 'C3', vel: 0.9 });
  hit(48, '....x.......x.xx', 0.95);
  hit(52, '....x.....xxxxxx', 1);
  tom.grid(52, '........x.x.xxxx', { note: 'C3', vel: 0.9 });
  for (const [bar, vel] of [[5, 1], [13, 1.05], [21, 0.85], [25, 0.8], [28, 0.9], [29, 0.7], [37, 1.15], [41, 0.9], [45, 1.1], [49, 0.95], [52, 1]] as const) crash.line(bar, 'C5:4', { vel });
  for (const bar of [12, 20, 36, 44]) swell.line(bar, 'r:1 C5:3', { vel: bar === 36 ? 1 : 0.85 });
  for (const [bar, note] of [[5, 'C2'], [13, 'C2'], [21, 'Ab2'], [25, 'Ab2'], [28, 'C2'], [37, 'C2'], [41, 'C2'], [45, 'Ab2'], [49, 'Ab2']] as const) {
    timp.line(bar, `${note}:4`, { vel: 0.9 });
  }

  return s;
}
