import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { BALANCE } from '@/data/balance';
import { LANGUAGES, LIGHT_GRAPHICS, STRENGTHS } from '@/data/settings';
import { stageAt } from '@/data/stages';
import { exportSave, importSave, maxSpeed, readBackup, saveFileName, type Backup } from '@/game/save';
import { saveNow, saveOf, useGame } from '@/game/store';
import { t } from '@/game/text';
import type { SaveData, Settings } from '@/game/types';
import { Button, Icon } from '../kit';
import { Select } from '../menu/Select';
import { Tip } from '../tooltip';
import { live, useUi } from '../uiStore';
import { Modal } from './Modal';

function Row({ label, tip, children }: { label: string; tip?: ReactNode; children: ReactNode }) {
  return (
    <div className="setting-row">
      {tip ? (
        <Tip tip={tip}>
          <span className="setting-label has-tip">{label}</span>
        </Tip>
      ) : (
        <span className="setting-label">{label}</span>
      )}
      {children}
    </div>
  );
}

function Slider({ label, k }: { label: string; k: 'music' | 'sfx' | 'ambience' }) {
  const value = useGame((s) => s.settings[k]);
  const setSetting = useGame((s) => s.setSetting);
  return (
    <label className="setting-row">
      <span className="setting-label">{label}</span>
      <input type="range" min={0} max={100} step={5} value={Math.round(value * 100)} onChange={(e) => setSetting(k, Number(e.target.value) / 100)} />
      <span className="setting-value">{Math.round(value * 100)}</span>
    </label>
  );
}

function Toggle({ label, k, invert = false, tip }: { label: string; k: keyof Pick<Settings, 'muted' | 'damageNumbers' | 'autoSkills' | 'tips' | 'lightGraphics'>; invert?: boolean; tip?: ReactNode }) {
  const value = useGame((s) => s.settings[k]);
  const setSetting = useGame((s) => s.setSetting);
  const on = invert ? !value : value;
  return (
    <Row label={label} tip={tip}>
      <Button small className={on ? 'is-down is-selected' : ''} onClick={() => setSetting(k, !value)}>
        <Icon name={on ? 'check' : 'cross'} scale={2} /> {on ? t('On') : t('Off')}
      </Button>
    </Row>
  );
}

/** A choice of a few steps side by side, the chosen one lit. */
function Steps<T extends number>({ options, value, onPick }: { options: { value: T; label: ReactNode; locked?: string }[]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="setting-steps">
      {options.map((o) => {
        const button = (
          <Button key={o.value} small kind={o.value === value ? 'ember' : 'iron'} className={o.value === value ? 'is-down is-selected' : ''} disabled={!!o.locked} onClick={() => onPick(o.value)}>
            {o.locked ? <Icon name="lock" scale={2} /> : o.label}
          </Button>
        );
        return o.locked ? (
          <Tip key={o.value} tip={o.locked}>
            <span>{button}</span>
          </Tip>
        ) : (
          button
        );
      })}
    </div>
  );
}

function Strength({ label, k, tip }: { label: string; k: 'shake' | 'flashes'; tip: string }) {
  const value = useGame((s) => s.settings[k]);
  const setSetting = useGame((s) => s.setSetting);
  return (
    <Row label={label} tip={tip}>
      <Steps options={STRENGTHS.map((s) => ({ value: s.value as number, label: t(s.name) }))} value={value} onPick={(v) => setSetting(k, v)} />
    </Row>
  );
}

function Speed() {
  const speed = useGame((s) => s.settings.speed);
  const fastest = useGame((s) => maxSpeed(s));
  const setSetting = useGame((s) => s.setSetting);
  const options = BALANCE.speeds.map(({ speed: sp, after }) => ({ value: sp, label: `×${sp}`, locked: sp > fastest ? t('Speed x{n} unlocks when you clear Stage {stage}.', { n: sp, stage: after }) : undefined }));
  return (
    <Row label={t('Battle speed')} tip={t('How fast the march plays (keys 1, 2 and 3). A hidden tab always plays at x1.')}>
      <Steps options={options} value={speed} onPick={(v) => setSetting('speed', v)} />
    </Row>
  );
}

function Language() {
  const language = useGame((s) => s.settings.language);
  const setSetting = useGame((s) => s.setSetting);
  return (
    <Row label={t('Language')} tip={t('The language of the game. English is the first; others can follow in later updates.')}>
      <Select label="" value={language} options={LANGUAGES.map((l) => ({ id: l.id, name: l.name }))} onChange={(v) => setSetting('language', v)} />
    </Row>
  );
}

function Tips() {
  const replay = useGame((s) => s.replayTips);
  const started = useGame((s) => s.flags.started);
  const [done, setDone] = useState(false);
  return (
    <>
      <Toggle label={t('Tips and guides')} k="tips" tip={t('One-off tips when something new happens, and a short guide the first time you open a menu.')} />
      <Row label="">
        <Tip tip={t('Every tip and every menu guide shows once more. The guided tour can be taken again from Help (key H).')}>
          <span>
            <Button
              small
              kind="iron"
              disabled={!started || done}
              onClick={() => {
                replay();
                setDone(true);
              }}
            >
              {done ? t('They will show again') : t('Show them all again')}
            </Button>
          </span>
        </Tip>
      </Row>
    </>
  );
}

const when = (at: number) => new Date(at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const describe = (s: SaveData) => t('{name}, Commander level {level}, {where} Stage {stage}', { name: s.player.name, level: s.player.level, where: t(stageAt(s.run.bestStage).def.name), stage: s.run.bestStage });

/** Saving to a file or text, loading one, the backup and the wipe. */
function SaveSection() {
  const started = useGame((s) => s.flags.started);
  const [note, setNote] = useState('');
  const [text, setText] = useState<string | null>(null);
  const [pending, setPending] = useState<SaveData | null>(null);
  const [wipe, setWipe] = useState(false);
  const [backup, setBackup] = useState<Backup | null>(() => readBackup(Date.now()));
  const file = useRef<HTMLInputElement>(null);

  const current = () => {
    saveNow();
    return saveOf(useGame.getState());
  };
  const download = () => {
    const save = current();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([exportSave(save)], { type: 'text/plain' }));
    link.download = saveFileName(save, Date.now());
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    setNote(t('Saved as {file} in your downloads.', { file: link.download }));
  };
  const copy = () => {
    const data = exportSave(current());
    void navigator.clipboard?.writeText(data).then(
      () => setNote(t('Your save is on the clipboard as text. Keep it somewhere safe.')),
      () => {
        setText(data);
        setNote(t('Copy the text in the box to keep your save.'));
      },
    );
  };
  const read = (body: string) => {
    const save = importSave(body, Date.now());
    setPending(save);
    setNote(save ? '' : t('That is not a Pixel Raiders save.'));
  };
  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) void f.text().then(read, () => setNote(t('That file could not be read.')));
  };
  const after = (message: string) => {
    live.director?.restart();
    setPending(null);
    setText(null);
    setBackup(readBackup(Date.now()));
    setNote(message);
  };
  const load = () => {
    if (!pending) return;
    useGame.getState().replaceSave(pending);
    after(started ? t('Save loaded. The game you played before is now the backup.') : t('Save loaded.'));
  };
  const restore = () => {
    if (useGame.getState().restoreBackup()) after(t('Backup restored. The game you played before is now the backup.'));
  };
  const doWipe = () => {
    if (!wipe) return setWipe(true);
    useGame.getState().hardReset();
    setWipe(false);
    // A wiped game starts again from the title screen, with the prologue.
    if (useUi.getState().screen === 'game') useUi.setState({ screen: 'title', window: null, modal: null });
    else after(t('Progress wiped. The old game is now the backup.'));
  };

  return (
    <>
      <h3>{t('Save')}</h3>
      <p className="dim">{t('The game saves by itself every few seconds, in this browser. Keep a copy as a file, or take your game to another browser or computer.')}</p>
      <div className="settings-buttons">
        <Button onClick={download} disabled={!started}>
          {t('Save to file')}
        </Button>
        <Button kind="iron" onClick={() => file.current?.click()}>
          {t('Load from file')}
        </Button>
        <input ref={file} type="file" accept=".txt,.json,text/plain,application/json" hidden onChange={onFile} />
      </div>
      <div className="settings-buttons">
        <Button small kind="iron" onClick={copy} disabled={!started}>
          {t('Copy as text')}
        </Button>
        <Button small kind="iron" onClick={() => setText(text === null ? '' : null)}>
          {text === null ? t('Paste text') : t('Close the text box')}
        </Button>
      </div>
      {text !== null && (
        <div className="save-paste">
          <textarea className="save-text f-inset" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Paste a save here.')} spellCheck={false} />
          <Button small onClick={() => read(text)} disabled={!text.trim()}>
            {t('Read')}
          </Button>
        </div>
      )}
      {pending && (
        <div className="save-confirm f-inset">
          <p>
            {t('Load this game?')} <b className="accent-text">{describe(pending)}</b>
          </p>
          {started && <p className="dim">{t('The game you play now is kept as the backup.')}</p>}
          <div className="settings-buttons">
            <Button small onClick={load}>
              {t('Load it')}
            </Button>
            <Button small kind="iron" onClick={() => setPending(null)}>
              {t('Cancel')}
            </Button>
          </div>
        </div>
      )}
      {backup && !pending && (
        <div className="save-backup">
          <Tip tip={t('The game as it was before the last load, wipe or update. Restoring swaps it with the game you play now.')}>
            <p className="dim has-tip">
              {t('Backup from {when}:', { when: when(backup.at) })} <b>{describe(backup.save)}</b>
            </p>
          </Tip>
          <Button small kind="iron" onClick={restore}>
            {t('Restore')}
          </Button>
        </div>
      )}
      {started && (
        <div className="settings-buttons">
          <Button small kind="red" onClick={doWipe}>
            {wipe ? t('Really wipe your progress?') : t('Wipe progress')}
          </Button>
          {wipe && (
            <Button small kind="iron" onClick={() => setWipe(false)}>
              {t('Keep it')}
            </Button>
          )}
        </div>
      )}
      {note && <p className="accent-text">{note}</p>}
    </>
  );
}

export function SettingsPanel() {
  return (
    <Modal title={t('Settings')} width={1240}>
      <div className="settings-grid">
        <section>
          <h3>{t('Sound')}</h3>
          <Slider label={t('Music')} k="music" />
          <Slider label={t('Effects')} k="sfx" />
          <Slider label={t('Ambience')} k="ambience" />
          <Toggle label={t('Sound')} k="muted" invert tip={t('All sound on or off (key M).')} />
          <h3>{t('Battle')}</h3>
          <Speed />
          <Toggle label={t('Auto skills')} k="autoSkills" tip={t('On, the raiders cast their skills as soon as they are ready. Off, you arm each skill on their card (key A).')} />
          <Toggle label={t('Damage numbers')} k="damageNumbers" />
          <Toggle label={t('Light graphics')} k="lightGraphics" tip={t('For older computers: the battle is drawn at half resolution and {fps} frames a second. The pixel art stays whole; small text in the battle gets coarser.', { fps: LIGHT_GRAPHICS.fps })} />
          <h3>{t('Comfort')}</h3>
          <Strength label={t('Screen shake')} k="shake" tip={t('How hard the field shakes on big hits, bosses and summons.')} />
          <Strength label={t('Flashes')} k="flashes" tip={t('How bright the full-screen flashes are: critical hits, a boss arriving, a raid boss growing angry, the summon burst.')} />
        </section>
        <section>
          <h3>{t('Game')}</h3>
          <Language />
          <Tips />
          <SaveSection />
        </section>
      </div>
    </Modal>
  );
}
