/**
 * "Crown of the Sky" - Skyreach Citadel battle theme. D major with the Lydian G#, 128 BPM.
 *
 * The last and grandest of the stage themes: marble ruins above the clouds at
 * golden hour. Brass states the theme over driving low strings and timpani,
 * then a soaring string lead takes it up with the brass below; choir swells
 * mark the sections and a harp catches the light.
 *
 * The motif zig-zags upward (A E D A F#: up a fifth, down a step, up a fifth,
 * down a third) and lands on G#, the raised fourth, over an E major chord on a
 * D bass: the Lydian lift that recurs at every cadence of the theme. The B
 * section floats over the Lydian chord of G (A over G) and climbs to the
 * dominant; the turnaround climbs the bass G A B C into the top.
 *
 *   bars  1-4   intro       D E/D D E/D               strings, harp, choir; the motif far off on a horn
 *   bars  5-12  A           D E/D Em A D E/D G A      the theme on brass
 *   bars 13-20  A2          D E/D Bm G Em F#m A D     the soaring lead takes it higher, brass an octave down
 *   bars 21-28  B           G A/G F#m Bm G A/G E/G# A half time: the lead floats, harp and glints, choir
 *   bars 29-32  build       Bm G Em A                 brass climbs, snare and timpani roll
 *   bars 33-40  A'          as A2                     everything: lead, brass in thirds, sixteenth strings
 *   bars 41-44  turnaround  G A Bm C                  triplet fanfares on a rising bass, back to D
 */
import { pick, seq } from '../arrange.ts';
import { BASS, BRASS, CHOIR, CRASH, GLINT, HARP, HORN, SNARE, SNARE_BODY, STRINGS, SWELL, TAIKO, TAIKO_SKIN, TIMPANI } from '../patches.ts';
import { Song, midi, noteName } from '../song.ts';
import type { Patch } from '../synth.ts';

/** The soaring lead: a small string section in unison, bowed and singing. */
const SOAR: Patch = {
  wave: 'saw',
  unison: { voices: 3, cents: 8, width: 0.55 },
  env: [0.06, 0.3, 0.82, 0.32],
  vibrato: { rate: 5.4, cents: 12, delay: 0.3 },
  lowpass: { hz: 1700, q: 0.75, envHz: 700, envTime: 0.25, keyTrack: 0.4 },
  highpass: 200,
};

interface Harmony {
  bass: string;
  /** Root, fifth (or the chord tone above a slash bass) and octave for the string ostinato. */
  ost: string[];
  pad: string;
  /** Five chord tones, low to high, for the harp. */
  tones: string[];
}
const h = (bass: string, ost: string, pad: string, tones: string): Harmony => ({ bass, ost: ost.split(' '), pad, tones: tones.split(' ') });

export function citadel(): Song {
  const s = new Song({
    id: 'citadel',
    name: 'Crown of the Sky',
    bpm: 128,
    beatsPerBar: 4,
    bars: 44,
    key: 'D major with the Lydian G# (and a borrowed C to turn)',
    scale: ['D', 'E', 'F#', 'G', 'G#', 'A', 'B', 'C#', 'C'],
    lufs: -17,
    fx: { delayBeats: 0.75, delayFeedback: 0.25, delayLevel: 0.6, reverbSize: 0.8, reverbDamp: 0.4, reverbLevel: 1.15, lowpassHz: 10500 },
  });

  const D = h('D2', 'D3 A3 D4', '[F#3 A3 D4]', 'D4 F#4 A4 D5 F#5');
  const ED = h('D2', 'D3 B3 D4', '[G#3 B3 E4]', 'E4 G#4 B4 E5 G#5');
  const Em = h('E2', 'E3 B3 E4', '[G3 B3 E4]', 'E4 G4 B4 E5 G5');
  const A = h('A1', 'A2 E3 A3', '[A3 C#4 E4]', 'C#4 E4 A4 C#5 E5');
  const Bm = h('B1', 'B2 F#3 B3', '[F#3 B3 D4]', 'D4 F#4 B4 D5 F#5');
  const G = h('G1', 'G2 D3 G3', '[G3 B3 D4]', 'D4 G4 B4 D5 G5');
  const Fsm = h('F#2', 'F#2 C#3 F#3', '[F#3 A3 C#4]', 'C#4 F#4 A4 C#5 F#5');
  const AG = h('G1', 'G2 E3 G3', '[A3 C#4 E4]', 'E4 A4 C#5 E5 A5');
  const EGs = h('G#1', 'G#2 E3 G#3', '[G#3 B3 E4]', 'E4 G#4 B4 E5 G#5');
  const C = h('C2', 'C3 G3 C4', '[G3 C4 E4]', 'E4 G4 C5 E5 G5');
  const theme2 = [D, ED, Bm, G, Em, Fsm, A, D];
  // One chord per bar.
  const prog: Harmony[] = [
    ...[D, ED, D, ED],
    ...[D, ED, Em, A, D, ED, G, A],
    ...theme2,
    ...[G, AG, Fsm, Bm, G, AG, EGs, A],
    ...[Bm, G, Em, A],
    ...theme2,
    ...[G, A, Bm, C],
  ];
  const section = (bar: number) => (bar <= 4 ? 'intro' : bar <= 12 ? 'a' : bar <= 20 ? 'a2' : bar <= 28 ? 'b' : bar <= 32 ? 'build' : bar <= 40 ? 'a3' : 'turn');

  const lead = s.track('lead', SOAR, { gain: 0.24, pan: 0.04, delay: 0.2, reverb: 0.35 });
  const brass = s.track('brass', BRASS, { gain: 0.23, pan: -0.06, delay: 0.1, reverb: 0.35 });
  const horn = s.track('horns', HORN, { gain: 0.14, pan: -0.25, delay: 0.08, reverb: 0.4 });
  const strings = s.track('strings', STRINGS, { gain: 0.2, pan: 0.12, reverb: 0.22 });
  const choir = s.track('choir', CHOIR, { gain: 0.05, reverb: 0.6 }, { gate: 1 });
  const harp = s.track('harp', HARP, { gain: 0.15, pan: -0.35, delay: 0.25, reverb: 0.45 }, { gate: 1 });
  const glint = s.track('glint', GLINT, { gain: 0.11, pan: 0.4, delay: 0.4, reverb: 0.6 });
  const bass = s.track('bass', BASS, { gain: 0.15, reverb: 0.05 });
  const timp = s.track('timpani', TIMPANI, { gain: 0.32, pan: -0.15, reverb: 0.42 }, { gate: 1 });
  const taiko = s.track('gran cassa', TAIKO, { gain: 0.2, reverb: 0.3 }, { drum: 'D2' });
  const skin = s.track('drum skin', TAIKO_SKIN, { gain: 0.12, reverb: 0.25 }, { drum: 'C5' });
  const snare = s.track('snare', SNARE, { gain: 0.26, pan: 0.08, reverb: 0.3 }, { drum: 'C5' });
  const snareBody = s.track('snare body', SNARE_BODY, { gain: 0.18, pan: 0.08 }, { drum: 'A3' });
  const crash = s.track('crash', CRASH, { gain: 0.26, pan: 0.1, reverb: 0.5 }, { drum: 'C5' });
  const swell = s.track('swell', SWELL, { gain: 0.3, reverb: 0.5 }, { drum: 'C5', gate: 1 });

  const boom = (bar: number, pattern: string, vel = 1) => {
    taiko.grid(bar, pattern, { vel });
    skin.grid(bar, pattern, { vel });
  };
  const hit = (bar: number, pattern: string, vel = 1) => {
    snare.grid(bar, pattern, { vel });
    snareBody.grid(bar, pattern, { vel });
  };
  // Timpani sit between D2 and C#3.
  const kettle = (c: Harmony) => noteName(midi(c.bass) < midi('D2') ? midi(c.bass) + 12 : midi(c.bass));

  prog.forEach((c, i) => {
    const bar = i + 1;
    const sec = section(bar);
    const [r, f, o] = c.ost;
    if (sec === 'turn') return;

    // Low strings: eighths, sixteenths at the top, half time in B.
    const eighths = `${r}:.5> ${r}:.5 ${o}:.5 ${r}:.5 ${f}:.5> ${r}:.5 ${o}:.5 ${r}:.5`;
    if (sec === 'intro') strings.line(bar, eighths, { vel: 0.6 + bar * 0.08 });
    if (sec === 'a' || sec === 'a2' || sec === 'build') strings.line(bar, eighths, { vel: sec === 'build' ? 0.85 + (bar - 29) * 0.05 : 1 });
    if (sec === 'b') strings.line(bar, `${r}:1 ${f}:1 ${o}:1 ${f}:1`, { vel: 0.75 });
    if (sec === 'a3') strings.line(bar, seq(pick([r, r, o, r, f, r, o, r], [0, 1, 2, 3, 0, 1, 2, 3, 4, 5, 6, 7, 4, 5, 6, 7]), 0.25), { vel: 1.05 });

    // Bass: the roots, held.
    if (sec !== 'intro') bass.line(bar, sec === 'b' ? `${c.bass}:4` : `${c.bass}:2 ${c.bass}:2`, { vel: sec === 'b' ? 0.8 : 1 });
    else bass.line(bar, `${c.bass}:4`, { vel: 0.7 });

    // Choir swells into each section and carries B; horns hold the chords under the first theme.
    if (sec === 'intro' || sec === 'b' || sec === 'a3' || (sec === 'a2' && bar % 4 === 1)) choir.line(bar, `${c.pad}:4`, { vel: sec === 'b' ? 0.9 : 0.75 });
    if (sec === 'a3') choir.line(bar, `${c.pad}:4`, { vel: 0.4, transpose: 12 });
    if (sec === 'a') horn.line(bar, `${c.pad}:4`, { vel: 0.4 });

    // Harp: light on the intro and B, rising sixteenths at the top.
    if (sec === 'intro' || sec === 'b') harp.line(bar, seq(pick(c.tones, [0, 1, 2, 3, 4, 3, 2, 1]), 0.5), { vel: sec === 'b' ? 0.8 : 0.65 });
    if (sec === 'a3') harp.line(bar, seq(pick(c.tones, [0, 1, 2, 3, 4, 3, 2, 1]), 0.5), { vel: 0.5 });

    // Drums: timpani on the roots, a deep drum on one and three, snare on two and four; half time in B.
    const k = kettle(c);
    if (sec === 'a' || sec === 'a2' || sec === 'a3') {
      timp.line(bar, `${k}:2 ${k}:2`, { vel: sec === 'a' ? 0.7 : 0.8 });
      boom(bar, sec === 'a3' ? 'X.....x.X.....x.' : 'X.......X.......', sec === 'a' ? 0.85 : 1);
      if (bar % 4 !== 0) hit(bar, sec === 'a' ? '....x.......x...' : '....x......o..x.', sec === 'a' ? 0.7 : 0.85);
    }
    if (sec === 'b') {
      timp.line(bar, `${k}:4`, { vel: 0.55 });
      boom(bar, 'X...............', 0.7);
      if (bar % 4 !== 0) hit(bar, '........x.......', 0.6);
    }
    if (sec === 'build') {
      timp.grid(bar, 'x...x...x...x.x.', { note: k, vel: 0.6 + (bar - 29) * 0.08 });
      boom(bar, 'X...x...X...x...', 0.8 + (bar - 29) * 0.05);
    }
  });

  // Fills, rolls and cymbals at the joins.
  timp.grid(4, 'o.o.o.o.ooooxxxX', { note: 'D2', vel: 0.8 });
  hit(4, '........oooxxxXX', 0.6);
  hit(8, '....x.......x.xx', 0.75);
  hit(12, '....x.....x.xxxx', 0.8);
  hit(16, '....x.......xxxx', 0.8);
  hit(20, '....x.....x.x.xx', 0.85);
  hit(24, '........x...x.xx', 0.6);
  hit(28, '........xxxxxxxx', 0.6);
  hit(29, 'x...x...x...x...', 0.5);
  hit(30, 'x...x...x.x.x.x.', 0.55);
  hit(31, 'x.x.x.x.x.x.xxxx', 0.6);
  hit(32, 'xxxxxxxxxxxxXXXX', 0.7);
  hit(36, '....x.......xxxx', 0.85);
  hit(40, '....x.....x.xxxx', 0.9);
  for (const [bar, vel] of [[1, 0.8], [5, 1], [13, 1.1], [21, 0.7], [29, 0.6], [33, 1.2], [37, 0.9]] as const) crash.line(bar, 'C5:4', { vel });
  for (const bar of [12, 20, 32, 44]) swell.line(bar, 'r:1.5 C5:2.5', { vel: bar === 32 || bar === 44 ? 1 : 0.8 });
  // The arrival at the top of the loop, after the climb.
  timp.line(1, 'D2:4', { vel: 1 });
  boom(1, 'X...............', 1);
  lead.line(1, 'F#5:3 r:1', { vel: 0.8 });
  brass.line(1, 'D5:2 r:2', { vel: 0.8 });

  // A: the theme on brass, horns an octave down at the cadences.
  const themeA = `A4:1 E5:.5 D5:1 A5:.5 F#5:1 | G#5:2 E5:1 B4:1 | B4:1 F#5:.5 E5:1 B5:.5 G5:1 | A5:2 E5:1 C#5:1 |
    A4:1 E5:.5 D5:1 A5:.5 F#5:1 | G#5:2 B5:1 G#5:1 | A5:1 G5:.5 F#5:1 E5:.5 D5:1 | E5:4 |`;
  brass.line(5, themeA);
  // A2 and A': the same opening, then higher, to the full close.
  const themeB = `A4:1 E5:.5 D5:1 A5:.5 F#5:1 | G#5:2 E5:1 B4:1 | D5:1 F#5:.5 B5:1 A5:.5 F#5:1 | G5:2 D5:1 B4:1 |
    E5:1 G5:.5 B5:1 A5:.5 G5:1 | C#6:2 B5:1 A5:1 | B5:1 A5:.5 G5:1 F#5:.5 E5:1 | D5:4 |`;
  lead.line(13, themeB);
  brass.line(13, themeB, { vel: 0.85, transpose: -12 });
  // The motif far off in the intro.
  horn.line(3, 'A3:1 E4:.5 D4:1 A4:.5 F#4:1 | G#4:2 E4:1 B3:1 |', { vel: 0.6 });

  // B: the lead floats over the Lydian chord of G, then climbs through G# to the dominant.
  lead.line(
    21,
    `B4:2 D5:1.5 E5:.5 | C#5:3 A4:1 | C#5:2 E5:1.5 F#5:.5 | D5:4 |
     B4:2 D5:1.5 G5:.5 | E5:3 C#5:1 | B4:2 E5:1.5 G#5:.5 | A5:4 |`,
    { vel: 0.9 },
  );
  horn.line(21, 'G3:4 | A3:4 | A3:4 | F#3:4 | G3:4 | A3:4 | G#3:4 | A3:4 |', { vel: 0.55 });
  for (const [bar, line] of [
    [21, 'r:2.5 D6:.5 B5:1'],
    [22, 'r:3 C#6:1'],
    [23, 'r:2 F#6:.5 C#6:.5 A5:1'],
    [25, 'r:2.5 G6:.5 D6:1'],
    [26, 'r:3 E6:1'],
    [27, 'r:2 G#6:.5 E6:.5 B5:1'],
  ] as const) {
    glint.line(bar, line, { vel: 0.7 });
  }

  // Build: brass climbs in long notes, horns underneath.
  brass.line(29, 'B4:2 C#5:2 | D5:2 E5:2 | E5:2 F#5:2 | G#5:1 A5:3 |', { vel: 0.95 });
  horn.line(29, 'F#4:2 F#4:2 | G4:2 B4:2 | B4:2 B4:2 | C#5:2 C#5:2 |', { vel: 0.7 });

  // A': the lead with the brass a third (or sixth) below and the horns an octave down.
  lead.line(33, themeB, { vel: 1.05 });
  brass.line(
    33,
    `F#4:1 A4:.5 B4:1 F#5:.5 D5:1 | E5:2 B4:1 G#4:1 | B4:1 D5:.5 F#5:1 F#5:.5 D5:1 | D5:2 B4:1 G4:1 |
     B4:1 E5:.5 G5:1 F#5:.5 E5:1 | A5:2 F#5:1 F#5:1 | G5:1 F#5:.5 E5:1 D5:.5 C#5:1 | A4:4 |`,
    { vel: 0.9 },
  );
  horn.line(33, themeB, { vel: 0.7, transpose: -12 });

  // Turnaround: triplet fanfares climbing G A B C, the lead holding on top, into the D at the top.
  brass.line(41, 'B3:1/3 B3:1/3 B3:1/3 D4:1 G4:2 | C#4:1/3 C#4:1/3 C#4:1/3 E4:1 A4:2 | D4:1/3 D4:1/3 D4:1/3 F#4:1 B4:2 | E4:1/3 E4:1/3 E4:1/3 G4:1 C5:2 |', { vel: 1.05 });
  lead.line(41, 'D5:4 | E5:4 | F#5:4 | G5:2 E5:1 G5:1 |', { vel: 0.95 });
  choir.line(41, '[G3 B3 D4]:4 | [A3 C#4 E4]:4 | [B3 D4 F#4]:4 | [C4 E4 G4]:4 |', { vel: 0.85 });
  strings.line(41, 'G2:.5> G2:.5 G3:.5 G2:.5 D3:.5> G2:.5 G3:.5 G2:.5 | A2:.5> A2:.5 A3:.5 A2:.5 E3:.5> A2:.5 A3:.5 A2:.5 | B2:.5> B2:.5 B3:.5 B2:.5 F#3:.5> B2:.5 B3:.5 B2:.5 | C3:.5> C3:.5 C4:.5 C3:.5 G3:.5> C3:.5 C4:.5 C3:.5 |');
  bass.line(41, 'G1:2 G1:2 | A1:2 A1:2 | B1:2 B1:2 | C2:2 C2:2 |');
  for (const [bar, note] of [[41, 'G2'], [42, 'A2'], [43, 'B2'], [44, 'C3']] as const) {
    timp.grid(bar, 'x.....x.....', { note, vel: 0.9 });
    boom(bar, 'X.......x.......', 1);
    hit(bar, bar === 44 ? 'xxxX..xxxxxx' : 'xxxX..X.....', 0.8);
  }
  timp.grid(44, '........oooxxxXX', { note: 'C3', vel: 0.8 });

  return s;
}
