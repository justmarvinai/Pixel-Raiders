/** Measurements used to level the tracks and to check them: loudness, peaks, loop seam. */
import fs from 'node:fs';
import { SR, type Stereo } from './synth.ts';

interface Biquad {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

/** ITU-R BS.1770 K-weighting (shelf + high-pass), derived for our sample rate. */
function kWeighting(): Biquad[] {
  let f0 = 1681.974450955533;
  const G = 3.999843853973347;
  let Q = 0.7071752369554196;
  let K = Math.tan((Math.PI * f0) / SR);
  const Vh = 10 ** (G / 20);
  const Vb = Vh ** 0.4996667741545416;
  let a0 = 1 + K / Q + K * K;
  const shelf: Biquad = { b0: (Vh + (Vb * K) / Q + K * K) / a0, b1: (2 * (K * K - Vh)) / a0, b2: (Vh - (Vb * K) / Q + K * K) / a0, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 };
  f0 = 38.13547087602444;
  Q = 0.5003270373238773;
  K = Math.tan((Math.PI * f0) / SR);
  a0 = 1 + K / Q + K * K;
  const hp: Biquad = { b0: 1, b1: -2, b2: 1, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 };
  return [shelf, hp];
}

function filtered(x: Float32Array, stages: Biquad[]): Float64Array {
  const y = Float64Array.from(x);
  for (const s of stages) {
    let x1 = 0;
    let x2 = 0;
    let y1 = 0;
    let y2 = 0;
    for (let i = 0; i < y.length; i++) {
      const v = y[i];
      const o = s.b0 * v + s.b1 * x1 + s.b2 * x2 - s.a1 * y1 - s.a2 * y2;
      x2 = x1;
      x1 = v;
      y2 = y1;
      y1 = o;
      y[i] = o;
    }
  }
  return y;
}

/** Integrated loudness in LUFS (gated, BS.1770-4). */
export function loudness(buf: Stereo): number {
  const k = kWeighting();
  const l = filtered(buf.l, k);
  const r = filtered(buf.r, k);
  const block = Math.round(0.4 * SR);
  const hop = Math.round(0.1 * SR);
  const powers: number[] = [];
  for (let start = 0; start + block <= l.length; start += hop) {
    let sum = 0;
    for (let i = start; i < start + block; i++) sum += l[i] * l[i] + r[i] * r[i];
    powers.push(sum / block);
  }
  const lufs = (p: number) => -0.691 + 10 * Math.log10(p);
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  const abs = powers.filter((p) => lufs(p) > -70);
  const rel = abs.filter((p) => lufs(p) > lufs(mean(abs)) - 10);
  return lufs(mean(rel));
}

export interface Report {
  seconds: number;
  peakDb: number;
  rmsDb: number;
  lufs: number;
  dc: number;
  /** Jump across the loop point, relative to the largest jump between neighbouring samples anywhere in the track. */
  seamJump: number;
  /** Same for the change of slope across the loop point. */
  seamSlope: number;
  /** RMS of the 20 ms before the end against the 20 ms after the start, in dB. A big number means the level steps at the loop. */
  seamLevelDb: number;
}

const db = (x: number) => 20 * Math.log10(Math.max(x, 1e-9));

export function analyse(buf: Stereo): Report {
  const n = buf.length;
  let peak = 0;
  let sq = 0;
  let dc = 0;
  let maxJump = 0;
  let maxSlope = 0;
  for (const ch of [buf.l, buf.r]) {
    for (let i = 0; i < n; i++) {
      const v = ch[i];
      if (Math.abs(v) > peak) peak = Math.abs(v);
      sq += v * v;
      dc += v;
      if (i > 0) maxJump = Math.max(maxJump, Math.abs(v - ch[i - 1]));
      if (i > 1) maxSlope = Math.max(maxSlope, Math.abs(v - 2 * ch[i - 1] + ch[i - 2]));
    }
  }
  let seamJump = 0;
  let seamSlope = 0;
  for (const ch of [buf.l, buf.r]) {
    seamJump = Math.max(seamJump, Math.abs(ch[0] - ch[n - 1]));
    // Second differences straddling the wrap-around.
    seamSlope = Math.max(seamSlope, Math.abs(ch[0] - 2 * ch[n - 1] + ch[n - 2]), Math.abs(ch[1] - 2 * ch[0] + ch[n - 1]));
  }
  const win = Math.round(0.02 * SR);
  const rms = (from: number) => {
    let s = 0;
    for (let i = from; i < from + win; i++) s += buf.l[i] * buf.l[i] + buf.r[i] * buf.r[i];
    return Math.sqrt(s / (2 * win));
  };
  return {
    seconds: n / SR,
    peakDb: db(peak),
    rmsDb: db(Math.sqrt(sq / (2 * n))),
    lufs: loudness(buf),
    dc: dc / (2 * n),
    seamJump: seamJump / Math.max(maxJump, 1e-9),
    seamSlope: seamSlope / Math.max(maxSlope, 1e-9),
    seamLevelDb: db(rms(n - win)) - db(rms(0)),
  };
}

/** 16-bit stereo WAV with triangular dither. */
export function writeWav(file: string, buf: Stereo) {
  const n = buf.length;
  const out = Buffer.alloc(44 + n * 4);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + n * 4, 4);
  out.write('WAVEfmt ', 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(2, 22);
  out.writeUInt32LE(SR, 24);
  out.writeUInt32LE(SR * 4, 28);
  out.writeUInt16LE(4, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36);
  out.writeUInt32LE(n * 4, 40);
  let seed = 12345;
  const rnd = () => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < n; i++) {
    for (const [c, ch] of [buf.l, buf.r].entries()) {
      const v = ch[i] * 32767 + (rnd() - rnd());
      out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v))), 44 + i * 4 + c * 2);
    }
  }
  fs.writeFileSync(file, out);
}

export function readWav(file: string): Stereo {
  const data = fs.readFileSync(file);
  const n = (data.length - 44) / 4;
  const buf = { length: n, l: new Float32Array(n), r: new Float32Array(n) };
  for (let i = 0; i < n; i++) {
    buf.l[i] = data.readInt16LE(44 + i * 4) / 32767;
    buf.r[i] = data.readInt16LE(46 + i * 4) / 32767;
  }
  return buf;
}

/** Average level per octave band (dB, relative to the loudest band). Shows whether a mix is boomy or harsh. */
export function octaveBands(buf: Stereo): { hz: number; db: number }[] {
  const N = 8192;
  const centres = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
  const sums = new Float64Array(centres.length);
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  for (let start = 0; start + N <= buf.length; start += N * 4) {
    for (let i = 0; i < N; i++) {
      re[i] = (buf.l[start + i] + buf.r[start + i]) * 0.5 * win[i];
      im[i] = 0;
    }
    fft(re, im);
    for (let k = 1; k < N / 2; k++) {
      const f = (k * SR) / N;
      const band = Math.round(Math.log2(f / 31.5));
      if (band >= 0 && band < centres.length) sums[band] += re[k] * re[k] + im[k] * im[k];
    }
  }
  const top = Math.max(...sums);
  return centres.map((c, i) => ({ hz: c, db: 10 * Math.log10(Math.max(sums[i] / top, 1e-12)) }));
}

/** In-place radix-2 FFT. */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k);
        const wi = Math.sin(ang * k);
        const a = i + k;
        const b = a + len / 2;
        const xr = re[b] * wr - im[b] * wi;
        const xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
      }
    }
  }
}
