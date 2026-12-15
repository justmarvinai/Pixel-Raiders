import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { audio } from '@/audio/audio';
import { CURRENCIES } from '@/data/currencies';
import { TREE_SFX } from '@/data/fx';
import { BRANCHES, BRANCH_ANGLE, BRANCH_BY_ID, TREE, TREE_BONUS, TREE_BY_ID, TREE_GROUPS, TREE_LINKS, TREE_NEIGHBOURS, TREE_NODES, TREE_RANKS, TREE_ROOT, type BranchId, type TreeBonusId, type TreeNodeDef } from '@/data/skilltree';
import { isReachable, learnCheck, pathTo, pointsSpent, ranksOf, refundGold, resetCheck, treeTotals, unlearnCheck, type TreeRanks } from '@/engine/skilltree';
import { fmt } from '@/game/format';
import { accountOf, useGame } from '@/game/store';
import { say, t } from '@/game/text';
import { refuse } from '../heroes/parts';
import { Button, Cost, Icon, Mask } from '../kit';
import { MenuScreen } from '../menu/Menu';
import { popRewards } from '../rewards';
import { useStage } from '../stage';
import { T } from '../text';
import { Tip, hideTip } from '../tooltip';
import { useUi } from '../uiStore';
import { bonusLines, bonusText, isDownside, nodeKind } from './text';

/** Zoom steps (stage pixels per map unit), and the scale the node art is drawn at in each. */
const ZOOMS = [0.38, 0.5, 0.72, 1, 1.4];
const ART = [1, 1, 2, 3, 4];
/** The map fills the menu below its header; the side panel covers its right part, so views centre on the rest. */
const MAP = { w: 1920, h: 999, visible: 1392 };
/** Socket sizes in art pixels. */
const SOCKET = { root: 40, minor: 22, notable: 28, keystone: 34 } as const;
/** How far from the centre a view may wander, in map units. */
const ROAM = 1320;
/** Branch names sit this many stage pixels past the middle keystone, their near edge towards it. */
const LABEL_GAP = 33;
const KEYSTONE_R = Math.max(...TREE_NODES.map((n) => Math.hypot(n.x, n.y)));
const ROOT_COLORS = { color: '#f2c14e', dim: '#7a4a1a' };
const INK = '#0b0e16';
const LOCKED = '#2a3245';

interface View {
  /** Index into ZOOMS. */
  z: number;
  /** The map point at the centre of the visible part. */
  x: number;
  y: number;
}

/** The view is kept while the game runs, so the tree opens where it was left. */
const WHOLE: View = { z: 0, x: 0, y: 0 };
let lastView: View = WHOLE;

const clampView = (v: View): View => ({
  z: Math.max(0, Math.min(ZOOMS.length - 1, v.z)),
  x: Math.max(-ROAM, Math.min(ROAM, v.x)),
  y: Math.max(-ROAM, Math.min(ROAM, v.y)),
});

/** Where the map's origin sits in the viewport for a view. */
const originOf = (v: View) => ({ x: Math.round(MAP.visible / 2 - v.x * ZOOMS[v.z]), y: Math.round(MAP.h / 2 - v.y * ZOOMS[v.z]) });

const colorsOf = (n: TreeNodeDef) => (n.branch ? BRANCH_BY_ID[n.branch] : ROOT_COLORS);

/** `a` mixed towards `b` (hex colours). */
function mixHex(a: string, b: string, t: number): string {
  const p = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0')).join('')}`;
}

type NodeState = 'full' | 'learned' | 'ready' | 'open' | 'locked';

function stateOf(tree: TreeRanks, n: TreeNodeDef, points: number, reachable: (id: string) => boolean): NodeState {
  if (n.kind === 'root') return 'full';
  const ranks = ranksOf(tree, n.id);
  if (ranks >= n.ranks) return 'full';
  if (ranks > 0) return 'learned';
  if (!reachable(n.id)) return 'locked';
  return points > 0 ? 'ready' : 'open';
}

// ------------------------------------------------------------------ actions

function learnAt(el: HTMLElement, node: TreeNodeDef, all: boolean) {
  const g = useGame.getState();
  if (!learnCheck(accountOf(g), node.id).ok) return refuse(el);
  const n = g.learnNode(node.id, all ? node.ranks : 1);
  if (n <= 0) return refuse(el);
  if (node.kind === 'keystone') {
    audio.ui('keystone');
    audio.sfx(TREE_SFX.keystone, { volume: 0.7 });
  } else if (node.kind === 'notable') audio.ui('levelUp', 0.7);
  else audio.ui('learn');
  el.animate([{ filter: 'brightness(2.2)' }, { filter: 'brightness(1.4)' }, { filter: 'none' }], { duration: 360, easing: 'steps(3)' });
  popRewards(
    el,
    {},
    bonusLines(node.bonus, n).map((l) => ({ icon: TREE_BONUS[l.id].icon, text: l.text })),
  );
}

function unlearnAt(el: HTMLElement, node: TreeNodeDef) {
  const g = useGame.getState();
  if (!unlearnCheck(accountOf(g), node.id).ok || !g.unlearnNode(node.id)) return refuse(el);
  audio.ui('unlearn');
  audio.ui('coin', 0.5);
  el.animate([{ filter: 'brightness(0.4)' }, { filter: 'none' }], { duration: 300, easing: 'steps(3)' });
  popRewards(el, { skill_point: TREE.pointsPerRank });
}

// ------------------------------------------------------------------ tooltip

/** A node's tooltip: what it gives, how far along it is, and what a click does. Reads the store itself. */
function NodeTip({ id }: { id: string }) {
  const node = TREE_BY_ID[id];
  const tree = useGame((s) => s.tree);
  const currencies = useGame((s) => s.currencies);
  const level = useGame((s) => s.player.level);
  const acc = { tree, currencies, player: { level } };
  const points = currencies.skill_point;
  const ranks = ranksOf(tree, id);
  const { color } = colorsOf(node);
  if (node.kind === 'root') {
    return (
      <>
        <b style={{ color }}>{t(node.name)}</b>
        <p>{t('Where every path starts. Learn a star next to it, then grow outwards into the six branches.')}</p>
        <p className="dim">{t('{n} {currency} to spend.', { n: fmt(points), currency: t(points === 1 ? CURRENCIES.skill_point.name : CURRENCIES.skill_point.plural) })}</p>
      </>
    );
  }
  const learn = learnCheck(acc, id);
  const unlearn = unlearnCheck(acc, id);
  const way = ranks === 0 && !isReachable(tree, id) ? pathTo(tree, id).length : 0;
  const per = bonusLines(node.bonus);
  const now = bonusLines(node.bonus, ranks);
  const cost = { n: TREE.pointsPerRank, currency: t(CURRENCIES.skill_point.name) };
  return (
    <>
      <b style={{ color }}>{t(node.name)}</b>
      <p className="dim">{node.ranks > 1 ? t('{kind} · {n} / {max} ranks', { kind: nodeKind(node), n: ranks, max: node.ranks }) : ranks > 0 ? t('{kind} · learned', { kind: nodeKind(node) }) : nodeKind(node)}</p>
      {per.map((l) => (
        <p key={l.id} className={l.bad ? 'bad-text' : ''}>
          {node.ranks > 1 ? t('{bonus} per rank', { bonus: l.text }) : l.text}
        </p>
      ))}
      {node.ranks > 1 && ranks > 0 && <p className="accent-text">{t('Now: {bonuses}', { bonuses: now.map((l) => l.text).join(', ') })}</p>}
      {learn.ok ? (
        <p className="good-text">
          {node.ranks > 1
            ? node.ranks - ranks > 1
              ? t('Click to learn a rank ({n} {currency}). Shift+click: every rank you can.', cost)
              : t('Click to learn a rank ({n} {currency}).', cost)
            : t('Click to learn it ({n} {currency}).', cost)}
        </p>
      ) : (
        ranks < node.ranks && <p className="bad-text">{say(learn.reason)}.</p>
      )}
      {way > 1 && <p className="dim">{t('{n} {currency}s along the shortest way, shown on the map.', { n: way, currency: t(CURRENCIES.skill_point.name) })}</p>}
      {ranks > 0 &&
        (unlearn.ok ? (
          <p className="dim">{t('Right-click to take a rank back for {gold} Gold.', { gold: fmt(refundGold(level)) })}</p>
        ) : (
          <p className="dim">{t('Cannot be taken back: {why}.', { why: say(unlearn.reason).toLowerCase() })}</p>
        ))}
    </>
  );
}

// ------------------------------------------------------------------ map

interface NodeProps {
  node: TreeNodeDef;
  z: number;
  state: NodeState;
  ranks: number;
  onPath: boolean;
  onHover: (id: string | null) => void;
}

const TreeNode = memo(function TreeNode({ node, z, state, ranks, onPath, onHover }: NodeProps) {
  const s = ART[z];
  const size = SOCKET[node.kind] * s;
  const { color, dim } = colorsOf(node);
  const lit = state === 'full' || state === 'learned';
  const core = lit ? dim : INK;
  const ring = lit ? color : state === 'ready' ? mixHex(color, INK, 0.3) : state === 'open' ? mixHex(color, INK, 0.6) : LOCKED;
  const halo = lit && node.kind !== 'minor';
  const label = node.ranks > 1 && z >= 2 && (lit || onPath);
  const style = { left: Math.round(node.x * ZOOMS[z] - size / 2), top: Math.round(node.y * ZOOMS[z] - size / 2), width: size, height: size } as CSSProperties;
  return (
    <Tip tip={<NodeTip id={node.id} />}>
      <button
        type="button"
        className={`tn is-${node.kind} is-${state} ${onPath ? 'is-path' : ''}`}
        style={style}
        data-node={node.id}
        onMouseEnter={() => {
          audio.ui('hover', 0.6);
          onHover(node.id);
        }}
        onMouseLeave={() => onHover(null)}
        onClick={(e) => {
          if (node.kind === 'root') return;
          learnAt(e.currentTarget, node, e.shiftKey);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          if (node.kind !== 'root' && ranks > 0) unlearnAt(e.currentTarget, node);
        }}
      >
        {halo && <Mask name={`tn_${node.kind}_halo`} color={color} scale={s} className="tn-halo" style={{ left: -4 * s, top: -4 * s }} />}
        <Mask name={`tn_${node.kind}_core`} color={core} scale={s} className="tn-layer" />
        <Mask name={`tn_${node.kind}_ring`} color={ring} scale={s} className="tn-layer tn-ring" />
        <Icon name={`tn_${node.kind}_edge`} scale={s} className="tn-layer" />
        <Icon name={node.icon} scale={s} className="tn-icon" style={{ left: (size - 16 * s) / 2, top: (size - 16 * s) / 2 }} />
        {label && (
          <span className="tn-rank" style={{ top: size - 6 }}>
            {ranks}/{node.ranks}
          </span>
        )}
      </button>
    </Tip>
  );
});

function TreeMap({ view, setView, tree, points }: { view: View; setView: (fn: (v: View) => View) => void; tree: TreeRanks; points: number }) {
  const stage = useStage();
  const port = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; sx: number; sy: number; from: View; to: View; moving: boolean } | null>(null);
  const lastWheel = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const z = view.z;
  const zoom = ZOOMS[z];
  const origin = originOf(view);

  const learnedIds = useMemo(() => new Set([TREE_ROOT, ...Object.keys(tree).filter((id) => tree[id] > 0)]), [tree]);
  const reachable = useCallback((id: string) => (TREE_NEIGHBOURS[id] ?? []).some((n) => learnedIds.has(n)), [learnedIds]);
  const states = useMemo(() => Object.fromEntries(TREE_NODES.map((n) => [n.id, stateOf(tree, n, points, reachable)])) as Record<string, NodeState>, [tree, points, reachable]);
  const path = useMemo(() => new Set(hover ? pathTo(tree, hover) : []), [tree, hover]);

  const zoomTo = useCallback(
    (to: number, px = MAP.visible / 2, py = MAP.h / 2) => {
      const nz = Math.max(0, Math.min(ZOOMS.length - 1, to));
      if (nz === lastView.z) return;
      audio.ui('tick');
      // Keep the map point under the pointer where it is.
      setView((v) => {
        const mx = v.x + (px - MAP.visible / 2) / ZOOMS[v.z];
        const my = v.y + (py - MAP.h / 2) / ZOOMS[v.z];
        return clampView({ z: nz, x: mx - (px - MAP.visible / 2) / ZOOMS[nz], y: my - (py - MAP.h / 2) / ZOOMS[nz] });
      });
    },
    [setView],
  );

  // Keys: + and - zoom, 0 shows the whole tree, the arrows move.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (useUi.getState().modal || useGame.getState().away) return;
      const step = 160 / ZOOMS[lastView.z];
      if (e.key === '+' || e.key === '=') zoomTo(lastView.z + 1);
      else if (e.key === '-' || e.key === '_') zoomTo(lastView.z - 1);
      else if (e.key === '0') setView(() => WHOLE);
      else if (e.key.startsWith('Arrow')) {
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        setView((v) => clampView({ ...v, x: v.x + dx, y: v.y + dy }));
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomTo, setView]);

  const local = (e: { clientX: number; clientY: number }) => {
    const r = port.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / stage.scale, y: (e.clientY - r.top) / stage.scale };
  };

  const links = useMemo(() => {
    const on = [3, 3, 5, 6, 8][z];
    const off = [2, 2, 3, 3, 4][z];
    return TREE_LINKS.map(([a, b]) => {
      const na = TREE_BY_ID[a];
      const nb = TREE_BY_ID[b];
      const la = learnedIds.has(a);
      const lb = learnedIds.has(b);
      const { color } = colorsOf(nb.branch ? nb : na);
      const lit = la && lb;
      const walk = (path.has(a) || path.has(b)) && (path.has(a) || la) && (path.has(b) || lb);
      const stroke = walk ? '#e2fbff' : lit ? color : la || lb ? mixHex(color, INK, 0.55) : '#1b2040';
      return { key: `${a}|${b}`, x1: Math.round(na.x * zoom), y1: Math.round(na.y * zoom), x2: Math.round(nb.x * zoom), y2: Math.round(nb.y * zoom), stroke, width: lit || walk ? on : off, walk };
    });
  }, [z, zoom, learnedIds, path]);

  return (
    <div
      ref={port}
      className={`tm ${dragging ? 'is-dragging' : ''}`}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, from: view, to: view, moving: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const dx = (e.clientX - d.sx) / stage.scale;
        const dy = (e.clientY - d.sy) / stage.scale;
        if (!d.moving) {
          if (Math.hypot(dx, dy) < 6) return;
          d.moving = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          hideTip();
          setHover(null);
          setDragging(true);
        }
        d.to = clampView({ ...d.from, x: d.from.x - dx / ZOOMS[d.from.z], y: d.from.y - dy / ZOOMS[d.from.z] });
        const o = originOf(d.to);
        if (world.current) world.current.style.transform = `translate(${o.x}px, ${o.y}px)`;
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        if (!d?.moving) return;
        e.currentTarget.releasePointerCapture(e.pointerId);
        setDragging(false);
        setView(() => d.to);
      }}
      onPointerCancel={() => {
        const d = drag.current;
        drag.current = null;
        if (!d?.moving) return;
        setDragging(false);
        setView(() => d.to);
      }}
      onWheel={(e) => {
        const now = performance.now();
        if (now - lastWheel.current < 140 || e.deltaY === 0) return;
        lastWheel.current = now;
        const p = local(e);
        zoomTo(z + (e.deltaY < 0 ? 1 : -1), p.x, p.y);
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div ref={world} className="tm-world" style={{ transform: `translate(${origin.x}px, ${origin.y}px)` }}>
        <svg className="tm-links" width="1" height="1">
          {links.map((l) => (
            <line key={l.key} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={l.stroke} strokeWidth={l.width} strokeDasharray={l.walk ? `${l.width * 2} ${l.width * 2}` : undefined} />
          ))}
        </svg>
        {BRANCHES.map((b) => {
          const a = (BRANCH_ANGLE[b.id] * Math.PI) / 180;
          const r = KEYSTONE_R * zoom + LABEL_GAP;
          const side = Math.cos(a) > 0.6 ? 'is-right' : Math.cos(a) < -0.6 ? 'is-left' : '';
          return (
            <div key={b.id} className={`tm-label ${side}`} style={{ left: Math.round(Math.cos(a) * r), top: Math.round(Math.sin(a) * r), color: b.color }}>
              {t(b.name)}
            </div>
          );
        })}
        {TREE_NODES.map((n) => (
          <TreeNode key={n.id} node={n} z={z} state={states[n.id]} ranks={ranksOf(tree, n.id)} onPath={path.has(n.id)} onHover={setHover} />
        ))}
      </div>
      <div className="tm-controls">
        <Tip tip={t('Zoom out (-, or the mouse wheel)')}>
          <button type="button" className="icon-btn f-plate" disabled={z === 0} onMouseEnter={() => audio.ui('hover')} onClick={() => zoomTo(z - 1)}>
            <Icon name="minus" scale={3} />
          </button>
        </Tip>
        <span className="tm-zoom">{Math.round(zoom * 100)}%</span>
        <Tip tip={t('Zoom in (+, or the mouse wheel)')}>
          <button type="button" className="icon-btn f-plate" disabled={z === ZOOMS.length - 1} onMouseEnter={() => audio.ui('hover')} onClick={() => zoomTo(z + 1)}>
            <Icon name="plus" scale={3} />
          </button>
        </Tip>
        <Tip tip={t('The whole tree (0)')}>
          <button
            type="button"
            className="icon-btn f-plate"
            onMouseEnter={() => audio.ui('hover')}
            onClick={() => {
              audio.ui('click');
              setView(() => WHOLE);
            }}
          >
            <Icon name="menu_skilltree" scale={2} />
          </button>
        </Tip>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ side panel

function TreePanel({ tree, points, onFocus }: { tree: TreeRanks; points: number; onFocus: (b: BranchId) => void }) {
  const currencies = useGame((s) => s.currencies);
  const level = useGame((s) => s.player.level);
  const [arming, setArming] = useState(false);
  const spent = pointsSpent(tree);
  const totals = treeTotals(tree);
  const reset = resetCheck({ tree, currencies, player: { level } });

  useEffect(() => {
    if (!arming) return;
    const t = setTimeout(() => setArming(false), 4000);
    return () => clearTimeout(t);
  }, [arming]);

  const branchPoints = (b: BranchId) => TREE_NODES.reduce((a, n) => a + (n.branch === b ? ranksOf(tree, n.id) : 0), 0);
  const capped = (id: TreeBonusId, v: number) => (id in TREE.caps ? Math.min(TREE.caps[id as keyof typeof TREE.caps], v) : v);
  const groups = TREE_GROUPS.map((g) => ({
    ...g,
    lines: (Object.keys(TREE_BONUS) as TreeBonusId[]).filter((id) => TREE_BONUS[id].group === g.id && totals[id] !== 0).map((id) => ({ id, value: capped(id, totals[id]), max: capped(id, totals[id]) !== totals[id] })),
  })).filter((g) => g.lines.length > 0);

  return (
    <aside className="tp mn-pane">
      <Tip
        block
        tip={
          <>
            <b>{t(CURRENCIES.skill_point.plural)}</b>
            <p>{t(CURRENCIES.skill_point.desc)}</p>
            <p className="dim">{t('{earned} earned so far; the tree has {ranks} ranks, so choose where they go.', { earned: fmt(spent + points), ranks: fmt(TREE_RANKS) })}</p>
          </>
        }
      >
        <div className="tp-points" data-tut="tree-points">
          <Icon name={CURRENCIES.skill_point.icon} scale={4} />
          <div>
            <div className="tp-points-n">{fmt(points)}</div>
            <div className="mn-label">{t('to spend')}</div>
          </div>
          <div className="tp-points-spent">
            <T text="{n} learned" values={{ n: <b>{fmt(spent)}</b> }} />
          </div>
        </div>
      </Tip>

      <div className="mn-label tp-title">{t('Branches')}</div>
      <div className="tp-branches">
        {BRANCHES.map((b) => (
          <Tip
            key={b.id}
            block
            tip={
              <>
                <b style={{ color: b.color }}>{t(b.name)}</b>
                <p>{t(b.desc)}</p>
                <p className="dim">{t('Click to look at it.')}</p>
              </>
            }
          >
            <button
              type="button"
              className="tp-branch"
              style={{ '--c': b.color } as CSSProperties}
              onMouseEnter={() => audio.ui('hover')}
              onClick={() => {
                audio.ui('click');
                onFocus(b.id);
              }}
            >
              <Icon name={b.icon} scale={2} />
              <span className="tp-branch-name">{t(b.name)}</span>
              <span className="tp-branch-n">{branchPoints(b.id)}</span>
            </button>
          </Tip>
        ))}
      </div>

      <div className="mn-label tp-title">{t('What the tree gives')}</div>
      <div className="tp-sum">
        {groups.length === 0 && <p className="dim tp-empty">{t('Nothing yet. Learn a star next to the centre to begin.')}</p>}
        {groups.map((g) => (
          <div key={g.id} className="tp-group">
            <div className="tp-group-name">{t(g.name)}</div>
            {g.lines.map((l) => (
              <div key={l.id} className={`tp-line ${isDownside(l.id, l.value) ? 'is-bad' : ''}`}>
                <Icon name={TREE_BONUS[l.id].icon} scale={2} />
                <span>{l.max ? t('{bonus} (the most it gets)', { bonus: bonusText(l.id, l.value) }) : bonusText(l.id, l.value)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="tp-foot" data-tut="tree-foot">
        <p className="dim">{t('Click a star to learn a rank, Shift+click for every rank. Right-click takes one back for {gold} Gold. Drag to move, wheel to zoom.', { gold: fmt(refundGold(level)) })}</p>
        <Tip
          block
          tip={
            <>
              <b>{t('Reset the tree')}</b>
              <p>{t('Every rank comes back as a {currency}, to spend again as you like.', { currency: t(CURRENCIES.skill_point.name) })}</p>
              {!reset.ok && <p className="bad-text">{say(reset.reason)}.</p>}
            </>
          }
        >
          <Button
            kind={arming ? 'red' : 'ember'}
            silent
            disabled={!reset.ok}
            className="tp-reset"
            onClick={(e) => {
              if (!arming) {
                audio.ui('arm');
                setArming(true);
                return;
              }
              setArming(false);
              const el = e.currentTarget;
              const back = useGame.getState().resetTree();
              if (back <= 0) return refuse(el);
              audio.ui('unlearn');
              audio.ui('close');
              popRewards(el, { skill_point: back });
            }}
          >
            {arming ? t('Click again to reset') : t('Reset tree')} <Cost cost={{ gems: TREE.resetGems }} have={currencies} />
          </Button>
        </Tip>
      </div>
    </aside>
  );
}

// ------------------------------------------------------------------ menu

/**
 * The Skill Tree: a constellation of stars to learn, panned and zoomed like a
 * map, with the points, the branches and the sum of every bonus at the side.
 */
export function SkillTreeMenu() {
  const tree = useGame((s) => s.tree);
  const points = useGame((s) => s.currencies.skill_point);
  const [view, setViewState] = useState<View>(lastView);
  // Every change goes through here, so `lastView` is always the latest view.
  const setView = useCallback((fn: (v: View) => View) => {
    lastView = fn(lastView);
    setViewState(lastView);
  }, []);
  const focus = useCallback(
    (b: BranchId) => {
      const a = (BRANCH_ANGLE[b] * Math.PI) / 180;
      setView(() => clampView({ z: 1, x: Math.cos(a) * 720, y: Math.sin(a) * 720 }));
    },
    [setView],
  );
  return (
    <MenuScreen id="skilltree" title={t('Skill Tree')} tone="stars">
      <TreeMap view={view} setView={setView} tree={tree} points={points} />
      <TreePanel tree={tree} points={points} onFocus={focus} />
    </MenuScreen>
  );
}
