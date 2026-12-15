import { Fragment, type ReactNode } from 'react';
import { t } from '@/game/text';

/**
 * A line with parts of the page in it (a highlighted number, an icon):
 * `<T text="You were gone for {time}." values={{ time: <b>{dur}</b> }} />`.
 * The sentence stays one line to translate, so a translation can move its parts.
 */
export function T({ text, values }: { text: string; values: Record<string, ReactNode> }) {
  return <>{t(text).split(/\{(\w+)\}/).map((part, i) => (i % 2 ? <Fragment key={i}>{part in values ? values[part] : `{${part}}`}</Fragment> : part))}</>;
}
