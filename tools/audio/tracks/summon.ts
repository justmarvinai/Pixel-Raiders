/**
 * "The Calling" - bed for the summoning ritual. D Dorian, 100 BPM.
 *
 * A slow drum, a shimmer of sixteenths split left and right, and a choir pad
 * that swells. It rises twice and falls back, so a reveal can land on top of
 * it at any moment. The bells play the title motif at half speed; the second
 * rise gives the flute a tune of its own with the Dorian B in it.
 *
 *   bars  1-4    Dm          drum, drone, shimmer far away
 *   bars  5-8    Bb, G       the major IV of the Dorian mode brightens it
 *   bars  9-12   Dm          the motif on bells, everything closer
 *   bars 13-16   Bb, Asus4   held breath
 *   bars 17-24   Dm F G Dm   the flute's call, bells answering on the off bars
 *   bars 25-28   Bb, C       the tune climbs to its top
 *   bars 29-32   Dm, Asus4   the motif once more, thinning out into the loop
 */
import { seq } from '../arrange.ts';
import { BELL, DRONE, FLUTE, GLINT, PAD_GLASS, SHAKER, SWELL, TIMPANI, TOM } from '../patches.ts';
import { Song } from '../song.ts';

export function summon(): Song {
  const s = new Song({
    id: 'summon',
    name: 'The Calling',
    bpm: 100,
    beatsPerBar: 4,
    bars: 32,
    key: 'D Dorian (with Bb borrowed from D minor)',
    scale: ['D', 'E', 'F', 'G', 'A', 'Bb', 'B', 'C'],
    lufs: -17.5,
    tail: 12,
    fx: { delayBeats: 0.75, delayFeedback: 0.4, delayLevel: 0.9, reverbSize: 0.88, reverbDamp: 0.35, reverbLevel: 1.4, lowpassHz: 10500 },
  });

  const shimL = s.track('shimmer left', GLINT, { gain: 0.2, pan: -0.6, delay: 0.4, reverb: 0.5 });
  const shimR = s.track('shimmer right', GLINT, { gain: 0.2, pan: 0.6, delay: 0.4, reverb: 0.5 });
  const flute = s.track('flute', FLUTE, { gain: 0.2, pan: -0.1, delay: 0.3, reverb: 0.55 });
  const bell = s.track('bell', BELL, { gain: 0.28, pan: 0.1, delay: 0.35, reverb: 0.6 }, { gate: 1 });
  const pad = s.track('choir pad', PAD_GLASS, { gain: 0.1, reverb: 0.6 }, { gate: 0.95 });
  const drone = s.track('drone', DRONE, { gain: 0.17, reverb: 0.3 }, { gate: 1 });
  const drum = s.track('ritual drum', TIMPANI, { gain: 0.3, pan: -0.1, reverb: 0.5 }, { gate: 1 });
  const tom = s.track('hand drum', TOM, { gain: 0.2, pan: 0.25, reverb: 0.4 }, { drum: 'D3' });
  const shaker = s.track('shaker', SHAKER, { gain: 0.28, pan: 0.2, reverb: 0.3 }, { drum: 'C5' });
  const swell = s.track('swell', SWELL, { gain: 0.3, reverb: 0.6 }, { drum: 'C5', gate: 1 });

  // Chord tones for the shimmer, low to high, and the pad voicing, per bar.
  const Dm = { tones: ['D5', 'F5', 'A5', 'D6'], pad: '[A3 D4 F4]' };
  const Bb = { tones: ['D5', 'F5', 'Bb5', 'D6'], pad: '[Bb3 D4 F4]' };
  const G = { tones: ['D5', 'G5', 'B5', 'D6'], pad: '[B3 D4 G4]' };
  const Asus = { tones: ['E5', 'A5', 'D6', 'E6'], pad: '[A3 D4 E4]' };
  const F = { tones: ['C5', 'F5', 'A5', 'C6'], pad: '[A3 C4 F4]' };
  const C = { tones: ['E5', 'G5', 'C6', 'E6'], pad: '[G3 C4 E4]' };
  const prog = [Dm, Dm, Dm, Dm, Bb, Bb, G, G, Dm, Dm, Dm, Dm, Bb, Bb, Asus, Asus, Dm, Dm, F, F, G, G, Dm, Dm, Bb, Bb, C, C, Dm, Dm, Asus, Asus];
  // The shimmer's contour over one bar of sixteenths; left takes the even steps, right the odd ones.
  const contour = [0, 2, 1, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2];

  prog.forEach((c, i) => {
    const bar = i + 1;
    // Two rises: to bar 13, then, after a breath, to bar 28. The last four bars ease off for the loop.
    const grow = bar <= 12 ? 0.55 + 0.45 * ((bar - 1) / 11) : bar <= 16 ? 1 - 0.05 * (bar - 13) : bar <= 28 ? 0.85 + 0.15 * ((bar - 17) / 11) : 0.9 - 0.1 * (bar - 29);
    const steps = contour.map((t) => c.tones[t]);
    shimL.line(bar, seq(steps.filter((_, k) => k % 2 === 0), 0.5), { vel: grow, gate: 0.5 });
    shimR.line(bar, seq(steps.filter((_, k) => k % 2 === 1), 0.5), { vel: grow * 0.9, gate: 0.5, offset: 0.25 });
    if (bar % 2 === 1) pad.line(bar, `${c.pad}:8`, { vel: 0.8 + 0.2 * grow });
    drum.grid(bar, 'x.....x...x.....', { note: 'D2', vel: 0.7 + 0.3 * grow });
    if (bar >= 5) tom.grid(bar, bar % 2 ? '....x.......x.x.' : '....x..x....x...', { vel: 0.6 + 0.4 * grow });
    if (bar >= 9) shaker.grid(bar, 'x.x.x.x.x.x.x.x.', { vel: 0.7 * grow });
  });

  for (const bar of [1, 5, 9, 13, 17, 21, 25, 29]) drone.line(bar, 'D2:16');
  for (const bar of [9, 17, 29]) drone.line(bar, 'A2:16', { vel: 0.45 });

  // Bells: single tones climbing, then the motif at half speed and its answer.
  bell.line(1, 'D5:8 | F5:8 | A5:8 | B5:8 |', { vel: 0.8 });
  bell.line(9, 'D5:3 E5:1 | F5:2 A5:2 | G5:3 F5:1 | D5:4 | Bb5:4 | F5:4 | E5:4 | A5:4 |');


  // Second rise: the flute sings over the shimmer, two bars to a chord.
  flute.line(
    17,
    `A5:2 D6:2 | C6:1 B5:1 A5:2 | A5:2 C6:1.5 A5:.5 | G5:1 F5:1 A5:2 |
     B5:2 D6:2 | C6:1 B5:1 G5:2 | A5:3 F5:1 | D5:4 |
     D5:1 F5:1 Bb5:2 | A5:1 G5:1 F5:2 | E5:1 G5:1 C6:2 | B5:1 A5:1 G5:2 |
     A5:1.5 B5:.5 D6:2 | A5:4 |`,
    { vel: 0.9 },
  );
  bell.line(18, 'r:3 D6:1 |', { vel: 0.6 });
  bell.line(20, 'r:3 C6:1 |', { vel: 0.6 });
  bell.line(22, 'r:3 D6:1 |', { vel: 0.6 });
  bell.line(24, 'r:2 A5:2 |', { vel: 0.7 });
  bell.line(26, 'r:3 D6:1 |', { vel: 0.6 });
  bell.line(28, 'r:3 E6:1 |', { vel: 0.6 });
  bell.line(29, 'D5:3 E5:1 | F5:2 A5:2 | E5:4 | A5:4 |', { vel: 0.85 });

  swell.line(8, 'r:1 C5:3', { vel: 0.8 });
  swell.line(16, 'r:1 C5:3');
  swell.line(24, 'r:1 C5:3', { vel: 0.7 });
  swell.line(28, 'r:1 C5:3', { vel: 0.9 });

  return s;
}
