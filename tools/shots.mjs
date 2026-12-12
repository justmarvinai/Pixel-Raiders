/**
 * Headless screenshots of the running game, for reviewing visual changes.
 *
 *   npm run dev            # in another terminal (or `npm run preview`)
 *   npm run shots          # writes .shots/*.png
 *   npm run shots -- --url http://localhost:4173 --wait 6000 --name boss
 *
 * Options: --url, --wait (ms of play before the battle shot), --name (file prefix),
 * --width/--height (viewport), --eval "js" (run in the page before the battle shot),
 * --frames N --every ms (a sequence of shots), --clip x,y,w,h (crop),
 * --tour (keep the guided tour open on a new game).
 * The studio ident is passed with a key; a new game is taken through "Skip prologue" and the
 * first starter champion.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const url = arg('url', 'http://localhost:5173');
const wait = Number(arg('wait', '5000'));
const prefix = arg('name', 'game');
const width = Number(arg('width', '1920'));
const height = Number(arg('height', '1080'));
const script = arg('eval', '');
const frames = Number(arg('frames', '1'));
const every = Number(arg('every', '400'));
const clip = arg('clip', '');
const keepTour = process.argv.includes('--tour');

fs.mkdirSync('.shots', { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const problems = [];
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && problems.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));

await page.goto(url, { waitUntil: 'networkidle' });
// The studio ident waits for a key where sound is locked, then plays; a second key skips it.
await page.waitForSelector('.ident', { timeout: 20000 });
await page.waitForFunction("!document.querySelector('.ident-prompt')?.textContent?.includes('Loading')", null, { timeout: 20000 });
await page.waitForTimeout(900);
await page.screenshot({ path: `.shots/${prefix}-ident.png` });
await page.keyboard.press('Enter');
await page.waitForTimeout(400);
await page.keyboard.press('Enter');
await page.waitForSelector('.title-start', { timeout: 20000 });
// The opening animation plays first; a key press jumps to the menu.
await page.keyboard.press('Escape');
await page.waitForTimeout(1200);
await page.screenshot({ path: `.shots/${prefix}-title.png` });

await page.click('.title-start');
// A new game goes through the prologue and the starter choice; skip both, and the tour.
const first = await Promise.race([
  page.waitForSelector('.intro-skip', { timeout: 20000 }).then(() => 'intro'),
  page.waitForSelector('.hero-card', { timeout: 20000 }).then(() => 'game'),
]);
if (first === 'intro') {
  await page.click('.intro-skip');
  await page.waitForSelector('.starter-card', { timeout: 20000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `.shots/${prefix}-starter.png` });
  await page.click('.starter-card');
  await page.click('.starter-go');
  await page.waitForSelector('.hero-card', { timeout: 20000 });
  if (!keepTour) await page.click('.tut-skip', { timeout: 8000 }).catch(() => {});
}
await page.waitForSelector('.battle-canvas canvas', { timeout: 20000 });
if (script) await page.evaluate(script);
await page.waitForTimeout(wait);
const [cx, cy, cw, ch] = clip ? clip.split(',').map(Number) : [];
for (let i = 0; i < frames; i++) {
  if (i) await page.waitForTimeout(every);
  await page.screenshot({ path: `.shots/${prefix}-battle${frames > 1 ? `-${i}` : ''}.png`, ...(clip ? { clip: { x: cx, y: cy, width: cw, height: ch } } : {}) });
}

console.log(problems.length ? problems.slice(0, 30).join('\n') : 'no console errors');
await browser.close();
