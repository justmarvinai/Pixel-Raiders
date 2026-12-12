/**
 * "The Vault Below" - the intro dungeon. D minor with a flat second, 60 BPM.
 *
 * Almost no pulse: a drone, slow chords, water-drop glints with a long echo,
 * and the title motif on bells, first in pieces and only once in full. From
 * bar 5 a low harp walks through each chord, like slow steps on stone.
 *
 *   bars  1-4    Dm, Bb over D         the motif starts twice and stops
 *   bars  5-8    Dm add9, Eb over D    the motif complete; the Eb chord turns it strange
 *   bars  9-12   Dm, Gm over D         the falling answer
 *   bars 13-16   Eb, then an open A    left hanging, so the loop falls back onto D
 */
import { BELL, DRONE, GLINT, HARP, PAD_GLASS, TIMPANI, WIND } from '../patches.ts';
import { Song } from '../song.ts';

export function intro(): Song {
  const s = new Song({
    id: 'intro',
    name: 'The Vault Below',
    bpm: 60,
    beatsPerBar: 4,
    bars: 16,
    key: 'D minor with a flat second (Eb)',
    scale: ['D', 'E', 'F', 'G', 'A', 'Bb', 'C', 'Eb'],
    lufs: -18,
    tail: 16,
    fx: { delayBeats: 1.5, delayFeedback: 0.42, delayLevel: 0.9, reverbSize: 0.92, reverbDamp: 0.4, reverbLevel: 1.5, lowpassHz: 9500 },
  });

  const drone = s.track('drone', DRONE, { gain: 0.19, reverb: 0.3 }, { gate: 1 });
  const pad = s.track('pad', PAD_GLASS, { gain: 0.1, reverb: 0.6 }, { gate: 0.9 });
  const bell = s.track('bell', BELL, { gain: 0.3, pan: -0.15, delay: 0.45, reverb: 0.7 }, { gate: 1 });
  const harp = s.track('low harp', HARP, { gain: 0.26, pan: 0.2, delay: 0.3, reverb: 0.6 }, { gate: 1 });
  const drip = s.track('drips', GLINT, { gain: 0.2, pan: 0.4, delay: 0.8, reverb: 0.7 });
  const drum = s.track('deep drum', TIMPANI, { gain: 0.36, pan: 0.1, delay: 0.25, reverb: 0.7 }, { gate: 1 });
  const wind = s.track('wind', WIND, { gain: 0.3, pan: -0.2, reverb: 0.5 }, { drum: 'C4', gate: 1 });

  // The floor: D all the way; the fifth joins where the chord above allows it.
  for (const bar of [1, 5, 9, 13]) drone.line(bar, 'D2:16');
  drone.line(9, 'A2:8', { vel: 0.5 });
  drone.line(15, 'A2:8', { vel: 0.5 });

  // Two bars to a chord. The upper voices move by step.
  pad.line(1, '[A3 D4 F4]:8 | [Bb3 D4 F4]:8 | [A3 E4 F4]:8 | [Bb3 Eb4 G4]:8 |');
  pad.line(9, '[A3 D4 F4]:8 | [Bb3 D4 G4]:8 | [G3 Bb3 Eb4]:8 | [A3 E4 A4]:8 |');

  // The motif: twice begun, once finished, then its answer, then left open.
  bell.line(2, 'D5:1.5 E5:.5 F5:2 |', { vel: 0.8 });
  bell.line(4, 'D5:1.5 E5:.5 F5:1 r:1 |', { vel: 0.7 });
  bell.line(6, 'r:2 D5:1.5 E5:.5 | F5:1 A5:3 |');
  bell.line(10, 'r:1 G5:1.5 F5:.5 D5:1 |', { vel: 0.9 });
  bell.line(12, 'r:2 Bb5:2 | A5:4 |', { vel: 0.8 });
  bell.line(14, 'r:2 Eb5:1 G5:1 | A5:4 |', { vel: 0.85 });
  bell.line(16, 'r:2 E5:2 |', { vel: 0.6 });

  // Steps: root, fifth and one colour tone at the start of every chord, then silence.
  harp.line(5, 'D3:1 A3:1 E4:2 |', { vel: 0.8 });
  harp.line(7, 'Eb3:1 Bb3:1 G4:2 |', { vel: 0.8 });
  harp.line(9, 'D3:1 A3:1 F4:2 | r:2 D3:1 A3:1 |');
  harp.line(11, 'G2:1 D3:1 Bb3:2 | r:2 G2:1 D3:1 |');
  harp.line(13, 'Eb3:1 Bb3:1 G3:2 | r:2 Eb3:1 Bb3:1 |', { vel: 0.9 });
  harp.line(15, 'A2:1 E3:1 A3:2 |', { vel: 0.7 });

  // Water somewhere in the dark: single high notes at uneven moments.
  for (const [bar, offset, note, vel] of [
    [1, 2.5, 'A6', 0.9], [3, 1.25, 'D6', 0.7], [4, 3.5, 'F6', 0.8], [5, 2.75, 'E6', 0.6],
    [8, 0.5, 'G6', 0.8], [8, 3.25, 'Bb5', 0.6], [9, 2.25, 'A6', 0.9], [11, 1.5, 'D6', 0.7],
    [11, 3.75, 'G6', 0.5], [13, 1.25, 'Bb6', 0.7], [14, 0.75, 'Eb6', 0.6], [15, 2.5, 'E6', 0.8], [16, 1.25, 'A6', 0.5],
  ] as const) {
    drip.line(bar, `${note}:.25`, { offset, vel });
  }

  // A drum far below, every four bars, with one soft afterbeat.
  for (const bar of [1, 5, 9, 13]) drum.line(bar, 'D2:1.5 D2:2.5<', { vel: bar === 9 ? 1 : 0.8 });
  drum.line(15, 'r:3 A1:1<', { vel: 0.8 });

  // Air moving through the vault.
  for (const [bar, vel] of [[3, 0.8], [7, 1], [11, 0.7], [15, 1]] as const) wind.line(bar, 'C4:5', { offset: 1, vel });

  return s;
}
