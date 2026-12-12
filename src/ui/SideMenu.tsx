import { audio } from '@/audio/audio';
import { CURRENT_MILESTONE, FEATURES } from '@/data/features';
import { Icon } from './kit';
import { Tip } from './tooltip';
import { closeWindow, openModal, openWindow, useUi, type WindowId } from './uiStore';

const WINDOWS: Record<string, WindowId> = { heroes: 'heroes', summon: 'summon' };

export function SideMenu() {
  const open = useUi((s) => s.window);
  return (
    <nav className="sidemenu f-panel">
      <div className="sidemenu-items">
        {FEATURES.map((f) => {
          const locked = f.milestone > CURRENT_MILESTONE;
          const active = f.id === 'battle' ? open === null : WINDOWS[f.id] === open;
          return (
            <Tip
              key={f.id}
              block
              tip={
                <>
                  <b>{f.name}</b>
                  <p>{f.desc}</p>
                  {locked && <p className="dim">Arrives with Milestone {f.milestone}.</p>}
                </>
              }
            >
              <button
                type="button"
                data-tut={`menu-${f.id}`}
                className={`menu-item f-${active ? 'tab_active' : 'tab'} ${locked ? 'is-locked' : ''}`}
                onMouseEnter={() => audio.ui('hover')}
                onClick={() => {
                  audio.ui(locked ? 'error' : 'click');
                  if (locked) openModal({ kind: 'locked', feature: f.id });
                  else if (WINDOWS[f.id]) openWindow(WINDOWS[f.id]);
                  else closeWindow();
                }}
              >
                <span className="menu-icon">
                  <Icon name={f.icon} scale={2} />
                  {locked && <Icon name="lock" scale={2} className="menu-lock" />}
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
