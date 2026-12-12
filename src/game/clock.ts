import { clockAt, type Clock } from '@/engine/calendar';

/** Testing tools: how far the calendar runs ahead of the real clock (the store keeps it in the save). */
let shift = 0;
export function setClockShift(ms: number) {
  shift = ms;
}

/** The clock the daily systems run on: now, in the player's time zone. */
export function clockNow(now = Date.now()): Clock {
  const t = now + shift;
  return clockAt(t, -new Date(t).getTimezoneOffset() * 60_000);
}
