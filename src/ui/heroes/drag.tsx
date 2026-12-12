import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { audio } from '@/audio/audio';
import { CHAMPION_BY_ID } from '@/data/champions';
import { arrangeSquad } from '@/engine/account';
import { useGame } from '@/game/store';
import { ChampionSprite } from '../kit';
import { useStage } from '../stage';
import { live } from '../uiStore';

/**
 * Drag and drop for the squad, in the Raiders roster. Pick up a champion from the
 * squad or the roster and drop it on a squad slot (deploy, replace, swap), on a
 * card (take that champion's place, or trade places with someone on the bench),
 * or on empty roster space (off the squad). A press without a move stays a click.
 *
 * Drop targets carry `data-drop`: a slot number, `card:<id>` or `bench`.
 */

/** How far the pointer moves, in screen pixels, before a press becomes a drag. */
const DRAG_START = 8;

export interface DragState {
  id: string;
  /** Where the pointer is over, as `data-drop` says, and whether dropping there changes the squad. */
  over: string | null;
  ok: boolean;
}

export interface SquadDrag {
  drag: DragState | null;
  /** Call from `onPointerDown` on anything that can be picked up. */
  begin: (e: ReactPointerEvent, id: string) => void;
  /** Where the ghost follows the pointer, in stage pixels. */
  ghost: RefObject<HTMLDivElement | null>;
  start: { x: number; y: number };
}

/** Who goes where if `id` is dropped on `target`, for `placeInSquad`. */
export function dropMove(team: readonly string[], id: string, target: string | null): { who: string; slot: number | null } | null {
  if (!target) return null;
  if (target === 'bench') return { who: id, slot: null };
  if (target.startsWith('card:')) {
    const other = target.slice(5);
    if (other === id) return null;
    const at = team.indexOf(other);
    if (at >= 0) return { who: id, slot: at };
    // A squad member dropped on a bench card trades places with it.
    const mine = team.indexOf(id);
    return mine >= 0 ? { who: other, slot: mine } : null;
  }
  const slot = Number(target);
  return Number.isInteger(slot) ? { who: id, slot } : null;
}

function allowed(team: readonly string[], move: ReturnType<typeof dropMove>): boolean {
  return !!move && arrangeSquad(team, move.who, move.slot) !== null;
}

export function useSquadDrag(): SquadDrag {
  const stage = useStage();
  const [drag, setDrag] = useState<DragState | null>(null);
  const [start, setStart] = useState({ x: 0, y: 0 });
  const ghost = useRef<HTMLDivElement | null>(null);
  const stop = useRef<(() => void) | null>(null);

  // Leaving the menu mid-drag drops nothing.
  useEffect(() => () => stop.current?.(), []);

  const begin = (e: ReactPointerEvent, id: string) => {
    if (e.button !== 0 || stop.current) return;
    const sx = e.clientX;
    const sy = e.clientY;
    const toStage = (x: number, y: number) => ({ x: (x - stage.left) / stage.scale, y: (y - stage.top) / stage.scale });
    let active = false;
    let over: string | null = null;

    const targetAt = (x: number, y: number) => (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>('[data-drop]')?.dataset.drop ?? null;

    const move = (ev: PointerEvent) => {
      if (!active) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < DRAG_START) return;
        active = true;
        document.body.classList.add('is-carrying');
        audio.ui('click');
        setStart(toStage(ev.clientX, ev.clientY));
        setDrag({ id, over: null, ok: false });
      }
      const p = toStage(ev.clientX, ev.clientY);
      if (ghost.current) {
        ghost.current.style.left = `${p.x}px`;
        ghost.current.style.top = `${p.y}px`;
      }
      const t = targetAt(ev.clientX, ev.clientY);
      if (t !== over) {
        over = t;
        const ok = allowed(useGame.getState().team, dropMove(useGame.getState().team, id, t));
        if (ok) audio.ui('hover');
        setDrag({ id, over: t, ok });
      }
    };

    const up = (ev: PointerEvent) => {
      const was = active;
      end();
      if (!was) return;
      // The click that follows this release must not open a champion.
      const swallow = (c: Event) => {
        c.stopPropagation();
        c.preventDefault();
      };
      window.addEventListener('click', swallow, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener('click', swallow, true), 0);

      const team = useGame.getState().team;
      const m = dropMove(team, id, targetAt(ev.clientX, ev.clientY));
      if (!m) {
        audio.ui('close');
        return;
      }
      if (useGame.getState().placeInSquad(m.who, m.slot)) {
        audio.ui('mark');
        live.director?.restart();
      } else audio.ui('error');
    };

    const key = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' || !active) return;
      // Esc lets go of the champion; it does not leave the menu.
      ev.preventDefault();
      ev.stopImmediatePropagation();
      audio.ui('close');
      end();
    };

    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('keydown', key, true);
      stop.current = null;
      document.body.classList.remove('is-carrying');
      setDrag(null);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', end);
    window.addEventListener('keydown', key, true);
    stop.current = end;
  };

  return { drag, begin, ghost, start };
}

/** The champion under the pointer while it is carried. */
export function DragGhost({ dnd }: { dnd: SquadDrag }) {
  const def = dnd.drag ? CHAMPION_BY_ID[dnd.drag.id] : undefined;
  if (!dnd.drag || !def) return null;
  return (
    <div ref={dnd.ghost} className={`hz-ghost ${dnd.drag.over ? (dnd.drag.ok ? 'is-ok' : 'is-no') : ''}`} style={{ left: dnd.start.x, top: dnd.start.y }}>
      <ChampionSprite def={def} scale={4} />
    </div>
  );
}

/** Class for a drop target while something is carried over it. Empty roster space only lights up when it would bench someone. */
export function dropClass(dnd: SquadDrag, target: string): string {
  const d = dnd.drag;
  if (!d || d.over !== target) return '';
  if (d.ok) return 'is-drop';
  return target === 'bench' ? '' : 'is-nodrop';
}
