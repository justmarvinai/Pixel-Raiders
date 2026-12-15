import { useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { STUDIO } from '@/data/features';
import { TITLE_SOUND } from '@/data/fx';
import { t } from '@/game/text';

/** How long the ident holds once its sting plays, and its fade out, in ms (pairs with title.css). */
const HOLD_MS = 2300;
const FADE_MS = 500;

/**
 * The studio ident that opens the game. Browsers keep a page silent until the player clicks or
 * presses a key, so while sound is still locked the ident waits for that first input; then the
 * sting plays and the title follows with its music. Where sound is already allowed (a desktop
 * build) it plays straight away. Any key or click after the sting moves on.
 */
export function StudioIdent({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const [waiting, setWaiting] = useState(() => audio.locked);
  const [played, setPlayed] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // The first click or key unlocks sound.
  useEffect(() => {
    if (!waiting || !ready) return;
    const go = (e: Event) => {
      // Escape and shortcuts do not count as permission to play sound.
      if (e instanceof KeyboardEvent && (e.repeat || e.key === 'Escape' || e.ctrlKey || e.metaKey || e.altKey)) return;
      audio.unlock();
      setWaiting(false);
    };
    window.addEventListener('keydown', go);
    window.addEventListener('pointerdown', go);
    return () => {
      window.removeEventListener('keydown', go);
      window.removeEventListener('pointerdown', go);
    };
  }, [waiting, ready]);

  // The sting, then hold, then hand over.
  useEffect(() => {
    if (waiting || !ready || played) return;
    audio.sfx(TITLE_SOUND.ident);
    setPlayed(true);
  }, [waiting, ready, played]);

  useEffect(() => {
    if (!played) return;
    const hold = setTimeout(() => setLeaving(true), HOLD_MS);
    const skip = (e: Event) => {
      if (e instanceof KeyboardEvent && e.repeat) return;
      setLeaving(true);
    };
    window.addEventListener('keydown', skip);
    window.addEventListener('pointerdown', skip);
    return () => {
      clearTimeout(hold);
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
  }, [played]);

  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(onDone, FADE_MS);
    return () => clearTimeout(id);
  }, [leaving, onDone]);

  return (
    <div className={`ident ${played ? 'is-played' : ''} ${leaving ? 'is-leaving' : ''}`}>
      <div className="ident-mark">
        <span className="ident-name">{STUDIO.name}</span>
        <span className="ident-rule" />
        <span className="ident-presents">{t('presents')}</span>
      </div>
      {!played && <div className="ident-prompt">{ready ? (waiting ? t('Press any key or click to begin') : '') : t('Loading...')}</div>}
    </div>
  );
}
