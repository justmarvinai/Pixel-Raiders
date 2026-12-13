/**
 * "The Mountain Bleeds" - Emberfall battle theme. D Phrygian, 140 BPM.
 *
 * The heaviest of the stage themes. Taiko and a fuzz bass hammer the same
 * 3+3+2 sixteenths twice a bar; brass stabs land on the accents. Everything
 * leans on the Phrygian flat second: the lead's motif twists around D through
 * Eb, then climbs the same shape a half step up, over Eb, before it falls home.
 *
 *   bars  1-4   rumble       Dm Dm Dm Eb          one hit, taiko alone over the rumble, then the riff
 *   bars  5-12  A            Dm Dm Eb Dm / Bb Cm Dm Eb    the twisting motif and its answer
 *   bars 13-20  A'           the same, a brass line underneath, backbeat on the snare
 *   bars 21-28  B            Bb Bb Cm Cm / Gm Gm Eb Eb    half time: the brass sings, embers fall in the lead
 *   bars 29-32  breakdown    Dm Dm Dm Eb          two bars of drums alone, then the riff and the motif's head
 *   bars 33-40  A''          the theme with the brass an octave below it, the riff broken up every other bar
 *   bars 41-44  turnaround   Gm Bb Cm Eb          the band in unison, falling into Eb and back to D
 */
import { CRASH, DRONE, KICK, SNARE, SNARE_BODY, SWELL, TAIKO, TAIKO_SKIN, TOM } from '../patches.ts';
import { Song } from '../song.ts';
import type { Patch } from '../synth.ts';

/** Urgent lead: two saws through a filter that bites on the attack, scooping up into each note. */
const LEAD_FIRE: Patch = {
  wave: 'saw',
  unison: { voices: 2, cents: 6, width: 0.2 },
  env: [0.008, 0.12, 0.75, 0.1],
  pitchDrop: { semis: -0.6, time: 0.03 },
  vibrato: { rate: 6.2, cents: 12, delay: 0.18 },
  lowpass: { hz: 1600, q: 1.2, envHz: 1400, envTime: 0.1, keyTrack: 0.25 },
  highpass: 200,
};

/** Fuzz bass: slightly lopsided square waves (a clipped sine is a square), detuned, through a growling filter. */
const FUZZ: Patch = {
  wave: 'pulse',
  duty: 0.45,
  unison: { voices: 2, cents: 12, width: 0.25 },
  env: [0.003, 0.12, 0.75, 0.06],
  sub: 0.5,
  lowpass: { hz: 520, q: 1.5, envHz: 1500, envTime: 0.07, keyTrack: 0.3 },
  highpass: 40,
};

/** Brass for stabs and the low lines: snappier than the horn section. */
const BRASS_HIT: Patch = {
  wave: 'saw',
  unison: { voices: 3, cents: 9, width: 0.6 },
  env: [0.012, 0.22, 0.5, 0.16],
  lowpass: { hz: 1000, q: 1.1, envHz: 2600, envTime: 0.13, keyTrack: 0.3 },
  highpass: 110,
};
/** The same section holding long notes. */
const BRASS_LONG: Patch = {
  wave: 'saw',
  unison: { voices: 3, cents: 8, width: 0.5 },
  env: [0.06, 0.35, 0.8, 0.3],
  vibrato: { rate: 5, cents: 8, delay: 0.4 },
  lowpass: { hz: 1300, q: 1, envHz: 2000, envTime: 0.35, keyTrack: 0.35 },
  highpass: 90,
};

/** Small high drum played in sixteenths, tight and dry. */
const SHIME: Patch = { wave: 'sine', fm: { ratio: 2.7, index: 1.4, decay: 0.012 }, env: [0.001, 0.06, 0, 0.04], pitchDrop: { semis: 4, time: 0.02 } };
/** The mountain grumbling: very low filtered noise. */
const RUMBLE: Patch = { wave: 'noise', env: [1.5, 1, 0.8, 2], lowpass: { hz: 170, q: 1.2 }, highpass: 30 };

export function volcano(): Song {
  const s = new Song({
    id: 'volcano',
    name: 'The Mountain Bleeds',
    bpm: 140,
    beatsPerBar: 4,
    bars: 44,
    key: 'D Phrygian',
    scale: ['D', 'Eb', 'F', 'G', 'A', 'Bb', 'C'],
    lufs: -17,
    fx: { delayBeats: 0.5, delayFeedback: 0.2, delayLevel: 0.6, reverbSize: 0.7, reverbDamp: 0.6, reverbLevel: 0.9, lowpassHz: 10000 },
  });

  const prog = [
    ...['Dm', 'Dm', 'Dm', 'Eb'],
    ...['Dm', 'Dm', 'Eb', 'Dm', 'Bb', 'Cm', 'Dm', 'Eb'],
    ...['Dm', 'Dm', 'Eb', 'Dm', 'Bb', 'Cm', 'Dm', 'Eb'],
    ...['Bb', 'Bb', 'Cm', 'Cm', 'Gm', 'Gm', 'Eb', 'Eb'],
    ...['Dm', 'Dm', 'Dm', 'Eb'],
    ...['Dm', 'Dm', 'Eb', 'Dm', 'Bb', 'Cm', 'Dm', 'Eb'],
    ...['Gm', 'Bb', 'Cm', 'Eb'],
  ];
  // Per chord: bass root, the note the riff turns on at the end of the bar, and the stab voicing.
  const chords: Record<string, { root: string; turn: string; stab: string }> = {
    Dm: { root: 'D2', turn: 'Eb2', stab: '[A3 D4 F4]' },
    Eb: { root: 'Eb2', turn: 'D2', stab: '[Bb3 Eb4 G4]' },
    Bb: { root: 'Bb1', turn: 'C2', stab: '[Bb3 D4 F4]' },
    Cm: { root: 'C2', turn: 'D2', stab: '[G3 C4 Eb4]' },
    Gm: { root: 'G1', turn: 'A1', stab: '[G3 Bb3 D4]' },
  };
  const section = (bar: number) => (bar <= 4 ? 'rumble' : bar <= 12 ? 'a' : bar <= 20 ? 'a2' : bar <= 28 ? 'b' : bar <= 32 ? 'break' : bar <= 40 ? 'a3' : 'turn');

  const lead = s.track('lead', LEAD_FIRE, { gain: 0.3, pan: -0.05, delay: 0.15, reverb: 0.25 });
  const brass = s.track('brass', BRASS_LONG, { gain: 0.23, pan: 0.12, delay: 0.08, reverb: 0.35 });
  const stab = s.track('brass stabs', BRASS_HIT, { gain: 0.24, pan: 0.2, reverb: 0.3 });
  const bass = s.track('fuzz bass', FUZZ, { gain: 0.2 });
  const drone = s.track('drone', DRONE, { gain: 0.06, reverb: 0.3 }, { gate: 1 });
  const taiko = s.track('taiko', TAIKO, { gain: 0.3, reverb: 0.25 }, { drum: 'D2' });
  const skin = s.track('taiko skin', TAIKO_SKIN, { gain: 0.2, pan: -0.05, reverb: 0.2 }, { drum: 'C5' });
  const kick = s.track('kick', KICK, { gain: 0.3 }, { drum: 'A1' });
  const snare = s.track('snare', SNARE, { gain: 0.24, pan: 0.05, reverb: 0.3 }, { drum: 'C5' });
  const snareBody = s.track('snare body', SNARE_BODY, { gain: 0.18, pan: 0.05 }, { drum: 'A3' });
  const shime = s.track('shime', SHIME, { gain: 0.12, pan: 0.35, reverb: 0.15 }, { drum: 'A3' });
  const tom = s.track('tom', TOM, { gain: 0.2, pan: -0.2, reverb: 0.3 }, { drum: 'A2' });
  const crash = s.track('crash', CRASH, { gain: 0.22, pan: -0.1, reverb: 0.4 }, { drum: 'C5' });
  const swell = s.track('swell', SWELL, { gain: 0.24, reverb: 0.5 }, { drum: 'C5', gate: 1 });
  const rumble = s.track('rumble', RUMBLE, { gain: 0.7, reverb: 0.3 }, { drum: 'C3', gate: 1 });

  const drums = (bar: number, pattern: string, vel = 1) => {
    taiko.grid(bar, pattern, { vel });
    skin.grid(bar, pattern, { vel });
  };
  const hit = (bar: number, pattern: string, vel = 1) => {
    snare.grid(bar, pattern, { vel });
    snareBody.grid(bar, pattern, { vel });
  };
  // The riff: 3+3+2 sixteenths, twice, turning on the last eighth.
  const riff = (c: { root: string; turn: string }) => `${c.root}:.75 ${c.root}:.75 ${c.root}:.5 ${c.root}:.75 ${c.root}:.75 ${c.turn}:.5`;
  // The variant breaks the second half into straight eighths with a jump to the octave.
  const up = (n: string) => n.replace(/\d$/, (d) => String(Number(d) + 1));
  const riff2 = (c: { root: string; turn: string }) => `${c.root}:.75 ${c.root}:.75 ${c.root}:.5 ${up(c.root)}:.5 ${c.root}:.5 ${c.turn}:.5 ${c.root}:.5`;
  const tresillo = 'X..x..x.X..x..x.';

  prog.forEach((name, i) => {
    const bar = i + 1;
    const sec = section(bar);
    const c = chords[name];

    // Bass.
    const vary = (sec === 'a3' && bar % 2 === 0) || (sec === 'a2' && bar % 4 === 0);
    if ((sec === 'rumble' && bar >= 3) || sec === 'a' || sec === 'a2' || (sec === 'break' && bar >= 31) || sec === 'a3') bass.line(bar, vary ? riff2(c) : riff(c), { vel: sec === 'rumble' ? 0.85 : 1 });
    if (sec === 'b') bass.line(bar, `${c.root}:1.5 ${c.root}:.5 ${c.root}:1 ${c.turn}:1`, { vel: 0.95 });

    // Stabs on the accents of the riff.
    if (sec === 'a' || sec === 'a2') stab.line(bar, `${c.stab}:.75s r:.75 ${c.stab}:.5s r:2`, { vel: 0.85 });
    if (sec === 'a3') stab.line(bar, `${c.stab}:.75s r:.75 ${c.stab}:.5s r:.75 ${c.stab}:.75s r:.5`, { vel: 0.9 });
    if (sec === 'b' && bar % 2 === 1) stab.line(bar, `${c.stab}:1.5 r:2.5`, { vel: 0.8 });

    // Drums.
    if (sec === 'rumble') drums(bar, bar <= 2 ? 'X.......X.....x.' : tresillo, 0.8 + bar * 0.05);
    // Breakdown: two bars of drums alone, then the riff comes back.
    if (sec === 'break' && bar < 31) {
      drums(bar, bar === 29 ? 'X..x..x.X..x..x.' : 'X..x..x.X.x.x.xx', 0.9);
      tom.grid(bar, '..x....x..x...x.', { note: 'D3', vel: 0.7 });
    }
    if (sec === 'a' || sec === 'a2' || sec === 'a3' || (sec === 'break' && bar >= 31)) {
      drums(bar, tresillo);
      kick.grid(bar, sec === 'a3' ? 'x..x..x.x..x..x.' : 'x.......x.......');
      shime.grid(bar, sec === 'a' ? 'x.x.x.x.x.x.x.x.' : 'xoxoxoxoxoxoxoxo', { vel: sec === 'break' ? 0.7 : 0.9 });
      if ((sec === 'a2' || sec === 'a3') && bar % 8 !== 0) hit(bar, '....x.......x...');
    }
    if (sec === 'b') {
      drums(bar, 'X.......X.....x.', 0.95);
      hit(bar, '........x.......', 0.9);
      shime.grid(bar, 'x...x...x...x...', { vel: 0.7 });
    }
  });

  // The loop lands on D: one hit from the band, then the rumble and the drone under the drums.
  bass.line(1, 'D2:1.5> r:2.5');
  stab.line(1, '[A3 D4 F4]:.75s> r:3.25', { vel: 0.9 });
  crash.line(1, 'C5:4', { vel: 0.7 });
  rumble.line(1, 'C3:8', { vel: 0.9 });
  rumble.line(29, 'C3:8', { vel: 0.8 });
  drone.line(1, 'D2:16', { vel: 0.8 });
  drone.line(29, 'D2:12', { vel: 0.7 });

  // Fills and cymbals.
  hit(4, '............x.xx', 0.8);
  tom.grid(4, '........x..x..x.', { vel: 0.9 });
  stab.line(4, '[Bb3 Eb4 G4]:.75s> r:.75 [Bb3 Eb4 G4]:.5s r:.75 [Bb3 Eb4 G4]:.75s r:.5', { vel: 0.85 });
  hit(12, '............xxxx', 0.8);
  hit(20, '........x.x.xxxx', 0.9);
  tom.grid(20, '........x..x..x.', { note: 'D3', vel: 0.9 });
  tom.grid(28, 'x..x..x.x.x.x.x.', { vel: 0.9 });
  hit(28, '........x.x.xxxx', 0.8);
  hit(31, '........x...x...', 0.7);
  hit(32, 'x.x.x.x.xxxxxxxx', 0.85);
  tom.grid(32, '........x..x..x.', { note: 'D3', vel: 0.9 });
  hit(40, '........x.x.xxxx', 0.9);
  for (const bar of [5, 13, 21, 33, 41]) crash.line(bar, 'C5:4', { vel: bar === 21 ? 0.8 : 1 });
  for (const bar of [12, 28, 32]) swell.line(bar, 'r:1 C5:3', { vel: 0.8 });

  // A: the motif twists around D through the flat second, then climbs the same shape over Eb.
  const themeA = `A4:.5 D5:.5 Eb5:.75 D5:.75 C5:.5 D5:1 | F5:.75 Eb5:.75 D5:.5 A4:2 | Bb4:.5 Eb5:.5 F5:.75 Eb5:.75 D5:.5 Eb5:1 | G5:.75 F5:.75 Eb5:.5 D5:2 |
    D5:.5 F5:.5 Bb5:1 A5:.5 G5:.5 F5:1 | Eb5:.5 G5:.5 C6:1 Bb5:.5 G5:.5 Eb5:1 | D5:.75 F5:.75 A5:.5 G5:.75 F5:.75 Eb5:.5 | G5:1 F5:.5 Eb5:2.5 |`;
  lead.line(5, themeA);
  lead.line(13, themeA, { vel: 1.05 });
  lead.line(33, themeA, { vel: 1.1 });
  // A': a brass line holds up the theme from below.
  brass.line(13, 'D4:3 F4:1 | A4:2 G4:1 F4:1 | G4:3 Bb4:1 | A4:4 | F4:3 Bb4:1 | G4:2 Eb4:2 | F4:2 A4:2 | G4:4 |', { vel: 0.8 });
  // A'': the brass doubles the theme an octave below.
  brass.line(33, themeA, { vel: 0.85, transpose: -12 });

  // B: half time. The brass sings, climbing chord by chord; the lead throws down embers between its phrases.
  brass.line(
    21,
    `F4:1 Bb4:1 D5:2 | C5:1 D5:.5 C5:.5 Bb4:2 | G4:1 C5:1 Eb5:2 | D5:1 Eb5:.5 D5:.5 C5:2 |
     Bb4:1 D5:1 G5:2 | F5:1 G5:.5 F5:.5 D5:2 | Eb5:1 G5:1 Bb5:2 | Bb5:1 G5:.5 F5:.5 Eb5:1 D5:1 |`,
    { vel: 1.05 },
  );
  lead.line(22, 'r:2 Bb5:.25 A5:.25 G5:.25 F5:.25 D5:1', { vel: 0.8 });
  lead.line(24, 'r:2 C6:.25 Bb5:.25 G5:.25 Eb5:.25 C5:1', { vel: 0.8 });
  lead.line(26, 'r:2 D6:.25 C6:.25 Bb5:.25 G5:.25 D5:1', { vel: 0.8 });

  // Breakdown: the motif's head, twice, the second time higher.
  lead.line(31, 'A4:.5 D5:.5 Eb5:.75 D5:.75 C5:.5 D5:1 | Bb4:.5 Eb5:.5 F5:.75 Eb5:.75 D5:.5 Eb5:1 |', { vel: 0.9 });

  // Turnaround: everyone in unison, falling into Eb.
  const turn = 'G5:.75 G5:.75 F5:.5 D5:2 | Bb5:.75 Bb5:.75 G5:.5 F5:2 | C6:.75 C6:.75 Bb5:.5 G5:2 | F5:.75 Eb5:.75 D5:.5 Eb5:2 |';
  lead.line(41, turn, { vel: 1.05 });
  brass.line(41, turn, { vel: 0.9, transpose: -12 });
  for (const bar of [41, 42, 43, 44]) {
    const c = chords[prog[bar - 1]];
    bass.line(bar, `${c.root}:.75> ${c.root}:.75 ${c.root}:.5 ${c.root}:2`);
    stab.line(bar, `${c.stab}:.75s> ${c.stab}:.75s ${c.stab}:.5s r:2`);
    drums(bar, bar === 44 ? 'X..x..x.x.x.xxxx' : 'X..x..x.........');
    kick.grid(bar, 'x..x..x.........');
  }
  hit(44, '........x.x.xxxx', 0.9);

  return s;
}
