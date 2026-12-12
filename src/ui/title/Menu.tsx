import { useEffect, useState, type ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { titleAsset } from './art';

export interface MenuItem {
  id: string;
  label: string;
  /** Small line under the label. */
  note?: ReactNode;
  disabled?: boolean;
  onPick: () => void;
}

/**
 * The title menu: a text list with a Gate-shard cursor. Mouse and keyboard share one selection;
 * Enter or Space picks it. `active` is false while a dialog is open on top.
 */
export function Menu({ items, active }: { items: MenuItem[]; active: boolean }) {
  const [index, setIndex] = useState(0);
  const sel = Math.min(index, items.length - 1);

  useEffect(() => {
    if (!active) return;
    const move = (step: number) => {
      audio.ui('hover');
      setIndex((i) => (Math.min(i, items.length - 1) + step + items.length) % items.length);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'arrowdown' || key === 's') move(1);
      else if (key === 'arrowup' || key === 'w') move(-1);
      else if (key === 'enter' || key === ' ') {
        e.preventDefault();
        const item = items[sel];
        if (item.disabled) audio.ui('error');
        else item.onPick();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [items, sel, active]);

  return (
    <nav className="tt-menu">
      {items.map((item, i) => (
        <button
          key={item.id}
          type="button"
          className={`tt-item ${i === 0 ? 'title-start' : ''} ${i === sel ? 'is-sel' : ''}`}
          style={{ animationDelay: `${i * 90}ms` }}
          disabled={item.disabled}
          // The window listener owns the keyboard, so the buttons never take focus.
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onMouseEnter={() => {
            if (i !== sel) audio.ui('hover');
            setIndex(i);
          }}
          onClick={item.onPick}
        >
          <img className="px tt-cursor" src={titleAsset('cursor')} width={28} height={44} alt="" draggable={false} />
          <span className="tt-item-text">
            <span className="tt-item-label">{item.label}</span>
            {item.note && <span className="tt-item-note">{item.note}</span>}
          </span>
        </button>
      ))}
    </nav>
  );
}
