import { clockAt, type Clock } from '@/engine/calendar';

/** The clock the daily systems run on: now, in the player's time zone. */
export function clockNow(now = Date.now()): Clock {
  return clockAt(now, -new Date(now).getTimezoneOffset() * 60_000);
}
