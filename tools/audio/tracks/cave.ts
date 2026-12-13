/**
 * "The Glittering Dark" - Hollowdeep Caverns battle theme. C minor (harmonic at the
 * dominant), 104 BPM.
 *
 * A glassy lead over a deep pulsing bass, with crystal glints turning in threes against
 * the four of the bar and a long echo carrying them off into the dark. The motif leaps
 * and falls back by step, the leap changing each time: a fifth, a minor sixth, a fifth
 * from F, then a major sixth onto the leading note. The drums are few and heavy: a deep
 * drum on the one, a cavern-sized snare on the three.
 *
 *   bars  1-4   intro      Cm                         drone, glints, the bass wakes, a drum far off
 *   bars  5-12  A          Cm Cm Ab Ab / Fm Fm G G    the motif, half-time drums
 *   bars 13-20  A'         as A                       bells echo each leap, toms join
 *   bars 21-28  B          Ab Bb Eb Cm / Ab Bb G G    the deceptive turn onto Ab; the tune climbs, drums drive
 *   bars 29-36  A''        as A                       the motif in full force; the last bars build
 *                                                     and the leading note falls home to the top
 */
import { BELL, CHOIR, DRONE, GLINT, SNARE_BODY, SWELL, TAIKO, TAIKO_SKIN, TOM } from '../patches.ts';
import { midi, noteName, Song } from '../song.ts';
import type { Patch } from '../synth.ts';

/** Crystal lead: a sine phase-modulated at three times its pitch, so it rings like glass and then clears. */
const CRYSTAL: Patch = {
  wave: 'sine',
  fm: { ratio: 3, index: 1, decay: 1.4 },
  env: [0.008, 0.4, 0.7, 0.4],
  vibrato: { rate: 4.6, cents: 8, delay: 0.35 },
};
/** Deep pulsing bass: a dark saw with a sine under it. */
const BASS_DEEP: Patch = {
  wave: 'saw',
  env: [0.003, 0.18, 0.5, 0.06],
  sub: 0.6,
  lowpass: { hz: 260, q: 1.2, envHz: 900, envTime: 0.06 },
  highpass: 28,
};
/** Snare in a big stone room: darker than the kit snare and longer. */
const CAVE_SNARE: Patch = { wave: 'noise', noiseRate: 9000, env: [0.001, 0.18, 0, 0.12], highpass: 400, lowpass: { hz: 3200, q: 0.7 } };

interface Harmony {
  bass: string;
  /** Three glint tones, cycled in eighths. */
  glint: string[];
  choir: string;
}

const Cm: Harmony = { bass: 'C2', glint: ['G5', 'Eb6', 'C6'], choir: '[G3 C4 Eb4]' };
const Ab: Harmony = { bass: 'Ab1', glint: ['Ab5', 'Eb6', 'C6'], choir: '[Ab3 C4 Eb4]' };
const Fm: Harmony = { bass: 'F2', glint: ['F5', 'C6', 'Ab5'], choir: '[Ab3 C4 F4]' };
const G: Harmony = { bass: 'G2', glint: ['G5', 'D6', 'B5'], choir: '[G3 B3 D4]' };
const Bb: Harmony = { bass: 'Bb1', glint: ['F5', 'D6', 'Bb5'], choir: '[F3 Bb3 D4]' };
const Eb: Harmony = { bass: 'Eb2', glint: ['G5', 'Eb6', 'Bb5'], choir: '[G3 Bb3 Eb4]' };

const up = (n: string) => noteName(midi(n) + 12);

export function cave(): Song {
  const s = new Song({
    id: 'cave',
    name: 'The Glittering Dark',
    bpm: 104,
    beatsPerBar: 4,
    bars: 36,
    key: 'C minor (harmonic at the dominant)',
    scale: ['C', 'D', 'Eb', 'F', 'G', 'Ab', 'Bb', 'B'],
    lufs: -17,
    tail: 12,
    fx: { delayBeats: 0.75, delayFeedback: 0.45, delayLevel: 0.85, reverbSize: 0.86, reverbDamp: 0.4, reverbLevel: 1.15, lowpassHz: 9500 },
  });

  const a = [Cm, Cm, Ab, Ab, Fm, Fm, G, G];
  const prog: Harmony[] = [Cm, Cm, Cm, Cm, ...a, ...a, Ab, Bb, Eb, Cm, Ab, Bb, G, G, ...a];
  const section = (bar: number) => (bar <= 4 ? 'intro' : bar <= 12 ? 'a' : bar <= 20 ? 'a2' : bar <= 28 ? 'b' : 'a3');

  const lead = s.track('crystal lead', CRYSTAL, { gain: 0.27, pan: -0.05, delay: 0.22, reverb: 0.35 });
  const bell = s.track('bells', BELL, { gain: 0.16, pan: 0.25, delay: 0.45, reverb: 0.55 }, { gate: 1 });
  const glint = s.track('glints', GLINT, { gain: 0.24, pan: -0.45, delay: 0.6, reverb: 0.5 });
  const choir = s.track('choir', CHOIR, { gain: 0.05, reverb: 0.6 }, { gate: 0.9 });
  const drone = s.track('drone', DRONE, { gain: 0.14, reverb: 0.35 }, { gate: 0.9 });
  const bass = s.track('bass', BASS_DEEP, { gain: 0.4, reverb: 0.05 }, { gate: 0.6 });
  const taiko = s.track('deep drum', TAIKO, { gain: 0.38, reverb: 0.4 }, { drum: 'C2' });
  const stick = s.track('drum skin', TAIKO_SKIN, { gain: 0.12, pan: -0.05, reverb: 0.35 }, { drum: 'C5' });
  const snare = s.track('snare', CAVE_SNARE, { gain: 0.34, pan: 0.08, reverb: 0.55 }, { drum: 'C5' });
  const snareBody = s.track('snare body', SNARE_BODY, { gain: 0.26, pan: 0.08, reverb: 0.4 }, { drum: 'G3' });
  const tom = s.track('toms', TOM, { gain: 0.26, pan: -0.25, reverb: 0.45 }, { drum: 'G2' });
  const swell = s.track('swell', SWELL, { gain: 0.16, reverb: 0.6 }, { drum: 'C5', gate: 1 });

  const boom = (bar: number, pattern: string, vel = 1) => {
    taiko.grid(bar, pattern, { vel });
    stick.grid(bar, pattern, { vel });
  };
  const crack = (bar: number, pattern: string, vel = 1) => {
    snare.grid(bar, pattern, { vel });
    snareBody.grid(bar, pattern, { vel });
  };

  prog.forEach((h, i) => {
    const bar = i + 1;
    const sec = section(bar);
    const r = h.bass;
    const o = up(r);

    // Glints: three notes turning against the eighths, so the figure lands differently every bar.
    const step = (k: number) => ((bar - 1) * 8 + k) % 3;
    const glow = sec === 'intro' ? 0.55 + 0.1 * bar : sec === 'b' ? 0.85 : 0.75;
    glint.line(bar, Array.from({ length: 8 }, (_, k) => `${h.glint[step(k)]}:.5${step(k) === 0 ? '' : '<'}`).join(' '), { vel: glow });

    // The pulse: eighths leaning on one and three; in B it jumps the octave.
    if (sec === 'b') bass.line(bar, `${r}:.5> ${o}:.5< ${r}:.5 ${o}:.5< ${r}:.5> ${o}:.5< ${r}:.5 ${o}:.5<`);
    else if (bar >= 2) bass.line(bar, `${r}:.5> ${r}:.5< ${r}:.5 ${r}:.5< ${r}:.5> ${r}:.5< ${r}:.5 ${o}:.5<`, { vel: bar <= 4 ? 0.6 + 0.1 * bar : 1 });

    if (sec === 'b') choir.line(bar, `${h.choir}:4`, { vel: 0.9 });

    // Drums.
    if (sec === 'a' || sec === 'a2' || sec === 'a3') {
      boom(bar, bar === 36 ? 'X.....x.X.x.x.xx' : 'X.........x.....');
      if (bar === 12) crack(bar, '........X...x.xx', 0.9);
      else if (bar !== 36) crack(bar, '........X.......');
      if (sec !== 'a') tom.grid(bar, '....x.......x..x', { vel: 0.6 });
    }
    if (sec === 'b') {
      boom(bar, 'X.......X.......', 0.9);
      crack(bar, bar === 28 ? '....X.......XxXX' : '....X.......X...', 0.85);
      tom.grid(bar, 'X.x.x.X.x.x.X.x.', { vel: 0.55 });
    }
  });

  // Intro: a far drum, then the pulse and a roll into A.
  boom(1, 'X...............', 0.9);
  boom(3, 'X.........x.....', 0.8);
  boom(4, 'X.........x.....', 0.85);
  tom.grid(4, '........x.x.xxxx', { vel: 0.7, note: 'C3' });
  bass.line(1, 'C2:4', { vel: 0.8 });
  crack(36, 'x.x.x.x.xxxxXXXX', 0.75);
  tom.grid(20, '........x.x.x.xx', { vel: 0.8, note: 'C3' });

  // The floor: C under the motif, G under the dominant; the choir takes over in B.
  for (const bar of [1, 5, 13, 29]) drone.line(bar, bar === 1 ? '[C2 G2]:16' : 'C2:24', { vel: bar === 1 ? 0.9 : 1 });
  for (const bar of [11, 19, 35]) drone.line(bar, '[G1 D2]:8', { vel: 0.9 });

  // Swells into B and into the top of the loop.
  swell.line(20, 'r:1.5 C5:2.5', { vel: 0.9 });
  swell.line(36, 'r:1.5 C5:2.5');

  // ------------------------------------------------------------------ melody

  // A: leap and fall; the even bars sigh back down.
  const leap1 = 'C5:1 G5:1.5 F5:.5 Eb5:.5 D5:.5 | Eb5:2.5 D5:.5 C5:1 | C5:1 Ab5:1.5 G5:.5 F5:.5 Eb5:.5 | F5:2.5 Eb5:.5 C5:1 |';
  const leap2 = 'F5:1 C6:1.5 Bb5:.5 Ab5:.5 G5:.5 | Ab5:2.5 G5:.5 F5:1 | D5:1 B5:1.5 Ab5:.5 G5:.5 F5:.5 |';
  // The leading note at the end of the loop falls onto the C at the top.
  lead.line(1, 'C5:3 r:1', { vel: 0.85 });
  lead.line(5, `${leap1} ${leap2} G5:2 F5:.5 D5:.5 B4:1 |`);
  // A': the same, but the last bar climbs back to D for the turn onto Ab.
  lead.line(13, `${leap1} ${leap2} G5:2 D5:.5 F5:.5 B4:.5 D5:.5 |`, { vel: 1.05 });
  // Bells answer each leap from the dark while the lead holds its long note; in the intro they foretell it.
  for (const [bar, text] of [
    [2, 'r:2 C5:1 G5:1'],
    [4, 'r:2 C5:1 Ab5:1'],
    [14, 'r:2 C5:1 G5:1'],
    [16, 'r:2 C5:1 Ab5:1'],
    [18, 'r:2 F5:1 C6:1'],
    [20, 'r:2 D5:1 B5:1'],
    [30, 'r:2 C5:1 G5:1'],
    [32, 'r:2 C5:1 Ab5:1'],
    [34, 'r:2 F5:1 C6:1'],
  ] as const) {
    bell.line(bar, text, { vel: 0.85 });
  }

  // B: the tune climbs a step every two bars, then hangs on the dominant.
  lead.line(
    21,
    `Eb5:1 Ab5:1 C6:2 | D6:1 C6:.5 Bb5:.5 F5:2 | G5:1 Bb5:1 Eb6:2 | D6:1 C6:.5 Bb5:.5 G5:2 |
     Eb5:1 Ab5:1 C6:2 | D6:1 Eb6:.5 D6:.5 Bb5:2 | B5:1 D6:1 Ab5:2 | G5:1 F5:1 D5:1 B4:1 |`,
    { vel: 1.05 },
  );
  bell.line(21, 'C5:4 |', { vel: 0.7 });
  bell.line(25, 'C5:4 |', { vel: 0.7 });
  bell.line(27, 'r:2 B4:2 |', { vel: 0.7 });

  // A'': the motif in full force, then the build that hands back to the top.
  lead.line(29, `${leap1} ${leap2} G5:2 F5:.5 D5:.5 B4:1 |`, { vel: 1.1 });

  return s;
}
