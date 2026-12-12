/**
 * "Embers" - the calm track for the camp and the menus between fights. F major, 72 BPM.
 *
 * The title motif turned major (F G A C) and slowed down, over a picked lute.
 *
 *   bars  1-8   A     F C/E Dm Bb / F C Bb C       flute
 *   bars  9-16  B     Dm Am Bb F / Gm Dm Bb C      lower and quieter, bells answer
 *   bars 17-24  A'    F C/E Dm Bb / F C Bb-C F     flute with a second voice, pickup back to bar 1
 */
import { chord, pick, seq, stack, type Chord } from '../arrange.ts';
import { BASS, FLUTE, GLINT, HARMONY, PAD_GLASS, PLUCK, SHAKER } from '../patches.ts';
import { noteName, Song } from '../song.ts';

export function camp(): Song {
  const s = new Song({
    id: 'camp',
    name: 'Embers',
    bpm: 72,
    beatsPerBar: 4,
    bars: 24,
    key: 'F major',
    scale: ['F', 'G', 'A', 'Bb', 'C', 'D', 'E'],
    lufs: -18,
    fx: { delayBeats: 1, delayFeedback: 0.3, delayLevel: 0.8, reverbSize: 0.8, reverbDamp: 0.5, reverbLevel: 1.2, lowpassHz: 10000 },
  });

  const F = chord('F2', 'maj', '[A3 C4 F4]');
  const C = chord('C2', 'maj', '[G3 C4 E4]');
  const Dm = chord('D2', 'min', '[A3 D4 F4]');
  const Bb = chord('Bb1', 'maj', '[Bb3 D4 F4]');
  const Am = chord('A1', 'min', '[A3 C4 E4]');
  const Gm = chord('G2', 'min', '[Bb3 D4 G4]');
  // One chord per bar; a bass note that is not the root is given by name (C/E).
  const prog: [Chord, string?][] = [
    [F], [C, 'E2'], [Dm], [Bb], [F], [C], [Bb], [C],
    [Dm], [Am], [Bb], [F], [Gm], [Dm], [Bb], [C],
    [F], [C, 'E2'], [Dm], [Bb], [F], [C], [Bb], [F],
  ];

  const flute = s.track('flute', FLUTE, { gain: 0.3, pan: -0.06, delay: 0.25, reverb: 0.45 });
  const second = s.track('second voice', HARMONY, { gain: 0.08, pan: 0.3, delay: 0.2, reverb: 0.45 });
  const lute = s.track('lute', PLUCK, { gain: 0.24, pan: -0.25, delay: 0.18, reverb: 0.35 }, { gate: 1 });
  const glint = s.track('glint', GLINT, { gain: 0.17, pan: 0.35, delay: 0.5, reverb: 0.6 });
  const pad = s.track('pad', PAD_GLASS, { gain: 0.06, reverb: 0.5 }, { gate: 1 });
  const bass = s.track('bass', BASS, { gain: 0.2, reverb: 0.05 });
  const shaker = s.track('shaker', SHAKER, { gain: 0.26, pan: 0.3, reverb: 0.3 }, { drum: 'C5' });

  prog.forEach(([c, slash], i) => {
    const bar = i + 1;
    const part = bar <= 8 ? 'a' : bar <= 16 ? 'b' : 'a2';
    const root = slash ?? noteName(c.root);
    const fifth = noteName(c.root + 7);
    if (bar === 23) {
      // Bb for two beats, then C: the cadence home.
      pad.line(bar, '[Bb3 D4 F4]:2 [G3 C4 E4]:2');
      lute.line(bar, 'Bb2:.5 F3:.5 Bb3:.5 D4:.5 C3:.5 G3:.5 C4:.5 E4:.5');
      bass.line(bar, 'Bb1:2 C2:2');
      return;
    }
    pad.line(bar, `${c.pad}:4`, { vel: part === 'b' ? 0.85 : 1 });
    // Picked pattern: root, then the upper strings rocking.
    lute.line(bar, seq(pick(stack(c, 1), part === 'b' ? [0, 2, 3, 2, 1, 2, 3, 2] : [0, 1, 2, 3, 4, 3, 2, 3]), 0.5), { vel: part === 'b' ? 0.85 : 1 });
    bass.line(bar, part === 'b' ? `${root}:4` : `${root}:3 ${fifth}:1`, { vel: part === 'b' ? 0.85 : 1 });
    if (part !== 'b') shaker.grid(bar, '....o.....o.o...', { vel: part === 'a2' ? 1 : 0.8 });
  });

  // A: the motif in the major, a long answer, and a half close on C.
  const themeA = `F5:1.5 G5:.5 A5:1 C6:1 | Bb5:1.5 A5:.5 G5:2 | A5:1.5 G5:.5 F5:1 D5:1 | F5:3 D5:1 |
    F5:1.5 G5:.5 A5:1 C6:1 | D6:1.5 C6:.5 G5:2 | Bb5:1 A5:1 F5:1 D5:1 | E5:1.5 F5:.5 G5:2 |`;
  flute.line(1, themeA);

  // B: the relative minor, lower; the flute leaves room and small bells answer.
  flute.line(
    9,
    `D5:1 F5:1 A5:2 | C6:1.5 A5:.5 E5:2 | D5:1 F5:1 Bb5:2 | A5:1.5 G5:.5 F5:2 |
     G5:1 Bb5:1 D6:2 | C6:1.5 A5:.5 F5:1 A5:1 | Bb5:1.5 A5:.5 F5:1 D5:1 | E5:1 G5:1 C6:2 |`,
    { vel: 0.85 },
  );
  glint.line(9, 'r:3 A6:1 | r:3.5 E6:.5 | r:3 F6:1 | r:2.5 C6:.5 A5:1 | r:3 D6:1 | r:3.5 F6:.5 | r:3 Bb5:1 | r:2 G6:1 E6:1 |');

  // A': the theme again with a voice a third or sixth below, and the close that leads back.
  const themeA2 = `F5:1.5 G5:.5 A5:1 C6:1 | Bb5:1.5 A5:.5 G5:2 | A5:1.5 G5:.5 F5:1 D5:1 | F5:3 D5:1 |
    F5:1.5 G5:.5 A5:1 C6:1 | D6:1.5 C6:.5 G5:1 E5:1 | F5:1 D5:1 E5:1 G5:1 | F5:3 C5:1 |`;
  flute.line(17, themeA2);
  second.line(
    17,
    `A4:1.5 C5:.5 F5:1 A5:1 | G5:1.5 E5:.5 E5:2 | F5:1.5 E5:.5 D5:1 A4:1 | D5:3 Bb4:1 |
     A4:1.5 C5:.5 F5:1 A5:1 | G5:1.5 G5:.5 E5:1 C5:1 | D5:1 Bb4:1 C5:1 E5:1 | A4:3 r:1 |`,
  );
  glint.line(20, 'r:2 D6:.5 F6:.5 Bb6:1', { vel: 0.8 });
  glint.line(24, 'r:1 C6:.5 F6:.5 A6:1 r:1', { vel: 0.8 });

  return s;
}
