/**
 * "Waltz of the Restless Dead" - Gravemoor battle theme. C minor in 3/4, 108 BPM.
 *
 * A gothic waltz: the dead dancing on the moor by moonlight. A harpsichord
 * leads over a plucked bass and its own "pah-pah" chords, an organ and a
 * choir hold the harmony, a low bell tolls the phrases in and dry bones click
 * the eighth notes so the dance keeps driving.
 *
 * The motif is a quick mordent, a leap up and a fall (C B C | G Eb), climbed
 * in sequence on C, D and B (or Eb). The B section turns to E flat major: a
 * ghostly fiddle sings a falling sequence of suspensions over the harpsichord's
 * broken chords. The harmonic minor (B natural) colours every cadence and the
 * Neapolitan (D flat) the big ones.
 *
 *   bars  1-4   intro       Cm Ab Fm G                bell, organ, the waltz starts
 *   bars  5-20  A           Cm Ddim G Cm Ab Fm G7 G / Cm Ddim Eb Ab Fm Db G Cm
 *                                                     the harpsichord's motif, twice; the second time it climbs
 *   bars 21-36  B           Eb Bb/D Fm Cm/Eb Cm Bb Ab Bb / Eb Bb/D Cm Ab Fm Ddim G G
 *                                                     the fiddle and the choir, broken chords, a lighter step
 *   bars 37-44  A'          as bars 13-20             everything: the fiddle climbs underneath, organ pedal
 *   bars 45-48  turnaround  Ab Ddim G G               three-in-two hits, a timpani roll, a run down to the top
 */
import { pick, seq } from '../arrange.ts';
import { CHOIR, CRASH, KICK, SNARE, SNARE_BODY, SWELL, TIMPANI } from '../patches.ts';
import { Song } from '../song.ts';
import type { Patch } from '../synth.ts';

/** Harpsichord: a thin pulse plucked bright, closing fast, two strings a few cents apart. */
const HARPSICHORD: Patch = {
  wave: 'pulse',
  duty: 0.2,
  unison: { voices: 2, cents: 5, width: 0.4 },
  env: [0.001, 0.7, 0, 0.18],
  lowpass: { hz: 1500, q: 0.8, envHz: 2600, envTime: 0.06, keyTrack: 0.5 },
  highpass: 160,
};

/** Church organ: square pipes through a soft filter, two ranks slightly apart, speaking quickly and holding. */
const ORGAN: Patch = {
  wave: 'pulse',
  duty: 0.5,
  unison: { voices: 2, cents: 3, width: 0.5 },
  env: [0.05, 0.1, 0.95, 0.25],
  lowpass: { hz: 1100, q: 0.6, keyTrack: 0.3 },
  highpass: 70,
};

/** A ghostly fiddle: one saw with a slow bow, a singing vibrato and a nasal body. */
const FIDDLE: Patch = {
  wave: 'saw',
  env: [0.09, 0.25, 0.8, 0.3],
  vibrato: { rate: 5.6, cents: 16, delay: 0.18 },
  lowpass: { hz: 1700, q: 1.3, keyTrack: 0.4 },
  highpass: 260,
};

/** Plucked upright bass for the waltz's "oom". */
const PIZZ: Patch = {
  wave: 'saw',
  env: [0.003, 0.7, 0, 0.18],
  lowpass: { hz: 380, q: 0.9, envHz: 900, envTime: 0.07, keyTrack: 0.5 },
  sub: 0.6,
  highpass: 35,
};

/** Funeral bell: a long, low FM strike. */
const TOLL: Patch = {
  wave: 'sine',
  fm: { ratio: 3.5, index: 1.5, decay: 0.9 },
  env: [0.002, 3.2, 0, 2.4],
};

/** Rattling bones: a dry, short click. */
const BONES: Patch = { wave: 'noise', noiseRate: 7000, env: [0.001, 0.03, 0, 0.02], highpass: 900, lowpass: { hz: 3200, q: 1.5 } };

interface Harmony {
  root: string;
  fifth: string;
  /** Three-note chord for the organ, the choir and the harpsichord's "pah". */
  pad: string;
  /** Four tones, low to high, for the broken chords. */
  arp: string[];
}
const h = (root: string, fifth: string, pad: string, arp: string): Harmony => ({ root, fifth, pad, arp: arp.split(' ') });

export function graveyard(): Song {
  const s = new Song({
    id: 'graveyard',
    name: 'Waltz of the Restless Dead',
    bpm: 108,
    beatsPerBar: 3,
    bars: 48,
    key: 'C minor in 3/4 (harmonic at cadences, with the Neapolitan Db)',
    scale: ['C', 'D', 'Eb', 'F', 'G', 'Ab', 'Bb', 'B', 'Db'],
    lufs: -17,
    fx: { delayBeats: 1, delayFeedback: 0.3, delayLevel: 0.55, reverbSize: 0.86, reverbDamp: 0.45, reverbLevel: 1.25, lowpassHz: 10000 },
  });

  const Cm = h('C2', 'G2', '[G3 C4 Eb4]', 'C4 Eb4 G4 C5');
  const Ddim = h('D2', 'Ab2', '[Ab3 D4 F4]', 'D4 F4 Ab4 D5');
  const G = h('G1', 'D2', '[G3 B3 D4]', 'B3 D4 G4 B4');
  const G7 = h('G1', 'D2', '[F3 B3 D4]', 'B3 D4 F4 G4');
  const Ab = h('Ab1', 'Eb2', '[Ab3 C4 Eb4]', 'C4 Eb4 Ab4 C5');
  const Fm = h('F2', 'C3', '[Ab3 C4 F4]', 'C4 F4 Ab4 C5');
  const Eb = h('Eb2', 'Bb2', '[G3 Bb3 Eb4]', 'Eb4 G4 Bb4 Eb5');
  const Db = h('Db2', 'Ab2', '[Ab3 Db4 F4]', 'Db4 F4 Ab4 Db5');
  const Bb = h('Bb1', 'F2', '[F3 Bb3 D4]', 'D4 F4 Bb4 D5');
  const BbD = h('D2', 'F2', '[F3 Bb3 D4]', 'D4 F4 Bb4 D5');
  const CmEb = h('Eb2', 'G2', '[G3 C4 Eb4]', 'Eb4 G4 C5 Eb5');
  const rise = [Cm, Ddim, Eb, Ab, Fm, Db, G, Cm];
  // One chord per bar.
  const prog: Harmony[] = [
    ...[Cm, Ab, Fm, G],
    ...[Cm, Ddim, G, Cm, Ab, Fm, G7, G],
    ...rise,
    ...[Eb, BbD, Fm, CmEb, Cm, Bb, Ab, Bb],
    ...[Eb, BbD, Cm, Ab, Fm, Ddim, G, G],
    ...rise,
    ...[Ab, Ddim, G, G],
  ];
  const section = (bar: number) => (bar <= 4 ? 'intro' : bar <= 20 ? 'a' : bar <= 36 ? 'b' : bar <= 44 ? 'a2' : 'turn');

  const harpsi = s.track('harpsichord', HARPSICHORD, { gain: 0.26, pan: 0.1, delay: 0.12, reverb: 0.35 });
  const harpsiLow = s.track('harpsichord low', HARPSICHORD, { gain: 0.1, pan: -0.1, reverb: 0.3 });
  const comp = s.track('harpsichord chords', HARPSICHORD, { gain: 0.09, pan: -0.25, delay: 0.1, reverb: 0.3 });
  const fiddle = s.track('fiddle', FIDDLE, { gain: 0.22, pan: -0.05, delay: 0.18, reverb: 0.4 });
  const organ = s.track('organ', ORGAN, { gain: 0.04, pan: 0.05, reverb: 0.45 }, { gate: 1 });
  const pedal = s.track('organ pedal', ORGAN, { gain: 0.11, reverb: 0.2 }, { gate: 1 });
  const choir = s.track('choir', CHOIR, { gain: 0.05, reverb: 0.6 }, { gate: 1 });
  const bass = s.track('bass', PIZZ, { gain: 0.37, reverb: 0.05 });
  const toll = s.track('bell', TOLL, { gain: 0.21, pan: -0.2, delay: 0.2, reverb: 0.7 }, { gate: 1 });
  const kick = s.track('kick', KICK, { gain: 0.27 }, { drum: 'A1' });
  const snare = s.track('snare', SNARE, { gain: 0.3, pan: 0.08, reverb: 0.3 }, { drum: 'C5' });
  const snareBody = s.track('snare body', SNARE_BODY, { gain: 0.2, pan: 0.08 }, { drum: 'A3' });
  const bones = s.track('bones', BONES, { gain: 0.28, pan: 0.3, reverb: 0.2 }, { drum: 'C5' });
  const timp = s.track('timpani', TIMPANI, { gain: 0.24, pan: -0.15, reverb: 0.45 }, { gate: 1 });
  const crash = s.track('crash', CRASH, { gain: 0.2, pan: -0.1, reverb: 0.5 }, { drum: 'C5' });
  const swell = s.track('swell', SWELL, { gain: 0.26, reverb: 0.5 }, { drum: 'C5', gate: 1 });

  const hit = (bar: number, pattern: string, vel = 1) => {
    snare.grid(bar, pattern, { vel });
    snareBody.grid(bar, pattern, { vel });
  };

  prog.forEach((c, i) => {
    const bar = i + 1;
    const sec = section(bar);
    if (sec === 'turn') return;

    // The waltz: the bass on one, the harpsichord's chords on two and three; broken chords in B.
    bass.line(bar, sec === 'a2' ? `${c.root}:2 ${c.fifth}:1<` : `${c.root}:1 r:2`, { vel: sec === 'b' ? 0.85 : 1 });
    if (sec === 'b') comp.line(bar, seq(pick(c.arp, [0, 1, 2, 3, 2, 1]), 0.5), { vel: 0.85 });
    else comp.line(bar, `r:1 ${c.pad}:1s ${c.pad}:1s`, { vel: sec === 'intro' ? 0.8 : 1 });

    // Organ (with a low pedal under the dance), the choir in B, both at the end.
    if (sec === 'intro' || sec === 'a') organ.line(bar, `${c.pad}:3`, { vel: sec === 'intro' ? 0.7 + bar * 0.08 : 0.8 });
    if (sec === 'a2') organ.line(bar, `${c.pad}:3`, { vel: 1 });
    if (sec === 'a' || sec === 'a2') pedal.line(bar, `${c.root}:3`, { vel: sec === 'a' ? 0.7 : 0.95 });
    if (sec === 'b' && bar % 2 === 1) choir.line(bar, `${c.pad}:3`, { vel: 0.9 });
    if (sec === 'b' && bar % 2 === 0) choir.line(bar, `${c.pad}:3`, { vel: 0.8 });
    if (sec === 'a2') choir.line(bar, `${c.pad}:3`, { vel: 0.75 });
    if (sec === 'intro' && bar >= 3) choir.line(bar, `${c.pad}:3`, { vel: 0.5 + (bar - 3) * 0.25 });

    // Drums: kick on one, a light snare on two and three, bones on every eighth.
    if (sec === 'intro' && bar >= 3) {
      kick.grid(bar, 'x.....', { vel: 0.7 });
      bones.grid(bar, '.x.x.x', { vel: 0.5 });
    }
    if (sec === 'a') {
      kick.grid(bar, 'x.....');
      if (bar !== 12 && bar !== 20) hit(bar, '..x.x.', 0.55);
      bones.grid(bar, 'oxoxox', { vel: 0.8 });
    }
    if (sec === 'b') {
      kick.grid(bar, 'x.....', { vel: 0.8 });
      if (bar !== 28 && bar !== 36) hit(bar, '....x.', 0.5);
      bones.grid(bar, 'oxoxox', { vel: 0.65 });
    }
    if (sec === 'a2') {
      kick.grid(bar, 'x...o.');
      if (bar !== 44) hit(bar, '..X.x.', 0.6);
      bones.grid(bar, 'XxxXxx', { vel: 0.8 });
    }
  });

  // Turnaround: Ab and Ddim in three-in-two, then G with a flat ninth (a diminished chord over the G pedal), a timpani roll and a run down to the top.
  organ.line(45, '[Ab3 C4 Eb4]:3 | [Ab3 D4 F4]:3 | [Ab3 B3 D4 F4]:6 |', { vel: 1 });
  pedal.line(45, 'Ab1:3 | D2:3 | G1:6 |', { vel: 0.95 });
  choir.line(45, '[Ab3 C4 Eb4]:3 | [Ab3 D4 F4]:3 | [Ab3 B3 D4 F4]:6 |', { vel: 0.85 });
  choir.line(47, '[B4 D5 F5]:6', { vel: 0.35 });
  bass.line(45, 'Ab1:2 Ab1:1 | ~:1 D2:2 | G1:3 |');
  bass.line(48, 'G1:1 G1:1 G1:1', { vel: 0.7 });
  comp.line(45, '[Ab3 C4 Eb4]:2s> [Ab3 C4 Eb4]:1s | ~:1 [Ab3 D4 F4]:2s> | r:1 [Ab3 B3 D4]:1s [Ab3 B3 D4]:1s | r:1 [Ab3 B3 F4]:1s [Ab3 B3 F4]:1s |');
  kick.grid(45, 'X...X.');
  kick.grid(46, '..X...');
  hit(45, 'X...X.', 0.9);
  hit(46, '..X...', 0.9);
  kick.grid(47, 'x.....');
  kick.grid(48, 'x.x.x.');
  hit(47, '....x.', 0.6);
  hit(48, 'x.xxxxxxxxxx', 0.6);
  timp.grid(47, 'x...........', { note: 'G2', vel: 0.9 });
  timp.grid(48, 'oooooxxxxxXX', { note: 'G2', vel: 0.8 });
  bones.grid(47, 'xxxxxx', { vel: 0.7 });

  // Fills, cymbals and the timpani at the phrase starts.
  hit(4, '......x.xxxx', 0.6);
  timp.grid(4, 'oooxxxxxxXXX', { note: 'G2', vel: 0.75 });
  hit(12, '....x.x.x.xx', 0.6);
  hit(20, '....x...xxxx', 0.65);
  timp.grid(20, '........x.xx', { note: 'G2', vel: 0.8 });
  hit(28, '........x.x.', 0.45);
  hit(36, '....x.x.xxxx', 0.7);
  timp.grid(36, 'oooooxxxxxxX', { note: 'G2', vel: 0.8 });
  hit(44, '....x.x.xxxx', 0.7);
  for (const bar of [5, 13, 37, 41]) timp.line(bar, 'C2:3', { vel: 0.8 });
  for (const bar of [21, 29]) timp.line(bar, 'Eb2:3', { vel: 0.7 });
  for (const [bar, vel] of [[5, 0.8], [13, 0.9], [21, 0.6], [37, 1.1], [45, 0.9]] as const) crash.line(bar, 'C5:3', { vel });
  swell.line(4, 'r:.5 C5:2.5', { vel: 0.7 });
  swell.line(36, 'r:.5 C5:2.5', { vel: 0.8 });
  swell.line(48, 'r:.5 C5:2.5', { vel: 0.8 });

  // The bell tolls the phrases in.
  for (const [bar, note, vel] of [[1, 'C3', 1], [5, 'C3', 0.8], [13, 'C3', 0.7], [21, 'Eb3', 0.7], [29, 'Eb3', 0.6], [37, 'C3', 0.75], [45, 'Ab2', 0.8], [47, 'G2', 0.9]] as const) {
    toll.line(bar, `${note}:3`, { vel });
  }

  // A: the mordent motif on C and D and B, a lyrical answer to the dominant; then the motif climbs to E flat and the Neapolitan cadence.
  const motif = `C5:.25 B4:.25 C5:.5 G5:1 Eb5:1 | D5:.25 C5:.25 D5:.5 Ab5:1 F5:1 | B4:.25 C5:.25 B4:.5 G5:1 D5:1 | Eb5:1 C5:1 G4:1 |
    Ab4:1 C5:1 Eb5:1 | Ab5:2 G5:1 | F5:1 D5:1 B4:1 | D5:2 r:1 |`;
  const climb = `C5:.25 B4:.25 C5:.5 G5:1 Eb5:1 | D5:.25 C5:.25 D5:.5 Ab5:1 F5:1 | Eb5:.25 D5:.25 Eb5:.5 Bb5:1 G5:1 | C6:1 Bb5:1 Ab5:1 |
    G5:1 F5:1 Ab5:1 | F5:1 Db5:1 F5:1 | Eb5:1 D5:1 B4:1 | C5:3 |`;
  harpsi.line(5, motif);
  harpsi.line(13, climb, { vel: 1.05 });
  harpsiLow.line(13, climb, { transpose: -12 });

  // B: the fiddle's falling suspensions, tied over the bar line; the second time it breaks upward.
  fiddle.line(
    21,
    `G5:2 Bb5:1 | ~:1 Ab5:1 F5:1 | F5:2 Ab5:1 | ~:1 G5:1 Eb5:1 | Eb5:2 G5:1 | ~:1 F5:1 D5:1 | C5:1 Eb5:1 Ab5:1 | G5:2 F5:1 |
     G5:2 Bb5:1 | ~:1 Ab5:1 F5:1 | G5:2 C6:1 | ~:1 Bb5:1 Ab5:1 | Ab5:2 F5:1 | D5:1 F5:1 Ab5:1 | G5:2 F5:1 | D5:2 B4:1 |`,
  );
  choir.line(29, 'G4:3 | F4:3 | G4:3 | Ab4:3 | Ab4:3 | F4:3 | G4:3 | G4:3 |', { vel: 0.7 });

  // A': the climb again, with the octave below, while the fiddle creeps up underneath (D flat, B, C: the Neapolitan's way home).
  harpsi.line(37, climb, { vel: 1.1 });
  harpsiLow.line(37, climb, { transpose: -12 });
  fiddle.line(37, 'G4:3 | Ab4:3 | Bb4:3 | C5:3 | C5:3 | Db5:3 | B4:3 | C5:3 |', { vel: 0.85 });

  // The turnaround's three-in-two in the harpsichord, then the run back to the top.
  harpsi.line(45, 'Eb5:2 C5:1 | ~:1 F5:2 | D5:1 F5:1 Ab5:1 | G5:.5 F5:.5 Eb5:.5 D5:.5 C5:.5 B4:.5 |', { vel: 1.05 });
  harpsiLow.line(45, 'Eb4:2 C4:1 | ~:1 F4:2 | D4:1 F4:1 Ab4:1 | G4:.5 F4:.5 Eb4:.5 D4:.5 C4:.5 B3:.5 |');

  return s;
}
