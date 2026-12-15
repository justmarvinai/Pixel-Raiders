/**
 * "Raiders of the Rift", teaser cut: the title theme (tools/audio/tracks/title.ts)
 * arranged as the trailer's cue. D minor, 100 BPM, so one bar is 2.4 s and one
 * beat 0.6 s: every cut in the trailer lands on a bar or a beat
 * (tools/trailer/shots.ts). Played once, with its tail.
 *
 *   bar   1     swell    A             timpani and snare roll, cymbal swell, rising choir (the alpha card)
 *   bars  2-5   call     Dm Bb F C     the hit, then the horns call the motif over drums and strings
 *   bars  6-9   climax   Dm Bb F C     the theme an octave up on lead and brass, sixteenth strings
 *   bar  10     swell    A             the swell again, while the logo is forged
 *   bar  11     hit      Dm            the sword lands: one big chord
 *   bar  12     echo     Dm            the motif once more on a lone horn, left open, into the tail
 */
import { chord, low, pick, seq, stack, type Chord } from '../audio/arrange.ts';
import { BASS, BELL, BRASS, CHOIR, CRASH, DRONE, HARP, HORN, LEAD_BRIGHT, SNARE, STRINGS, SWELL, TAIKO, TAIKO_SKIN, TIMPANI } from '../audio/patches.ts';
import { Song, noteName } from '../audio/song.ts';

export const BPM = 100;
export const BAR = (60 / BPM) * 4;

export function teaser(): Song {
  const s = new Song({
    id: 'teaser',
    name: 'Raiders of the Rift (teaser cut)',
    bpm: BPM,
    beatsPerBar: 4,
    bars: 12,
    key: 'D minor (harmonic at cadences)',
    scale: ['D', 'E', 'F', 'G', 'A', 'Bb', 'C', 'C#'],
    lufs: -15,
    tail: 8,
    oneShot: true,
    fx: { delayBeats: 0.75, delayFeedback: 0.26, delayLevel: 0.6, reverbSize: 0.84, reverbDamp: 0.42, reverbLevel: 1.25, lowpassHz: 10500 },
  });

  const Dm = chord('D2', 'min', '[A3 D4 F4]');
  const Bb = chord('Bb1', 'maj', '[Bb3 D4 F4]');
  const F = chord('F2', 'maj', '[A3 C4 F4]');
  const C = chord('C2', 'maj', '[G3 C4 E4]');
  const A = chord('A1', 'maj', '[A3 C#4 E4]');
  const prog: Chord[] = [A, Dm, Bb, F, C, Dm, Bb, F, C, A, Dm, Dm];
  const section = (bar: number) => (bar === 1 || bar === 10 ? 'swell' : bar <= 5 ? 'call' : bar <= 9 ? 'climax' : bar === 11 ? 'hit' : 'echo');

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

    // Choir and the low bed.
    if (sec === 'swell') choir.line(bar, `${c.pad}:4`, { vel: bar === 1 ? 0.75 : 0.9 });
    if (sec === 'call') choir.line(bar, `${c.pad}:4`, { vel: 0.8 });
    if (sec === 'climax' || sec === 'hit') {
      choir.line(bar, `${c.pad}:4`, { vel: sec === 'hit' ? 1.15 : 1.05 });
      choir.line(bar, `${c.pad}:4`, { vel: 0.45, transpose: 12 });
    }
    if (sec === 'echo') choir.line(bar, `${c.pad}:4`, { vel: 0.5 });
    if (sec === 'swell' || sec === 'echo') drone.line(bar, `${root}:4`, { vel: 0.9 });
    if (sec === 'call' || sec === 'climax') lowBrass.line(bar, `[${b.r} ${b.f}]:4`, { vel: sec === 'call' ? 0.95 : 0.8, transpose: 12 });

    // Strings: a tremolo swell, eighths for the call, sixteenths at the climax.
    if (sec === 'swell') strings.line(bar, seq(Array(16).fill(b.r), 0.25), { vel: bar === 1 ? 0.7 : 0.85, transpose: 12 });
    if (sec === 'call') strings.line(bar, `${b.r}:.5> ${b.r}:.5 ${b.o}:.5 ${b.r}:.5 ${b.f}:.5> ${b.r}:.5 ${b.o}:.5 ${b.r}:.5`, { vel: 0.85 });
    if (sec === 'climax') strings.line(bar, seq(pick([b.r, b.r, b.o, b.r, b.f, b.r, b.o, b.r], [0, 1, 2, 3, 0, 1, 2, 3, 4, 5, 6, 7, 4, 5, 6, 7]), 0.25), { vel: 1.05 });
    if (sec === 'hit') strings.line(bar, `${b.r}:4`, { vel: 1 });

    if (sec === 'climax') bass.line(bar, `${b.r}:3 ${b.f}:1`, { vel: 1 });
    if (sec === 'hit') bass.line(bar, `${b.r}:4`, { vel: 1.05 });
    if (sec === 'climax') harp.line(bar, seq(pick(stack(c, 2), [0, 1, 2, 3, 4, 3, 2, 1]), 0.5), { vel: 0.55 });

    // Drums.
    if (sec === 'call') drums(bar, bar === 5 ? 'X.......x...x.xx' : 'X.......x...x...', 0.9);
    if (sec === 'climax') drums(bar, bar === 9 ? 'X.x.x.x.XxXxXXXX' : 'X..x..x.X.x.x.X.', 1.05);
    if (sec === 'hit') drums(bar, 'X...............', 1.15);
    if (sec === 'call' || sec === 'climax') timp.line(bar, `${root}:2 ${root}:2`, { vel: sec === 'climax' ? 0.9 : 0.7 });
  });

  // The swells on A: a timpani roll and a snare roll that stop a moment before the next
  // downbeat, so the hit lands on a breath and sounds bigger than the roll that led to it.
  for (const bar of [1, 10]) {
    timp.grid(bar, 'o...o...o.o.o.o.o.o.ooooxxxxxx..', { note: 'A1', vel: bar === 1 ? 0.85 : 0.95 });
    swell.line(bar, 'r:1.4 C5:2.4', { vel: bar === 1 ? 0.9 : 1 });
    snare.grid(bar, '............oooooooxxxxxxxxxxx..', { vel: bar === 1 ? 0.65 : 0.75 });
  }

  // The call: the motif on horns, answered by itself.
  horn.line(2, 'D4:1.5 E4:.5 F4:1 A4:1 | Bb4:3 A4:.5 G4:.5 | A4:1.5 G4:.5 F4:1 C5:1 | G4:1.5 F4:.5 E4:2 |', { vel: 1.1 });
  bell.line(3, 'r:3 F5:1', { vel: 0.7 });
  bell.line(5, 'r:2 E5:1 G5:1', { vel: 0.8 });

  // The climax: the lead takes the theme an octave up, brass doubles it below, horns sing the second voice.
  const theme = 'D5:1.5 E5:.5 F5:1 A5:1 | G5:1.5 F5:.5 D5:1 F5:.5 G5:.5 | A5:1.5 G5:.5 F5:1 C5:1 | E5:1.5 D5:.5 E5:1 G5:1 |';
  lead.line(6, theme, { vel: 1.1 });
  brass.line(6, theme, { vel: 1.15, transpose: -12 });
  horn.line(6, 'F4:1.5 G4:.5 A4:1 D5:1 | D5:1.5 D5:.5 Bb4:1 D5:.5 D5:.5 | F4:1.5 E4:.5 C4:1 A3:1 | C4:1.5 Bb3:.5 C4:1 E4:1 |', { vel: 0.8 });

  // The hits: a big timpani and drum, the brass on the chord, then the motif alone, left on the fifth.
  timp.line(2, 'D2:4', { vel: 1.25 });
  timp.line(11, 'D2:4', { vel: 1.35 });
  for (const bar of [2, 11]) drums(bar, 'X...............', 1.2);
  brass.line(11, '[D4 F4 A4]:3 r:1', { vel: 1.1 });
  horn.line(11, '[D3 A3]:3 r:1', { vel: 0.9 });
  horn.line(12, 'D4:1.5 E4:.5 F4:1 A4:1', { vel: 0.75 });
  bell.line(12, 'r:3 A5:1', { vel: 0.5 });

  // Cymbals mark the hits; swells lead into them.
  for (const bar of [2, 6, 11]) crash.line(bar, 'C5:4', { vel: bar === 6 ? 1 : 1.15 });
  swell.line(5, 'r:1.6 C5:2.4', { vel: 0.85 });
  snare.grid(9, '........oooxxxXX', { vel: 0.8 });

  return s;
}
