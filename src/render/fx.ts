import { Container, Sprite, type Texture } from 'pixi.js';
import { loadVfx, vfxMeta, vfxTextures } from './assets';
import type { Clock } from './clock';
import { ART } from './config';

export interface FxOpts {
  /** Multiplier on the standard VFX scale. */
  scale?: number;
  flipX?: boolean;
  rotation?: number;
  alpha?: number;
  tint?: number;
  /** Keep cycling until stopped. One-shot by default, even for effects authored as loops. */
  loop?: boolean;
  /** Playback rate multiplier. */
  rate?: number;
  /** Start on this frame. */
  from?: number;
}

export interface FxHandle {
  sprite: Sprite;
  /** Resolves when a one-shot finishes or a loop is stopped. */
  done: Promise<void>;
  /** Milliseconds (at rate 1) until the effect's contact frame. */
  hitMs: number;
  stop(): void;
}

interface Running {
  sprite: Sprite;
  frames: Texture[];
  ms: number;
  t: number;
  loop: boolean;
  finish: () => void;
  dead: boolean;
}

/** Plays sprite-sheet effects from the VFX library on the scene clock. */
export class FxPlayer {
  private running: Running[] = [];
  private k = 1;

  constructor(private clock: Clock) {
    clock.onTick((dt) => this.tick(dt));
  }

  layout(k: number) {
    this.k = k;
  }

  /** Snap a nominal art scale so one art pixel covers whole device pixels. */
  snap(nominal: number): number {
    return Math.max(1, Math.round(nominal * this.k)) / this.k;
  }

  preload(ids: Iterable<string>): Promise<void[]> {
    return Promise.all([...ids].map((id) => loadVfx(id)));
  }

  /** Contact time of an effect in ms, for syncing damage to it. */
  hitTime(id: string): number {
    const m = vfxMeta(id);
    if (!m) return 0;
    return (m.hit ?? Math.floor(m.n * 0.35)) * m.ms;
  }

  spawn(id: string, parent: Container, x: number, y: number, opts: FxOpts = {}): FxHandle | null {
    const meta = vfxMeta(id);
    const frames = vfxTextures(id);
    if (this.clock.skipping) return null;
    if (!meta || !frames || frames.length === 0) {
      if (meta && !frames) void loadVfx(id);
      return null;
    }
    const sprite = new Sprite(frames[Math.min(opts.from ?? 0, frames.length - 1)]);
    sprite.anchor.set(meta.px / meta.w, meta.py / meta.h);
    const s = this.snap(ART.vfx * (opts.scale ?? 1));
    sprite.scale.set(opts.flipX ? -s : s, s);
    sprite.position.set(x, y);
    sprite.rotation = opts.rotation ?? 0;
    sprite.alpha = opts.alpha ?? 1;
    if (opts.tint != null) sprite.tint = opts.tint;
    parent.addChild(sprite);

    let finish = () => {};
    const done = new Promise<void>((r) => {
      finish = r;
    });
    const run: Running = { sprite, frames, ms: meta.ms / (opts.rate ?? 1), t: (opts.from ?? 0) * meta.ms, loop: opts.loop ?? false, finish, dead: false };
    this.running.push(run);
    return {
      sprite,
      done,
      hitMs: this.hitTime(id) / (opts.rate ?? 1),
      stop: () => this.kill(run),
    };
  }

  private kill(run: Running) {
    if (run.dead) return;
    run.dead = true;
    run.sprite.destroy();
    run.finish();
  }

  clear() {
    for (const r of [...this.running]) this.kill(r);
    this.running = [];
  }

  private tick(dt: number) {
    let anyDead = false;
    for (const r of this.running) {
      if (r.dead) {
        anyDead = true;
        continue;
      }
      r.t += dt;
      let frame = Math.floor(r.t / r.ms);
      if (frame >= r.frames.length) {
        if (r.loop) frame %= r.frames.length;
        else {
          this.kill(r);
          anyDead = true;
          continue;
        }
      }
      r.sprite.texture = r.frames[frame];
    }
    if (anyDead) this.running = this.running.filter((r) => !r.dead);
  }
}
