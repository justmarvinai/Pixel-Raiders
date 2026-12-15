import { useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { CHAMPION_BY_ID } from '@/data/champions';
import { t } from '@/game/text';
import type { Pickable } from '../gear/HeroGear';
import { useUi } from '../uiStore';
import { MenuScreen, useEscapeBack } from '../menu/Menu';
import { ChampionPage, type ChampionTab } from './Champion';
import { DragGhost, useSquadDrag } from './drag';
import { ROSTER_VIEW, Roster, useRosterList, type RosterView } from './Roster';

/**
 * The Raiders menu (the `heroes` window), in two levels: the roster (the squad and everyone you own) and
 * one champion at a time. The back link and Esc go up a level; Esc on the roster
 * closes the menu. The roster stays mounted underneath, so it keeps its place.
 */
export function HeroesMenu() {
  const focus = useUi((s) => s.heroFocus);
  const [open, setOpen] = useState<string | null>(focus && CHAMPION_BY_ID[focus] ? focus : null);
  const [seen, setSeen] = useState(focus);
  const [view, setView] = useState<RosterView>(ROSTER_VIEW);
  const [tab, setTab] = useState<ChampionTab>('overview');
  const [picking, setPicking] = useState<Pickable | null>(null);
  const list = useRosterList(view);
  const dnd = useSquadDrag();

  const show = (id: string | null) => {
    setOpen(id);
    setPicking(null);
  };

  // Asked for another champion while open (the squad bar, the owner of an item).
  if (focus !== seen) {
    setSeen(focus);
    if (focus && CHAMPION_BY_ID[focus]) show(focus);
  }

  const pos = open ? list.findIndex((c) => c.id === open) : -1;
  const go = (by: number) => show(list[(pos + by + list.length) % list.length].id);

  useEscapeBack(picking ? () => setPicking(null) : open ? () => show(null) : null);

  // The arrow keys step through the roster while a champion is open.
  useEffect(() => {
    if (pos < 0 || list.length < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || useUi.getState().modal) return;
      e.preventDefault();
      audio.ui('tick');
      go(e.key === 'ArrowLeft' ? -1 : 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <MenuScreen id="heroes" title={t('Raiders')} tone="camp">
      <div className={open ? 'is-hidden' : undefined}>
        <Roster view={view} onView={setView} list={list} onOpen={show} dnd={dnd} />
      </div>
      <DragGhost dnd={dnd} />
      {open && (
        <ChampionPage
          id={open}
          tab={tab}
          onTab={(t) => {
            setTab(t);
            setPicking(null);
          }}
          picking={picking}
          onPick={setPicking}
          onBack={() => show(null)}
          browse={pos >= 0 ? { pos, count: list.length, go } : null}
        />
      )}
    </MenuScreen>
  );
}
