import { useEffect, useRef, useState, type ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { Icon } from '../kit';
import { Tip } from '../tooltip';

export interface Option<T extends string> {
  id: T;
  name: string;
  icon?: ReactNode;
}

/**
 * A drop-down: "Label  Value ▾". With `all`, the option that means "no filter",
 * the button glows ember while another option narrows the list. Closes on a click
 * elsewhere and on Escape (before Escape can step back in the menu, see useEscapeBack).
 */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  all,
  right = false,
  tip,
}: {
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (v: T) => void;
  all?: T;
  /** Open the list towards the left, for selects at the right edge. */
  right?: boolean;
  tip?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.id === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!host.current?.contains(e.target as Node)) setOpen(false);
    };
    // Window capture runs before the menu's own Escape handling on the document.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      audio.ui('close');
      setOpen(false);
    };
    window.addEventListener('mousedown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('mousedown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const button = (
    <button
      type="button"
      className={`mn-select-btn ${open ? 'is-open' : ''} ${all !== undefined && value !== all ? 'is-set' : ''}`}
      onMouseEnter={() => audio.ui('hover')}
      onClick={() => {
        audio.ui('click');
        setOpen(!open);
      }}
    >
      <span className="mn-select-label">{label}</span>
      {current.icon}
      <span>{current.name}</span>
      <i className="mn-caret" />
    </button>
  );

  return (
    <div ref={host} className={`mn-select ${open ? 'is-open' : ''} ${right ? 'is-right' : ''}`}>
      {tip && !open ? <Tip tip={tip}>{button}</Tip> : button}
      {open && (
        <div className="mn-select-list">
          {options.map((o) => (
            <button
              type="button"
              key={o.id}
              className={`mn-select-item ${o.id === value ? 'is-on' : ''}`}
              onMouseEnter={() => audio.ui('hover')}
              onClick={() => {
                audio.ui('tick');
                onChange(o.id);
                setOpen(false);
              }}
            >
              {o.icon}
              <span>{o.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** A labelled on/off switch. */
export function Toggle({ on, onChange, tip, children }: { on: boolean; onChange: (on: boolean) => void; tip?: ReactNode; children: ReactNode }) {
  const button = (
    <button
      type="button"
      className={`mn-toggle ${on ? 'is-on' : ''}`}
      onMouseEnter={() => audio.ui('hover')}
      onClick={() => {
        audio.ui('tick');
        onChange(!on);
      }}
    >
      <span className="mn-toggle-box">{on && <Icon name="check" scale={2} />}</span>
      <span>{children}</span>
    </button>
  );
  return tip ? <Tip tip={tip}>{button}</Tip> : button;
}
