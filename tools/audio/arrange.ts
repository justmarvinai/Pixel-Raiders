/** Small arranging helpers: chords, arpeggios and repeated figures, written out as score text. */
import { midi, noteName } from './song.ts';

export interface Chord {
  /** MIDI number of the root in the bass octave. */
  root: number;
  /** Semitones from root to third (3 minor, 4 major, 5 for a suspended fourth). */
  third: number;
  /** Hand-voiced chord for the pad, so voices move by step from chord to chord. */
  pad: string;
}

export const chord = (root: string, quality: 'maj' | 'min' | 'sus', pad: string): Chord => ({
  root: midi(root),
  third: quality === 'maj' ? 4 : quality === 'min' ? 3 : 5,
  pad,
});

/** Chord tones stacked upward: root, fifth, octave, third, fifth. `octave` shifts the whole stack. */
export const stack = (c: Chord, octave = 0): string[] => [0, 7, 12, 12 + c.third, 19].map((x) => noteName(c.root + 12 * octave + x));

/** Bass notes of a chord: root, fifth, octave. */
export const low = (c: Chord, octave = 0) => ({ r: noteName(c.root + 12 * octave), f: noteName(c.root + 12 * octave + 7), o: noteName(c.root + 12 * octave + 12) });

/** The same length for every note: seq(['D4','F4'], .5) -> "D4:.5 F4:.5". */
export const seq = (notes: string[], len: number | string, flags = ''): string => notes.map((n) => `${n}:${len}${flags}`).join(' ');

export const pick = (tones: string[], order: number[]): string[] => order.map((i) => tones[i]);
