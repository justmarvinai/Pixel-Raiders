import { useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { CHAMPIONS, CHAMPION_BY_ID } from '@/data/champions';
import type { GearSlot } from '@/data/types';
import { useGame } from '@/game/store';
import { FIELD } from '../BattleCanvas';
import { Icon } from '../kit';
import { Tip } from '../tooltip';
import { closeWindow, useUi } from '../uiStore';
import { GearPicker } from '../gear/HeroGear';
import { Collection } from './Collection';
import { Detail, type DetailTab, type Fx } from './Detail';
import { SquadStrip } from './SquadStrip';

/**
 * The Heroes window: the whole collection on the left, one champion in detail on
 * the right (stats, skills, ascension, awakening, squad), the squad order on top.
 * It covers only the battlefield, so the squad bar stays visible and the battle
 * keeps running underneath.
 */
export function HeroesWindow() {
  const focus = useUi((s) => s.heroFocus);
  const [selected, setSelected] = useState<string>(() => {
    const g = useGame.getState();
    return (focus && CHAMPION_BY_ID[focus] ? focus : g.team[0]) ?? CHAMPIONS[0]?.id ?? '';
  });
  const [fx, setFx] = useState<Fx | null>(null);
  const [tab, setTab] = useState<DetailTab>('skills');
  const [picking, setPicking] = useState<GearSlot | null>(null);

  useEffect(() => {
    audio.ui('open');
  }, []);
  useEffect(() => {
    if (focus && CHAMPION_BY_ID[focus]) setSelected(focus);
  }, [focus]);

  const select = (id: string) => {
    setSelected(id);
    setFx(null);
    setPicking(null);
  };

  return (
    <section className="hz f-panel" style={{ left: FIELD.x, top: FIELD.y, width: FIELD.w, height: FIELD.h }}>
      <header className="hz-head">
        <div className="hz-title f-banner">Heroes</div>
        <SquadStrip selected={selected} onSelect={select} />
        <Tip tip="Back to the battle (Esc)">
          <button
            type="button"
            className="icon-btn hz-close"
            data-tut="heroes-close"
            onMouseEnter={() => audio.ui('hover')}
            onClick={() => {
              audio.ui('close');
              closeWindow();
            }}
          >
            <Icon name="cross" scale={3} />
          </button>
        </Tip>
      </header>
      <div className="hz-body">
        {picking ? <GearPicker heroId={selected} slot={picking} onClose={() => setPicking(null)} /> : <Collection selected={selected} onSelect={select} />}
        <Detail
          id={selected}
          fx={fx}
          onFx={(kind, index) => setFx((prev) => ({ kind, id: selected, index, n: (prev?.n ?? 0) + 1 }))}
          tab={tab}
          onTab={(t) => {
            setTab(t);
            setPicking(null);
          }}
          picking={picking}
          onPick={setPicking}
        />
      </div>
    </section>
  );
}
