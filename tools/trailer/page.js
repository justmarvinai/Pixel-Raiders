/* global window, document, performance */
/**
 * Virtual time for frame-exact capture, run in the page before the game's own
 * scripts (tools/trailer/capture.ts). The page only moves when the capture
 * calls `__vt.frame(ms)`: timers, animation frames, both clocks and every CSS
 * animation follow the virtual clock, so a slow software renderer still gives
 * evenly spaced frames. Math.random is seeded, so a take is the same every run.
 *
 * It also writes down every sound the game starts through Howler, with its
 * virtual time, so the trailer's effects track can be rebuilt from the files.
 *
 * Reads `window.__vtConfig = { seed, epoch }`, set by an earlier init script.
 */
(() => {
  const config = window.__vtConfig ?? {};
  const RealDate = window.Date;
  const epoch = config.epoch ?? RealDate.now();
  let now = 0;

  // --- Clocks -------------------------------------------------------------
  performance.now = () => now;
  class VirtualDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(epoch + now);
      else super(...args);
    }
    static now() {
      return epoch + now;
    }
  }
  window.Date = VirtualDate;

  // --- Seeded randomness (mulberry32) -------------------------------------
  let seed = (config.seed ?? 1) >>> 0;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // --- Timers -------------------------------------------------------------
  const timers = new Map();
  let nextTimer = 1;
  const addTimer = (fn, ms, args, repeat) => {
    const id = nextTimer++;
    const delay = Math.max(1, Number(ms) || 0);
    timers.set(id, { at: now + delay, fn, args, every: repeat ? delay : 0 });
    return id;
  };
  window.setTimeout = (fn, ms, ...args) => addTimer(fn, ms, args, false);
  window.setInterval = (fn, ms, ...args) => addTimer(fn, ms, args, true);
  window.clearTimeout = (id) => void timers.delete(id);
  window.clearInterval = (id) => void timers.delete(id);

  /** Fire every timer due up to `target`, in order, each at its own time. */
  const runTimers = (target) => {
    for (let guard = 0; guard < 20000; guard++) {
      let id = 0;
      let due = null;
      for (const [k, t] of timers) if (t.at <= target && (!due || t.at < due.at)) [id, due] = [k, t];
      if (!due) return;
      now = Math.max(now, due.at);
      if (due.every) due.at += due.every;
      else timers.delete(id);
      try {
        if (typeof due.fn === 'function') due.fn(...due.args);
      } catch (err) {
        console.error(err);
      }
    }
  };

  // --- Animation frames ---------------------------------------------------
  let frames = new Map();
  let nextFrame = 1;
  window.requestAnimationFrame = (cb) => {
    const id = nextFrame++;
    frames.set(id, cb);
    return id;
  };
  window.cancelAnimationFrame = (id) => void frames.delete(id);

  // --- CSS animations and transitions -------------------------------------
  // Each is paused when first seen and then set to the virtual time since then;
  // one that has run its course is finished, so `animationend` still fires.
  const born = new WeakMap();
  const done = new WeakSet();
  const syncAnimations = () => {
    for (const a of document.getAnimations()) {
      if (done.has(a)) continue;
      let t0 = born.get(a);
      if (t0 === undefined) {
        t0 = now;
        born.set(a, t0);
        a.pause();
      }
      const t = (now - t0) * (a.playbackRate || 1);
      const end = a.effect?.getComputedTiming?.().endTime ?? Infinity;
      if (Number.isFinite(Number(end)) && t >= Number(end)) {
        done.add(a);
        a.finish();
      } else a.currentTime = t;
    }
  };

  // --- Sound log ----------------------------------------------------------
  const sounds = [];
  const wrapHowl = (Howl) => {
    if (!Howl || Howl.__vt) return;
    Howl.__vt = true;
    const { play, volume, rate } = Howl.prototype;
    Howl.prototype.play = function (sprite, internal) {
      const id = play.call(this, sprite, internal);
      // A number is Howler resuming a queued or paused sound, not a new one.
      if (typeof sprite !== 'number' && id != null) sounds.push({ t: now, src: String(this._src), id, volume: this._volume, rate: this._rate });
      return id;
    };
    const patch = (key, fn) =>
      function (...args) {
        if (args.length === 2 && typeof args[0] === 'number') {
          for (let i = sounds.length - 1; i >= 0; i--) {
            if (sounds[i].id === args[1] && sounds[i].src === String(this._src)) {
              sounds[i][key] = args[0];
              break;
            }
          }
        }
        return fn.apply(this, args);
      };
    Howl.prototype.volume = patch('volume', volume);
    Howl.prototype.rate = patch('rate', rate);
  };
  let howl;
  Object.defineProperty(window, 'Howl', {
    configurable: true,
    get: () => howl,
    set: (v) => {
      howl = v;
      wrapHowl(v);
    },
  });

  window.__vt = {
    get now() {
      return now;
    },
    /** Move the clock on by `ms`, run what fell due, draw one frame. */
    frame(ms) {
      const target = now + ms;
      runTimers(target);
      now = target;
      const due = frames;
      frames = new Map();
      for (const cb of due.values()) {
        try {
          cb(now);
        } catch (err) {
          console.error(err);
        }
      }
      syncAnimations();
      return now;
    },
    /** The sounds started since the last call. */
    takeSounds() {
      return sounds.splice(0);
    },
    /** Restart Math.random, so what follows does not depend on how long loading took. */
    reseed(n) {
      seed = n >>> 0;
    },
  };
})();
