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
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

/** Time until something, from milliseconds: "2d 4h", "5h 12m", "42m 10s". */
export function fmtUntil(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86400);
  return d > 0 ? `${d}d ${Math.floor((s % 86400) / 3600)}h` : fmtDuration(s);
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** Stage cycles: "Greenreach Plains II". */
export const roman = (n: number) => ROMAN[n] ?? String(n);
