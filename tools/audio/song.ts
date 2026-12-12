/**
 * Score notation and rendering for the generated music.
 *
 * A line of music is written as tokens separated by spaces:
 *   D5:1      note, length in beats (1 = quarter note; fractions like 1/3 are allowed)
 *   [D3 A3]:4 chord
 *   r:2       rest
 *   ~:1       tie: lengthen the previous note
 *   |         bar line; checked, so a miscounted bar fails loudly
 * A length may be followed by `s` (staccato), `>` (accent) or `<` (soft).
 */
import { loudness } from './analyse.ts';
import { Buses, SR, Stereo, finalise, foldTail, pingPong, renderNote, resetSynth, reverb, tone, trimTail, type Mix, type Patch } from './synth.ts';

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const PC_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

/** 'C#4' -> 61, 'Bb2' -> 46. */
export function midi(name: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Bad note name "${name}"`);
  return STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
}
export const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
/** 61 -> 'C#4'. */
export const noteName = (m: number) => `${PC_NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
const pitchClass = (name: string) => (STEP[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0) + 12) % 12;

export interface SongSpec {
  id: string;
  name: string;
  bpm: number;
  beatsPerBar: number;
  bars: number;
  /** Human-readable key, for the report. */
  key: string;
  /** Pitch classes the score may use, e.g. ['D','E','F','G','A','Bb','C','C#']. */
  scale: string[];
  /** Target integrated loudness, LUFS. */
  lufs: number;
  /** Seconds rendered past the loop end for echoes and reverb to die away in (default 9). */
  tail?: number;
  /** A one-off sound instead of a loop: the tail is kept and trimmed where it falls silent, not folded onto the start. */
  oneShot?: boolean;
  fx: {
    /** Echo time in beats. */
    delayBeats: number;
    delayFeedback: number;
    delayLevel: number;
    reverbSize: number;
    reverbDamp: number;
    reverbLevel: number;
    /** Master low-pass, Hz: keeps the chip waves from getting harsh. */
    lowpassHz: number;
  };
}

interface NoteEvent {
  midi: number;
  beat: number;
  beats: number;
  vel: number;
  gate: number;
}

export interface TrackOptions {
  /** Fraction of the written length a note is held. */
  gate?: number;
  /** Percussion: every hit plays this pitch and is left out of the key check. */
  drum?: string;
}

export class Track {
  events: NoteEvent[] = [];
  constructor(
    private song: Song,
    public name: string,
    public patch: Patch,
    public mix: Mix,
    public opts: TrackOptions = {},
  ) {}

  private add(m: number, beat: number, beats: number, vel: number, gate: number) {
    if (!this.opts.drum && !this.song.allowed.has(m % 12)) {
      throw new Error(`${this.song.spec.id}/${this.name}: ${PC_NAMES[m % 12]} is outside ${this.song.spec.key} (bar ${Math.floor(beat / this.song.spec.beatsPerBar) + 1})`);
    }
    if (beat < -1e-6 || beat >= this.song.totalBeats - 1e-6) throw new Error(`${this.song.spec.id}/${this.name}: note starts outside the song (beat ${beat})`);
    this.events.push({ midi: m, beat, beats, vel, gate });
  }

  /** Play a line starting at a bar (1-based) plus an offset in beats. */
  line(bar: number, text: string, o: { vel?: number; offset?: number; transpose?: number; gate?: number } = {}): this {
    const bpb = this.song.spec.beatsPerBar;
    const start = (bar - 1) * bpb + (o.offset ?? 0);
    let cursor = 0;
    let last: NoteEvent[] = [];
    for (const tok of text.match(/\[[^\]]+\]\S*|\S+/g) ?? []) {
      if (tok === '|') {
        const pos = (start + cursor) / bpb;
        if (Math.abs(pos - Math.round(pos)) > 1e-6) throw new Error(`${this.song.spec.id}/${this.name}: bar line off the beat at bar ${bar}, after ${cursor} beats`);
        continue;
      }
      const m = /^(\[[^\]]+\]|[A-G][#b]?-?\d|r|~):(\d*\.?\d+)(?:\/(\d+))?([s<>]*)$/.exec(tok);
      if (!m) throw new Error(`${this.song.spec.id}/${this.name}: cannot read "${tok}"`);
      const beats = Number(m[2]) / (m[3] ? Number(m[3]) : 1);
      const flags = m[4];
      if (m[1] === '~') {
        for (const e of last) e.beats += beats;
      } else if (m[1] !== 'r') {
        const names = m[1].startsWith('[') ? m[1].slice(1, -1).trim().split(/\s+/) : [m[1]];
        const vel = (o.vel ?? 1) * (flags.includes('>') ? 1.25 : 1) * (flags.includes('<') ? 0.7 : 1);
        const gate = flags.includes('s') ? 0.45 : (o.gate ?? this.opts.gate ?? 0.92);
        last = [];
        for (const n of names) {
          this.add(midi(n) + (o.transpose ?? 0), start + cursor, beats, vel, gate);
          last.push(this.events[this.events.length - 1]);
        }
      }
      cursor += beats;
    }
    return this;
  }

  /**
   * Percussion or ostinato grid for one bar: each character is a step.
   * `x` hit, `X` accent, `o` ghost note, anything else is silence.
   */
  grid(bar: number, pattern: string, o: { vel?: number; note?: string; bars?: number } = {}): this {
    const bpb = this.song.spec.beatsPerBar;
    const step = bpb / pattern.length;
    const note = midi(o.note ?? this.opts.drum ?? 'C3');
    for (let b = 0; b < (o.bars ?? 1); b++) {
      for (let i = 0; i < pattern.length; i++) {
        const c = pattern[i];
        const v = c === 'X' ? 1.25 : c === 'x' ? 1 : c === 'o' ? 0.5 : 0;
        if (v > 0) this.add(note, (bar - 1 + b) * bpb + i * step, step, v * (o.vel ?? 1), 1);
      }
    }
    return this;
  }
}

export class Song {
  tracks: Track[] = [];
  allowed: Set<number>;
  totalBeats: number;
  constructor(public spec: SongSpec) {
    this.allowed = new Set(spec.scale.map(pitchClass));
    this.totalBeats = spec.bars * spec.beatsPerBar;
  }

  track(name: string, patch: Patch, mix: Mix, opts: TrackOptions = {}): Track {
    const t = new Track(this, name, patch, mix, opts);
    this.tracks.push(t);
    return t;
  }

  get seconds() {
    return (this.totalBeats * 60) / this.spec.bpm;
  }

  /** Which pitch classes the pitched tracks use. The score cannot leave the declared scale: `add` throws. */
  keyReport(): { key: string; allowed: string; used: string; notes: number } {
    const used = new Set<number>();
    let notes = 0;
    for (const t of this.tracks) {
      notes += t.events.length;
      if (!t.opts.drum) for (const e of t.events) used.add(e.midi % 12);
    }
    const names = (s: Set<number>) =>
      [...s]
        .sort((a, b) => a - b)
        .map((p) => PC_NAMES[p])
        .join(' ');
    return { key: this.spec.key, allowed: names(this.allowed), used: names(used), notes };
  }

  /** Render the seamless loop (or the one-shot), levelled to the target loudness. `stems` is each part's own level in dB while it plays, for balancing by numbers. */
  render(): { audio: Stereo; stems: Record<string, number>; shaped: number } {
    resetSynth();
    const tailSeconds = this.spec.tail ?? 9;
    const spb = 60 / this.spec.bpm;
    const loop = Math.round(this.seconds * SR);
    const bus = new Buses(loop + Math.round(tailSeconds * SR));
    const stems: Record<string, number> = {};
    for (const t of this.tracks) {
      let energy = 0;
      let sounding = 0;
      for (const e of t.events) {
        energy += renderNote(bus, t.patch, hz(e.midi), e.beat * spb, e.beats * e.gate * spb, e.vel, t.mix);
        sounding += (e.beats * e.gate * spb + t.patch.env[3]) * SR;
      }
      // Level while the part is actually playing, so a part that enters late is not under-read.
      stems[t.name] = 10 * Math.log10(Math.max(energy / (2 * Math.min(Math.max(sounding, 1), loop)), 1e-12));
    }

    const mix = bus.dry;
    const f = this.spec.fx;
    pingPong(bus.delay, mix, f.delayBeats * spb, f.delayFeedback, f.delayLevel);
    reverb(bus.reverb, mix, f.reverbSize, f.reverbDamp, f.reverbLevel);
    tone(mix, f.lowpassHz);
    const audio = this.spec.oneShot ? trimTail(mix) : foldTail(mix, loop);
    finalise(audio, 10 ** ((this.spec.lufs - loudness(audio)) / 20));
    // The soft knee can shave a little level off; one correction pass is enough.
    const shaped = finalise(audio, 10 ** ((this.spec.lufs - loudness(audio)) / 20));
    return { audio, stems, shaped };
  }
}
