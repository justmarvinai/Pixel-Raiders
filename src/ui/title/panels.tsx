import { STUDIO } from '@/data/features';
import { t } from '@/game/text';
import { Button } from '../kit';
import { Modal } from '../panels/Modal';
import { T } from '../text';

/** Built when shown, so the lines are in the player's language. */
const credits = (): { title: string; lines: string[] }[] => [
  { title: t('Champions and enemies'), lines: [t('Original character art by {studio}', { studio: STUDIO.name })] },
  { title: t('World, interface and logo'), lines: [t('Pixel art drawn in code for Pixel Raiders: stages, the title scene, frames, icons')] },
  { title: t('Music'), lines: [t('Original soundtrack composed for Pixel Raiders')] },
  { title: t('Visual effects'), lines: [t('PVFX Foundry by Studio Deimos (CC0)')] },
  { title: t('Sound effects and ambience'), lines: [t('CC0 sound libraries'), t('Interface sounds synthesised with zzfx')] },
  { title: t('Fonts'), lines: [t('Jersey 10, Jersey 25 and Jacquard 24 (SIL Open Font License 1.1)')] },
  { title: t('Built with'), lines: ['PixiJS · React · Zustand · Howler'] },
];

export function CreditsPanel() {
  return (
    <Modal title={t('Credits')} width={900}>
      <Credits />
    </Modal>
  );
}

/** Who made the game and with what: on the title screen and in the Help panel. */
export function Credits() {
  return (
    <div className="tt-credits">
      <p className="tt-credits-lead">Pixel Raiders</p>
      <p className="tt-credits-studio">{t('A game by {studio}', { studio: STUDIO.name })}</p>
      <p className="dim">{t('An endless march through the rifts. Nothing to buy with real money, no tricks: just your raiders and the road.')}</p>
      {credits().map((c) => (
        <section key={c.title}>
          <h3>{c.title}</h3>
          {c.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </section>
      ))}
      <p className="tt-credits-lead tt-credits-thanks">{t('Thank you for playing.')}</p>
      <p className="dim tt-credits-copy">
        © {STUDIO.year} {STUDIO.name}
      </p>
    </div>
  );
}

/** Asked before a new game overwrites a journey in progress. */
export function NewGameConfirm({ name, where, onCancel, onConfirm }: { name: string; where: string; onCancel: () => void; onConfirm: () => void }) {
  return (
    <Modal title={t('New Game')} width={760} onClose={onCancel}>
      <div className="tt-confirm">
        <p>
          <T text="Starting over erases the journey of {who} ({where})." values={{ who: <span className="accent-text">{t('Commander {name}', { name })}</span>, where }} />
        </p>
        <p className="dim">{t('Every champion, shard and upgrade is lost. This cannot be undone.')}</p>
        <div className="modal-actions">
          <Button onClick={onCancel}>{t('Keep my journey')}</Button>
          <Button kind="red" onClick={onConfirm}>
            {t('Start over')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
