import { CHAMPION_BY_ID } from '@/data/champions';
import { FEATURES, featureLock } from '@/data/features';
import { fmt, fmtDuration, pct } from '@/game/format';
import { useGame } from '@/game/store';
import { Button, Icon } from '../kit';
import { lockText } from '../SideMenu';
import { closeModal } from '../uiStore';
import { Modal } from './Modal';

export function LockedPanel({ feature }: { feature: string }) {
  const level = useGame((s) => s.player.level);
  const f = FEATURES.find((x) => x.id === feature);
  if (!f) return null;
  const lock = featureLock(f.id, level);
  return (
    <Modal title={f.name} width={760}>
      <div className="locked">
        <Icon name={f.icon} scale={5} />
        <div>
          <p>{f.desc}</p>
          <p className="accent-text">
            <Icon name="lock" scale={2} /> {lock ? lockText(lock) : 'Open now: pick it in the side menu.'}
          </p>
          {lock && 'level' in lock && <p className="dim">The Commander levels up from the experience every cleared wave brings. You are level {level}.</p>}
        </div>
      </div>
      <div className="modal-actions">
        <Button onClick={closeModal}>Back to battle</Button>
      </div>
    </Modal>
  );
}

export function AwayPanel() {
  const away = useGame((s) => s.away);
  const dismiss = useGame((s) => s.dismissAway);
  if (!away) return null;
  const ups = Object.entries(away.heroLevels);
  return (
    <Modal title="While you were away" width={820} onClose={dismiss}>
      <p>
        You were gone for <b className="accent-text">{fmtDuration(away.seconds)}</b>. The camp kept a little of the march going: <b>{pct(away.rate)}</b> of what the squad earns in battle
        {away.capped ? `, for the first ${fmtDuration(away.capSeconds)}` : ''}.
      </p>
      <div className="away-rewards">
        <div className="away-reward f-inset">
          <Icon name="gold" scale={4} />
          <span>+{fmt(away.gold)}</span>
        </div>
        <div className="away-reward f-inset">
          <Icon name="xp" scale={4} />
          <span>+{fmt(away.heroXp)} each</span>
        </div>
      </div>
      {(ups.length > 0 || away.playerLevels > 0) && (
        <p className="dim">
          {ups.map(([id, n]) => `${CHAMPION_BY_ID[id]?.name ?? id} +${n} Lv`).join(' · ')}
          {away.playerLevels > 0 ? `${ups.length ? ' · ' : ''}Player +${away.playerLevels} Lv` : ''}
        </p>
      )}
      <div className="modal-actions">
        <Button kind="blue" onClick={dismiss}>
          Collect
        </Button>
      </div>
    </Modal>
  );
}
