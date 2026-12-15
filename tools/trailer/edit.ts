/**
 * Cuts the trailer. The picture: each cut of tools/trailer/shots.ts trimmed from
 * its take to whole frames, framed (close-ups are cropped and scaled by whole
 * screen pixels per art pixel, nearest neighbour), and joined on the cue's beat
 * grid, with the overlays (overlays.ts) faded in and out over it. The sound: the
 * cue (score.ts) with the game's own effects under it, rebuilt from the sounds
 * each take played, levelled to streaming loudness. Needs ffmpeg.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { loudness, readWav, writeWav } from '../audio/analyse.ts';
import { SR, Stereo } from '../audio/synth.ts';
import type { Sound } from './capture.ts';
import { OVERLAYS } from './overlays.ts';
import { teaser } from './score.ts';
import { BEAT, CAPTIONS, CUTS, END, END_CARD, FPS, HEIGHT, LENGTH, OUTPUT, ROOT, WATERMARK, WIDTH, WORK, type Cut } from './shots.ts';

const MUSIC = path.join(WORK, 'music.wav');
const MIX = path.join(WORK, 'mix.wav');
const CLIPS = path.join(WORK, 'clips');

/** The game's effects sit this many LU under the music. */
const EFFECTS_UNDER = 6;
/** Loudness of the finished sound (LUFS), as streaming sites play it. */
const TARGET_LUFS = -14;
/** Highest sample, below full scale so the AAC encode does not clip. */
const CEILING = 10 ** (-1.5 / 20);

/** Render the cue to .trailer/music.wav. */
export function renderMusic(): { seconds: number; lufs: number } {
  const { audio } = teaser().render();
  writeWav(MUSIC, audio);
  return { seconds: audio.length / SR, lufs: loudness(audio) };
}

/** A sound file of the game, decoded to stereo at the synth's rate. */
function decode(file: string): Stereo {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(ROOT, 'public', file), '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 });
  const f = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  const s = new Stereo(f.length / 2);
  for (let i = 0; i < s.length; i++) {
    s.l[i] = f[2 * i];
    s.r[i] = f[2 * i + 1];
  }
  return s;
}

/** The effects track: every sound a cut's take started inside the cut, at its place on the timeline. */
function effects(): Stereo {
  const bed = new Stereo(Math.round(LENGTH * SR));
  const files = new Map<string, Stereo>();
  for (const cut of CUTS) {
    const sounds: Sound[] = JSON.parse(fs.readFileSync(path.join(CLIPS, `${cut.take}.json`), 'utf8'));
    for (const s of sounds) {
      if (s.t < cut.from || s.t >= cut.from + cut.dur) continue;
      let src = files.get(s.file);
      if (!src) files.set(s.file, (src = decode(s.file)));
      const start = Math.round((cut.at + s.t - cut.from) * SR);
      // Played at `rate`, as Howler does: faster and higher.
      const n = Math.min(Math.floor((src.length - 1) / s.rate), bed.length - start);
      for (let i = 0; i < n; i++) {
        const p = i * s.rate;
        const j = Math.floor(p);
        const f = p - j;
        bed.l[start + i] += (src.l[j] * (1 - f) + src.l[j + 1] * f) * s.volume;
        bed.r[start + i] += (src.r[j] * (1 - f) + src.r[j + 1] * f) * s.volume;
      }
    }
  }
  return bed;
}

/**
 * Keep every sample under `ceiling` without clicks: the gain each peak needs is
 * spread a few milliseconds either side of it, then let back up slowly.
 */
function limit(buf: Stereo, ceiling: number) {
  const n = buf.length;
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) need[i] = Math.min(1, ceiling / Math.max(1e-9, Math.abs(buf.l[i]), Math.abs(buf.r[i])));
  const a = Math.round(0.002 * SR);
  const low = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let m = 1;
    for (let j = Math.max(0, i - a); j <= Math.min(n - 1, i + a); j++) m = Math.min(m, need[j]);
    low[i] = m;
  }
  const release = 1 - Math.exp(-1 / (0.08 * SR));
  let g = 1;
  let sum = 0;
  for (let i = 0; i < n + a; i++) {
    if (i < n) sum += low[i];
    if (i - 2 * a - 1 >= 0) sum -= low[i - 2 * a - 1];
    const c = i - a;
    if (c < 0) continue;
    const smooth = sum / (Math.min(n - 1, c + a) - Math.max(0, c - a) + 1);
    g = Math.min(smooth, g + (1 - g) * release);
    buf.l[c] *= g;
    buf.r[c] *= g;
  }
}

/** The finished sound: the cue, the effects under it, the fade at the end, levelled. */
export function mixSound(): { lufs: number; effectsGainDb: number } {
  const music = readWav(MUSIC);
  const bed = effects();
  const gain = 10 ** ((loudness(music) - EFFECTS_UNDER - loudness(bed)) / 20);
  const out = new Stereo(Math.round(LENGTH * SR));
  const fadeFrom = END * SR;
  const fadeLen = (LENGTH - END) * SR;
  for (let i = 0; i < out.length; i++) {
    const fade = i < fadeFrom ? 1 : Math.max(0, 1 - (i - fadeFrom) / fadeLen) ** 2;
    out.l[i] = ((music.l[i] ?? 0) + bed.l[i] * gain) * fade;
    out.r[i] = ((music.r[i] ?? 0) + bed.r[i] * gain) * fade;
  }
  const level = 10 ** ((TARGET_LUFS - loudness(out)) / 20);
  for (let i = 0; i < out.length; i++) {
    out.l[i] *= level;
    out.r[i] *= level;
  }
  limit(out, CEILING);
  writeWav(MIX, out);
  return { lufs: loudness(out), effectsGainDb: 20 * Math.log10(gain) };
}

/** A layer of words over the picture: shown from `from` to `to`, faded, risen into place by `rise` pixels. */
interface Layer {
  file: string;
  from: number;
  to: number;
  fadeIn: number;
  fadeOut: number;
  rise?: number;
}

function layers(): Layer[] {
  const first = CUTS[0].at;
  return [
    { file: 'notice', from: 0.1, to: first, fadeIn: 0.5, fadeOut: 0 },
    ...CAPTIONS.map((c, i) => ({ file: `caption-${i + 1}`, from: c.at + 0.12, to: c.at + c.dur - 0.06, fadeIn: 0.25, fadeOut: 0.2, rise: 18 })),
    { file: 'watermark', from: WATERMARK.at + 0.3, to: WATERMARK.until, fadeIn: 0.4, fadeOut: 0.3 },
    { file: 'endcard', from: END_CARD.at + 0.15, to: LENGTH, fadeIn: 0.5, fadeOut: 0, rise: 12 },
  ];
}

/** The crop of a close-up: `zoom` times as big around (cx, cy), kept inside the screen. */
function frame(cut: Cut): string {
  if (!cut.zoom) return '';
  const w = Math.round(WIDTH / cut.zoom);
  const h = Math.round(HEIGHT / cut.zoom);
  const x = Math.max(0, Math.min(WIDTH - w, Math.round((cut.cx ?? WIDTH / 2) - w / 2)));
  const y = Math.max(0, Math.min(HEIGHT - h, Math.round((cut.cy ?? HEIGHT / 2) - h / 2)));
  return `,crop=${w}:${h}:${x}:${y},scale=${WIDTH}:${HEIGHT}:flags=neighbor`;
}

/** Assemble the picture and the sound into the trailer. */
export function cutTrailer(): string {
  const args = ['-y', '-v', 'error', '-stats', '-i', MIX, '-f', 'lavfi', '-i', `color=c=black:s=${WIDTH}x${HEIGHT}:r=${FPS}:d=${CUTS[0].at}`];
  const graph: string[] = ['[1:v]format=yuv444p,setsar=1[c0]'];
  CUTS.forEach((cut, i) => {
    args.push('-i', path.join(CLIPS, `${cut.take}.mkv`));
    const start = Math.round(cut.from * FPS);
    graph.push(`[${i + 2}:v]trim=start_frame=${start}:end_frame=${start + Math.round(cut.dur * FPS)},setpts=PTS-STARTPTS${frame(cut)},format=yuv444p,setsar=1[c${i + 1}]`);
  });
  graph.push(`${CUTS.map((_, i) => `[c${i}]`).join('')}[c${CUTS.length}]concat=n=${CUTS.length + 1}:v=1:a=0[v0]`);
  // A layer is on from the frame nearest its start to the one before its end.
  const half = 0.5 / FPS;
  const words = layers();
  words.forEach((l, i) => {
    const input = CUTS.length + 2 + i;
    args.push('-loop', '1', '-framerate', String(FPS), '-t', String(l.to), '-i', path.join(OVERLAYS, `${l.file}.png`));
    const fades = [`fade=t=in:st=${l.from}:d=${l.fadeIn}:alpha=1`, l.fadeOut ? `fade=t=out:st=${(l.to - l.fadeOut).toFixed(3)}:d=${l.fadeOut}:alpha=1` : ''].filter(Boolean).join(',');
    const y = l.rise ? `'${l.rise}*pow(max(0,1-(t-${l.from})/0.4),3)'` : '0';
    graph.push(`[${input}:v]format=rgba,${fades}[o${i}]`);
    graph.push(`[v${i}][o${i}]overlay=x=0:y=${y}:eof_action=pass:enable='between(t,${(l.from - half).toFixed(4)},${(l.to - half).toFixed(4)})'[v${i + 1}]`);
  });
  graph.push(`[v${words.length}]fade=t=out:st=${END}:d=${(LENGTH - END).toFixed(3)},format=yuv420p[out]`);
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
  args.push('-filter_complex', graph.join(';'), '-map', '[out]', '-map', '0:a');
  args.push('-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-r', String(FPS));
  args.push('-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', '-t', String(LENGTH), OUTPUT);
  const r = spawnSync('ffmpeg', args, { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg could not cut the trailer');
  return OUTPUT;
}

/** A contact sheet of the trailer, one frame per beat, for looking it over. */
export function contactSheet(): string {
  const out = path.join(WORK, 'sheet.png');
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', OUTPUT, '-vf', `fps=1/${BEAT},scale=384:-1,tile=7x7:padding=4`, '-frames:v', '1', out], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg could not draw the contact sheet');
  return out;
}
