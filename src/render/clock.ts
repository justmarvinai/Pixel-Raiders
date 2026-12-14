/**
 * The scene clock. Every animation in the battle scene runs on it, so game
 * speed, pause and hit-stop apply to everything at once.
 */
export type Ease = (t: number) => number;

export const ease = {
  linear: (t: number) => t,
  inQuad: (t: number) => t * t,
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  inCubic: (t: number) => t * t * t,
  outCubic: (t: number) => 1 - (1 - t) ** 3,
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outExpo: (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)),
  outBack: (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
  /** 0 -> 1 -> 0 */
  yoyo: (t: number) => Math.sin(t * Math.PI),
} satisfies Record<string, Ease>;

interface Tween {
  elapsed: number;
  duration: number;
  step: (t: number) => void;
  ease: Ease;
  done: () => void;
}

export class Clock {
  speed = 1;
  paused = false;
  /** While true every wait and tween finishes at once. Used to unwind a wave that is being replaced. */
  skipping = false;
  /** The scene is gone: waits finish at once and tweens never touch what they animated. */
  stopped = false;
  /** Scene time in ms (scaled). */
  now = 0;

  private tweens: Tween[] = [];
  private tickers = new Set<(dt: number) => void>();
  private stop = 0;

  /** Advance by real milliseconds, at the game speed unless another is given. */
  update(realMs: number, speed = this.speed) {
    if (this.paused || this.stopped) return;
    let dt = Math.min(realMs, 100) * speed;
    if (this.stop > 0) {
      this.stop -= dt;
      dt *= 0.04;
    }
    this.now += dt;
    for (const fn of this.tickers) if (!this.run(fn, dt)) this.tickers.delete(fn);

    const running = this.tweens;
    this.tweens = [];
    for (const tw of running) {
      tw.elapsed += dt;
      const t = this.skipping || tw.duration <= 0 ? 1 : Math.min(1, tw.elapsed / tw.duration);
      if (!this.run(tw.step, tw.ease(t)) || t >= 1) tw.done();
      else this.tweens.push(tw);
    }
  }

  /**
   * One animation step. A step that throws (it touched something already torn down) ends its own
   * animation and nothing else: before, it dropped every animation queued behind it, and whatever
   * waited on those (a fade back from black, the squad walking in) waited forever.
   */
  private run<T>(step: (v: T) => void, v: T): boolean {
    try {
      step(v);
      return true;
    } catch (err) {
      console.error('[clock] an animation failed and was stopped', err);
      return false;
    }
  }

  /** Run `step(0..1)` over `ms` of scene time. */
  tween(ms: number, step: (t: number) => void, easing: Ease = ease.linear): Promise<void> {
    if (this.stopped) return Promise.resolve();
    if (this.skipping) {
      this.run(step, easing(1));
      return Promise.resolve();
    }
    return new Promise((done) => {
      if (this.run(step, easing(0))) this.tweens.push({ elapsed: 0, duration: ms, step, ease: easing, done });
      else done();
    });
  }

  wait(ms: number): Promise<void> {
    return this.tween(ms, () => {});
  }

  /** Near-freeze for `ms` of scene time: the hit lands, everything holds, then releases. */
  hitStop(ms: number) {
    this.stop = Math.max(this.stop, ms);
  }

  /** Per-frame callback with scaled dt. Returns an unsubscribe function. */
  onTick(fn: (dt: number) => void): () => void {
    this.tickers.add(fn);
    return () => this.tickers.delete(fn);
  }
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
