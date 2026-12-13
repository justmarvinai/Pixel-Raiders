// Renders the UI concept mock-ups to PNG: node docs/design/ui-concepts/render.mjs [names...] [--scale=2] [--out=dir]
// Serves the repository root on a local port (the pages load the game's shipped assets) and screenshots each page.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const { chromium } = createRequire(path.join(root, 'tools/shots.mjs'))('playwright');
const args = process.argv.slice(2);
const scale = Number(args.find((a) => a.startsWith('--scale='))?.slice(8) ?? 1);
const out = args.find((a) => a.startsWith('--out='))?.slice(6) ?? here;
const names = args.filter((a) => !a.startsWith('--'));
const all = fs.readdirSync(here).filter((d) => fs.existsSync(path.join(here, d, 'index.html')));
const pick = names.length ? names : all;
const port = 5190 + Math.floor(Math.random() * 300);
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: scale });
  page.on('console', (m) => m.type() === 'error' && console.log('  console:', m.text()));
  page.on('pageerror', (e) => console.log('  error:', e.message));
  for (const name of pick) {
    await page.goto(`http://127.0.0.1:${port}/docs/design/ui-concepts/${name}/index.html`);
    await page.waitForFunction(() => window.READY === true, null, { timeout: 30000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    fs.mkdirSync(out, { recursive: true });
    const file = path.join(out, `${name}.png`);
    await page.screenshot({ path: file });
    console.log('wrote', path.relative(process.cwd(), file));
  }
} finally {
  await browser.close();
  server.kill();
}
