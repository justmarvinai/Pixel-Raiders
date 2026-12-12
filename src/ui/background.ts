/**
 * Browsers stop animation frames in a hidden tab, which would freeze the battle
 * the moment the player looks at something else. A tiny worker keeps a beat
 * instead (worker timers are not slowed down), and the scene clock is advanced
 * from it until the tab is visible again.
 */

/** Beat of the hidden-tab clock in ms. The scene clock accepts at most 100 ms per step. */
const BEAT_MS = 100;
/** Most real time made up for in one beat if the browser delivered beats late. */
const CATCH_UP_MS = 2000;

/** Starts calling `step(ms)` on a steady beat. Returns a stop function, or null if workers are unavailable. */
export function startBackgroundBeat(step: (ms: number) => void): (() => void) | null {
  try {
    const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${BEAT_MS});`], { type: 'text/javascript' }));
    const worker = new Worker(url);
    let last = performance.now();
    worker.onmessage = () => {
      const now = performance.now();
      let owed = Math.min(now - last, CATCH_UP_MS);
      last = now;
      for (; owed > 0; owed -= BEAT_MS) step(Math.min(owed, BEAT_MS));
    };
    return () => {
      worker.terminate();
      URL.revokeObjectURL(url);
    };
  } catch {
    return null;
  }
}
