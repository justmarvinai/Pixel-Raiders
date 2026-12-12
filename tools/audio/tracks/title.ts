/**
 * "Raiders of the Rift" - main menu theme. D minor, 84 BPM.
 *
 * Home of the leitmotif the other tracks quote: a rising 1-2-3-5 call
 * (D E F A, dotted quarter - eighth - quarter - quarter) and a falling answer.
 *
 *   bars  1-4   intro      Dm Bb F C         harp and pad, bell pickup
 *   bars  5-12  A          Dm Bb F C / Dm Bb Gm A     theme on flute
 *   bars 13-20  A'         same chords, square lead with a second voice
 *   bars 21-28  B          F C Dm Am / Bb F Gm A      lyrical answer in the relative major
 *   bars 29-32  outro      Dm Bb Gm A        the motif on bells, thinning out into the loop
 */
import { chord, low, pick, seq, stack, type Chord } from '../arrange.ts';
import { BASS, BELL, CRASH, FLUTE, HARMONY, HARP, KICK, LEAD, PAD, SHAKER, SWELL, TIMPANI } from '../patches.ts';
import { Song } from '../song.ts';

export function title(): Song {
  const s = new Song({
    id: 'title',
    name: 'Raiders of the Rift',
    bpm: 84,
    beatsPerBar: 4,
    bars: 32,
    key: 'D minor (harmonic at cadences)',
    scale: ['D', 'E', 'F', 'G', 'A', 'Bb', 'C', 'C#'],
    lufs: -16.5,
    fx: { delayBeats: 0.75, delayFeedback: 0.32, delayLevel: 0.9, reverbSize: 0.78, reverbDamp: 0.45, reverbLevel: 1.1, lowpassHz: 11000 },
  });

  const Dm = chord('D2', 'min', '[A3 D4 F4]');
  const Bb = chord('Bb1', 'maj', '[Bb3 D4 F4]');
  const F = chord('F2', 'maj', '[A3 C4 F4]');
  const C = chord('C2', 'maj', '[G3 C4 E4]');
  const Gm = chord('G1', 'min', '[Bb3 D4 G4]');
  const A = chord('A1', 'maj', '[A3 C#4 E4]');
  const Am = chord('A1', 'min', '[A3 C4 E4]');
  // One chord per bar.
  const prog: Chord[] = [Dm, Bb, F, C, Dm, Bb, F, C, Dm, Bb, Gm, A, Dm, Bb, F, C, Dm, Bb, Gm, A, F, C, Dm, Am, Bb, F, Gm, A, Dm, Bb, Gm, A];

  const flute = s.track('flute', FLUTE, { gain: 0.3, pan: -0.08, delay: 0.22, reverb: 0.4 });
  const lead = s.track('lead', LEAD, { gain: 0.15, pan: 0.06, delay: 0.25, reverb: 0.3 });
  const second = s.track('second voice', HARMONY, { gain: 0.1, pan: 0.3, delay: 0.15, reverb: 0.3 });
  const bell = s.track('bell', BELL, { gain: 0.16, pan: 0.2, delay: 0.3, reverb: 0.55 });
  const harp = s.track('harp', HARP, { gain: 0.17, pan: -0.3, delay: 0.2, reverb: 0.35 }, { gate: 1 });
  const pad = s.track('pad', PAD, { gain: 0.085, reverb: 0.45 }, { gate: 1 });
  const bass = s.track('bass', BASS, { gain: 0.22, reverb: 0.05 });
  const timp = s.track('timpani', TIMPANI, { gain: 0.42, pan: -0.15, reverb: 0.4 }, { gate: 1 });
  const kick = s.track('kick', KICK, { gain: 0.4 }, { drum: 'A1' });
  const shaker = s.track('shaker', SHAKER, { gain: 0.24, pan: 0.35, reverb: 0.2 }, { drum: 'C5' });
  const swell = s.track('swell', SWELL, { gain: 0.3, reverb: 0.5 }, { drum: 'C5', gate: 1 });
  const crash = s.track('crash', CRASH, { gain: 0.28, pan: 0.1, reverb: 0.5 }, { drum: 'C5' });

  // Harmony bed: pad all the way through, harp arpeggios in eighths.
  prog.forEach((c, i) => {
    const bar = i + 1;
    const section = bar <= 4 ? 'intro' : bar <= 12 ? 'a' : bar <= 20 ? 'a2' : bar <= 28 ? 'b' : 'outro';
    pad.line(bar, `${c.pad}:4`, { vel: section === 'a2' ? 1.1 : section === 'outro' ? 0.8 : 0.95 });
    const order = section === 'b' ? [0, 2, 1, 3, 2, 4, 3, 1] : [0, 1, 2, 3, 4, 3, 2, 1];
    harp.line(bar, seq(pick(stack(c, 1), order), 0.5), { vel: section === 'intro' || section === 'outro' ? 0.85 : section === 'a2' ? 1.1 : 0.7 });
    const b = low(c);
    if (section === 'a') bass.line(bar, `${b.r}:3 ${b.f}:1`, { vel: 0.7 });
    if (section === 'a2') bass.line(bar, `${b.r}:1.5 ${b.f}:.5 ${b.o}:1 ${b.f}:1`, { vel: 1.1 });
    if (section === 'b') bass.line(bar, `${b.r}:2 ${b.o}:1 ${b.f}:1`, { vel: 0.9 });
    if (section === 'outro') bass.line(bar, `${b.r}:4`, { vel: 0.7 });
  });

  // Intro: bells answer the harp and lead into the theme.
  bell.line(2, 'r:2 F5:2', { vel: 0.8 });
  bell.line(4, 'r:2 E5:1 G5:1', { vel: 0.9 });

  // A: the theme.
  const themeA = `D5:1.5 E5:.5 F5:1 A5:1 | G5:1.5 F5:.5 D5:2 | C5:1.5 D5:.5 F5:1 A5:1 | G5:1.5 F5:.5 E5:2 |
    D5:1.5 E5:.5 F5:1 A5:1 | Bb5:1.5 A5:.5 F5:2 | G5:1 A5:.5 Bb5:.5 D6:1 Bb5:1 | A5:1.5 G5:.5 E5:1 C#5:1 |`;
  flute.line(5, themeA, { vel: 0.85 });

  // A': fuller, with a varied second half that climbs.
  const themeA2 = `D5:1.5 E5:.5 F5:1 A5:1 | G5:1.5 F5:.5 D5:1 F5:.5 G5:.5 | A5:1.5 G5:.5 F5:1 C5:1 | E5:1.5 D5:.5 E5:1 G5:1 |
    D5:1.5 E5:.5 F5:1 A5:1 | Bb5:1.5 A5:.5 Bb5:1 D6:1 | D6:1.5 C6:.5 Bb5:1 G5:1 | A5:2.5 G5:.5 E5:1 |`;
  lead.line(13, themeA2, { vel: 1.2 });
  flute.line(13, themeA2, { vel: 0.4 });
  second.line(
    13,
    `F4:1.5 G4:.5 A4:1 D5:1 | D5:1.5 D5:.5 Bb4:1 D5:.5 D5:.5 | F5:1.5 E5:.5 C5:1 A4:1 | C5:1.5 Bb4:.5 C5:1 E5:1 |
     F4:1.5 G4:.5 A4:1 D5:1 | D5:1.5 D5:.5 D5:1 F5:1 | Bb5:1.5 A5:.5 G5:1 D5:1 | E5:2.5 E5:.5 C#5:1 |`,
  );
  for (let bar = 13; bar <= 20; bar++) {
    shaker.grid(bar, 'x.o.x.o.');
    kick.grid(bar, 'x...o...');
  }

  // B: long, singing lines in F major; the square answers in the gaps.
  flute.line(
    21,
    `A5:2 C6:1 A5:1 | G5:3 E5:1 | F5:2 A5:1 F5:1 | E5:3 C5:1 |
     D5:1 F5:1 Bb5:1.5 A5:.5 | A5:2 G5:1 F5:1 | G5:1 Bb5:1 D6:1.5 C6:.5 | C#6:2 A5:1 E5:1 |`,
    { vel: 0.95 },
  );
  lead.line(22, 'r:1 C5:.5 E5:.5 G5:1 r:1', { vel: 0.6 });
  lead.line(24, 'r:1 A4:.5 C5:.5 E5:1 r:1', { vel: 0.6 });
  for (let bar = 21; bar <= 28; bar++) shaker.grid(bar, 'o...o.o.', { vel: 0.8 });

  // Outro: the motif again, small and far away.
  bell.line(29, 'D5:1.5 E5:.5 F5:1 A5:1 | G5:1.5 F5:.5 D5:2 | r:1 D5:.5 G5:.5 Bb5:2 | A5:3 r:1 |');

  // Timpani and cymbals mark the section changes.
  timp.line(5, 'D2:4', { vel: 0.6 });
  timp.line(9, 'D2:4', { vel: 0.6 });
  swell.line(12, 'r:1.6 C5:2.4');
  crash.line(13, 'C5:4');
  for (const [bar, note] of [[13, 'D2'], [15, 'F2'], [17, 'D2'], [19, 'G2']] as const) timp.line(bar, `${note}:4`, { vel: 0.9 });
  timp.line(20, 'A2:2 A2:.5< A2:.5< A2:.5 A2:.5>');
  swell.line(20, 'r:1.6 C5:2.4', { vel: 0.8 });
  crash.line(21, 'C5:4', { vel: 0.8 });
  timp.line(21, 'F2:4', { vel: 0.8 });
  timp.line(25, 'Bb2:4', { vel: 0.7 });
  timp.line(28, 'A2:2 A2:.5< A2:.5< A2:.5 A2:.5');
  timp.line(29, 'D2:4', { vel: 0.9 });

  return s;
}
