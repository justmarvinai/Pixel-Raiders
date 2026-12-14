import { useState } from 'react';
import { exportSave, importSave } from '@/game/save';
import { saveNow, saveOf, useGame } from '@/game/store';
import type { Settings } from '@/game/types';
import { Button, Icon } from '../kit';
import { live } from '../uiStore';
import { Modal } from './Modal';

function Slider({ label, k }: { label: string; k: 'music' | 'sfx' | 'ambience' }) {
  const value = useGame((s) => s.settings[k]);
  const setSetting = useGame((s) => s.setSetting);
  return (
    <label className="setting-row">
      <span>{label}</span>
      <input type="range" min={0} max={100} step={5} value={Math.round(value * 100)} onChange={(e) => setSetting(k, Number(e.target.value) / 100)} />
      <span className="setting-value">{Math.round(value * 100)}</span>
    </label>
  );
}

function Toggle({ label, k, invert = false }: { label: string; k: keyof Pick<Settings, 'muted' | 'screenShake' | 'damageNumbers' | 'autoSkills'>; invert?: boolean }) {
  const value = useGame((s) => s.settings[k]);
  const setSetting = useGame((s) => s.setSetting);
  const on = invert ? !value : value;
  return (
    <div className="setting-row">
      <span>{label}</span>
      <Button small className={on ? 'is-down is-selected' : ''} onClick={() => setSetting(k, !value)}>
        <Icon name={on ? 'check' : 'cross'} scale={2} /> {on ? 'On' : 'Off'}
      </Button>
    </div>
  );
}

export function SettingsPanel() {
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const doExport = () => {
    saveNow();
    const data = exportSave(saveOf(useGame.getState()));
    setText(data);
    void navigator.clipboard?.writeText(data).then(
      () => setNote('Save copied to the clipboard.'),
      () => setNote('Copy the text below to keep your save.'),
    );
  };
  const doImport = () => {
    const save = importSave(text, Date.now());
    if (!save) {
      setNote('That text is not a valid save.');
      return;
    }
    useGame.getState().replaceSave(save);
    saveNow();
    live.director?.restart();
    setNote('Save loaded.');
  };
  const doReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    useGame.getState().hardReset();
    live.director?.restart();
    setConfirmReset(false);
    setNote('Progress wiped. A new journey begins.');
  };

  return (
    <Modal title="Settings" width={980}>
      <div className="settings-grid">
        <section>
          <h3>Sound</h3>
          <Slider label="Music" k="music" />
          <Slider label="Effects" k="sfx" />
          <Slider label="Ambience" k="ambience" />
          <Toggle label="Sound" k="muted" invert />
          <h3>Battle</h3>
          <Toggle label="Screen shake" k="screenShake" />
          <Toggle label="Damage numbers" k="damageNumbers" />
          <Toggle label="Auto skills" k="autoSkills" />
        </section>
        <section>
          <h3>Save</h3>
          <p className="dim">The game saves by itself every few seconds, in this browser. Export a copy to back it up or move it to another device.</p>
          <div className="settings-buttons">
            <Button onClick={doExport}>Export</Button>
            <Button kind="iron" onClick={doImport} disabled={!text.trim()}>
              Import
            </Button>
            <Button kind="red" onClick={doReset}>
              {confirmReset ? 'Really wipe?' : 'Reset'}
            </Button>
          </div>
          <textarea className="save-text f-inset" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste an exported save here, then press Import." spellCheck={false} />
          {note && <p className="accent-text">{note}</p>}
          <h3>Keys</h3>
          <p className="dim">Space pause · 1 2 3 speed · A auto skills · R retry · M mute · F fullscreen · T testing tools · Esc close</p>
        </section>
      </div>
    </Modal>
  );
}
