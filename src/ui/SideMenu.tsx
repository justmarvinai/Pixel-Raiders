import { audio } from '@/audio/audio';
import { CURRENT_MILESTONE, FEATURES, featureLock, type FeatureDef } from '@/data/features';
import { useGame } from '@/game/store';
import { Icon } from './kit';
import { Tip } from './tooltip';
import { openModal, openWindow, type WindowId } from './uiStore';

const WINDOWS: Record<string, WindowId> = { heroes: 'heroes', summon: 'summon', inventory: 'inventory' };

type Lock = ReturnType<typeof featureLock>;

/** Why a feature is closed, in words. */
export function lockText(lock: Lock): string {
  if (!lock) return '';
  return 'level' in lock ? `Unlocks at Commander level ${lock.level}.` : `Arrives with Milestone ${lock.milestone}.`;
}

function Entry({ f, lock, badge = 0 }: { f: FeatureDef; lock: Lock; badge?: number }) {
  return (
    <Tip
      block
      tip={
        <>
          <b>{f.name}</b>
          <p>{f.desc}</p>
          {lock && <p className="dim">{lockText(lock)}</p>}
          {badge > 0 && (
            <p className="accent-text">
              {badge} new item{badge > 1 ? 's' : ''}
            </p>
          )}
        </>
      }
    >
      <button
        type="button"
        data-tut={`menu-${f.id}`}
        className={`menu-item f-tab ${lock ? 'is-locked' : ''}`}
        onMouseEnter={() => audio.ui('hover')}
        onClick={() => {
          audio.ui(lock ? 'error' : 'click');
          if (lock) openModal({ kind: 'locked', feature: f.id });
          else if (WINDOWS[f.id]) openWindow(WINDOWS[f.id]);
        }}
      >
        <span className="menu-icon">
          <Icon name={f.icon} scale={lock ? 2 : 3} />
          {badge > 0 && <span className="menu-badge">{badge > 99 ? '99+' : badge}</span>}
        </span>
        <span className="menu-label">{f.name}</span>
        {lock && 'level' in lock && <span className="menu-when">Lv {lock.level}</span>}
      </button>
    </Tip>
  );
}

/**
 * The menus you can open, big. What is still locked sits below, small and quiet,
 * with its unlock level; the battle itself is what you see when no menu is open.
 */
export function SideMenu() {
  const level = useGame((s) => s.player.level);
  const fresh = useGame((s) => s.gear.reduce((n, g) => n + (g.fresh ? 1 : 0), 0));
  const rows = FEATURES.map((f) => ({ f, lock: featureLock(f.id, level) }));
  const locked = rows.filter((r) => r.lock);
  return (
    <nav className="sidemenu f-rail">
      <div className="sidemenu-items">
        {rows
          .filter((r) => !r.lock)
          .map(({ f }) => (
            <Entry key={f.id} f={f} lock={null} badge={f.id === 'inventory' ? fresh : 0} />
          ))}
      </div>
      {locked.length > 0 && (
        <div className="sidemenu-later">
          <div className="sidemenu-label">Locked</div>
          {locked.map(({ f, lock }) => (
            <Entry key={f.id} f={f} lock={lock} />
          ))}
        </div>
      )}
      <div className="sidemenu-foot">v0.0.1 · M{CURRENT_MILESTONE}</div>
    </nav>
  );
}
