/**
 * Asset pipeline: raw `assets/` -> optimised `public/assets/`.
 *
 *   npm run assets            # everything
 *   npm run assets -- sprites gear vfx audio   # only some steps
 *   ONLY=camp_night npm run assets -- audio    # re-encode only these sounds, keep the rest
 *
 * Requires ffmpeg on PATH for the audio step. Outputs are committed, so the
 * production build (Vercel) never runs this.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const run = promisify(execFile);
const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, 'assets');
const OUT = path.join(ROOT, 'public', 'assets');

const DIRECTIONS = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'];

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true });
}

async function listDirs(dir: string) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  return entries.filter((e) => e.isDirectory()).map((e) => e.name);
}

async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (i < items.length) await fn(items[i++]);
    }),
  );
}

// ---------------------------------------------------------------- sprites

type UnitRarity = 'common' | 'rare' | 'epic' | 'legendary';

/**
 * Champion folders are "<Rarity> <Name>": "Epic Azhara" -> azhara (epic), "Legendary Zero-IX" -> zeroix.
 * Enemy folders are "<Name>", optionally numbered: "X. Placeholder Enemie" -> placeholderenemie.
 * Raid boss folders are "<Name>, <title>": "Ghor'Malag, the Worldbreaker" -> ghormalag.
 */
function unitFolder(folder: string): { id: string; name: string; rarity?: UnitRarity } {
  const tagged = /^(common|rare|epic|legendary)\s+(.+)$/i.exec(folder.trim());
  const name = tagged ? tagged[2].trim() : folder.replace(/^(?:\d+\.?|[a-z]\.)\s+/i, '').split(',')[0].trim();
  const rarity = tagged ? (tagged[1].toLowerCase() as UnitRarity) : undefined;
  return { id: slug(name).replace(/_/g, ''), name, rarity };
}

/** The first row of a still with an opaque pixel: where the head starts, so portraits can show the bust. */
async function firstOpaqueRow(file: string): Promise<number> {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3] > 0) return y;
  return 0;
}

async function sprites() {
  const index: Record<string, { name: string; kind: 'champion' | 'enemy' | 'raid'; size: number; top: number; rarity?: string }> = {};
  // Units whose folder is gone (renamed or replaced) must not linger in the build.
  await fs.rm(path.join(OUT, 'units'), { recursive: true, force: true });
  for (const [kind, sub] of [
    ['champion', 'Champions'],
    ['enemy', 'Enemies'],
    ['raid', 'Raids'],
  ] as const) {
    for (const folder of await listDirs(path.join(RAW, sub))) {
      const { id, name, rarity } = unitFolder(folder);
      if (kind === 'champion' && !rarity) console.warn(`sprites: "${folder}" has no rarity; name champion folders "<Rarity> <Name>"`);
      if (index[id]) throw new Error(`sprites: "${folder}" and "${index[id].name}" both become "${id}"`);
      const outDir = path.join(OUT, 'units', id);
      await ensureDir(outDir);
      let size = 32;
      for (const dir of DIRECTIONS) {
        const src = path.join(RAW, sub, folder, 'Still', `${dir}.png`);
        const meta = await sharp(src).metadata();
        size = meta.width ?? size;
        await fs.copyFile(src, path.join(outDir, `${dir}.png`));
      }
      const top = await firstOpaqueRow(path.join(outDir, 'south.png'));
      index[id] = { name, kind, size, top, ...(rarity ? { rarity } : {}) };
    }
  }
  await fs.writeFile(path.join(OUT, 'units', 'units.json'), JSON.stringify(index, null, 2));
  console.log(`sprites: ${Object.keys(index).length} units`);
}

// ------------------------------------------------------------------- gear

const SLOT_WORDS: [RegExp, string][] = [
  [/weapon|sword/, 'weapon'],
  [/helmet/, 'helmet'],
  [/chest/, 'chestplate'],
  [/gaunt/, 'gauntlets'],
  [/boot/, 'boots'],
  [/shield/, 'shield'],
];

/**
 * Gear icons are painted; they ship lightly pixelated so they sit with the rest
 * of the game: 48x48 with a reduced palette (shown at 2x and 3x), and the set
 * emblems as 32x32 glyphs with a dark outline so they read on top of item art.
 */
const GEAR_ICON = { size: 48, colours: 40 };
const GEAR_EMBLEM = { size: 32, colours: 16, alphaCut: 110, outline: [5, 7, 12] };

async function gear() {
  const src = path.join(RAW, 'gear_sets');
  const index: Record<string, string[]> = {};
  await fs.rm(path.join(OUT, 'gear'), { recursive: true, force: true });
  for (const set of await listDirs(src)) {
    if (set.startsWith('!')) continue;
    const outDir = path.join(OUT, 'gear', set);
    await ensureDir(outDir);
    index[set] = [];
    for (const file of await fs.readdir(path.join(src, set))) {
      if (!file.endsWith('.png')) continue;
      const slot = SLOT_WORDS.find(([re]) => re.test(file.slice(set.length)))?.[1];
      if (!slot) throw new Error(`gear: cannot tell slot of ${set}/${file}`);
      await sharp(path.join(src, set, file))
        .resize(GEAR_ICON.size, GEAR_ICON.size, { kernel: 'lanczos3' })
        .png({ palette: true, colours: GEAR_ICON.colours, dither: 0 })
        .toFile(path.join(outDir, `${slot}.png`));
      index[set].push(slot);
    }
    if (index[set].length !== 6) throw new Error(`gear: ${set} has ${index[set].length} slots`);
    index[set].sort();

    // Set emblem: coloured glyph on black -> transparent background, small, hard edges, outlined.
    const emblem = path.join(src, '!gear_set_identifier_icons', `${set}_identifier.png`);
    const { data, info } = await sharp(emblem).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i += 4) {
      const a = Math.max(data[i], data[i + 1], data[i + 2]);
      if (a > 0) {
        data[i] = Math.min(255, (data[i] * 255) / a);
        data[i + 1] = Math.min(255, (data[i + 1] * 255) / a);
        data[i + 2] = Math.min(255, (data[i + 2] * 255) / a);
      }
      data[i + 3] = a;
    }
    const n = GEAR_EMBLEM.size;
    const small = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
      .resize(n, n, { kernel: 'lanczos3' })
      .png({ palette: true, colours: GEAR_EMBLEM.colours, dither: 0 })
      .toBuffer();
    const px = (await sharp(small).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
    const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && px[(y * n + x) * 4 + 3] > GEAR_EMBLEM.alphaCut;
    const outPx = Buffer.alloc(n * n * 4);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const i = (y * n + x) * 4;
        if (solid(x, y)) {
          outPx.set([px[i], px[i + 1], px[i + 2], 255], i);
        } else if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
          outPx.set([...GEAR_EMBLEM.outline, 255], i);
        }
      }
    }
    await sharp(outPx, { raw: { width: n, height: n, channels: 4 } }).png().toFile(path.join(outDir, 'emblem.png'));
  }
  await fs.writeFile(path.join(OUT, 'gear', 'gear.json'), JSON.stringify(index, null, 2));
  console.log(`gear: ${Object.keys(index).length} sets`);
}

// -------------------------------------------------------------------- vfx

interface PackEffect {
  id: string;
  size: [number, number];
  pivot: [number, number];
  frames: number;
  frame_ms: number;
  loop: boolean;
  impact_ms?: number;
  variants?: Record<string, unknown>;
}

async function vfx() {
  const src = path.join(RAW, 'vfx', 'pvfx-foundry');
  const pack = JSON.parse(await fs.readFile(path.join(src, 'pack.json'), 'utf8')) as { effects: PackEffect[] };
  const index: Record<string, { w: number; h: number; px: number; py: number; n: number; ms: number; loop?: 1; hit?: number; v?: string[] }> = {};
  let files = 0;
  for (const e of pack.effects) {
    const [family, name] = e.id.split('/');
    const outDir = path.join(OUT, 'vfx', family);
    await ensureDir(outDir);
    await fs.copyFile(path.join(src, 'effects', family, name, 'lit', 'grid', 'sprite-sheet.png'), path.join(outDir, `${name}.png`));
    files++;
    const variants = Object.keys(e.variants ?? {});
    for (const v of variants) {
      await fs.copyFile(
        path.join(src, 'effects', family, name, 'variants', v, 'lit', 'grid', 'sprite-sheet.png'),
        path.join(outDir, `${name}@${v}.png`),
      );
      files++;
    }
    index[e.id] = {
      w: e.size[0],
      h: e.size[1],
      px: e.pivot[0],
      py: e.pivot[1],
      n: e.frames,
      ms: e.frame_ms,
      ...(e.loop ? { loop: 1 as const } : {}),
      ...(e.impact_ms != null ? { hit: e.impact_ms } : {}),
      ...(variants.length ? { v: variants } : {}),
    };
  }
  await fs.writeFile(path.join(OUT, 'vfx', 'vfx.json'), JSON.stringify(index));
  console.log(`vfx: ${Object.keys(index).length} effects, ${files} sheets`);
}

// ------------------------------------------------------------------ audio

const AMBIENCE = [
  'Forest Day/Forest Day',
  'Forest Day/Forest Day Rain',
  'Forest Night/Forest Night',
  'Forest Night/Forest Night Rain',
  'Cave/Cave',
  'Cave/Cave Storm',
  'Beach/Beach',
  'Beach/Beach Storm',
  'Sea/Sea',
];

/**
 * Ambience beds mixed from several recordings (paths under music_and_sounds). The first
 * layer sets the length; the others loop under it, so they should divide it evenly.
 */
const AMBIENCE_MIXES = [
  // The title screen: a night at the Raider camp, the fire crackling close by.
  {
    id: 'camp_night',
    layers: [
      { src: 'ambience_sounds/Forest Night/Forest Night.wav', db: 0 },
      { src: 'sfx/Torch/Torch Loop.wav', db: -3 },
    ],
  },
  // Emberfall: the deep rumble of the caves with lava crackling close by.
  {
    id: 'volcano',
    layers: [
      { src: 'ambience_sounds/Cave/Cave.wav', db: 0 },
      { src: 'sfx/Torch/Torch Loop.wav', db: 0 },
    ],
  },
];

/** SFX folders to ship. Footstep "Chain" variants and long loops are skipped. */
const SFX_INCLUDE = [/^Attacks\//, /^Spells\//, /^Doors Gates and Chests\//, /^Chopping and Mining\//, /^Torch\/Torch (Attack|Impact)/, /^Footsteps\/(Dirt|Stone)\/(Dirt|Stone) (Run|Land|Jump)/];

async function walk(dir: string, base = dir): Promise<string[]> {
  const out: string[] = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p, base)));
    else out.push(path.relative(base, p));
  }
  return out;
}

async function duration(file: string) {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  return Math.round(parseFloat(stdout) * 1000) / 1000;
}

async function encode(src: string, outBase: string, kind: 'sfx' | 'ambience') {
  const common = ['-y', '-v', 'error', '-i', src, '-vn', '-ar', '44100'];
  const oggQ = kind === 'sfx' ? '4' : '2';
  const mp3B = kind === 'sfx' ? '112k' : '96k';
  await run('ffmpeg', [...common, '-c:a', 'libvorbis', '-q:a', oggQ, `${outBase}.ogg`]);
  await run('ffmpeg', [...common, '-c:a', 'libmp3lame', '-b:a', mp3B, `${outBase}.mp3`]);
  return ['ogg', 'mp3'];
}

async function audio() {
  const src = path.join(RAW, 'music_and_sounds');
  const indexFile = path.join(OUT, 'audio', 'audio.json');
  const index: Record<string, { kind: string; file: string; ext: string[]; dur: number }> = {};
  const jobs: { src: string; id: string; kind: 'sfx' | 'ambience' }[] = [];

  // Music is not part of this step. The tracks in assets/music_and_sounds/background_music
  // are not cleared for release and must not ship; the game's music is generated by
  // `npm run music` (tools/audio), which owns public/assets/audio/music and /stings and
  // their entries in audio.json. Carry those entries over so this step never drops them.
  try {
    const previous = JSON.parse(await fs.readFile(indexFile, 'utf8')) as typeof index;
    for (const [id, clip] of Object.entries(previous)) if (clip.kind === 'music' || clip.file.startsWith('stings/')) index[id] = clip;
  } catch {
    // No index yet: run `npm run music` after this step.
  }
  for (const a of AMBIENCE) {
    jobs.push({ src: path.join(src, 'ambience_sounds', `${a}.wav`), id: slug(path.basename(a)), kind: 'ambience' });
  }
  for (const m of AMBIENCE_MIXES) {
    const wav = path.join(os.tmpdir(), `pixel-raiders-${m.id}.wav`);
    const inputs = m.layers.flatMap((l, i) => [...(i ? ['-stream_loop', '-1'] : []), '-i', path.join(src, l.src)]);
    const gains = m.layers.map((l, i) => `[${i}:a]volume=${l.db}dB[a${i}]`).join(';');
    const mix = `${gains};${m.layers.map((_, i) => `[a${i}]`).join('')}amix=inputs=${m.layers.length}:duration=first:normalize=0[out]`;
    await run('ffmpeg', ['-y', '-v', 'error', ...inputs, '-filter_complex', mix, '-map', '[out]', '-c:a', 'pcm_s16le', wav]);
    jobs.push({ src: wav, id: m.id, kind: 'ambience' });
  }
  for (const f of await walk(path.join(src, 'sfx'))) {
    const rel = f.split(path.sep).join('/');
    if (!rel.endsWith('.wav') || !SFX_INCLUDE.some((re) => re.test(rel))) continue;
    jobs.push({ src: path.join(src, 'sfx', f), id: slug(path.basename(rel, '.wav')), kind: 'sfx' });
  }

  // ONLY=id,id re-encodes just those sounds and keeps every other entry as it is.
  const only = process.env.ONLY?.split(',').map((x) => x.trim());
  if (only) {
    const previous = JSON.parse(await fs.readFile(indexFile, 'utf8')) as typeof index;
    Object.assign(index, previous);
    jobs.splice(0, jobs.length, ...jobs.filter((j) => only.includes(j.id)));
  }

  for (const kind of ['ambience', 'sfx']) await ensureDir(path.join(OUT, 'audio', kind));
  await pool(jobs, 4, async (job) => {
    const file = `${job.kind}/${job.id}`;
    const ext = await encode(job.src, path.join(OUT, 'audio', file), job.kind);
    index[job.id] = { kind: job.kind, file, ext, dur: await duration(job.src) };
  });

  const sorted = Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b)));
  await fs.writeFile(indexFile, JSON.stringify(sorted, null, 1));
  console.log(`audio: ${jobs.length} sounds`);
}

// ------------------------------------------------------------------- main

const steps = { sprites, gear, vfx, audio };
const wanted = process.argv.slice(2).filter((a) => a in steps) as (keyof typeof steps)[];
for (const name of wanted.length ? wanted : (Object.keys(steps) as (keyof typeof steps)[])) {
  const t = Date.now();
  await steps[name]();
  console.log(`  ${name} done in ${((Date.now() - t) / 1000).toFixed(1)}s`);
}
