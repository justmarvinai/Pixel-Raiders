import { useEffect, useRef, useState } from 'react';

/** Reveals text letter by letter; `onLetter` hears each new letter. `finish()` shows the rest at once. */
export function useTyped(text: string, perSecond: number, onLetter?: (index: number, ch: string) => void) {
  // The count belongs to the text it was typed for, so a new line never flashes in whole.
  const [typed, setTyped] = useState({ text, n: 0 });
  const n = typed.text === text ? typed.n : 0;
  const pos = useRef(0);
  const letter = useRef(onLetter);
  useEffect(() => {
    letter.current = onLetter;
  });
  useEffect(() => {
    pos.current = 0;
    const id = setInterval(() => {
      if (pos.current >= text.length) return clearInterval(id);
      letter.current?.(pos.current, text[pos.current]);
      pos.current++;
      setTyped({ text, n: pos.current });
    }, 1000 / perSecond);
    return () => clearInterval(id);
  }, [text, perSecond]);
  const finish = () => {
    pos.current = text.length;
    setTyped({ text, n: text.length });
  };
  return { shown: text.slice(0, n), rest: text.slice(n), done: n >= text.length, finish };
}

/** Click, Space or Enter moves on. */
export function useAdvance(advance: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [advance]);
}
