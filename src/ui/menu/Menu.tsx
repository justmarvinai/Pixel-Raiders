import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { useGame } from '@/game/store';
import { t } from '@/game/text';
import { Icon } from '../kit';
import { Tip } from '../tooltip';
import { closeWindow, useUi } from '../uiStore';
import { BattleStrip } from './BattleStrip';
import { menuBackdrop, type BackdropTone } from './backdrop';

/**
 * A full-screen menu, opened from the side menu: its own backdrop, then a header
 * with the title, a live line on the battle (which keeps running, out of earshot)
 * and the way back to the battle (also Esc).
 * Nothing of the battle screen shows around it, so one thing is on screen at a time.
 */
export function MenuScreen({
  id,
  title,
  tone,
  backdrop,
  className = '',
  style,
  children,
}: {
  id: string;
  title: string;
  /** A quiet generated backdrop... */
  tone?: BackdropTone;
  /** ...or a scene of its own. */
  backdrop?: ReactNode;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  useEffect(() => {
    audio.ui('open');
  }, []);
  return (
    <section className={`mn is-${id} ${className}`} style={style}>
      {tone && <div className="mn-bg" style={{ backgroundImage: `url(${menuBackdrop(tone)})` }} />}
      {backdrop}
      <header className="mn-head">
        <div className="mn-title fx-iron_24">{title}</div>
        <BattleStrip />
        <Tip tip={t('Back to the battle (Esc)')}>
          <button
            type="button"
            className="icon-btn f-plate mn-close"
            data-tut={`${id}-close`}
            onMouseEnter={() => audio.ui('hover')}
            onClick={() => {
              audio.ui('close');
              closeWindow();
            }}
          >
            <Icon name="cross" scale={3} />
          </button>
        </Tip>
      </header>
      {children}
    </section>
  );
}

/** "Back" inside a menu: up one level (a champion back to the roster, a picker back to the gear). */
export function BackLink({ onClick, children, className = '' }: { onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      className={`mn-backlink ${className}`}
      onMouseEnter={() => audio.ui('hover')}
      onClick={() => {
        audio.ui('close');
        onClick();
      }}
    >
      <Icon name="arrow_left" scale={2} />
      <span>{children}</span>
    </button>
  );
}

/**
 * Escape steps back inside a menu before it closes the menu: while `onBack` is
 * set, the key runs it instead of reaching the game's own Escape handling (on the
 * window, after this). One per menu: the menu knows how deep the player is. An open
 * drop-down closes first: it listens on the window in the capture phase, which runs
 * before this listener on the document.
 */
export function useEscapeBack(onBack: (() => void) | null) {
  useEffect(() => {
    if (!onBack) return;
    const onKey = (e: KeyboardEvent) => {
      // A panel on top (settings, tools, the away report) closes first, as usual.
      if (e.key !== 'Escape' || useUi.getState().modal || useGame.getState().away) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      audio.ui('close');
      onBack();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onBack]);
}
