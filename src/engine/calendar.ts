/**
 * Time for the daily systems: local days and weeks (quests, events), full hours
 * and German days (the Merchant). Pure: the game passes the time and the local
 * time zone offset in.
 */
import { EVENTS, EVENT_EPOCH_DAY, EVENT_ROTATION, type EventDef } from '@/data/events';

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

export interface Clock {
  now: number;
  /** Local time minus UTC, in ms (UTC+1 = 3 600 000). */
  offset: number;
  /** Local day number: days since 1 January 1970, local time. */
  day: number;
  /** Local week number, weeks starting on Monday. */
  week: number;
  /** Hours since 1970 (the Merchant's hourly shelf). */
  hour: number;
  /** Day number in Germany (the Merchant's daily shelf turns over at 0:00 Europe/Berlin). */
  berlinDay: number;
}

/** 1 January 1970 was a Thursday; weeks start on Monday. */
export const weekOf = (day: number) => Math.floor((day + 3) / 7);

/** 01:00 UTC on the last Sunday of a month, when EU clocks change. */
function lastSunday(year: number, month: number): number {
  const last = Date.UTC(year, month + 1, 0);
  return last - new Date(last).getUTCDay() * DAY + HOUR;
}

/** Germany's offset from UTC at a moment: CET (UTC+1), or CEST (UTC+2) between the last Sundays of March and October. */
export function berlinOffset(now: number): number {
  const year = new Date(now).getUTCFullYear();
  return now >= lastSunday(year, 2) && now < lastSunday(year, 9) ? 2 * HOUR : HOUR;
}

export function clockAt(now: number, offset: number): Clock {
  const day = Math.floor((now + offset) / DAY);
  return { now, offset, day, week: weekOf(day), hour: Math.floor(now / HOUR), berlinDay: Math.floor((now + berlinOffset(now)) / DAY) };
}

/** Milliseconds until the next local midnight, Monday, full hour or German midnight. */
export function msUntil(c: Clock, what: 'day' | 'week' | 'hour' | 'berlinDay'): number {
  switch (what) {
    case 'day':
      return (c.day + 1) * DAY - c.offset - c.now;
    case 'week':
      return ((c.week + 1) * 7 - 3) * DAY - c.offset - c.now;
    case 'hour':
      return (c.hour + 1) * HOUR - c.now;
    case 'berlinDay': {
      const next = (c.berlinDay + 1) * DAY;
      return next - berlinOffset(next - HOUR * 2) - c.now;
    }
  }
}

// ------------------------------------------------------------------- events

export interface EventSlot {
  def: EventDef;
  /** First local day of the event, and the day after its last. */
  start: number;
  end: number;
  /** Tells one run of an event from the next. */
  key: string;
}

const CYCLE = EVENT_ROTATION.reduce((n, e) => n + e.days, 0);

/** The event running on a local day. The rotation has no gaps. */
export function eventAt(day: number): EventSlot {
  const pos = (((day - EVENT_EPOCH_DAY) % CYCLE) + CYCLE) % CYCLE;
  const cycleStart = day - pos;
  let at = 0;
  for (const e of EVENT_ROTATION) {
    if (pos < at + e.days) {
      const start = cycleStart + at;
      return { def: EVENTS[e.id], start, end: start + e.days, key: `${e.id}@${start}` };
    }
    at += e.days;
  }
  throw new Error('event rotation does not cover the cycle');
}

/** The running event and the next `count` after it. */
export function eventSchedule(day: number, count: number): EventSlot[] {
  const out = [eventAt(day)];
  while (out.length <= count) out.push(eventAt(out[out.length - 1].end));
  return out;
}

/** Local midnight that starts a day, as a time. */
export const dayStart = (day: number, offset: number) => day * DAY - offset;
