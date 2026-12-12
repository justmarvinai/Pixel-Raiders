/**
 * Short one-off sounds made with the music synth: the studio ident and the sounds of the title
 * scene. Rendered by `npm run music` next to the tracks, as sound effects
 * (public/assets/audio/stings/<id>.ogg and .mp3). An id ending in _1, _2, ... is a variant of
 * one sound; the game picks one at random.
 */
import { BELL, GLINT, HARP, PAD_GLASS, TIMPANI, TOM } from './patches.ts';
import { Song } from './song.ts';
import type { Patch } from './synth.ts';

/** A stick of lightning: a hard crack at the very start. */
const CRACK: Patch = { wave: 'noise', env: [0.001, 0.12, 0, 0.08], highpass: 1800, lowpass: { hz: 9000, q: 0.6 } };
/** Electric crackle: short, crunchy bursts. */
const ZAP: Patch = { wave: 'noise', noiseRate: 1500, env: [0.001, 0.035, 0, 0.02], highpass: 600, lowpass: { hz: 5000, q: 1.2 } };
/** Rolling thunder: dark noise that dies away over seconds. */
const RUMBLE: Patch = { wave: 'noise', noiseRate: 1200, env: [0.04, 2.4, 0, 1.6], lowpass: { hz: 240, q: 1.3 }, highpass: 32 };
const BOOM: Patch = { wave: 'sine', env: [0.004, 1.4, 0, 0.9], pitchDrop: { semis: 14, time: 0.09 } };
/** Air rushing past: bright at first, darker as it falls away. */
const WHOOSH: Patch = { wave: 'noise', env: [0.7, 0.4, 0.5, 0.5], lowpass: { hz: 600, q: 2.2, envHz: 4200, envTime: 2.2 }, highpass: 250 };

const ALL_NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

/** "Pally Games": a bright strum that settles on a warm D major chord. */
function ident(): Song {
  const s = new Song({
    id: 'ident',
    name: 'Pally Games',
    bpm: 120,
    beatsPerBar: 4,
    bars: 2,
    key: 'D major',
    scale: ['D', 'E', 'F#', 'G', 'A', 'B', 'C#'],
    lufs: -19,
    tail: 5,
    oneShot: true,
    fx: { delayBeats: 0.75, delayFeedback: 0.3, delayLevel: 0.7, reverbSize: 0.86, reverbDamp: 0.35, reverbLevel: 1.3, lowpassHz: 12000 },
  });
  const harp = s.track('harp', HARP, { gain: 0.16, pan: -0.2, delay: 0.15, reverb: 0.45 }, { gate: 1 });
  const bell = s.track('bell', BELL, { gain: 0.15, pan: 0.15, delay: 0.3, reverb: 0.6 });
  const glint = s.track('glint', GLINT, { gain: 0.09, pan: -0.3, delay: 0.45, reverb: 0.65 });
  const pad = s.track('pad', PAD_GLASS, { gain: 0.1, reverb: 0.6 }, { gate: 1 });
  const timp = s.track('timpani', TIMPANI, { gain: 0.3, reverb: 0.5 }, { gate: 1 });

  harp.line(1, 'D4:.125 F#4:.125 A4:.125 D5:.125 F#5:.125 A5:.125 r:3.25');
  bell.line(1, 'r:.75 D6:3.25 | r:4 |');
  bell.line(1, 'r:.75 A5:3.25', { vel: 0.6 });
  glint.line(1, 'r:1.25 A6:.25 F#6:.25 E6:.25 D6:.25 A6:.5 r:1.25 | r:.5 E6:.25 D6:.25 A5:1 r:2 |', { vel: 0.8 });
  pad.line(1, 'r:.75 [D4 F#4 A4]:4.25 r:3');
  timp.line(1, 'r:.75 D2:3.25', { vel: 0.6 });
  return s;
}

/** Rift lightning over the valley. Two takes: a close strike and a farther, rolling one. */
function riftThunder(take: 1 | 2): () => Song {
  return () => {
    const s = new Song({
      id: `rift_thunder_${take}`,
      name: 'Rift thunder',
      bpm: 60,
      beatsPerBar: 4,
      bars: 1,
      key: 'noise',
      scale: ALL_NOTES,
      lufs: take === 1 ? -21 : -23,
      tail: 4,
      oneShot: true,
      fx: { delayBeats: 0.4, delayFeedback: 0.2, delayLevel: 0.3, reverbSize: 0.9, reverbDamp: 0.6, reverbLevel: 1.2, lowpassHz: 9000 },
    });
    const crack = s.track('crack', CRACK, { gain: 0.5, pan: take === 1 ? 0.15 : -0.2, reverb: 0.6 }, { drum: 'C5' });
    const zap = s.track('crackle', ZAP, { gain: 0.32, pan: take === 1 ? 0.25 : -0.3, reverb: 0.5 }, { drum: 'C5' });
    const rumble = s.track('rumble', RUMBLE, { gain: 0.9, reverb: 0.4 }, { drum: 'C3' });
    const boom = s.track('boom', BOOM, { gain: 0.5, reverb: 0.3 }, { drum: 'A1' });
    // 64 steps of a sixteenth of a second.
    if (take === 1) {
      crack.line(1, 'C5:1', { vel: 1 });
      zap.grid(1, 'xXx.x..xX..x.x......x...x.........x.....x.........x.............');
      boom.line(1, 'A1:2');
      rumble.line(1, 'C3:1.5', { offset: 0.05 });
      rumble.line(1, 'C3:1.5', { offset: 0.7, vel: 0.7 });
      rumble.line(1, 'C3:1', { offset: 1.6, vel: 0.5 });
    } else {
      crack.line(1, 'C5:1', { offset: 0.15, vel: 0.55 });
      zap.grid(1, '..x.xx.x...x..x....x.......x...........x........................', { vel: 0.7 });
      boom.line(1, 'A1:2', { offset: 0.2, vel: 0.7 });
      rumble.line(1, 'C3:2', { offset: 0.2, vel: 0.8 });
      rumble.line(1, 'C3:1.5', { offset: 1.1, vel: 0.65 });
      rumble.line(1, 'C3:1', { offset: 2.1, vel: 0.45 });
    }
    return s;
  };
}

/** A shard of the Gate falls past: a rush of air, a glassy glint, a far-off thud. */
function shardFall(): Song {
  const s = new Song({
    id: 'shard_fall',
    name: 'Falling shard',
    bpm: 60,
    beatsPerBar: 4,
    bars: 1,
    key: 'E minor',
    scale: ['E', 'F#', 'G', 'A', 'B', 'C', 'D'],
    lufs: -23,
    tail: 4,
    oneShot: true,
    fx: { delayBeats: 0.3, delayFeedback: 0.35, delayLevel: 0.5, reverbSize: 0.88, reverbDamp: 0.5, reverbLevel: 1.2, lowpassHz: 11000 },
  });
  const whoosh = s.track('whoosh', WHOOSH, { gain: 0.5, pan: 0.2, reverb: 0.35 }, { drum: 'C5' });
  const glint = s.track('glint', GLINT, { gain: 0.12, pan: 0.35, delay: 0.5, reverb: 0.6 });
  const thud = s.track('thud', TOM, { gain: 0.45, pan: -0.1, reverb: 0.8 }, { drum: 'G1' });
  whoosh.line(1, 'C5:1.1');
  glint.line(1, 'r:.9 E6:.2 B6:.2 G6:.4 r:2.3');
  thud.line(1, 'r:1.45 G1:1 r:1.55');
  return s;
}

export const STINGS: Record<string, () => Song> = {
  ident,
  rift_thunder_1: riftThunder(1),
  rift_thunder_2: riftThunder(2),
  shard_fall: shardFall,
};
