/**
 * "The Listening Trees" - Whisperwood battle theme. D Dorian, 112 BPM in a lilting 12/8:
 * every beat splits in three, written here as 4/4 with triplets.
 *
 * A wooden flute over a rolling harp, a round bass and hand drums. The motif runs up
 * from the fifth (A D E F), leaps, and turns back down in a dotted figure (G. F E D);
 * the Dorian B natural gives the old wood its slightly enchanted colour.
 *
 *   bars  1-4   intro      Dm C Dm C                  harp and a whisper, then shaker, bass, frame drum
 *   bars  5-12  A          Dm C Dm G / F C G Am       the flute's tune, left open on Am
 *   bars 13-20  A'         Dm C Dm G / F C G-C Dm     woodblock; a low whistle joins in thirds, closes on D
 *   bars 21-28  B          F G/F Em Am / F G Em Am    the old wood: low whistle calls, flute answers, drums thin
 *   bars 29-36  A''        as A'                      both flutes all through, fuller drums
 *   bars 37-40  turnaround F G Am Am                  the motif climbs, stop hits, a run home to D
 */
import { pick, seq } from '../arrange.ts';
import { BASS, PAD_GLASS, SHAKER, TOM } from '../patches.ts';
import { midi, noteName, Song } from '../song.ts';
import type { Patch } from '../synth.ts';

/** Wooden flute: a soft triangle, a shade brighter as each note speaks, with an unhurried vibrato. */
const WOOD_FLUTE: Patch = {
  wave: 'tri',
  env: [0.025, 0.1, 0.82, 0.12],
  vibrato: { rate: 5.1, cents: 12, delay: 0.22 },
  lowpass: { hz: 4000, q: 0.7, envHz: 2400, envTime: 0.05 },
};
/** Its second harmonic, which a triangle lacks: a quiet sine an octave up gives the wood its glow. */
const OVERTONE: Patch = { wave: 'sine', env: [0.03, 0.1, 0.8, 0.12], vibrato: { rate: 5.1, cents: 12, delay: 0.22 } };
/** The breath in the flute: a puff of noise on each note's start that stays on as a soft hiss. */
const BREATH: Patch = { wave: 'noise', env: [0.006, 0.07, 0.3, 0.06], highpass: 1000, lowpass: { hz: 2400, q: 1, keyTrack: 0.5 } };
/** Harp with a little more bite in the pluck than the stock one, so it speaks through the drums. */
const FOREST_HARP: Patch = { wave: 'sine', fm: { ratio: 2, index: 2.1, decay: 0.2 }, env: [0.002, 0.75, 0, 0.55] };
/** Frame drum: a soft, deep thump. */
const FRAME: Patch = { wave: 'sine', env: [0.001, 0.3, 0, 0.14], pitchDrop: { semis: 12, time: 0.05 } };
/** The palm on the skin. */
const SLAP: Patch = { wave: 'noise', env: [0.001, 0.045, 0, 0.03], highpass: 300, lowpass: { hz: 2400, q: 0.8 } };
/** Woodblock: a short wooden knock with an inharmonic edge. */
const WOODBLOCK: Patch = { wave: 'sine', fm: { ratio: 2.4, index: 0.7, decay: 0.012 }, env: [0.001, 0.05, 0, 0.03], pitchDrop: { semis: 2, time: 0.01 } };
/** Leaves and breath: a band of noise that swells and falls away. */
const WHISPER: Patch = { wave: 'noise', env: [1.3, 0.6, 0.7, 1.8], highpass: 600, lowpass: { hz: 1900, q: 2.2 } };

interface Harmony {
  bass: string;
  /** Upper bass note for the lilt (the fifth, or a chord tone that fits a slash chord). */
  fifth: string;
  /** Five harp tones, low to high. */
  harp: string[];
  pad: string;
}

const Dm: Harmony = { bass: 'D2', fifth: 'A2', harp: ['D3', 'A3', 'D4', 'F4', 'A4'], pad: '[A3 D4 F4]' };
const C: Harmony = { bass: 'C2', fifth: 'G2', harp: ['C3', 'G3', 'C4', 'E4', 'G4'], pad: '[G3 C4 E4]' };
const G: Harmony = { bass: 'G2', fifth: 'D3', harp: ['D3', 'G3', 'B3', 'D4', 'G4'], pad: '[G3 B3 D4]' };
const F: Harmony = { bass: 'F2', fifth: 'C3', harp: ['F3', 'A3', 'C4', 'F4', 'A4'], pad: '[A3 C4 F4]' };
const Am: Harmony = { bass: 'A2', fifth: 'E3', harp: ['E3', 'A3', 'C4', 'E4', 'A4'], pad: '[A3 C4 E4]' };
const Em: Harmony = { bass: 'E2', fifth: 'B2', harp: ['E3', 'B3', 'E4', 'G4', 'B4'], pad: '[G3 B3 E4]' };
/** G over an F bass: the Lydian shimmer of the B section. */
const GF: Harmony = { bass: 'F2', fifth: 'D3', harp: ['F3', 'B3', 'D4', 'G4', 'B4'], pad: '[G3 B3 D4]' };

const up = (n: string) => noteName(midi(n) + 12);

export function forest(): Song {
  const s = new Song({
    id: 'forest',
    name: 'The Listening Trees',
    bpm: 112,
    beatsPerBar: 4,
    bars: 40,
    key: 'D Dorian (12/8 lilt)',
    scale: ['D', 'E', 'F', 'G', 'A', 'B', 'C'],
    lufs: -17,
    fx: { delayBeats: 2 / 3, delayFeedback: 0.3, delayLevel: 0.7, reverbSize: 0.72, reverbDamp: 0.5, reverbLevel: 1, lowpassHz: 9500 },
  });

  // One chord per bar; bars 19 and 35 turn from G to C halfway.
  const a = [Dm, C, Dm, G, F, C, G, Am];
  const a2 = [Dm, C, Dm, G, F, C, G, Dm];
  const prog: Harmony[] = [Dm, C, Dm, C, ...a, ...a2, F, GF, Em, Am, F, G, Em, Am, ...a2, F, G, Am, Am];
  const section = (bar: number) => (bar <= 4 ? 'intro' : bar <= 12 ? 'a' : bar <= 20 ? 'a2' : bar <= 28 ? 'b' : bar <= 36 ? 'a3' : 'turn');

  const flute = s.track('flute', WOOD_FLUTE, { gain: 0.3, pan: -0.12, delay: 0.22, reverb: 0.32 });
  const overtone = s.track('flute overtone', OVERTONE, { gain: 0.06, pan: -0.12, delay: 0.22, reverb: 0.32 });
  const breath = s.track('flute breath', BREATH, { gain: 0.09, pan: -0.12, reverb: 0.2 });
  const whistle = s.track('low whistle', WOOD_FLUTE, { gain: 0.22, pan: 0.28, delay: 0.18, reverb: 0.36 });
  const harp = s.track('harp', FOREST_HARP, { gain: 0.12, pan: 0.18, delay: 0.12, reverb: 0.34 }, { gate: 1 });
  const pad = s.track('pad', PAD_GLASS, { gain: 0.055, reverb: 0.5 }, { gate: 0.85 });
  const bass = s.track('bass', BASS, { gain: 0.24, reverb: 0.06 });
  const frame = s.track('frame drum', FRAME, { gain: 0.32, pan: -0.08, reverb: 0.22 }, { drum: 'A1' });
  const frameSkin = s.track('frame skin', SLAP, { gain: 0.15, pan: -0.08, reverb: 0.2 }, { drum: 'C5' });
  const handDrum = s.track('hand drum', TOM, { gain: 0.15, pan: 0.22, reverb: 0.22 }, { drum: 'D3' });
  const slap = s.track('slap', SLAP, { gain: 0.24, pan: 0.22, reverb: 0.2 }, { drum: 'C5' });
  const shaker = s.track('shaker', SHAKER, { gain: 0.24, pan: 0.38, reverb: 0.2 }, { drum: 'C5' });
  const block = s.track('woodblock', WOODBLOCK, { gain: 0.12, pan: -0.4, delay: 0.15, reverb: 0.2 }, { drum: 'G5' });
  const whisper = s.track('whisper', WHISPER, { gain: 0.09, pan: -0.3, reverb: 0.5 }, { drum: 'C4', gate: 1 });

  /** The flute, its overtone and its breath play the same line. */
  const sing = (bar: number, text: string, vel = 1) => {
    flute.line(bar, text, { vel });
    overtone.line(bar, text, { vel, transpose: 12 });
    breath.line(bar, text, { vel });
  };
  const hands = (bar: number, pattern: string, vel = 1) => {
    handDrum.grid(bar, pattern, { vel });
    slap.grid(bar, pattern, { vel });
  };
  const boom = (bar: number, pattern: string, vel = 1) => {
    frame.grid(bar, pattern, { vel });
    frameSkin.grid(bar, pattern, { vel });
  };
  /** Rolling harp: up through the chord and back, three to a beat. */
  const roll = [0, 1, 2, 3, 4, 3, 2, 3, 4, 3, 2, 1];

  prog.forEach((h, i) => {
    const bar = i + 1;
    const sec = section(bar);
    const b = h.bass;
    const f = h.fifth;
    const o = up(b);
    const lilt = `${b}:1 ${f}:2/3 ${b}:1/3 ${o}:1 ${f}:2/3 ${b}:1/3`;

    // Harp and bass. Bars 19 and 35 split G | C; the turnaround's last two bars are written out below.
    if (bar === 19 || bar === 35) {
      harp.line(bar, seq([...pick(G.harp, [0, 1, 2, 3, 4, 3]), ...pick(C.harp, [2, 3, 4, 3, 2, 1])], '1/3'), { vel: 0.8 });
      bass.line(bar, `G2:1 D3:2/3 G2:1/3 C3:1 G2:2/3 C2:1/3`);
    } else if (sec === 'b') {
      const t = h.harp;
      harp.line(bar, `${t[0]}:2/3 ${t[2]}:1/3 ${t[3]}:1 ${t[4]}:2/3 ${t[3]}:1/3 ${t[2]}:2/3 r:1/3`, { vel: 0.7 });
      bass.line(bar, `${b}:3 ${f}:1`, { vel: 0.9 });
      pad.line(bar, `${h.pad}:4`, { vel: 0.9 });
    } else if (bar < 39) {
      harp.line(bar, seq(pick(h.harp, roll), '1/3'), { vel: sec === 'intro' ? 0.6 + 0.1 * bar : sec === 'a' ? 0.85 : 0.75 });
      if (sec === 'intro') pad.line(bar, `${h.pad}:4`, { vel: 0.55 });
      if (bar >= 3) bass.line(bar, lilt, { vel: sec === 'intro' ? 0.85 : 1 });
    }
  });
  // The cadence of the turnaround lands on D at the top of the loop.
  bass.line(1, 'D2:3 r:1', { vel: 0.8 });

  // Drums: frame drum on the strong beats, a hand slap on the weak ones, the shaker on every triplet.
  for (let bar = 2; bar <= 40; bar++) {
    const sec = section(bar);
    if (sec === 'intro') {
      shaker.grid(bar, bar === 2 ? 'x..x..x..x..' : 'XoxXoxXoxXox', { vel: bar === 2 ? 0.55 : 0.7 });
      if (bar === 3) boom(bar, 'X.....x.....', 0.8);
      if (bar === 4) {
        boom(bar, 'X.....x..xxx', 0.9);
        hands(bar, '...x.....x..', 0.8);
      }
    }
    if (sec === 'a' || sec === 'a2' || sec === 'a3') {
      const end = bar === 12 || bar === 20 || bar === 36;
      boom(bar, end ? 'X.....x..xxx' : sec === 'a' ? 'X.....x.....' : 'X.....x....x');
      hands(bar, sec === 'a3' ? '...x..x..x..' : '...x.....x..', 0.9);
      shaker.grid(bar, 'XoxXoxXoxXox', { vel: sec === 'a3' ? 0.9 : 0.8 });
      if (sec === 'a2') block.grid(bar, '.....x.....x');
      if (sec === 'a3') block.grid(bar, '..x..x..x..x', { vel: 0.9 });
    }
    if (sec === 'b') {
      boom(bar, bar % 2 === 0 ? 'X........x..' : 'X...........', 0.8);
      shaker.grid(bar, bar === 28 ? 'x..x..XoxXox' : 'x..x..x..x..', { vel: 0.6 });
      if (bar === 28) hands(bar, '......x..xxx', 0.7);
    }
    if (bar === 37 || bar === 38) {
      boom(bar, 'X.....x....x');
      hands(bar, '...x..x..x..', 0.9);
      shaker.grid(bar, 'XoxXoxXoxXox', { vel: 0.9 });
      block.grid(bar, '..x..x..x..x', { vel: 0.9 });
    }
  }
  // The cadence at the top of the loop lands on a drum; stop hits, then a triplet fill into the top.
  boom(1, 'X...........', 0.9);
  boom(39, 'X..X..X.....');
  hands(39, 'X..X..X.....');
  boom(40, 'X.....x..xxx', 0.95);
  hands(40, '...x.....xxx', 0.8);
  shaker.grid(40, 'x..x..XoxXox', { vel: 0.8 });

  // The turnaround's harp and bass follow the stop hits (Am, G, C), then hold A under the run.
  harp.line(39, '[E3 A3 C4 E4]:1/3 r:2/3 [D3 G3 B3 D4]:1/3 r:2/3 [C3 E3 G3 C4]:1/3 r:2/3 r:1', { vel: 0.9 });
  harp.line(40, `${seq(pick(Am.harp, [0, 1, 2, 3, 4, 3]), '1/3')} r:2`, { vel: 0.7 });
  bass.line(39, 'A2:1/3 r:2/3 G2:1/3 r:2/3 C3:1/3 r:2/3 r:1');
  bass.line(40, 'A2:1 r:2 E2:2/3 A2:1/3');

  // Air in the leaves: at the top, twice in the old wood, and into the turnaround.
  for (const [bar, vel] of [[1, 1], [21, 0.9], [25, 1], [36, 0.7]] as const) whisper.line(bar, 'C4:6', { vel });

  // ------------------------------------------------------------------ melody

  // A: the motif twice, then climbing through F and C to an open close on A.
  const head = `A4:1/3 D5:1/3 E5:1/3 F5:2/3 A5:1/3 G5:.5 F5:1/6 E5:1/3 D5:1 |
    C5:2/3 E5:1/3 G5:2/3 C6:1/3 B5:.5 A5:1/6 G5:1/3 E5:1 |
    A4:1/3 D5:1/3 E5:1/3 F5:2/3 A5:1/3 D6:.5 C6:1/6 B5:1/3 A5:1 |
    G5:2 r:1/3 B4:1/3 C5:1/3 D5:2/3 E5:1/3 |
    F5:2/3 A5:1/3 C6:2/3 A5:1/3 C6:.5 D6:1/6 C6:1/3 A5:1 |
    E5:2/3 G5:1/3 C6:2/3 G5:1/3 A5:.5 B5:1/6 A5:1/3 G5:1 |`;
  const openEnd = `D5:1/3 G5:1/3 B5:1/3 D6:1 C6:.5 B5:1/6 A5:1/3 G5:1/3 A5:1/3 B5:1/3 |
    A5:2 E5:2/3 D5:1/3 C5:2/3 B4:1/3 |`;
  const closedEnd = `D5:1/3 G5:1/3 B5:1/3 D6:1 C6:.5 B5:1/6 A5:1/3 G5:2/3 E5:1/3 |
    F5:2/3 E5:1/3 D5:2 r:1 |`;
  // The low whistle a third (now and then a fourth) below.
  const lowHead = `F4:1/3 B4:1/3 C5:1/3 D5:2/3 F5:1/3 E5:.5 D5:1/6 C5:1/3 A4:1 |
    G4:2/3 C5:1/3 E5:2/3 G5:1/3 G5:.5 F5:1/6 E5:1/3 C5:1 |
    F4:1/3 B4:1/3 C5:1/3 D5:2/3 F5:1/3 B5:.5 A5:1/6 G5:1/3 F5:1 |
    D5:2 r:1/3 G4:1/3 A4:1/3 B4:2/3 C5:1/3 |`;
  const lowTail = `C5:2/3 F5:1/3 A5:2/3 F5:1/3 A5:.5 B5:1/6 A5:1/3 F5:1 |
    C5:2/3 E5:1/3 G5:2/3 E5:1/3 C5:.5 D5:1/6 C5:1/3 E5:1 |
    B4:1/3 D5:1/3 G5:1/3 B5:1 A5:.5 G5:1/6 F5:1/3 E5:2/3 C5:1/3 |
    D5:2/3 C5:1/3 A4:2 r:1 |`;

  // The run at the end of the loop lands here.
  sing(1, 'D5:2 r:2', 0.85);
  sing(5, `${head} ${openEnd}`);
  sing(13, `${head} ${closedEnd}`);
  whistle.line(17, lowTail, { vel: 0.9 });
  sing(29, `${head} ${closedEnd}`, 1.05);
  whistle.line(29, `${lowHead} ${lowTail}`);

  // B: the low whistle calls over F and G, the flute answers with the motif in E minor.
  whistle.line(21, 'F4:2/3 A4:1/3 C5:2 B4:2/3 A4:1/3 | G4:2/3 B4:1/3 D5:2 E5:2/3 D5:1/3 |', { vel: 1.25 });
  sing(23, 'B4:1/3 E5:1/3 F5:1/3 G5:2/3 B5:1/3 A5:.5 G5:1/6 F5:1/3 E5:1 | E5:2/3 A5:1/3 C6:2/3 B5:1/3 A5:2 |', 0.95);
  whistle.line(25, 'F4:2/3 A4:1/3 C5:2 D5:2/3 C5:1/3 | B4:2/3 D5:1/3 G5:2 F5:2/3 E5:1/3 |', { vel: 1.25 });
  sing(27, 'B4:1/3 E5:1/3 G5:1/3 B5:2/3 D6:1/3 C6:.5 B5:1/6 A5:1/3 G5:2/3 E5:1/3 | A5:2 G5:1/3 F5:1/3 E5:1/3 D5:1/3 C5:1/3 B4:1/3 |');

  // Turnaround: the motif up a step each bar, three stop hits, and the run home.
  sing(
    37,
    `C5:1/3 F5:1/3 G5:1/3 A5:2/3 C6:1/3 B5:.5 A5:1/6 G5:1/3 A5:1 |
     D5:1/3 G5:1/3 A5:1/3 B5:2/3 D6:1/3 C6:.5 B5:1/6 A5:1/3 B5:1 |
     A5:1/3> r:2/3 G5:1/3> r:2/3 E5:1/3> r:2/3 r:1 |
     A5:1 r:2/3 A4:1/3 D5:1/3 E5:1/3 F5:1/3 G5:1/3 F5:1/3 E5:1/3 |`,
  );
  whistle.line(37, 'A4:1/3 C5:1/3 E5:1/3 F5:2/3 A5:1/3 G5:.5 F5:1/6 E5:1/3 F5:1 | B4:1/3 D5:1/3 F5:1/3 G5:2/3 B5:1/3 A5:.5 G5:1/6 F5:1/3 G5:1 |', { vel: 0.85 });
  whistle.line(39, 'E5:1/3> r:2/3 D5:1/3> r:2/3 C5:1/3> r:2/3 r:1 | E5:1 r:3 |', { vel: 0.9 });

  return s;
}
