/**
 * Checks the shipped music by measurement, since a build machine cannot listen.
 *
 *   npm run music && npx tsx tools/audio/check.ts
 *   npx tsx tools/audio/check.ts forest desert   # only some tracks (the totals then cover only those)
 *
 * For every track it decodes the files the game ships and reports:
 *   - the key of the score and the pitch classes it actually uses
 *   - duration against the score's loop length
 *   - sample peak, true peak, RMS, integrated loudness (own BS.1770 meter and ffmpeg's ebur128)
 *   - DC offset
 *   - the loop seam: the jump and the change of slope from the last sample to the first,
 *     relative to the largest ones inside the track (1.0 = no rougher than the music itself)
 *   - the spread of energy over the octave bands (boomy or harsh mixes show up here)
 * It exits with an error when a limit in LIMITS is broken.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { analyse, octaveBands } from './analyse.ts';
import { Stereo } from './synth.ts';
import { TRACKS } from './tracks/index.ts';

const run = promisify(execFile);
const MUSIC = path.resolve(import.meta.dirname, '..', '..', 'public', 'assets', 'audio', 'music');

const LIMITS = {
  /** Sample peak, dBFS. */
  peakDb: -1,
  /** Inter-sample peak after decoding, dBTP. */
  truePeakDb: -0.3,
  dc: 0.002,
  /** Loop seam against the roughest moment inside the track. */
  seam: 1,
  /** Loudest minus quietest track, LU. */
  loudnessSpread: 2,
  /** Decoded ogg length against the score, seconds. Vorbis keeps the exact sample count. */
  durationError: 0.002,
  /** Energy from the 4 kHz band up against the whole mix, dB. Above this a mix is getting harsh. */
  highShareDb: -9,
  /** Six menu and boss tracks and ten stage themes of about 1.5 MB each (ogg and mp3). */
  totalBytes: 26 * 1024 * 1024,
};

async function decode(file: string): Promise<Stereo> {
  const { stdout } = await run('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', '44100', '-'], { encoding: 'buffer', maxBuffer: 1 << 30 });
  const pcm = new Float32Array(stdout.buffer, stdout.byteOffset, Math.floor(stdout.byteLength / 4));
  const buf = new Stereo(pcm.length >> 1);
  for (let i = 0; i < buf.length; i++) {
    buf.l[i] = pcm[2 * i];
    buf.r[i] = pcm[2 * i + 1];
  }
  return buf;
}

/** ffmpeg's own loudness meter, as a second opinion on ours. */
async function ebur128(file: string): Promise<{ lufs: number; truePeak: number }> {
  const { stderr } = await run('ffmpeg', ['-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { maxBuffer: 1 << 28 });
  const summary = stderr.slice(stderr.lastIndexOf('Summary:'));
  return { lufs: Number(/I:\s+(-?[\d.]+) LUFS/.exec(summary)?.[1]), truePeak: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(summary)?.[1]) };
}

const f = (x: number, d = 1) => x.toFixed(d);
const problems: string[] = [];
const lufsAll: number[] = [];
let bytes = 0;

const only = process.argv.slice(2).filter((a) => a in TRACKS);
for (const [id, build] of Object.entries(TRACKS)) {
  if (only.length && !only.includes(id)) continue;
  const song = build();
  const key = song.keyReport();
  const ogg = path.join(MUSIC, `${id}.ogg`);
  const mp3 = path.join(MUSIC, `${id}.mp3`);
  const [audio, mp3Audio, meter, mp3Meter, oggStat, mp3Stat] = await Promise.all([decode(ogg), decode(mp3), ebur128(ogg), ebur128(mp3), fs.stat(ogg), fs.stat(mp3)]);
  const r = analyse(audio);
  const bands = octaveBands(audio);
  const power = (from: number) => bands.filter((b) => b.hz >= from).reduce((sum, b) => sum + 10 ** (b.db / 10), 0);
  const highShare = 10 * Math.log10(power(4000) / power(0));
  bytes += oggStat.size + mp3Stat.size;
  lufsAll.push(meter.lufs);

  console.log(`\n${id}  "${song.spec.name}"  ${song.spec.bpm} BPM, ${song.spec.bars} bars`);
  console.log(`  key       ${key.key}; ${key.notes} notes, pitch classes used: ${key.used} (allowed: ${key.allowed})`);
  console.log(`  length    ogg ${f(r.seconds, 3)} s, mp3 ${f(mp3Audio.length / 44100, 3)} s, score ${f(song.seconds, 3)} s`);
  console.log(`  level     ${f(meter.lufs)} LUFS (own meter ${f(r.lufs)}), mp3 ${f(mp3Meter.lufs)} LUFS; peak ${f(r.peakDb)} dBFS, true peak ${f(meter.truePeak)} dBTP (mp3 ${f(mp3Meter.truePeak)}); RMS ${f(r.rmsDb)} dB; DC ${r.dc.toExponential(1)}`);
  console.log(`  loop seam jump ${f(r.seamJump, 3)}, slope ${f(r.seamSlope, 3)} (1 = the roughest moment inside the track), level step ${f(r.seamLevelDb)} dB`);
  console.log(`  bands     ${bands.map((b) => `${b.hz >= 1000 ? `${b.hz / 1000}k` : b.hz}:${f(b.db, 0)}`).join('  ')}  | 4 kHz and up: ${f(highShare)} dB`);
  console.log(`  size      ogg ${f(oggStat.size / 1024, 0)} kB, mp3 ${f(mp3Stat.size / 1024, 0)} kB`);

  const bad = (what: string) => problems.push(`${id}: ${what}`);
  if (Math.abs(r.seconds - song.seconds) > LIMITS.durationError) bad(`ogg is ${f(r.seconds, 3)} s, the score is ${f(song.seconds, 3)} s`);
  if (r.peakDb > LIMITS.peakDb) bad(`peak ${f(r.peakDb)} dBFS`);
  if (Math.max(meter.truePeak, mp3Meter.truePeak) > LIMITS.truePeakDb) bad(`true peak ${f(Math.max(meter.truePeak, mp3Meter.truePeak))} dBTP`);
  if (Math.abs(r.dc) > LIMITS.dc) bad(`DC offset ${r.dc.toExponential(1)}`);
  if (r.seamJump > LIMITS.seam || r.seamSlope > LIMITS.seam) bad(`loop seam is rougher than the track (jump ${f(r.seamJump, 2)}, slope ${f(r.seamSlope, 2)})`);
  if (highShare > LIMITS.highShareDb) bad(`bright mix: ${f(highShare)} dB of the energy is at 4 kHz and above`);
  if (Math.abs(meter.lufs - song.spec.lufs) > 1) bad(`loudness ${f(meter.lufs)} LUFS, target ${song.spec.lufs}`);
}

const spread = Math.max(...lufsAll) - Math.min(...lufsAll);
console.log(`\nloudness spread ${f(spread)} LU; total shipped music ${f(bytes / 1024 / 1024, 2)} MB`);
if (spread > LIMITS.loudnessSpread) problems.push(`loudness spread ${f(spread)} LU`);
if (bytes > LIMITS.totalBytes) problems.push(`music is ${f(bytes / 1024 / 1024, 2)} MB`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log('all checks passed');
