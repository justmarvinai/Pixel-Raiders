/**
 * Records the trailer's takes from the running game (`npm run dev`): each take
 * gets its own browser, a save made for it, and the virtual clock of
 * tools/trailer/page.js, so it is filmed frame by frame at FPS however slow the
 * software renderer is. Frames go straight to ffmpeg; the sounds the game played
 * are written next to the clip, for the effects track.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ARTIFACTS, type ArtifactId } from '@/data/artifacts';
import { CHAMPION_BY_ID } from '@/data/champions';
import { TIPS } from '@/data/tutorial';
import { autoEquipSquad, type Account } from '@/engine/account';
import { gainArtifact } from '@/engine/artifacts';
import { DAY } from '@/engine/calendar';
import { newSave } from '@/game/save';
import type { SaveData } from '@/game/types';
import { simulate } from '../sim.ts';
import { launch, type Browser, type Cdp, type Page, type PageWindow } from './browser.ts';
import { FPS, WORK, type Take } from './shots.ts';

/** The calendar the footage is filmed on (fixed, so a take is the same every run). */
const EPOCH = Date.UTC(2026, 11, 14, 18, 0, 0);
const PAGE_SCRIPT = path.join(import.meta.dirname, 'page.js');

/** Hidden in every take: the cursor, notices and the build tag (the trailer carries its own). */
const CSS_ALWAYS = `
  *, *::before, *::after { cursor: none !important; }
  .toasts, .hud-version, .tt-foot, .tt-hint, .sm-skip, .sm-done, .tooltip { visibility: hidden !important; }
`;
/** Hidden on the title screen: its menu, so the logo and the camp stand alone under the end card. */
const CSS_TITLE = `.tt-menu, .tt-loading { visibility: hidden !important; }`;
/** Hidden in close-ups: everything on the battle screen but the battle. */
const CSS_CLEAN = `.hud, .cmd-host, .treasury, .sidemenu, .herobar { visibility: hidden !important; }`;

export interface Sound {
  /** Seconds into the clip. */
  t: number;
  /** Path under public/, e.g. assets/audio/sfx/sword_hit_1.ogg. */
  file: string;
  volume: number;
  rate: number;
}

/** The account every take starts from: a simulated career at Commander level 100, so the menus are full. */
let career: Account | null = null;
function account(): Account {
  career ??= simulate({ starter: 'seraphine', seed: 1, hours: 400, untilLevel: 100 }).account;
  return structuredClone(career);
}

/** A save for a take: its squad at full strength and dressed, its place on the march, nothing left to explain. */
function saveFor(take: Take): SaveData {
  const acc = account();
  const scene = take.scene;
  const team = 'team' in scene ? scene.team : acc.team;
  for (const id of team) {
    const def = CHAMPION_BY_ID[id];
    acc.heroes[id] = { level: 100, xp: 0, stars: 6, awaken: 6, skillLv: [def.basic.upgrades?.length ?? 0, def.skill?.upgrades?.length ?? 0] };
  }
  acc.team = [...team];
  autoEquipSquad(acc);
  // A shelf of artifacts for the Artifacts menu.
  for (const id of (Object.keys(ARTIFACTS) as ArtifactId[]).slice(0, 12)) gainArtifact(acc, id);
  // The summon take's Legendary must be one the account has not met, so the reveal says "New champion".
  if (scene.kind === 'summon') {
    for (const id of Object.keys(acc.heroes)) {
      if (CHAMPION_BY_ID[id]?.rarity !== 'legendary' || acc.team.includes(id)) continue;
      delete acc.heroes[id];
      for (const item of [...acc.gear, ...acc.artifacts]) if (item.owner === id) delete item.owner;
    }
  }
  const base = newSave(EPOCH);
  const stage = scene.kind === 'battle' ? scene.stage : 16;
  const wave = scene.kind === 'battle' ? scene.wave : 1;
  const save: SaveData = {
    ...base,
    createdAt: EPOCH - 30 * DAY,
    lastSeen: EPOCH,
    player: { ...base.player, level: acc.player.level, xp: acc.player.xp },
    currencies: { ...acc.currencies, shard_event_legendary: scene.kind === 'summon' ? 1 : 0 },
    heroes: acc.heroes,
    pity: acc.pity,
    gear: acc.gear,
    gearSeq: acc.gearSeq,
    team: acc.team,
    stats: acc.stats,
    quests: acc.quests,
    shop: acc.shop,
    upgrades: acc.upgrades,
    tree: acc.tree,
    artifacts: acc.artifacts.map((a) => ({ ...a, fresh: false })),
    run: { ...base.run, stage, wave, bestStage: Math.max(stage, 16), bestWave: 1 },
    settings: { ...base.settings, speed: 2 },
    flags: { ...base.flags, started: true, tutorial: 'done', tips: Object.keys(TIPS) },
  };
  return save;
}

/** One browser page on the virtual clock. */
class Session {
  problems: string[] = [];
  private constructor(
    private browser: Browser,
    readonly page: Page,
    private cdp: Cdp,
  ) {}

  static async open(url: string, take: Take): Promise<Session> {
    const { browser, page } = await launch();
    const s = new Session(browser, page, await page.context().newCDPSession(page));
    page.on('console', (m) => m.type() === 'error' && s.problems.push(m.text()));
    page.on('pageerror', (e) => s.problems.push(e.message));
    const hide = take.hide?.length ? `${take.hide.join(', ')} { visibility: hidden !important; }` : '';
    const css = CSS_ALWAYS + (take.clean ? CSS_CLEAN : '') + (take.scene.kind === 'title' ? CSS_TITLE : '') + hide;
    await page.addInitScript((cfg) => Object.assign(window, { __vtConfig: cfg }), { seed: take.seed ?? 7, epoch: EPOCH });
    await page.addInitScript((data) => localStorage.setItem('pixel-raiders/save', data), JSON.stringify(saveFor(take)));
    await page.addInitScript({ path: PAGE_SCRIPT });
    await page.addInitScript((text) => {
      document.addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: text })));
    }, css);
    await page.goto(url, { waitUntil: 'networkidle' });
    return s;
  }

  close() {
    return this.browser.close();
  }

  /** Move the clock on by `ms` and draw a frame. */
  step(ms: number): Promise<number> {
    return this.page.evaluate((m) => (window as unknown as PageWindow).__vt.frame(m), ms);
  }

  async wait(seconds: number, frameMs = 1000 / 30) {
    for (let t = 0; t < seconds * 1000 - 1e-6; t += frameMs) await this.step(frameMs);
  }

  /** Step the clock until `js` is true in the page. */
  async until(js: string, frameMs = 50, max = 1200) {
    for (let i = 0; i < max; i++) {
      if (await this.page.evaluate<boolean>(js)) return;
      await this.step(frameMs);
    }
    throw new Error(`timed out waiting for ${js}`);
  }

  /** Past the studio ident, to the title screen's opening. */
  async skipIdent() {
    await this.until("!!document.querySelector('.ident') && !document.querySelector('.ident-prompt')?.textContent?.includes('Loading')");
    await this.page.keyboard.press('Enter');
    await this.wait(0.4);
    await this.page.keyboard.press('Enter');
  }

  /** From the title screen into the battle screen. */
  async enterGame() {
    await this.until("!!document.querySelector('.title-start')");
    await this.page.keyboard.press('Escape');
    await this.wait(1);
    await this.page.click('.title-start');
    await this.until("!!document.querySelector('.hero-card')");
    await this.wait(1.5);
    await this.page.mouse.move(960, 300);
  }

  /** Start a wave of the march from its beginning. */
  restart(stage: number, wave: number) {
    return this.page.evaluate(([s, w]) => {
      const pr = (window as unknown as PageWindow).__pr;
      pr.game.getState().patchRun({ stage: s, wave: w, mode: 'push', trainingRound: 0 });
      pr.live.director.restart();
    }, [stage, wave]);
  }

  reseed(seed: number) {
    return this.page.evaluate((n) => (window as unknown as PageWindow).__vt.reseed(n), seed);
  }

  /**
   * Film `seconds` of play into `out`, one screenshot per frame, `rate` game
   * seconds per second of video. `during(t)` runs before each frame, at clip time t.
   * Returns the sounds the game started meanwhile.
   */
  async record(out: string, seconds: number, rate = 1, during?: (t: number) => Promise<void>): Promise<Sound[]> {
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '10', '-pix_fmt', 'yuv444p', out], {
      stdio: ['pipe', 'inherit', 'inherit'],
    });
    const done = new Promise<number>((resolve) => ff.on('close', resolve));
    await this.page.evaluate(() => (window as unknown as PageWindow).__vt.takeSounds());
    const start = await this.page.evaluate(() => (window as unknown as PageWindow).__vt.now);
    const frames = Math.round(seconds * FPS);
    for (let i = 0; i < frames; i++) {
      if (during) await during(i / FPS);
      await this.step((1000 / FPS) * rate);
      const { data } = await this.cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
      if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
    }
    ff.stdin.end();
    if ((await done) !== 0) throw new Error(`ffmpeg failed on ${out}`);
    const raw = await this.page.evaluate(() => (window as unknown as PageWindow).__vt.takeSounds());
    return raw
      .map((s) => ({ t: (s.t - start) / 1000 / rate, file: decodeURI(new URL(s.src, 'http://x/').pathname).replace(/^\//, ''), volume: s.volume ?? 1, rate: s.rate ?? 1 }))
      .filter((s) => s.file.includes('/sfx/') || s.file.includes('/stings/'));
  }
}

/** Record one take into .trailer/clips/<id>.mkv and <id>.json. */
export async function recordTake(take: Take, url: string): Promise<void> {
  const dir = path.join(WORK, 'clips');
  fs.mkdirSync(dir, { recursive: true });
  const out = path.join(dir, `${take.id}.mkv`);
  const s = await Session.open(url, take);
  const rate = take.rate ?? 1;
  let sounds: Sound[] = [];
  try {
    await s.skipIdent();
    const scene = take.scene;
    if (scene.kind === 'title') {
      // The opening starts when the scene's art is in; film it from its first frame.
      await s.until("!!document.querySelector('.tt.is-live')", 2);
      sounds = await s.record(out, take.length, rate);
    } else {
      await s.enterGame();
      if (scene.kind === 'battle') {
        // A first pass loads the stage's art; the filmed pass starts the wave afresh.
        await s.restart(scene.stage, scene.wave);
        await s.wait(3);
        await s.restart(scene.stage, scene.wave);
        await s.reseed(take.seed ?? 7);
        await s.wait(take.lead);
        sounds = await s.record(out, take.length, rate);
      } else if (scene.kind === 'raid') {
        await s.page.click('[data-tut="menu-raids"]');
        await s.wait(0.5);
        await s.page.click('.modal-actions >> text=Pause and enter');
        await s.until("!!document.querySelector('.rd')");
        await s.page.click(`.rd-card >> nth=${scene.raid}`);
        await s.wait(0.5);
        await s.page.click('.rd-fight-btn');
        await s.page.mouse.move(960, 300);
        await s.until("!!document.querySelector('.rs')", 2);
        await s.reseed(take.seed ?? 7);
        await s.wait(take.lead);
        sounds = await s.record(out, take.length, rate);
      } else if (scene.kind === 'summon') {
        await s.page.evaluate(() => (window as unknown as PageWindow).__pr.ui.setState({ window: 'summon' }));
        await s.wait(1.5);
        await s.reseed(take.seed ?? 7);
        await s.page.click('.sm-go-gift');
        await s.page.mouse.move(960, 300);
        await s.wait(take.lead);
        sounds = await s.record(out, take.length, rate);
      } else if (scene.kind === 'menus') {
        const open = (w: string) =>
          s.page.evaluate((id) => {
            const ui = (window as unknown as PageWindow).__pr.ui;
            if (id === 'artifacts') ui.setState({ window: 'inventory', invTab: 'artifacts', itemFocus: null, heroFocus: null });
            else ui.setState({ window: id, invTab: 'gear', itemFocus: null, heroFocus: null });
          }, w);
        await open(scene.windows[0]);
        await s.wait(1);
        let shown = 0;
        sounds = await s.record(out, take.length, rate, async (t) => {
          const i = Math.min(scene.windows.length - 1, Math.floor(t / scene.hold));
          if (i !== shown) {
            shown = i;
            await open(scene.windows[i]);
          }
        });
      }
    }
  } finally {
    await s.close();
  }
  fs.writeFileSync(path.join(dir, `${take.id}.json`), JSON.stringify(sounds, null, 1));
  if (s.problems.length) console.warn(`${take.id}: ${s.problems.length} console error(s), first: ${s.problems[0]}`);
}
