/**
 * "Into the Depths" - battle theme. E minor, 126 BPM.
 *
 * The title motif a tone higher (E F# G B) over a driving bass. The loop
 * breathes: a thin intro, two verses, a half-time middle that quotes the title
 * theme's second strain, then the verses again with a second voice.
 *
 *   bars  1-4   intro        Em Em Em B        bass, plucked arpeggio, drums enter
 *   bars  5-12  A1           Em Em C D / Em Em C B
 *   bars 13-20  A2           Em G C D / Em G Am B
 *   bars 21-28  B (half)     G D Em Bm / C G Am B   the title's second strain
 *   bars 29-36  build        C D Em Em / C D B B
 *   bars 37-52  A1 + A2      with a second voice and busier hats
 *   bars 53-56  turnaround   Em D C B          unison hits, arpeggio back to the top
 */
import { chord, low, pick, seq, stack, type Chord } from '../arrange.ts';
import { BASS_DRIVE, CRASH, FLUTE, HARMONY, HAT, HAT_OPEN, KICK, LEAD_BRIGHT, PAD, PLUCK, SNARE, SNARE_BODY, STAB, TOM } from '../patches.ts';
import { Song } from '../song.ts';

export function battle(): Song {
  const s = new Song({
    id: 'battle',
    name: 'Into the Depths',
    bpm: 126,
    beatsPerBar: 4,
    bars: 56,
    key: 'E minor (harmonic at cadences)',
    scale: ['E', 'F#', 'G', 'A', 'B', 'C', 'D', 'D#'],
    lufs: -17,
    fx: { delayBeats: 0.75, delayFeedback: 0.26, delayLevel: 0.8, reverbSize: 0.6, reverbDamp: 0.5, reverbLevel: 0.9, lowpassHz: 11000 },
  });

  const Em = chord('E2', 'min', '[G3 B3 E4]');
  const G = chord('G2', 'maj', '[G3 B3 D4]');
  const C = chord('C2', 'maj', '[G3 C4 E4]');
  const D = chord('D2', 'maj', '[F#3 A3 D4]');
  const Am = chord('A1', 'min', '[A3 C4 E4]');
  const B = chord('B1', 'maj', '[F#3 B3 D#4]');
  const Bm = chord('B1', 'min', '[F#3 B3 D4]');
  const a1 = [Em, Em, C, D, Em, Em, C, B];
  const a2 = [Em, G, C, D, Em, G, Am, B];
  const prog: Chord[] = [Em, Em, Em, B, ...a1, ...a2, G, D, Em, Bm, C, G, Am, B, C, D, Em, Em, C, D, B, B, ...a1, ...a2, Em, D, C, B];

  const lead = s.track('lead', LEAD_BRIGHT, { gain: 0.2, pan: -0.05, delay: 0.22, reverb: 0.25 });
  const second = s.track('second voice', HARMONY, { gain: 0.12, pan: 0.3, delay: 0.12, reverb: 0.25 });
  const flute = s.track('flute', FLUTE, { gain: 0.22, pan: 0.08, delay: 0.25, reverb: 0.4 });
  const pluck = s.track('pluck', PLUCK, { gain: 0.18, pan: -0.35, delay: 0.3, reverb: 0.2 });
  const stab = s.track('stab', STAB, { gain: 0.15, pan: 0.2, reverb: 0.3 });
  const pad = s.track('pad', PAD, { gain: 0.07, reverb: 0.4 }, { gate: 1 });
  const bass = s.track('bass', BASS_DRIVE, { gain: 0.15 });
  const kick = s.track('kick', KICK, { gain: 0.4 }, { drum: 'A1' });
  const snare = s.track('snare', SNARE, { gain: 0.27, pan: 0.05, reverb: 0.25 }, { drum: 'C5' });
  const snareBody = s.track('snare body', SNARE_BODY, { gain: 0.2, pan: 0.05 }, { drum: 'A3' });
  const hat = s.track('hat', HAT, { gain: 0.22, pan: 0.3 }, { drum: 'C5' });
  const openHat = s.track('open hat', HAT_OPEN, { gain: 0.15, pan: 0.3, reverb: 0.15 }, { drum: 'C5' });
  const tom = s.track('tom', TOM, { gain: 0.24, pan: -0.2, reverb: 0.3 }, { drum: 'A2' });
  const crash = s.track('crash', CRASH, { gain: 0.24, pan: -0.1, reverb: 0.4 }, { drum: 'C5' });

  const hit = (bar: number, pattern: string, vel = 1) => {
    snare.grid(bar, pattern, { vel });
    snareBody.grid(bar, pattern, { vel });
  };
  const section = (bar: number) => (bar <= 4 ? 'intro' : bar <= 20 ? 'a' : bar <= 28 ? 'half' : bar <= 36 ? 'build' : bar <= 52 ? 'a3' : 'turn');
  const fills = new Set([4, 12, 20, 36, 44, 52]);

  prog.forEach((c, i) => {
    const bar = i + 1;
    const sec = section(bar);
    const b = low(c);

    // Bass.
    if (sec === 'intro') bass.line(bar, bar <= 2 ? `${b.r}:1.5 ${b.r}:1.5 ${b.r}:1` : seq([b.r, b.r, b.r, b.r, b.r, b.r, b.o, b.r], 0.5), { vel: 0.85 });
    if (sec === 'a' || sec === 'a3') bass.line(bar, seq([b.r, b.r, b.o, b.r, b.r, b.o, b.r, b.f], 0.5));
    if (sec === 'half') bass.line(bar, `${b.r}:1.5 ${b.r}:.5 ${b.o}:1 ${b.f}:1`, { vel: 0.8 });
    if (sec === 'build') bass.line(bar, seq([b.r, b.r, b.r, b.r, b.r, b.r, b.f, b.o], 0.5));
    if (sec === 'turn' && bar < 56) bass.line(bar, `${b.r}:1.5> ${b.r}:1.5 ${b.o}:1`);

    // Harmony: pad underneath, plucked arpeggio or off-beat stabs on top.
    if (sec !== 'turn') pad.line(bar, `${c.pad}:4`, { vel: sec === 'half' ? 1.1 : 0.9 });
    if (sec === 'intro' || sec === 'a') pluck.line(bar, seq(pick(stack(c, 1), [0, 1, 2, 3, 4, 3, 2, 1]), 0.5), { vel: sec === 'intro' ? 0.9 : 0.75 });
    if (sec === 'half') pluck.line(bar, seq(pick(stack(c, 1), [0, 2, 3, 4]), 1), { vel: 0.8, gate: 1 });
    if (sec === 'build') stab.line(bar, `${c.pad}:1.5s ${c.pad}:1.5s ${c.pad}:1s`, { vel: 0.8 + (bar - 29) * 0.04 });
    if (sec === 'a3') {
      stab.line(bar, `r:1 ${c.pad}:1s r:1.5 ${c.pad}:.5s`, { vel: 0.9 });
      pluck.line(bar, seq(pick(stack(c, 1), [0, 1, 2, 3, 4, 3, 2, 1]), 0.5), { vel: 0.6 });
    }
    if (sec === 'turn' && bar < 56) stab.line(bar, `${c.pad}:1.5s> ${c.pad}:1.5s ${c.pad}:1s`);

    // Drums.
    if (sec === 'intro') {
      hat.grid(bar, 'x.x.x.x.x.x.x.x.', { vel: 0.8 });
      if (bar >= 3) kick.grid(bar, 'x.......x.......');
    }
    if (sec === 'a' || sec === 'a3' || sec === 'build') {
      kick.grid(bar, bar % 2 ? 'x.....x.x.......' : 'x.....x.x.....x.');
      if (!fills.has(bar)) hit(bar, '....x.......x...');
      hat.grid(bar, sec === 'a3' ? 'XoxoXoxoXoxoXoxo' : 'X.x.X.x.X.x.X.x.', { vel: sec === 'a3' ? 0.9 : 1 });
      if (sec !== 'build' && bar % 2 === 0) openHat.grid(bar, '..............x.');
    }
    if (sec === 'half') {
      kick.grid(bar, 'x.........x.....', { vel: 0.85 });
      hit(bar, '........x.......', 0.8);
      hat.grid(bar, 'x...x...x...x...', { vel: 0.9 });
    }
    if (sec === 'turn' && bar < 56) {
      kick.grid(bar, 'x.....x.....x...');
      hit(bar, 'x.....x.....x...', 0.9);
    }
  });

  // Fills into each new section.
  hit(4, '....x.......x.xx');
  hit(12, '....x.......xxxx', 0.9);
  hit(20, '....x.....x.x.xx');
  tom.grid(20, '............x.x.', { note: 'C3', vel: 0.8 });
  hit(36, 'x.x.x.x.xxxxxxxx', 0.85);
  tom.grid(36, '........x.x.x.x.', { vel: 0.9 });
  hit(44, '....x.......xxxx', 0.9);
  hit(52, '....x.....x.x.xx');
  tom.grid(52, '........x...x.x.', { note: 'C3', vel: 0.8 });
  hit(56, 'x.x.x.x.x.xxxxxx', 0.9);
  tom.grid(56, 'x...x...x.x.x.x.', { vel: 0.9 });
  kick.grid(56, 'x...x...x...x...');
  bass.line(56, 'B1:.5 B1:.5 B1:.5 B1:.5 B1:.5 B1:.5 D#2:.5 F#2:.5');
  for (const bar of [5, 13, 21, 29, 37, 45, 53]) crash.line(bar, 'C5:4', { vel: bar === 21 ? 0.7 : 1 });
  crash.line(1, 'C5:4', { vel: 0.6 });

  // A1: the motif, answered, then lifted over the relative major chords.
  const themeA1 = `E5:1.5 F#5:.5 G5:1 B5:1 | A5:1.5 G5:.5 E5:2 | C6:1.5 B5:.5 G5:1 E5:1 | F#5:1.5 G5:.5 A5:2 |
    E5:1.5 F#5:.5 G5:1 B5:1 | D6:1.5 B5:.5 G5:1 B5:1 | C6:1 B5:.5 A5:.5 G5:1 E5:1 | F#5:2 D#5:1 B4:1 |`;
  const secondA1 = `B4:1.5 D5:.5 E5:1 G5:1 | E5:1.5 E5:.5 B4:2 | G5:1.5 G5:.5 E5:1 C5:1 | D5:1.5 E5:.5 F#5:2 |
    B4:1.5 D5:.5 E5:1 G5:1 | B5:1.5 G5:.5 E5:1 G5:1 | A5:1 G5:.5 F#5:.5 E5:1 C5:1 | D#5:2 B4:1 F#4:1 |`;
  // A2: starts from the top of the motif and comes down, busier.
  const themeA2 = `B5:1.5 A5:.5 G5:1 E5:1 | D5:1 G5:.5 A5:.5 B5:2 | C6:1.5 B5:.5 G5:1 E5:1 | F#5:.5 G5:.5 A5:1 D6:2 |
    E6:1.5 D6:.5 B5:1 G5:1 | A5:.5 B5:.5 D6:1 B5:2 | C6:1 B5:.5 A5:.5 E5:1 A5:1 | B5:1.5 A5:.5 F#5:1 D#5:1 |`;
  const secondA2 = `G5:1.5 F#5:.5 E5:1 B4:1 | B4:1 D5:.5 F#5:.5 G5:2 | G5:1.5 G5:.5 E5:1 C5:1 | D5:.5 E5:.5 F#5:1 A5:2 |
    B5:1.5 B5:.5 G5:1 E5:1 | F#5:.5 G5:.5 B5:1 G5:2 | A5:1 G5:.5 E5:.5 C5:1 E5:1 | F#5:1.5 F#5:.5 D#5:1 B4:1 |`;
  lead.line(5, themeA1);
  lead.line(13, themeA2);
  lead.line(37, themeA1, { vel: 1.12 });
  second.line(37, secondA1, { vel: 1.1 });
  lead.line(45, themeA2, { vel: 1.12 });
  second.line(45, secondA2, { vel: 1.1 });

  // B: the title theme's second strain, a tone up, sung by the flute at half speed.
  flute.line(
    21,
    `B5:2 D6:1 B5:1 | A5:3 F#5:1 | G5:2 B5:1 G5:1 | F#5:3 D5:1 |
     E5:1 G5:1 C6:1.5 B5:.5 | B5:2 A5:1 G5:1 | A5:1 C6:1 E6:1.5 D6:.5 | D#6:2 B5:1 F#5:1 |`,
  );
  lead.line(22, 'r:1 D5:.5 F#5:.5 A5:1 r:1', { vel: 0.55 });
  lead.line(24, 'r:1 B4:.5 D5:.5 F#5:1 r:1', { vel: 0.55 });

  // Build: rising sequence, then the dominant.
  lead.line(
    29,
    `E5:.5 G5:.5 C6:1 E5:.5 G5:.5 C6:1 | F#5:.5 A5:.5 D6:1 F#5:.5 A5:.5 D6:1 | G5:.5 B5:.5 E6:1 D6:1 B5:1 | B5:3 r:1 |
     C6:1.5 B5:.5 G5:1 E5:1 | D6:1.5 C6:.5 A5:1 F#5:1 | B5:1 D#6:1 F#6:2 | B5:.5 D#6:.5 F#6:.5 D#6:.5 B5:.5 F#5:.5 D#5:1 |`,
    { vel: 0.95 },
  );
  second.line(33, 'G5:1.5 G5:.5 E5:1 C5:1 | A5:1.5 A5:.5 F#5:1 D5:1 | F#5:1 B5:1 D#6:2 |', { vel: 0.9 });

  // Turnaround: everyone on the same hits, then an arpeggio up the dominant.
  lead.line(53, 'E5:1.5> B4:1.5 E5:1 | D5:1.5> A4:1.5 D5:1 | C5:1.5> G4:1.5 C5:1 | B4:.5 D#5:.5 F#5:.5 B5:.5 D#6:.5 B5:.5 F#5:.5 D#5:.5 |');
  second.line(53, 'G4:1.5> E4:1.5 G4:1 | F#4:1.5> D4:1.5 F#4:1 | E4:1.5> C4:1.5 E4:1 |');

  return s;
}
