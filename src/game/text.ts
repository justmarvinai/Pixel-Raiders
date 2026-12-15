import type { Language } from '@/data/settings';
import { TRANSLATIONS, type Line } from '@/data/text';

/**
 * The game's text in the player's language (see src/data/text.ts). `t('Wave {n} of 100', { n })`: the English
 * line, translated when a translation has it, with its values filled in. Numbers come formatted by the caller.
 */
let lines: Record<string, string> | undefined;

export function setLanguage(language: Language) {
  lines = TRANSLATIONS[language];
}

export function t(text: string, values?: Record<string, string | number>): string {
  // A line a translation has not reached yet stays in English.
  const out = lines?.[text] || text;
  return values ? out.replace(/\{(\w+)\}/g, (all, key: string) => (key in values ? String(values[key]) : all)) : out;
}

/** The line for a count: `one` when n is 1, else `other`; both may use {n}. */
export function tn(n: number, one: string, other: string, values?: Record<string, string | number>): string {
  return t(n === 1 ? one : other, { n, ...values });
}

/** A line made by the engine (a reason a rule refused), in the player's language. Nothing for none. */
export const say = (l: Line | string | undefined): string => (l === undefined ? '' : typeof l === 'string' ? t(l) : t(l.text, l.values));
