/**
 * "Where the Lanterns Drown" - Mirefen battle theme. G minor, 96 BPM, a slow shuffle.
 *
 * Every beat is swung in thirds (2/3 + 1/3). A reedy low lead over a croaking
 * plucked bass and muffled hand drums. The motif climbs out of the mud with a
 * lazy sixth (D up to Bb) and sinks back down; the blue note (Db) slides it
 * home, and the F# of the D7 pulls each phrase back to G minor.
 *
 *   bars  1-4   fog          Gm Gm Gm D7          croaks, hand drums, bubbles; the motif far off on a second reed
 *   bars  5-12  A            Gm Gm Cm Cm / Gm Eb D7 Gm    the reed's motif and its echo a fourth up
 *   bars 13-20  A'           same start, then higher, ending open on D7; a second reed, off-beat chops
 *   bars 21-28  B            Eb Bb Cm Gm / Eb F D7 D7     half time, the tune in triplets against the shuffle
 *   bars 29-32  turnaround   Gm Eb Cm D7          stop-time hits, the motif climbs three times, the bass walks home
 */
import { PLUCK } from '../patches.ts';
import { Song } from '../song.ts';
import type { Patch } from '../synth.ts';

/** Reedy low lead: a nasal pulse through a resonant filter, like a bass clarinet in the fog. */
const REED: Patch = {
  wave: 'pulse',
  duty: 0.32,
  env: [0.03, 0.2, 0.75, 0.12],
  vibrato: { rate: 4.8, cents: 14, delay: 0.32 },
  lowpass: { hz: 1300, q: 1.5, envHz: 700, envTime: 0.12, keyTrack: 0.5 },
  highpass: 140,
};

/** Plucked bass that croaks: a buzzy narrow pulse, a quick scoop up into the note and a resonant filter that closes. */
const CROAK: Patch = {
  wave: 'pulse',
  duty: 0.2,
  env: [0.003, 0.3, 0.25, 0.08],
  pitchDrop: { semis: -2, time: 0.04 },
  sub: 0.6,
  lowpass: { hz: 220, q: 3, envHz: 1000, envTime: 0.14, keyTrack: 0.4 },
};

/** Fog: detuned triangles with a slow warble. */
const FOG: Patch = {
  wave: 'tri',
  unison: { voices: 3, cents: 7, width: 0.8 },
  env: [0.9, 0.8, 0.8, 1.6],
  vibrato: { rate: 0.45, cents: 6, delay: 0.5 },
  lowpass: { hz: 1200, q: 0.6 },
  highpass: 170,
};

/** Hand drums, muffled: a low palm stroke and a damped slap. */
const DOUM: Patch = { wave: 'sine', fm: { ratio: 1.6, index: 0.7, decay: 0.03 }, env: [0.002, 0.32, 0, 0.16], pitchDrop: { semis: 7, time: 0.05 } };
const SLAP: Patch = { wave: 'sine', fm: { ratio: 2.4, index: 1.1, decay: 0.02 }, env: [0.001, 0.12, 0, 0.07], pitchDrop: { semis: 5, time: 0.03 } };
const SLAP_SKIN: Patch = { wave: 'noise', noiseRate: 7000, env: [0.001, 0.04, 0, 0.03], lowpass: { hz: 2200, q: 0.8 }, highpass: 400 };
/** Seed rattle on the shuffle. */
const RATTLE: Patch = { wave: 'noise', noiseRate: 12000, env: [0.004, 0.045, 0, 0.04], highpass: 2600, lowpass: { hz: 6000, q: 0.5 } };
/** A bubble rising through the mud: a sine that bends up into its note. */
const BUBBLE: Patch = { wave: 'sine', env: [0.002, 0.07, 0, 0.05], pitchDrop: { semis: -9, time: 0.06 } };

export function swamp(): Song {
  const s = new Song({
    id: 'swamp',
    name: 'Where the Lanterns Drown',
    bpm: 96,
    beatsPerBar: 4,
    bars: 32,
    key: 'G minor (blue Db, harmonic F# at cadences)',
    scale: ['G', 'A', 'Bb', 'C', 'D', 'Eb', 'F', 'F#', 'Db'],
    lufs: -17,
    fx: { delayBeats: 2 / 3, delayFeedback: 0.3, delayLevel: 0.7, reverbSize: 0.72, reverbDamp: 0.6, reverbLevel: 1, lowpassHz: 10000 },
  });

  // One chord per bar.
  const prog = [
    ...['Gm', 'Gm', 'Gm', 'D7'],
    ...['Gm', 'Gm', 'Cm', 'Cm', 'Gm', 'Eb', 'D7', 'Gm'],
    ...['Gm', 'Gm', 'Cm', 'Cm', 'Gm', 'Eb', 'D7', 'D7'],
    ...['Eb', 'Bb', 'Cm', 'Gm', 'Eb', 'F', 'D7', 'D7'],
    ...['Gm', 'Eb', 'Cm', 'D7'],
  ];
  const pads: Record<string, string> = {
    Gm: '[G3 Bb3 D4]',
    Cm: '[G3 C4 Eb4]',
    Eb: '[G3 Bb3 Eb4]',
    // No fifth: the melody leans on Bb and A over D7, and the pad keeps out of their way.
    D7: '[F#3 C4 D4]',
    Bb: '[F3 Bb3 D4]',
    F: '[F3 A3 C4]',
  };
  // The creeping shuffle: root, a croak an octave up, then a climb that leans into the next bar.
  // Keyed by chord, or by chord>next chord where the climb has to aim somewhere else.
  const creep: Record<string, string> = {
    Gm: 'G1:1 r:2/3 G2:1/3 Bb1:2/3 C2:1/3 D2:2/3 Db2:1/3',
    'Gm>Gm': 'G1:1 r:2/3 G2:1/3 Bb1:2/3 C2:1/3 D2:2/3 F2:1/3',
    'Gm>Eb': 'G1:1 r:2/3 G2:1/3 F2:2/3 D2:1/3 C2:2/3 D2:1/3',
    'Gm>Cm': 'G1:1 r:2/3 G2:1/3 D2:2/3 F2:1/3 A1:2/3 Bb1:1/3',
    Cm: 'C2:1 r:2/3 C3:1/3 Eb2:2/3 F2:1/3 G2:2/3 D2:1/3',
    'Cm>Cm': 'C2:1 r:2/3 C3:1/3 G2:2/3 Eb2:1/3 D2:2/3 Db2:1/3',
    Eb: 'Eb2:1 r:2/3 Eb3:1/3 Bb2:2/3 G2:1/3 F2:2/3 Eb2:1/3',
    D7: 'D2:1 r:2/3 D3:1/3 C3:2/3 A2:1/3 F#2:2/3 D2:1/3',
    'D7>D7': 'D2:1 r:2/3 D3:1/3 F#2:2/3 A2:1/3 C3:2/3 A2:1/3',
  };

  const reed = s.track('reed', REED, { gain: 0.22, pan: -0.05, delay: 0.18, reverb: 0.3 });
  const reed2 = s.track('second reed', REED, { gain: 0.13, pan: 0.32, delay: 0.1, reverb: 0.3 });
  const chops = s.track('chops', PLUCK, { gain: 0.12, pan: 0.35, delay: 0.15, reverb: 0.25 });
  const pad = s.track('fog', FOG, { gain: 0.1, reverb: 0.5 }, { gate: 1 });
  const bass = s.track('croak bass', CROAK, { gain: 0.24, reverb: 0.05 });
  const bubble = s.track('bubbles', BUBBLE, { gain: 0.27, pan: 0.4, delay: 0.4, reverb: 0.5 });
  const doum = s.track('low drum', DOUM, { gain: 0.34, pan: -0.1, reverb: 0.2 }, { drum: 'G2' });
  const slap = s.track('slap', SLAP, { gain: 0.26, pan: 0.15, reverb: 0.2 }, { drum: 'D3' });
  const skin = s.track('slap skin', SLAP_SKIN, { gain: 0.35, pan: 0.15, reverb: 0.2 }, { drum: 'C5' });
  const rattle = s.track('rattle', RATTLE, { gain: 0.5, pan: 0.35, reverb: 0.15 }, { drum: 'C5' });

  const hand = (bar: number, pattern: string, vel = 1) => {
    slap.grid(bar, pattern, { vel });
    skin.grid(bar, pattern, { vel });
  };
  const section = (bar: number) => (bar <= 4 ? 'fog' : bar <= 12 ? 'a' : bar <= 20 ? 'a2' : bar <= 28 ? 'b' : 'turn');

  prog.forEach((c, i) => {
    const bar = i + 1;
    const sec = section(bar);
    const next = prog[(i + 1) % prog.length];

    // Bass: the creep, picked by where the next bar goes.
    if (sec === 'a' || sec === 'a2' || (sec === 'fog' && bar >= 3)) bass.line(bar, creep[`${c}>${next}`] ?? creep[c]);

    // Fog underneath; thicker in the half-time B.
    // Bar 21 holds D over Eb: the pad drops an octave to give the major seventh room.
    if (sec !== 'turn') pad.line(bar, `${bar === 21 ? '[Eb3 G3 Bb3]' : pads[c]}:4`, { vel: sec === 'b' ? 1.1 : sec === 'fog' ? 0.9 : 0.75 });

    // Drums on the swung twelve-step grid: on, (triplet), a | on, ... per beat.
    if (sec === 'fog') {
      doum.grid(bar, bar <= 2 ? 'X...........' : 'X.....x.x...', { vel: 0.85 });
      rattle.grid(bar, 'x..x..x..x..', { vel: 0.6 });
      if (bar >= 3) hand(bar, '.........x..', 0.8);
    }
    if (sec === 'a') {
      doum.grid(bar, 'X.....x.x...');
      hand(bar, '...x.....x..');
      rattle.grid(bar, 'x.xx.xx.xx.x', { vel: 0.8 });
    }
    if (sec === 'a2') {
      doum.grid(bar, bar % 2 ? 'X.....x.x...' : 'X.....x.x..o');
      hand(bar, '...x.o...x.o');
      rattle.grid(bar, 'X.xx.xX.xx.x', { vel: 0.85 });
      chops.line(bar, `r:5/3 ${pads[c]}:1/3s r:5/3 ${pads[c]}:1/3s`, { vel: 0.8 });
    }
    if (sec === 'b') {
      doum.grid(bar, 'X....x......', { vel: 0.9 });
      hand(bar, '......x.....', 0.9);
      rattle.grid(bar, 'x..x..x..x..', { vel: 0.7 });
    }
  });

  // The intro: long croaks with a double croak answering.
  bass.line(1, 'G1:2 r:2/3 G2:1/6 G2:1/6 r:2/3 D2:1/3 | G1:2 r:2/3 G2:1/6 G2:1/6 F2:2/3 F#2:1/3 |', { vel: 0.9 });
  // B: half time, the bass sways on one and three and croaks once in between.
  bass.line(
    21,
    `Eb2:5/3 Eb3:1/3 Bb1:1 r:2/3 Bb1:1/3 | Bb1:5/3 Bb2:1/3 F2:1 r:2/3 C2:1/3 | C2:5/3 C3:1/3 G1:1 r:2/3 G1:1/3 | G1:5/3 G2:1/3 D2:1 r:2/3 D2:1/3 |
     Eb2:5/3 Eb3:1/3 Bb1:1 r:2/3 C2:1/3 | F1:5/3 F2:1/3 C2:1 r:2/3 C2:1/3 | D2:5/3 D3:1/3 A1:1 r:2/3 A1:1/3 | D2:5/3 D3:1/3 F#2:2/3 A2:1/3 C3:2/3 A2:1/3 |`,
    { vel: 0.9 },
  );

  // Turnaround: everyone on the downbeat, the reed alone in between, the bass walks home.
  bass.line(29, `G1:1> r:2/3 G2:1/3 r:5/3 D2:1/3 | Eb2:1> r:2/3 Eb3:1/3 r:5/3 Bb1:1/3 |
    C2:1> r:2/3 C3:1/3 r:2/3 G2:1/3 F2:2/3 Eb2:1/3 | D2:2/3 D2:1/3 F#2:2/3 A2:1/3 C3:2/3 A2:1/3 F#2:2/3 D2:1/3 |`);
  for (const bar of [29, 30, 31]) {
    doum.grid(bar, 'X.....x.....');
    hand(bar, 'x...........', 0.9);
    chops.line(bar, `${pads[prog[bar - 1]]}:1/3s> r:11/3`, { vel: 0.9 });
  }
  doum.grid(32, 'x..x..x.xx.x');
  hand(32, '......x.xXxX', 0.85);
  rattle.grid(32, 'x.xx.xx.xx.x', { vel: 0.8 });

  // A: the motif climbs a sixth and sinks; its echo a fourth up; then the blue slide and the cadence.
  const motif = 'r:2/3 D4:1/3 Bb4:5/3 A4:1/3 G4:1 | F4:2/3 G4:1/3 D4:3 |';
  // First heard far off in the fog, on the second reed, before the band arrives; over the D7 its F turns sharp.
  reed2.line(3, 'r:2/3 D4:1/3 Bb4:5/3 A4:1/3 G4:1 | F#4:2/3 G4:1/3 D4:2 r:1 |', { vel: 0.75 });
  const echo = 'r:2/3 G4:1/3 Eb5:5/3 D5:1/3 C5:1 | Bb4:2/3 C5:1/3 G4:3 |';
  reed.line(5, motif);
  reed.line(7, echo);
  reed.line(9, 'r:2/3 D4:1/3 Bb4:2/3 C5:1/3 D5:5/3 Db5:1/3 | C5:2/3 Bb4:1/3 G4:2 r:2/3 G4:1/3 |');
  reed.line(11, 'A4:2/3 Bb4:1/3 C5:2/3 Bb4:1/3 A4:2/3 F#4:1/3 D4:1 | G4:3 r:1 |');

  // A': the same start with a second reed, then higher, and left open on D7.
  reed.line(13, motif, { vel: 1.05 });
  reed.line(15, echo, { vel: 1.05 });
  reed.line(17, 'r:2/3 G4:1/3 D5:2/3 Eb5:1/3 F5:5/3 D5:1/3 | Eb5:2/3 C5:1/3 Bb4:2/3 G4:1/3 Eb4:2 |', { vel: 1.05 });
  reed.line(19, 'F#4:2/3 A4:1/3 C5:2/3 Eb5:1/3 D5:5/3 Db5:1/3 | C5:2/3 A4:1/3 F#4:2/3 A4:1/3 D4:1 r:1 |', { vel: 1.05 });
  reed2.line(
    13,
    `r:2/3 Bb3:1/3 G4:5/3 F4:1/3 D4:1 | D4:2/3 Eb4:1/3 Bb3:3 | r:2/3 Eb4:1/3 C5:5/3 Bb4:1/3 G4:1 | G4:2/3 G4:1/3 Eb4:3 |
     r:2/3 D4:1/3 Bb4:2/3 C5:1/3 D5:5/3 Bb4:1/3 | C5:2/3 G4:1/3 G4:2/3 Eb4:1/3 Bb3:2 | D4:2/3 F#4:1/3 A4:2/3 C5:1/3 A4:2 | A4:2/3 F#4:1/3 D4:2/3 F#4:1/3 A3:1 r:1 |`,
  );

  // B: half time; the tune rises in triplets against the shuffle, one chord lower each time.
  reed.line(
    21,
    `G4:2/3 Bb4:2/3 Eb5:2/3 D5:2 | F4:2/3 Bb4:2/3 D5:2/3 C5:2 | Eb4:2/3 G4:2/3 C5:2/3 Bb4:1 G4:1 | Bb4:3 r:2/3 D5:1/3 |
     Eb5:2/3 F5:2/3 G5:2/3 F5:1 Eb5:1 | D5:2/3 C5:2/3 A4:2/3 C5:2 | Bb4:2/3 A4:2/3 F#4:2/3 A4:1 C5:1 | D5:2/3 Db5:1/3 C5:2/3 A4:1/3 F#4:2/3 A4:1/3 D4:1 |`,
    { vel: 0.95 },
  );

  // Turnaround: the motif's climb, three times, a step higher each time.
  reed.line(29, 'r:2/3 D4:1/3 Bb4:5/3 A4:1/3 G4:1 | r:2/3 Eb4:1/3 C5:5/3 Bb4:1/3 G4:1 | r:2/3 G4:1/3 Eb5:5/3 D5:1/3 C5:1 | D5:2/3 C5:1/3 A4:2/3 F#4:1/3 D4:1 r:1 |');

  // Bubbles rising through the mud where the music thins out.
  for (const [bar, offset, note, vel] of [
    [1, 1.67, 'G5', 0.9], [1, 3.33, 'D6', 0.6], [2, 2.33, 'Bb5', 0.8], [3, 0.67, 'C6', 0.7], [3, 3, 'F5', 0.6],
    [4, 1.33, 'D6', 0.8], [4, 2.67, 'G5', 0.5], [21, 2.67, 'G5', 0.7], [22, 3.33, 'Bb5', 0.6], [24, 1.33, 'D6', 0.7],
    [24, 2.33, 'G5', 0.5], [26, 3, 'C6', 0.6], [28, 3.67, 'F5', 0.5],
  ] as const) {
    bubble.line(bar, `${note}:1/3`, { offset, vel });
  }

  return s;
}
