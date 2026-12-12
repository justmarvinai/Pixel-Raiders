/**
 * "The Warden Below" - boss theme. D minor, 150 BPM.
 *
 * The title motif in its home key, but faster, over a galloping bass, with the
 * flat sixth (Bb) and the Neapolitan chord (Eb) leaning on it.
 *
 *   bars  1-4   intro      Dm Dm Dm A          gallop, timpani, stabs
 *   bars  5-20  A          Dm Dm Bb A / Dm Dm Gm A / Dm C Bb A / Gm Dm Eb A
 *   bars 21-28  B          Bb C Dm Dm / Bb C A A      the one bright moment
 *   bars 29-44  A again    with a second voice and four-on-the-floor kick
 *   bars 45-48  bridge     Dm Bb Eb A          motif in the bass register, run down to the top
 */
import { chord, low, seq, type Chord } from '../arrange.ts';
import { BASS_DRIVE, CRASH, HARMONY, HAT, KICK, LEAD_BRIGHT, PAD, SNARE, SNARE_BODY, STAB, SWELL, TIMPANI, TOM } from '../patches.ts';
import { Song } from '../song.ts';

export function boss(): Song {
  const s = new Song({
    id: 'boss',
    name: 'The Warden Below',
    bpm: 150,
    beatsPerBar: 4,
    bars: 48,
    key: 'D minor (harmonic, with the Neapolitan Eb)',
    scale: ['D', 'E', 'F', 'G', 'A', 'Bb', 'C', 'C#', 'Eb'],
    lufs: -16.5,
    fx: { delayBeats: 0.75, delayFeedback: 0.24, delayLevel: 0.7, reverbSize: 0.66, reverbDamp: 0.55, reverbLevel: 0.9, lowpassHz: 10500 },
  });

  const Dm = chord('D2', 'min', '[A3 D4 F4]');
  const Bb = chord('Bb1', 'maj', '[Bb3 D4 F4]');
  const A = chord('A1', 'maj', '[A3 C#4 E4]');
  const Gm = chord('G2', 'min', '[Bb3 D4 G4]');
  const C = chord('C2', 'maj', '[G3 C4 E4]');
  const Eb = chord('Eb2', 'maj', '[Bb3 Eb4 G4]');
  const a = [Dm, Dm, Bb, A, Dm, Dm, Gm, A, Dm, C, Bb, A, Gm, Dm, Eb, A];
  const prog: Chord[] = [Dm, Dm, Dm, A, ...a, Bb, C, Dm, Dm, Bb, C, A, A, ...a, Dm, Bb, Eb, A];

  const lead = s.track('lead', LEAD_BRIGHT, { gain: 0.23, pan: -0.05, delay: 0.2, reverb: 0.28 });
  const second = s.track('second voice', HARMONY, { gain: 0.13, pan: 0.3, delay: 0.1, reverb: 0.28 });
  const stab = s.track('stab', STAB, { gain: 0.18, pan: 0.15, reverb: 0.35 });
  const pad = s.track('pad', PAD, { gain: 0.075, reverb: 0.45 }, { gate: 1 });
  const bass = s.track('bass', BASS_DRIVE, { gain: 0.15 }, { gate: 0.8 });
  const timp = s.track('timpani', TIMPANI, { gain: 0.4, pan: -0.15, reverb: 0.4 }, { gate: 1 });
  const kick = s.track('kick', KICK, { gain: 0.36 }, { drum: 'A1' });
  const snare = s.track('snare', SNARE, { gain: 0.27, pan: 0.05, reverb: 0.3 }, { drum: 'C5' });
  const snareBody = s.track('snare body', SNARE_BODY, { gain: 0.2, pan: 0.05 }, { drum: 'A3' });
  const hat = s.track('hat', HAT, { gain: 0.25, pan: 0.3 }, { drum: 'C5' });
  const tom = s.track('tom', TOM, { gain: 0.24, pan: -0.2, reverb: 0.3 }, { drum: 'A2' });
  const crash = s.track('crash', CRASH, { gain: 0.26, pan: -0.1, reverb: 0.45 }, { drum: 'C5' });
  const swell = s.track('swell', SWELL, { gain: 0.3, reverb: 0.5 }, { drum: 'C5', gate: 1 });

  const hit = (bar: number, pattern: string, vel = 1) => {
    snare.grid(bar, pattern, { vel });
    snareBody.grid(bar, pattern, { vel });
  };
  const section = (bar: number) => (bar <= 4 ? 'intro' : bar <= 20 ? 'a' : bar <= 28 ? 'b' : bar <= 44 ? 'a2' : 'bridge');
  const fills = new Set([4, 12, 20, 28, 36, 44, 48]);

  prog.forEach((c, i) => {
    const bar = i + 1;
    const sec = section(bar);
    const b = low(c);
    // The gallop: an eighth and two sixteenths on every beat.
    const gallop = (last: string) => [b.r, b.r, b.r, last].map((n) => `${n}:.5 ${n}:.25 ${n}:.25`).join(' ');

    if (sec === 'intro') bass.line(bar, gallop(b.r), { vel: 0.8 + bar * 0.05 });
    if (sec === 'a' || sec === 'a2') bass.line(bar, gallop(bar % 2 ? b.r : b.f));
    if (sec === 'b') bass.line(bar, seq([b.r, b.o, b.r, b.o, b.r, b.o, b.f, b.o], 0.5), { vel: 0.95 });
    if (sec === 'bridge' && bar < 47) bass.line(bar, gallop(b.r));
    if (bar === 47) bass.line(bar, seq([b.r, b.r, b.r, b.r, b.r, b.r, b.r, b.r], 0.5));

    pad.line(bar, `${c.pad}:4`, { vel: sec === 'b' ? 1.25 : 0.95 });
    // Stabs in 3+3+2 push against the straight gallop.
    if (sec === 'intro' && bar >= 3) stab.line(bar, `${c.pad}:1.5s ${c.pad}:1.5s ${c.pad}:1s`, { vel: 0.8 });
    if (sec === 'a') stab.line(bar, `${c.pad}:1.5s ${c.pad}:1.5s ${c.pad}:1s`, { vel: 0.75 });
    if (sec === 'a2') stab.line(bar, `${c.pad}:1.5s ${c.pad}:1s ${c.pad}:.5s ${c.pad}:1s`, { vel: 0.85 });
    if (sec === 'b') stab.line(bar, `${c.pad}:2 ${c.pad}:2`, { vel: 0.7 });

    if (sec === 'intro') {
      hat.grid(bar, 'x.x.x.x.x.x.x.x.', { vel: 0.8 });
      if (bar >= 3) kick.grid(bar, 'x.......x.......');
    }
    if (sec === 'a') {
      kick.grid(bar, bar % 2 ? 'x.....x.x.......' : 'x.....x.x...x...');
      if (!fills.has(bar)) hit(bar, '....x.......x...');
      hat.grid(bar, 'X.x.X.x.X.x.X.x.');
    }
    if (sec === 'b') {
      kick.grid(bar, 'x.......x.x.....');
      if (!fills.has(bar)) hit(bar, '....x.......x...', 0.9);
      hat.grid(bar, 'x.x.x.x.x.x.x.x.', { vel: 0.9 });
    }
    if (sec === 'a2') {
      kick.grid(bar, 'x...x...x...x...');
      if (!fills.has(bar)) hit(bar, '....x.......x...');
      hat.grid(bar, 'XoxoXoxoXoxoXoxo', { vel: 0.9 });
    }
    if (sec === 'bridge' && bar < 48) {
      kick.grid(bar, 'x.......x.......');
      hat.grid(bar, 'x.x.x.x.x.x.x.x.', { vel: 0.8 });
    }
  });

  // Timpani on the roots of each phrase, rolls and tom fills at the joins.
  for (const [bar, note] of [[1, 'D2'], [3, 'D2'], [5, 'D2'], [9, 'D2'], [13, 'D2'], [17, 'G2'], [21, 'Bb2'], [25, 'Bb2'], [29, 'D2'], [33, 'D2'], [37, 'D2'], [41, 'G2'], [45, 'D2'], [46, 'Bb2'], [47, 'Eb2']] as const) {
    timp.line(bar, `${note}:4`, { vel: bar <= 3 ? 0.8 : 1 });
  }
  hit(4, '....x.......x.xx');
  timp.line(4, 'A2:2 A2:.5< A2:.5< A2:.5 A2:.5>');
  hit(12, '....x.......xxxx', 0.9);
  hit(20, '....x.....x.xxxx');
  tom.grid(20, '........x...x.x.', { note: 'D3', vel: 0.85 });
  hit(28, 'x.x.x.x.xxxxxxxx', 0.6);
  timp.line(28, 'A2:1 A2:1 A2:.5 A2:.5 A2:.5 A2:.5>', { vel: 0.7 });
  hit(36, '....x.......xxxx', 0.9);
  hit(44, '....x.....x.xxxx');
  tom.grid(44, '........x...x.x.', { note: 'D3', vel: 0.85 });
  hit(48, 'x...x...x.x.xxxx', 0.9);
  tom.grid(48, 'x.x.x.x.x.x.x.x.', { vel: 0.8 });
  kick.grid(48, 'x...x...x...x...');
  bass.line(48, 'A2:.5 G2:.5 F2:.5 E2:.5 D2:.5 C#2:.5 Bb1:.5 A1:.5');
  for (const bar of [1, 5, 13, 21, 29, 37, 45]) crash.line(bar, 'C5:4', { vel: bar === 1 ? 0.7 : 1 });
  swell.line(4, 'r:1 C5:3', { vel: 0.8 });
  swell.line(28, 'r:1 C5:3', { vel: 0.8 });

  // A: the motif, then the neighbour-note figure around the flat sixth.
  const themeA = `D5:1.5 E5:.5 F5:1 A5:1 | A5:.5 Bb5:.5 A5:.5 F5:.5 D5:2 | D5:1.5 F5:.5 Bb5:1 D6:1 | C#6:2 A5:1 E5:1 |
    D5:1.5 E5:.5 F5:1 A5:1 | D6:1.5 C6:.5 A5:1 F5:1 | G5:1 Bb5:.5 D6:.5 Bb5:1 G5:1 | A5:1.5 G5:.5 E5:1 C#5:1 |
    D6:1.5 A5:.5 F5:1 A5:1 | C6:1.5 G5:.5 E5:1 G5:1 | Bb5:1.5 F5:.5 D5:1 F5:1 | A5:1 G5:.5 F5:.5 E5:1 C#5:1 |
    D5:.5 G5:.5 Bb5:1 A5:1 G5:1 | F5:.5 A5:.5 D6:1 C6:1 A5:1 | G5:.5 Bb5:.5 Eb6:1 D6:1 Bb5:1 | A5:1 C#6:1 E6:2 |`;
  const secondA = `A4:1.5 C#5:.5 D5:1 F5:1 | F5:.5 G5:.5 F5:.5 D5:.5 A4:2 | Bb4:1.5 D5:.5 F5:1 Bb5:1 | A5:2 E5:1 C#5:1 |
    A4:1.5 C#5:.5 D5:1 F5:1 | A5:1.5 A5:.5 F5:1 D5:1 | D5:1 G5:.5 Bb5:.5 G5:1 D5:1 | E5:1.5 E5:.5 C#5:1 A4:1 |
    A5:1.5 F5:.5 D5:1 F5:1 | G5:1.5 E5:.5 C5:1 E5:1 | F5:1.5 D5:.5 Bb4:1 D5:1 | E5:1 E5:.5 D5:.5 C#5:1 A4:1 |
    Bb4:.5 D5:.5 G5:1 F5:1 D5:1 | D5:.5 F5:.5 A5:1 A5:1 F5:1 | Eb5:.5 G5:.5 Bb5:1 Bb5:1 G5:1 | E5:1 A5:1 C#6:2 |`;
  lead.line(5, themeA);
  lead.line(29, themeA, { vel: 1.05 });
  second.line(29, secondA);

  // B: lifts into the major chords before the dominant drags it back.
  lead.line(
    21,
    `D6:2 Bb5:1 F5:1 | E6:2 C6:1 G5:1 | F6:1.5 E6:.5 D6:1 A5:1 | D6:3 r:1 |
     Bb5:1 D6:1 F6:2 | E6:1.5 D6:.5 C6:1 G5:1 | A5:1.5 Bb5:.5 A5:1 E5:1 | C#5:.5 E5:.5 A5:.5 C#6:.5 E6:2 |`,
  );
  second.line(21, 'F5:2 D5:1 Bb4:1 | G5:2 E5:1 C5:1 | A5:1.5 G5:.5 F5:1 D5:1 | F5:3 r:1 | D5:1 F5:1 Bb5:2 | G5:1.5 G5:.5 E5:1 C5:1 | E5:1.5 E5:.5 E5:1 C#5:1 |', { vel: 0.85 });

  // Bridge: the motif growled low, the Neapolitan climbing, then the scale falls back to bar 1.
  lead.line(45, 'D4:1.5 E4:.5 F4:1 A4:1 | Bb4:1.5 A4:.5 F4:1 D4:1 | Bb4:.5 Eb5:.5 G5:.5 Bb5:.5 Eb5:.5 G5:.5 Bb5:.5 Eb6:.5 | A5:.5 G5:.5 F5:.5 E5:.5 D5:.5 C#5:.5 Bb4:.5 A4:.5 |');
  second.line(45, 'D3:1.5 E3:.5 F3:1 A3:1 | Bb3:1.5 A3:.5 F3:1 D3:1 |', { vel: 1.1 });
  stab.line(45, '[A3 D4 F4]:1s> r:3 | [Bb3 D4 F4]:1s> r:3 | [Bb3 Eb4 G4]:1s> r:1 [Bb3 Eb4 G4]:1s r:1 | [A3 C#4 E4]:1s> r:3 |');

  return s;
}
