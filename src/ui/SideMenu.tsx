import { audio } from '@/audio/audio';
import { FEATURES } from '@/data/features';
import { Icon } from './kit';
import { Tip } from './tooltip';
import { openModal } from './uiStore';

export function SideMenu() {
  return (
    <nav className="sidemenu f-panel">
      <div className="sidemenu-items">
        {FEATURES.map((f) => {
          const locked = f.milestone > 1;
          const active = f.id === 'battle';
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
                className={`menu-item f-${active ? 'tab_active' : 'tab'} ${locked ? 'is-locked' : ''}`}
                onMouseEnter={() => audio.ui('hover')}
                onClick={() => {
                  audio.ui(locked ? 'error' : 'click');
                  if (locked) openModal({ kind: 'locked', feature: f.id });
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
      <div className="sidemenu-foot">v0.0.1 · M1</div>
    </nav>
  );
}
