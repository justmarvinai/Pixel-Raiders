import { STUDIO } from '@/data/features';
import { Button } from '../kit';
import { Modal } from '../panels/Modal';

const CREDITS: { title: string; lines: string[] }[] = [
  { title: 'Champions and enemies', lines: [`Original character art by ${STUDIO.name}`] },
  { title: 'World, interface and logo', lines: ['Pixel art drawn in code for Pixel Raiders: stages, the title scene, frames, icons'] },
  { title: 'Music', lines: ['Original soundtrack composed for Pixel Raiders'] },
  { title: 'Visual effects', lines: ['PVFX Foundry by Studio Deimos (CC0)'] },
  { title: 'Sound effects and ambience', lines: ['CC0 sound libraries', 'Interface sounds synthesised with zzfx'] },
  { title: 'Fonts', lines: ['Jersey 10, Jersey 25 and Jacquard 24 (SIL Open Font License 1.1)'] },
  { title: 'Built with', lines: ['PixiJS · React · Zustand · Howler'] },
];

export function CreditsPanel() {
  return (
    <Modal title="Credits" width={900}>
      <Credits />
    </Modal>
  );
}

/** Who made the game and with what: on the title screen and in the Help panel. */
export function Credits() {
  return (
    <div className="tt-credits">
      <p className="tt-credits-lead">Pixel Raiders</p>
      <p className="tt-credits-studio">A game by {STUDIO.name}</p>
      <p className="dim">An endless march through the rifts. Nothing to buy with real money, no tricks: just your raiders and the road.</p>
      {CREDITS.map((c) => (
        <section key={c.title}>
          <h3>{c.title}</h3>
          {c.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </section>
      ))}
      <p className="tt-credits-lead tt-credits-thanks">Thank you for playing.</p>
      <p className="dim tt-credits-copy">
        © {STUDIO.year} {STUDIO.name}
      </p>
    </div>
  );
}

/** Asked before a new game overwrites a journey in progress. */
export function NewGameConfirm({ name, where, onCancel, onConfirm }: { name: string; where: string; onCancel: () => void; onConfirm: () => void }) {
  return (
    <Modal title="New Game" width={760} onClose={onCancel}>
      <div className="tt-confirm">
        <p>
          Starting over erases the journey of <span className="accent-text">Commander {name}</span> ({where}).
        </p>
        <p className="dim">Every champion, shard and upgrade is lost. This cannot be undone.</p>
        <div className="modal-actions">
          <Button onClick={onCancel}>Keep my journey</Button>
          <Button kind="red" onClick={onConfirm}>
            Start over
          </Button>
        </div>
      </div>
    </Modal>
  );
}
