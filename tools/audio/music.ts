/**
 * Generates the game's music from code.
 *
 *   npm run music                # every track
 *   npm run music -- title boss  # only some
 *
 * Each track is a score (tools/audio/tracks) played by a small synth
 * (tools/audio/synth.ts), rendered as a seamless loop, levelled to a target
 * loudness and encoded to public/assets/audio/music/<id>.ogg and .mp3.
 * Deterministic: the same score always gives the same audio. Needs ffmpeg.
 *
 * Working WAVs go to MUSIC_TMP (default: the system temp folder) for
 * `tsx tools/audio/check.ts` to inspect.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { analyse, writeWav } from './analyse.ts';
import { TRACKS } from './tracks/index.ts';

const run = promisify(execFile);
/** Keeps encoder-chosen values (the Ogg stream serial, tags) out of the files, so a re-run gives the same bytes. */
const EXACT = ['-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact'];
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const AUDIO = path.join(ROOT, 'public', 'assets', 'audio');
export const TMP = process.env.MUSIC_TMP ?? path.join(os.tmpdir(), 'pixel-raiders-music');
/** audio.json id of a track. */
export const musicId = (id: string) => `music_${id}`;

interface Clip {
  kind: string;
  file: string;
  ext: string[];
  dur: number;
}

async function main() {
  const wanted = process.argv.slice(2).filter((a) => a in TRACKS);
  const ids = wanted.length ? wanted : Object.keys(TRACKS);
  await fs.mkdir(TMP, { recursive: true });
  await fs.mkdir(path.join(AUDIO, 'music'), { recursive: true });

  const made: Record<string, Clip> = {};
  for (const id of ids) {
    const t = Date.now();
    const song = TRACKS[id]();
    const { audio, stems, shaped } = song.render();
    const wav = path.join(TMP, `${id}.wav`);
    writeWav(wav, audio);
    const out = path.join(AUDIO, 'music', id);
    const common = ['-y', '-v', 'error', '-i', wav, '-vn', '-ar', '44100'];
    // Ogg is what Chromium, Firefox and Electron play; the mp3 is the fallback, so it gets the smaller share of the budget.
    await run('ffmpeg', [...common, '-c:a', 'libvorbis', '-q:a', '2', ...EXACT, `${out}.ogg`]);
    await run('ffmpeg', [...common, '-c:a', 'libmp3lame', '-abr', '1', '-b:a', '64k', ...EXACT, `${out}.mp3`]);
    made[musicId(id)] = { kind: 'music', file: `music/${id}`, ext: ['ogg', 'mp3'], dur: Math.round(song.seconds * 1000) / 1000 };

    const r = analyse(audio);
    const mix = Object.entries(stems)
      .sort((a, b) => b[1] - a[1])
      .map(([name, dbv]) => `${name} ${dbv.toFixed(1)}`)
      .join(', ');
    console.log(
      `${id.padEnd(7)} ${song.spec.key}, ${song.spec.bpm} BPM, ${song.spec.bars} bars, ${r.seconds.toFixed(2)} s | ${r.lufs.toFixed(1)} LUFS, peak ${r.peakDb.toFixed(1)} dBFS, knee touched ${(shaped * 100).toFixed(2)}% | ${((Date.now() - t) / 1000).toFixed(1)} s`,
    );
    console.log(`        parts (dB): ${mix}`);
  }

  // audio.json is shared with the asset pipeline (tools/assets.ts), which owns the
  // sfx and ambience entries and leaves `kind: "music"` entries to this tool.
  const indexFile = path.join(AUDIO, 'audio.json');
  const index = JSON.parse(await fs.readFile(indexFile, 'utf8')) as Record<string, Clip>;
  for (const [key, clip] of Object.entries(index)) {
    if (clip.kind === 'music' && !(key in made) && !Object.keys(TRACKS).some((id) => musicId(id) === key)) delete index[key];
  }
  Object.assign(index, made);
  const sorted = Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b)));
  await fs.writeFile(indexFile, JSON.stringify(sorted, null, 1));
  console.log(`music: ${ids.length} track(s) written to public/assets/audio/music`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) await main();
