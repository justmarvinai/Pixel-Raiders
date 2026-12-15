/**
 * Headless Chromium for the trailer tools, through the Playwright that cloud
 * sessions have preinstalled (as tools/shots.mjs uses it; it is not a dependency
 * of the game). Only the few calls the tools make are typed here.
 */
import { createRequire } from 'node:module';
import { HEIGHT, WIDTH } from './shots.ts';

export interface Page {
  on(event: 'console', fn: (m: { type(): string; text(): string }) => void): void;
  on(event: 'pageerror', fn: (e: Error) => void): void;
  context(): { newCDPSession(page: Page): Promise<Cdp> };
  addInitScript<A>(script: ((arg: A) => void) | { path: string }, arg?: A): Promise<void>;
  goto(url: string, o?: { waitUntil?: string }): Promise<unknown>;
  evaluate<T>(js: string): Promise<T>;
  evaluate<T, A>(fn: (arg: A) => T, arg: A): Promise<T>;
  evaluate<T>(fn: () => T): Promise<T>;
  click(selector: string): Promise<void>;
  setContent(html: string, o?: { waitUntil?: string }): Promise<void>;
  screenshot(o: { path?: string; omitBackground?: boolean; type?: 'png' }): Promise<Buffer>;
  keyboard: { press(key: string): Promise<void> };
  mouse: { move(x: number, y: number): Promise<void> };
}

export interface Cdp {
  send(method: 'Page.captureScreenshot', params: { format: 'png'; optimizeForSpeed?: boolean }): Promise<{ data: string }>;
}

export interface Browser {
  newPage(o: { viewport: { width: number; height: number }; deviceScaleFactor: number }): Promise<Page>;
  close(): Promise<void>;
}

const load = createRequire(import.meta.url);

/** A browser whose pages are the trailer's size. WebGL runs on SwiftShader, as in the screenshot tool. */
export async function launch(): Promise<{ browser: Browser; page: Page }> {
  const { chromium } = load('playwright') as { chromium: { launch(o: { args: string[] }): Promise<Browser> } };
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
  return { browser, page };
}

/** What tools/trailer/page.js and the game's dev build put on `window`. */
export interface PageWindow {
  __vtConfig: { seed: number; epoch: number };
  __vt: {
    now: number;
    frame(ms: number): number;
    reseed(seed: number): void;
    takeSounds(): { t: number; src: string; volume?: number; rate?: number }[];
  };
  __pr: {
    game: { getState(): { patchRun(p: object): void } };
    ui: { setState(p: object): void };
    live: { director: { restart(): void } };
  };
}
