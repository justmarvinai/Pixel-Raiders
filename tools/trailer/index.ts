/**
 * Makes the teaser trailer from the running game. Start `npm run dev` first.
 *
 *   npm run trailer                    # everything: takes, music, overlays, then the cut
 *   npm run trailer -- takes boss raid # film only some takes again
 *   npm run trailer -- music overlays edit
 *   npm run trailer -- sheet           # contact sheets of the takes, for choosing cuts
 *
 * Options: --url (default http://localhost:5173), --jobs N (takes filmed at once, default 2).
 * Working files go to .trailer/; the trailer to marketing/trailer/. Needs ffmpeg.
 * What is filmed and how it is cut: tools/trailer/shots.ts. The music: score.ts.
 */
import path from 'node:path';
import { recordTake } from './capture.ts';
import { contactSheet, cutTrailer, mixSound, renderMusic } from './edit.ts';
import { renderOverlays } from './overlays.ts';
import { ROOT, TAKES } from './shots.ts';

const args = process.argv.slice(2);
const option = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args.splice(i, 2)[1] : fallback;
};
const url = option('url', 'http://localhost:5173');
const jobs = Number(option('jobs', '2'));
const steps = ['takes', 'music', 'overlays', 'edit', 'sheet'];
const wanted = args.filter((a) => steps.includes(a));
const names = args.filter((a) => !steps.includes(a));
const run = (step: string) => (wanted.length ? wanted.includes(step) : step !== 'sheet');

/** Run `fn` over `items`, `n` at a time. */
async function pool<T>(items: T[], n: number, fn: (item: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: Math.min(n, queue.length) }, async () => {
      for (let item = queue.shift(); item; item = queue.shift()) await fn(item);
    }),
  );
}

if (run('takes')) {
  const takes = TAKES.filter((t) => names.length === 0 || names.includes(t.id));
  await pool(takes, jobs, async (take) => {
    const t = Date.now();
    await recordTake(take, url);
    console.log(`take ${take.id}: ${take.length} s in ${((Date.now() - t) / 1000).toFixed(0)} s`);
  });
}

if (run('overlays')) {
  const names = await renderOverlays();
  console.log(`overlays: ${names.join(', ')}`);
}

if (run('music')) {
  const m = renderMusic();
  console.log(`music: ${m.seconds.toFixed(1)} s at ${m.lufs.toFixed(1)} LUFS`);
}

if (run('edit')) {
  const s = mixSound();
  console.log(`sound: ${s.lufs.toFixed(1)} LUFS, effects ${s.effectsGainDb.toFixed(1)} dB`);
  console.log(`trailer: ${path.relative(ROOT, cutTrailer())}`);
}

if (run('sheet')) console.log(`contact sheet: ${path.relative(ROOT, contactSheet())}`);
