import { useEffect, useRef, type ReactNode } from 'react';
import { create } from 'zustand';
import { STAGE, useStage } from './stage';

interface TipState {
  content: ReactNode | null;
  x: number;
  y: number;
}

const useTip = create<TipState>()(() => ({ content: null, x: 0, y: 0 }));

/** Wrap anything to give it a hover tooltip. */
export function Tip({ tip, children, className = '', block = false }: { tip: ReactNode; children: ReactNode; className?: string; block?: boolean }) {
  const stage = useStage();
  // Whether this host's tooltip is the one showing, so it goes away with the host (a bought offer, a closed menu).
  const showing = useRef(false);
  useEffect(
    () => () => {
      if (showing.current) hideTip();
    },
    [],
  );
  const move = (e: React.MouseEvent) => {
    showing.current = true;
    useTip.setState({ content: tip, x: (e.clientX - stage.left) / stage.scale, y: (e.clientY - stage.top) / stage.scale });
  };
  const leave = () => {
    showing.current = false;
    hideTip();
  };
  const Tag = block ? 'div' : 'span';
  return (
    <Tag className={`tip-host ${className}`} onMouseEnter={move} onMouseMove={move} onMouseLeave={leave}>
      {children}
    </Tag>
  );
}

/** Rendered once, inside the stage. */
export function TooltipLayer() {
  const { content, x, y } = useTip();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const left = Math.max(8, Math.min(STAGE.w - w - 8, x + 24));
    const top = y + 30 + h > STAGE.h - 8 ? Math.max(8, y - h - 18) : y + 30;
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }, [content, x, y]);
  if (!content) return null;
  return (
    <div ref={ref} className="tooltip f-tooltip">
      {content}
    </div>
  );
}

export const hideTip = () => useTip.setState({ content: null });
/** Show a tooltip at a point in stage coordinates (for things that are not DOM, like the battle canvas). */
export const showTipAt = (content: ReactNode, x: number, y: number) => useTip.setState({ content, x, y });
