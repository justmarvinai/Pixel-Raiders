import { audio } from '@/audio/audio';
import type { RaidResult } from '@/game/store';
import { Button, Icon } from '../kit';
import { Modal } from '../panels/Modal';
import { closeModal, enterRaids } from '../uiStore';
import { RaidResults } from './parts';

/** The Raids pause the march: asked before going in while the squad is fighting. */
export function RaidPausePanel() {
  return (
    <Modal title="Pause the march?" width={760}>
      <div className="locked">
        <Icon name="menu_raids" scale={5} />
        <div>
          <p>Raids are fought away from the march. Your squad stops where it is while you are in the Raids, and marches on when you leave them.</p>
          <p className="dim">Space pauses and resumes the march any time.</p>
        </div>
      </div>
      <div className="modal-actions">
        <Button onClick={closeModal}>Stay</Button>
        <Button
          kind="blue"
          onClick={() => {
            audio.ui('click');
            enterRaids();
          }}
        >
          Pause and enter
        </Button>
      </div>
    </Modal>
  );
}

/** A try the game closed on, fought to its end at this start. */
export function RaidReportPanel({ result }: { result: RaidResult }) {
  return (
    <Modal title="Your last raid try" width={980}>
      <RaidResults result={result} onDone={closeModal} done="Collect" note="The game closed during this try, so it was fought to its end when you came back. The same formation always gets the same result." />
    </Modal>
  );
}
