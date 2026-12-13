/**
 * A small offline synthesiser: band-limited oscillators, ADSR envelopes,
 * state-variable filters, a ping-pong delay and a light reverb.
 * Everything is deterministic (no Math.random), so the music is reproducible.
 */
export const SR = 44100;

export type Wave = 'pulse' | 'saw' | 'tri' | 'sine' | 'noise';

export interface Patch {
  wave: Wave;
  /** Pulse width, 0..1 (0.5 = square). */
  duty?: number;
  /** Slow pulse-width modulation. */
  pwm?: { depth: number; rate: number };
  /** Extra detuned copies of the oscillator, spread left to right. */
  unison?: { voices: number; cents: number; width: number };
  /** Attack, decay, sustain level, release (seconds, 0..1, seconds). */
  env: [number, number, number, number];
  /** Pitch starts this many semitones off and settles (drums, plucks). */
  pitchDrop?: { semis: number; time: number };
  vibrato?: { rate: number; cents: number; delay: number };
  /** Phase modulation for bells and glassy plucks (sine wave only). */
  fm?: { ratio: number; index: number; decay: number };
  /** Resonant low-pass. `envHz` is added at note start and decays over `envTime`. */
  lowpass?: { hz: number; q?: number; envHz?: number; envTime?: number; keyTrack?: number };
  /** One-pole high-pass, Hz. */
  highpass?: number;
  /** Sine at the note's own pitch, relative level: weight under thin or filtered waves. */
  sub?: number;
  /** Noise only: sample-and-hold rate in Hz for a crunchier, pitched hiss. */
  noiseRate?: number;
}

/** Where a voice sits in the mix. */
export interface Mix {
  gain: number;
  /** -1 left .. 1 right. */
  pan?: number;
  delay?: number;
  reverb?: number;
}

export class Stereo {
  l: Float32Array;
  r: Float32Array;
  constructor(public length: number) {
    this.l = new Float32Array(length);
    this.r = new Float32Array(length);
  }
}

/** The three buses a note is written to. */
export class Buses {
  dry: Stereo;
  delay: Stereo;
  reverb: Stereo;
  constructor(public length: number) {
    this.dry = new Stereo(length);
    this.delay = new Stereo(length);
    this.reverb = new Stereo(length);
  }
}

const TAU = Math.PI * 2;

function polyBlep(t: number, dt: number): number {
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

/** Tiny deterministic generator for noise voices. */
class Lcg {
  constructor(private s: number) {}
  next(): number {
    this.s = (Math.imul(this.s, 1664525) + 1013904223) >>> 0;
    return this.s / 2147483648 - 1;
  }
}

/** Zavalishin's trapezoidal state-variable filter. */
class Svf {
  private ic1 = 0;
  private ic2 = 0;
  private a1 = 0;
  private a2 = 0;
  private a3 = 0;
  private k = 1;
  set(hz: number, q: number) {
    const g = Math.tan((Math.PI * Math.min(hz, SR * 0.45)) / SR);
    this.k = 1 / q;
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
  }
  low(x: number): number {
    const v3 = x - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    return v2;
  }
}

function envelope(t: number, held: number, a: number, d: number, s: number, r: number): number {
  const at = (x: number) => {
    if (x < a) return x / a;
    if (x < a + d) {
      const k = 1 - (x - a) / d;
      return s + (1 - s) * k * k;
    }
    return s;
  };
  if (t <= held) return at(t);
  const k = 1 - (t - held) / r;
  return k <= 0 ? 0 : at(held) * k * k;
}

let noteSeed = 1;

/**
 * Render one note into the buses. `start` and `dur` are seconds; the release rings on after `dur`.
 * Returns the energy written to the dry bus (sum of squares), for mix metering.
 */
export function renderNote(bus: Buses, p: Patch, freq: number, start: number, dur: number, vel: number, mix: Mix): number {
  const [a, d, s, r] = p.env;
  const held = Math.max(dur, 0.005);
  const total = Math.min(Math.ceil((held + r) * SR), bus.length - Math.floor(start * SR));
  if (total <= 0) return 0;
  let energy = 0;
  const i0 = Math.floor(start * SR);

  const voices = p.unison?.voices ?? 1;
  const cents = p.unison?.cents ?? 0;
  const width = p.unison?.width ?? 0;
  const phase = new Float64Array(voices);
  const ratio = new Float64Array(voices);
  const vl = new Float64Array(voices);
  const vr = new Float64Array(voices);
  const pan = mix.pan ?? 0;
  const centre = ((pan + 1) * Math.PI) / 4;
  const cl = Math.cos(centre);
  const cr = Math.sin(centre);
  for (let v = 0; v < voices; v++) {
    const spread = voices === 1 ? 0 : (v / (voices - 1)) * 2 - 1;
    ratio[v] = 2 ** ((spread * cents) / 1200);
    // Fixed, different start phases so unison voices do not begin as one loud spike.
    phase[v] = (v * 0.37 + (noteSeed % 7) * 0.11) % 1;
    const pv = Math.max(-1, Math.min(1, pan + spread * width));
    const ang = ((pv + 1) * Math.PI) / 4;
    vl[v] = Math.cos(ang) / Math.sqrt(voices);
    vr[v] = Math.sin(ang) / Math.sqrt(voices);
  }

  const rng = new Lcg(noteSeed++ * 2654435761);
  const lpL = p.lowpass ? new Svf() : null;
  const lpR = p.lowpass ? new Svf() : null;
  const lpBase = p.lowpass ? p.lowpass.hz * (p.lowpass.keyTrack ? (freq / 261.63) ** p.lowpass.keyTrack : 1) : 0;
  const lpQ = p.lowpass?.q ?? 0.707;
  const hpK = p.highpass ? Math.exp((-TAU * p.highpass) / SR) : 0;
  let hpLx = 0;
  let hpLy = 0;
  let hpRx = 0;
  let hpRy = 0;
  let fmPhase = 0;
  let held0 = 0;
  let holdCount = 0;
  const holdEvery = p.noiseRate ? Math.max(1, Math.round(SR / p.noiseRate)) : 1;
  const duty0 = p.duty ?? 0.5;
  // The sub starts in step with the wave's own fundamental, so it always adds weight: a saw's
  // fundamental runs against its ramp, a triangle's peaks at the start of the cycle, a pulse's
  // in the middle of its high part. (Starting it at zero cancelled the low end of some notes.)
  const subOffset = p.wave === 'saw' ? 0.5 : p.wave === 'tri' ? 0.25 : p.wave === 'pulse' ? 0.25 - duty0 / 2 : 0;
  let subPhase = phase[0] + subOffset;
  const g = mix.gain * vel;
  const sd = mix.delay ?? 0;
  const sr = mix.reverb ?? 0;

  for (let i = 0; i < total; i++) {
    const t = i / SR;
    const env = envelope(t, held, a, d, s, r);
    if (env <= 0 && t > held) break;

    let f = freq;
    if (p.pitchDrop) f *= 2 ** ((p.pitchDrop.semis * Math.exp((-5 * t) / p.pitchDrop.time)) / 12);
    if (p.vibrato && t > p.vibrato.delay) {
      const depth = Math.min(1, (t - p.vibrato.delay) / 0.25) * p.vibrato.cents;
      f *= 2 ** ((depth * Math.sin(TAU * p.vibrato.rate * t)) / 1200);
    }
    const duty = p.pwm ? duty0 + p.pwm.depth * Math.sin(TAU * p.pwm.rate * (start + t)) : duty0;

    let l = 0;
    let rr = 0;
    if (p.wave === 'noise') {
      if (holdCount-- <= 0) {
        held0 = rng.next();
        holdCount = holdEvery - 1;
      }
      l = held0 * cl;
      rr = held0 * cr;
    } else {
      for (let v = 0; v < voices; v++) {
        const dt = (f * ratio[v]) / SR;
        let ph = phase[v] + dt;
        if (ph >= 1) ph -= 1;
        phase[v] = ph;
        let x: number;
        switch (p.wave) {
          case 'pulse': {
            let ph2 = ph + 1 - duty;
            if (ph2 >= 1) ph2 -= 1;
            x = (ph < duty ? 1 : -1) + polyBlep(ph, dt) - polyBlep(ph2, dt) - (2 * duty - 1);
            break;
          }
          case 'saw':
            x = 2 * ph - 1 - polyBlep(ph, dt);
            break;
          case 'tri':
            x = 4 * Math.abs(ph - 0.5) - 1;
            break;
          default: {
            let mod = 0;
            if (p.fm) {
              fmPhase += (f * p.fm.ratio) / SR / voices;
              mod = p.fm.index * Math.exp(-t / p.fm.decay) * Math.sin(TAU * fmPhase);
            }
            x = Math.sin(TAU * ph + mod);
          }
        }
        l += x * vl[v];
        rr += x * vr[v];
      }
    }

    if (p.sub) {
      subPhase += f / SR;
      const x = Math.sin(TAU * subPhase) * p.sub;
      l += x * cl;
      rr += x * cr;
    }

    if (lpL && lpR && p.lowpass) {
      if ((i & 15) === 0) {
        const hz = lpBase + (p.lowpass.envHz ? p.lowpass.envHz * Math.exp((-4 * t) / (p.lowpass.envTime ?? 0.2)) : 0);
        lpL.set(hz, lpQ);
        lpR.set(hz, lpQ);
      }
      l = lpL.low(l);
      rr = lpR.low(rr);
    }
    if (p.highpass) {
      const yl = hpK * (hpLy + l - hpLx);
      hpLx = l;
      hpLy = yl;
      l = yl;
      const yr = hpK * (hpRy + rr - hpRx);
      hpRx = rr;
      hpRy = yr;
      rr = yr;
    }

    const j = i0 + i;
    const ol = l * env * g;
    const or = rr * env * g;
    bus.dry.l[j] += ol;
    bus.dry.r[j] += or;
    energy += ol * ol + or * or;
    if (sd) {
      bus.delay.l[j] += ol * sd;
      bus.delay.r[j] += or * sd;
    }
    if (sr) {
      bus.reverb.l[j] += ol * sr;
      bus.reverb.r[j] += or * sr;
    }
  }
  return energy;
}

/** Reset the per-note counter so every render of a track is bit-identical. */
export function resetSynth() {
  noteSeed = 1;
}

// ----------------------------------------------------------------- effects

/** Ping-pong delay. Adds the wet signal into `out`. */
export function pingPong(input: Stereo, out: Stereo, seconds: number, feedback: number, level: number, dampHz = 3200) {
  const n = Math.max(1, Math.round(seconds * SR));
  const bl = new Float32Array(n);
  const br = new Float32Array(n);
  const k = 1 - Math.exp((-TAU * dampHz) / SR);
  let fl = 0;
  let fr = 0;
  let idx = 0;
  for (let i = 0; i < input.length; i++) {
    const dl = bl[idx];
    const dr = br[idx];
    fl += k * (dl - fl);
    fr += k * (dr - fr);
    // Mono-ish input goes left first, then bounces.
    bl[idx] = (input.l[i] + input.r[i]) * 0.5 + fr * feedback;
    br[idx] = fl * feedback;
    out.l[i] += dl * level;
    out.r[i] += dr * level;
    if (++idx >= n) idx = 0;
  }
}

const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const ALLPASSES = [556, 441, 341, 225];
const STEREO_SPREAD = 23;

/** Freeverb-style room. `size` 0..1 sets the decay, `damp` 0..1 darkens the tail. Adds wet into `out`. */
export function reverb(input: Stereo, out: Stereo, size: number, damp: number, level: number) {
  const feedback = 0.7 + 0.28 * size;
  const d1 = damp * 0.4;
  const d2 = 1 - d1;
  for (let ch = 0; ch < 2; ch++) {
    const dst = ch === 0 ? out.l : out.r;
    const combs = COMBS.map((len) => ({ buf: new Float32Array(len + ch * STEREO_SPREAD), i: 0, store: 0 }));
    const alls = ALLPASSES.map((len) => ({ buf: new Float32Array(len + ch * STEREO_SPREAD), i: 0 }));
    for (let i = 0; i < input.length; i++) {
      const x = (input.l[i] + input.r[i]) * 0.015;
      let y = 0;
      for (const c of combs) {
        const o = c.buf[c.i];
        c.store = o * d2 + c.store * d1;
        c.buf[c.i] = x + c.store * feedback;
        if (++c.i >= c.buf.length) c.i = 0;
        y += o;
      }
      for (const a of alls) {
        const b = a.buf[a.i];
        a.buf[a.i] = y + b * 0.5;
        if (++a.i >= a.buf.length) a.i = 0;
        y = b - y;
      }
      dst[i] += y * level;
    }
  }
}

/** One-pole low-pass and DC blocker over a whole buffer, in place. */
export function tone(buf: Stereo, lowpassHz: number, highpassHz = 24) {
  const k = 1 - Math.exp((-TAU * lowpassHz) / SR);
  const h = Math.exp((-TAU * highpassHz) / SR);
  for (const ch of [buf.l, buf.r]) {
    let lp1 = 0;
    let lp2 = 0;
    let x1 = 0;
    let y1 = 0;
    for (let i = 0; i < ch.length; i++) {
      lp1 += k * (ch[i] - lp1);
      lp2 += k * (lp1 - lp2);
      const y = h * (y1 + lp2 - x1);
      x1 = lp2;
      y1 = y;
      ch[i] = y;
    }
  }
}

/**
 * Make a loop seamless: whatever rings on past the loop end (releases, echoes,
 * reverb) is added back onto the start, which is exactly what the previous pass
 * of the loop would have left behind.
 */
export function foldTail(buf: Stereo, loopSamples: number): Stereo {
  const out = new Stereo(loopSamples);
  out.l.set(buf.l.subarray(0, loopSamples));
  out.r.set(buf.r.subarray(0, loopSamples));
  for (let i = loopSamples; i < buf.length; i++) {
    const j = (i - loopSamples) % loopSamples;
    out.l[j] += buf.l[i];
    out.r[j] += buf.r[i];
  }
  return out;
}

/** End a one-shot where it has fallen 70 dB below its peak, with a short fade so it does not click. */
export function trimTail(buf: Stereo, fadeSeconds = 0.03): Stereo {
  let peak = 0;
  for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf.l[i]), Math.abs(buf.r[i]));
  const floor = peak * 10 ** (-70 / 20);
  let end = buf.length;
  while (end > 1 && Math.abs(buf.l[end - 1]) < floor && Math.abs(buf.r[end - 1]) < floor) end--;
  const out = new Stereo(end);
  out.l.set(buf.l.subarray(0, end));
  out.r.set(buf.r.subarray(0, end));
  const fade = Math.min(end, Math.round(fadeSeconds * SR));
  for (let i = 0; i < fade; i++) {
    const k = i / fade;
    out.l[end - 1 - i] *= k;
    out.r[end - 1 - i] *= k;
  }
  return out;
}

/**
 * Static gain followed by a soft knee so stray peaks round off instead of clipping.
 * Returns the fraction of samples the knee touched (should stay tiny).
 */
export function finalise(buf: Stereo, gain: number, ceiling = 0.89): number {
  const knee = ceiling * 0.8;
  const room = ceiling - knee;
  let touched = 0;
  const shape = (x: number) => {
    const a = Math.abs(x);
    if (a <= knee) return x;
    touched++;
    return Math.sign(x) * (knee + room * Math.tanh((a - knee) / room));
  };
  for (let i = 0; i < buf.length; i++) {
    buf.l[i] = shape(buf.l[i] * gain);
    buf.r[i] = shape(buf.r[i] * gain);
  }
  return touched / (2 * buf.length);
}
