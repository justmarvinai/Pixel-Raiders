import { audio } from '@/audio/audio';
import { CURRENT_MILESTONE, FEATURES, featureLock } from '@/data/features';
import { useGame } from '@/game/store';
import { Icon } from './kit';
import { Tip } from './tooltip';
import { closeWindow, openModal, openWindow, useUi, type WindowId } from './uiStore';

const WINDOWS: Record<string, WindowId> = { heroes: 'heroes', summon: 'summon', inventory: 'inventory' };

/** Why a feature is closed, in words. */
export function lockText(lock: ReturnType<typeof featureLock>): string {
  if (!lock) return '';
  return 'level' in lock ? `Unlocks at Commander level ${lock.level}.` : `Arrives with Milestone ${lock.milestone}.`;
}

export function SideMenu() {
  const open = useUi((s) => s.window);
  const level = useGame((s) => s.player.level);
  const fresh = useGame((s) => s.gear.reduce((n, g) => n + (g.fresh ? 1 : 0), 0));
  return (
    <nav className="sidemenu f-rail">
      <div className="sidemenu-items">
        {FEATURES.map((f) => {
          const lock = featureLock(f.id, level);
          const active = f.id === 'battle' ? open === null : WINDOWS[f.id] === open;
          const badge = f.id === 'inventory' && !lock && fresh > 0 ? fresh : 0;
          return (
            <Tip
              key={f.id}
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
                className={`menu-item f-${active ? 'tab_active' : 'tab'} ${lock ? 'is-locked' : ''}`}
                onMouseEnter={() => audio.ui('hover')}
                onClick={() => {
                  audio.ui(lock ? 'error' : 'click');
                  if (lock) openModal({ kind: 'locked', feature: f.id });
                  else if (WINDOWS[f.id]) openWindow(WINDOWS[f.id]);
                  else closeWindow();
                }}
              >
                <span className="menu-icon">
                  <Icon name={f.icon} scale={2} />
                  {lock && <Icon name="lock" scale={2} className="menu-lock" />}
                  {badge > 0 && <span className="menu-badge">{badge > 99 ? '99+' : badge}</span>}
                </span>
                <span className="menu-label">{f.name}</span>
              </button>
            </Tip>
          );
        })}
      </div>
      <div className="sidemenu-foot">v0.0.1 · M{CURRENT_MILESTONE}</div>
    </nav>
  );
}
