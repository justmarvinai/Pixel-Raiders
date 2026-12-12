/**
 * "Raiders of the Rift" - main menu theme. D minor, 88.9 BPM (one bar = 2.7 s).
 *
 * The epic statement of the leitmotif the other tracks quote: a rising
 * 1-2-3-5 call (D E F A, dotted quarter - eighth - quarter - quarter) and a
 * falling answer, carried by brass and choir over war drums and driving low
 * strings.
 *
 * The first bar is a swell on the dominant that breaks on the downbeat of bar 2,
 * exactly 2.7 s in: the moment the sword lands in the logo on the title screen
 * (SWORD_AT in src/ui/TitleScreen.tsx). The loop returns to the same swell, so
 * every pass relaunches the theme.
 *
 *   bar   1     swell      A              timpani roll, cymbal swell, rising choir
 *   bars  2-5   call       Dm Bb F C      horns call the motif, drums and strings enter
 *   bars  6-13  A          Dm Bb F C / Dm Bb Gm A    the theme on brass, choir behind
 *   bars 14-21  A'         same chords    the climax: lead an octave up, brass below, sixteenth strings
 *   bars 22-29  B          F C Dm Am / Bb F Gm A    the broad answer in the relative major
 *   bars 30-32  fall       Dm Bb Gm       the motif once more on a lone horn, into the swell
 */
import { chord, low, pick, seq, stack, type Chord } from '../arrange.ts';
import { BASS, BELL, BRASS, CHOIR, CRASH, DRONE, HARP, HORN, LEAD_BRIGHT, SNARE, STRINGS, SWELL, TAIKO, TAIKO_SKIN, TIMPANI } from '../patches.ts';
import { Song, noteName } from '../song.ts';

export function title(): Song {
  const s = new Song({
    id: 'title',
    name: 'Raiders of the Rift',
    bpm: 800 / 9,
    beatsPerBar: 4,
    bars: 32,
    key: 'D minor (harmonic at cadences)',
    scale: ['D', 'E', 'F', 'G', 'A', 'Bb', 'C', 'C#'],
    lufs: -16.5,
    fx: { delayBeats: 0.75, delayFeedback: 0.26, delayLevel: 0.6, reverbSize: 0.84, reverbDamp: 0.42, reverbLevel: 1.25, lowpassHz: 10500 },
  });

  const Dm = chord('D2', 'min', '[A3 D4 F4]');
  const Bb = chord('Bb1', 'maj', '[Bb3 D4 F4]');
  const F = chord('F2', 'maj', '[A3 C4 F4]');
  const C = chord('C2', 'maj', '[G3 C4 E4]');
  const Gm = chord('G1', 'min', '[Bb3 D4 G4]');
  const A = chord('A1', 'maj', '[A3 C#4 E4]');
  const Am = chord('A1', 'min', '[A3 C4 E4]');
  // One chord per bar.
  const prog: Chord[] = [
    A,
    ...[Dm, Bb, F, C],
    ...[Dm, Bb, F, C, Dm, Bb, Gm, A],
    ...[Dm, Bb, F, C, Dm, Bb, Gm, A],
    ...[F, C, Dm, Am, Bb, F, Gm, A],
    ...[Dm, Bb, Gm],
  ];
  const section = (bar: number) => (bar === 1 ? 'swell' : bar <= 5 ? 'call' : bar <= 13 ? 'a' : bar <= 21 ? 'a2' : bar <= 29 ? 'b' : 'fall');

  const brass = s.track('brass', BRASS, { gain: 0.17, pan: 0.05, delay: 0.12, reverb: 0.38 });
  const horn = s.track('horn', HORN, { gain: 0.17, pan: -0.22, delay: 0.1, reverb: 0.45 });
  const lowBrass = s.track('low brass', HORN, { gain: 0.11, pan: 0.12, reverb: 0.3 }, { gate: 1 });
  const lead = s.track('lead', LEAD_BRIGHT, { gain: 0.11, pan: 0.18, delay: 0.22, reverb: 0.32 });
  const strings = s.track('strings', STRINGS, { gain: 0.15, pan: -0.08, reverb: 0.22 });
  const choir = s.track('choir', CHOIR, { gain: 0.055, reverb: 0.6 }, { gate: 1 });
  const harp = s.track('harp', HARP, { gain: 0.11, pan: -0.32, delay: 0.2, reverb: 0.4 }, { gate: 1 });
  const bell = s.track('bell', BELL, { gain: 0.12, pan: 0.28, delay: 0.3, reverb: 0.55 });
  const bass = s.track('bass', BASS, { gain: 0.14, reverb: 0.05 });
  const drone = s.track('drone', DRONE, { gain: 0.07, reverb: 0.3 }, { gate: 1 });
  const taiko = s.track('taiko', TAIKO, { gain: 0.34, reverb: 0.28 }, { drum: 'E2' });
  const skin = s.track('taiko skin', TAIKO_SKIN, { gain: 0.2, pan: -0.05, reverb: 0.22 }, { drum: 'C5' });
  const timp = s.track('timpani', TIMPANI, { gain: 0.36, pan: -0.15, reverb: 0.42 }, { gate: 1 });
  const snare = s.track('snare', SNARE, { gain: 0.16, pan: 0.08, reverb: 0.32 }, { drum: 'C5' });
  const crash = s.track('crash', CRASH, { gain: 0.3, pan: 0.1, reverb: 0.5 }, { drum: 'C5' });
  const swell = s.track('swell', SWELL, { gain: 0.34, reverb: 0.5 }, { drum: 'C5', gate: 1 });

  const drums = (bar: number, pattern: string, vel = 1) => {
    taiko.grid(bar, pattern, { vel });
    skin.grid(bar, pattern, { vel });
  };

  prog.forEach((c, i) => {
    const bar = i + 1;
    const sec = section(bar);
    const b = low(c);
    const root = noteName(c.root);

    // Choir and the low bed under everything.
    if (sec === 'swell') choir.line(bar, `${c.pad}:4`, { vel: 0.75 });
    if (sec === 'call' || sec === 'fall') choir.line(bar, `${c.pad}:4`, { vel: sec === 'call' ? 0.8 : 0.6 });
    if (sec === 'a') choir.line(bar, `${c.pad}:4`, { vel: 0.9 });
    if (sec === 'a2' || sec === 'b') {
      choir.line(bar, `${c.pad}:4`, { vel: 1.05 });
      choir.line(bar, `${c.pad}:4`, { vel: 0.45, transpose: 12 });
    }
    if (sec === 'swell' || sec === 'fall') drone.line(bar, `${root}:4`, { vel: 0.9 });
    if (sec !== 'swell') lowBrass.line(bar, `[${b.r} ${b.f}]:4`, { vel: sec === 'fall' ? 0.6 : sec === 'call' ? 0.95 : 0.8, transpose: 12 });

    // Strings: a tremolo swell, then eighths, sixteenths at the climax, half time in B.
    if (sec === 'swell') strings.line(bar, seq(Array(16).fill(b.r), 0.25), { vel: 0.7, transpose: 12 });
    if (sec === 'call' || sec === 'a') strings.line(bar, `${b.r}:.5> ${b.r}:.5 ${b.o}:.5 ${b.r}:.5 ${b.f}:.5> ${b.r}:.5 ${b.o}:.5 ${b.r}:.5`, { vel: sec === 'call' ? 0.85 : 1 });
    if (sec === 'a2') strings.line(bar, seq(pick([b.r, b.r, b.o, b.r, b.f, b.r, b.o, b.r], [0, 1, 2, 3, 0, 1, 2, 3, 4, 5, 6, 7, 4, 5, 6, 7]), 0.25), { vel: 1.05 });
    if (sec === 'b') strings.line(bar, `${b.r}:1.5 ${b.o}:.5 ${b.f}:1 ${b.o}:1`, { vel: 0.9 });
    if (sec === 'fall') strings.line(bar, `${b.r}:1 r:1 ${b.r}:1 r:1`, { vel: 0.6 });

    if (sec === 'a' || sec === 'a2') bass.line(bar, `${b.r}:3 ${b.f}:1`, { vel: sec === 'a2' ? 1 : 0.8 });
    if (sec === 'b') bass.line(bar, `${b.r}:2 ${b.o}:2`, { vel: 0.85 });

    // Brass pad behind the melody in the theme sections.
    if (sec === 'a') horn.line(bar, `${c.pad}:4`, { vel: 0.45 });

    // Harp shimmer at the climax and in the major section.
    if (sec === 'a2') harp.line(bar, seq(pick(stack(c, 2), [0, 1, 2, 3, 4, 3, 2, 1]), 0.5), { vel: 0.55 });
    if (sec === 'b') harp.line(bar, seq(pick(stack(c, 1), [0, 1, 2, 3, 4, 3, 2, 1]), 0.5), { vel: 0.7 });

    // Drums.
    if (sec === 'call') drums(bar, bar === 5 ? 'X.......x...x.xx' : 'X.......x...x...', 0.9);
    if (sec === 'a') drums(bar, bar === 13 ? 'X.....x.X.x.xxXX' : 'X.....x.X...x.x.');
    if (sec === 'a2') drums(bar, bar === 21 ? 'X.x.x.x.XxXxXXXX' : 'X..x..x.X.x.x.X.', 1.05);
    if (sec === 'b') drums(bar, bar === 29 ? 'X.......X...x.xx' : 'X.......X.......', 0.95);
    if (bar === 30) drums(bar, 'X...............', 0.8);
    if (bar === 32) drums(bar, '............x.x.', 0.6);
    if (sec !== 'swell' && sec !== 'fall') timp.line(bar, `${root}:2 ${root}:2`, { vel: sec === 'a2' ? 0.9 : 0.7 });
  });

  // Bar 1: the swell on A that breaks on the downbeat of bar 2.
  timp.grid(1, 'o...o...o.o.o.o.o.o.ooooxxxxXXXX', { note: 'A1', vel: 0.9 });
  swell.line(1, 'r:1.4 C5:2.6');
  snare.grid(1, '............oooooooxxxxxxxXXXXXX', { vel: 0.7 });

  // The call: the motif on horns, answered by itself.
  horn.line(2, 'D4:1.5 E4:.5 F4:1 A4:1 | Bb4:3 A4:.5 G4:.5 | A4:1.5 G4:.5 F4:1 C5:1 | G4:1.5 F4:.5 E4:2 |', { vel: 1.1 });
  bell.line(3, 'r:3 F5:1', { vel: 0.7 });
  bell.line(5, 'r:2 E5:1 G5:1', { vel: 0.8 });

  // A: the theme on brass.
  const themeA = `D4:1.5 E4:.5 F4:1 A4:1 | G4:1.5 F4:.5 D4:2 | C4:1.5 D4:.5 F4:1 A4:1 | G4:1.5 F4:.5 E4:2 |
    D4:1.5 E4:.5 F4:1 A4:1 | Bb4:1.5 A4:.5 F4:2 | G4:1 A4:.5 Bb4:.5 D5:1 Bb4:1 | A4:1.5 G4:.5 E4:1 C#4:1 |`;
  brass.line(6, themeA, { vel: 1.05 });

  // A': the climax. The lead takes the theme an octave up, brass doubles it below, horns sing the second voice.
  const themeA2 = `D5:1.5 E5:.5 F5:1 A5:1 | G5:1.5 F5:.5 D5:1 F5:.5 G5:.5 | A5:1.5 G5:.5 F5:1 C5:1 | E5:1.5 D5:.5 E5:1 G5:1 |
    D5:1.5 E5:.5 F5:1 A5:1 | Bb5:1.5 A5:.5 Bb5:1 D6:1 | D6:1.5 C6:.5 Bb5:1 G5:1 | A5:2.5 G5:.5 E5:1 |`;
  lead.line(14, themeA2, { vel: 1.1 });
  brass.line(14, themeA2, { vel: 1.15, transpose: -12 });
  horn.line(
    14,
    `F4:1.5 G4:.5 A4:1 D5:1 | D5:1.5 D5:.5 Bb4:1 D5:.5 D5:.5 | F4:1.5 E4:.5 C4:1 A3:1 | C4:1.5 Bb3:.5 C4:1 E4:1 |
     F4:1.5 G4:.5 A4:1 D5:1 | D5:1.5 D5:.5 D5:1 F4:1 | Bb4:1.5 A4:.5 G4:1 D4:1 | E4:2.5 E4:.5 C#4:1 |`,
    { vel: 0.8 },
  );

  // B: the broad answer. Brass leads, the horns double it an octave down.
  const themeB = `A4:2 C5:1 A4:1 | G4:3 E4:1 | F4:2 A4:1 F4:1 | E4:3 C4:1 |
    D4:1 F4:1 Bb4:1.5 A4:.5 | A4:2 G4:1 F4:1 | G4:1 Bb4:1 D5:1.5 C5:.5 | C#5:2 A4:1 E4:1 |`;
  brass.line(22, themeB, { vel: 1.05 });
  horn.line(22, themeB, { vel: 0.7, transpose: -12 });
  bell.line(22, 'r:2 C6:1 A5:1', { vel: 0.6 });
  bell.line(26, 'r:2 D6:1 F5:1', { vel: 0.6 });

  // The fall: one horn, far away, into the swell.
  horn.line(30, 'D4:1.5 E4:.5 F4:1 A4:1 | Bb4:2 A4:1 F4:1 | G4:3 r:1 |', { vel: 0.75 });
  bell.line(32, 'r:2 D5:1 E5:1', { vel: 0.55 });

  // Cymbals mark the section changes.
  for (const bar of [2, 6, 14, 18, 22, 26]) crash.line(bar, 'C5:4', { vel: bar === 2 || bar === 14 ? 1.15 : 0.85 });
  for (const bar of [5, 13, 21, 29]) swell.line(bar, 'r:1.6 C5:2.4', { vel: 0.85 });
  snare.grid(21, '........oooxxxXX', { vel: 0.8 });
  // The hit on bar 2 gets the full weight: a big timpani and a low brass stab with the drums.
  timp.line(2, 'D2:4', { vel: 1.2 });

  return s;
}
