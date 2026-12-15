import { stageAt } from '@/data/stages';
import { t } from './text';

/** Compact number for counters and damage: 950, 12.4K, 3.25M. */
export function fmt(n: number): string {
  const a = Math.abs(n);
  if (a < 10000) return Math.round(n).toLocaleString('en-US');
  const units: [number, string][] = [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ];
  for (const [v, s] of units) {
    if (a >= v) {
      const x = n / v;
      return `${x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2)}${s}`;
    }
  }
  return String(Math.round(n));
}

/** 0.075 -> "7.5%" */
export const pct = (x: number) => `${+(x * 100).toFixed(1)}%`;

export function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return t('{h}h {m}m', { h, m });
  if (m > 0) return t('{m}m {s}s', { m, s: s % 60 });
  return t('{s}s', { s });
}

/** Time until something, from milliseconds: "2d 4h", "5h 12m", "42m 10s". */
export function fmtUntil(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86400);
  return d > 0 ? t('{d}d {h}h', { d, h: Math.floor((s % 86400) / 3600) }) : fmtDuration(s);
}

const ROMAN: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
/** Stage cycles ("Greenreach Plains II") and Path chapters. */
export function roman(n: number): string {
  let out = '';
  for (const [v, s] of ROMAN) for (; n >= v; n -= v) out += s;
  return out;
}

/** "Greenreach Plains", then "Greenreach Plains II" from the second cycle on. */
export function stageTitle(stage: number): string {
  const { def, cycle } = stageAt(stage);
  return cycle > 1 ? t('{name} {cycle}', { name: t(def.name), cycle: roman(cycle) }) : t(def.name);
}
