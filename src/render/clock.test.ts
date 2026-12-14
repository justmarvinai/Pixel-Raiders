import { describe, expect, it, vi } from 'vitest';
import { Clock } from './clock';

describe('scene clock', () => {
  it('runs tweens to the end and resolves them', async () => {
    const clock = new Clock();
    const seen: number[] = [];
    const done = clock.tween(100, (t) => seen.push(t));
    clock.update(50);
    clock.update(50);
    await done;
    expect(seen).toEqual([0, 0.5, 1]);
  });

  it('a failing animation ends on its own and the others go on', async () => {
    const clock = new Clock();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let broken = false;
    let after = 0;
    // queued first, so it used to take everything queued behind it down with it
    const bad = clock.tween(1000, () => {
      if (broken) throw new Error('gone');
    });
    const fade = clock.tween(100, (t) => (after = t));
    broken = true;
    clock.update(50);
    clock.update(50);
    await expect(bad).resolves.toBeUndefined();
    await expect(fade).resolves.toBeUndefined();
    expect(after).toBe(1);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it('a failing ticker is dropped without stopping the tweens', async () => {
    const clock = new Clock();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    clock.onTick(() => {
      throw new Error('gone');
    });
    let ticks = 0;
    clock.onTick(() => ticks++);
    const wait = clock.wait(60);
    clock.update(30);
    clock.update(30);
    await wait;
    expect(ticks).toBe(2);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});
