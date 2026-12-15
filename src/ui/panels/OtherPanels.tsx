import { CHAMPION_BY_ID } from '@/data/champions';
import { FEATURES, featureLock } from '@/data/features';
import { fmt, fmtDuration, pct } from '@/game/format';
import { useGame } from '@/game/store';
import { t } from '@/game/text';
import { Button, Icon } from '../kit';
import { lockText } from '../SideMenu';
import { T } from '../text';
import { closeModal } from '../uiStore';
import { Modal } from './Modal';

export function LockedPanel({ feature }: { feature: string }) {
  const level = useGame((s) => s.player.level);
  const f = FEATURES.find((x) => x.id === feature);
  if (!f) return null;
  const lock = featureLock(f.id, level);
  return (
    <Modal title={t(f.name)} width={760}>
      <div className="locked">
        <Icon name={f.icon} scale={5} />
        <div>
          <p>{t(f.desc)}</p>
          <p className="accent-text">
            <Icon name="lock" scale={2} /> {lock ? lockText(lock) : t('Open now: pick it in the side menu.')}
          </p>
          {lock && 'level' in lock && <p className="dim">{t('The Commander levels up from the experience every cleared wave brings. You are level {level}.', { level })}</p>}
        </div>
      </div>
      <div className="modal-actions">
        <Button onClick={closeModal}>{t('Back to battle')}</Button>
      </div>
    </Modal>
  );
}

export function AwayPanel() {
  const away = useGame((s) => s.away);
  const dismiss = useGame((s) => s.dismissAway);
  if (!away) return null;
  const ups = Object.entries(away.heroLevels);
  const time = <b className="accent-text">{fmtDuration(away.seconds)}</b>;
  const rate = <b>{pct(away.rate)}</b>;
  return (
    <Modal title={t('While you were away')} width={820} onClose={dismiss}>
      <p>
        {away.capped ? (
          <T text="You were gone for {time}. The camp kept a little of the march going: {rate} of what the squad earns in battle, for the first {cap}." values={{ time, rate, cap: fmtDuration(away.capSeconds) }} />
        ) : (
          <T text="You were gone for {time}. The camp kept a little of the march going: {rate} of what the squad earns in battle." values={{ time, rate }} />
        )}
      </p>
      <div className="away-rewards">
        <div className="away-reward f-inset">
          <Icon name="gold" scale={4} />
          <span>+{fmt(away.gold)}</span>
        </div>
        <div className="away-reward f-inset">
          <Icon name="xp" scale={4} />
          <span>{t('+{xp} each', { xp: fmt(away.heroXp) })}</span>
        </div>
      </div>
      {(ups.length > 0 || away.playerLevels > 0) && (
        <p className="dim">
          {ups.map(([id, n]) => t('{name} +{n} Lv', { name: CHAMPION_BY_ID[id] ? t(CHAMPION_BY_ID[id].name) : id, n })).join(' · ')}
          {away.playerLevels > 0 ? `${ups.length ? ' · ' : ''}${t('Player +{n} Lv', { n: away.playerLevels })}` : ''}
        </p>
      )}
      <div className="modal-actions">
        <Button onClick={dismiss}>{t('Collect')}</Button>
      </div>
    </Modal>
  );
}
