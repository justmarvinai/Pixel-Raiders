import { create } from 'zustand';
import type { Battle, BattleEvent, Unit, UnitSpec } from '@/engine/battle';
import type { WaveKind } from '@/engine/waves';
import type { HudUnit, Phase } from './types';

/** Live battle readout for the UI. Updated as events are shown, so it never runs ahead of the animation. */
export interface HudState {
  phase: Phase;
  kind: WaveKind;
  bossName: string | null;
  units: Record<string, HudUnit>;
  heroes: string[];
  enemies: string[];
  active: string | null;
  marked: string | null;
  paused: boolean;
}

export const useHud = create<HudState>()(() => ({
  phase: 'boot',
  kind: 'normal',
  bossName: null,
  units: {},
  heroes: [],
  enemies: [],
  active: null,
  marked: null,
  paused: false,
}));

const fromSpec = (u: UnitSpec): HudUnit => ({
  uid: u.uid,
  defId: u.defId,
  name: u.name,
  side: u.side,
  rank: u.rank,
  element: u.element,
  hp: u.stats.hp,
  maxHp: u.stats.hp,
  shield: 0,
  tm: 0,
  alive: true,
  cooldowns: u.skills.map((_, i) => u.cooldowns?.[i] ?? 0),
  statuses: [],
});

const fromUnit = (b: Battle, u: Unit): HudUnit => ({
  uid: u.uid,
  defId: u.defId,
  name: u.name,
  side: u.side,
  rank: u.rank,
  element: u.element,
  hp: u.hp,
  maxHp: u.maxHp,
  shield: b.shieldOf(u),
  tm: Math.round(u.tm),
  alive: u.alive,
  cooldowns: [...u.cooldowns],
  statuses: u.statuses.map((s) => ({ id: s.id, stacks: s.stacks, turns: s.turns })),
});

const patch = (uid: string, p: Partial<HudUnit>) =>
  useHud.setState((s) => (s.units[uid] ? { units: { ...s.units, [uid]: { ...s.units[uid], ...p } } } : s));

export const hud = {
  begin(heroes: UnitSpec[], enemies: UnitSpec[], kind: WaveKind, bossName?: string) {
    useHud.setState({
      phase: 'travel',
      kind,
      bossName: bossName ?? null,
      units: Object.fromEntries([...heroes, ...enemies].map((u) => [u.uid, fromSpec(u)])),
      heroes: heroes.map((u) => u.uid),
      enemies: enemies.map((u) => u.uid),
      active: null,
      marked: null,
    });
  },

  phase(phase: Phase) {
    useHud.setState({ phase, ...(phase === 'fight' ? {} : { active: null }) });
  },

  /** Authoritative snapshot; safe whenever the animation has caught up with the engine. */
  sync(b: Battle) {
    useHud.setState({ units: Object.fromEntries(b.units.map((u) => [u.uid, fromUnit(b, u)])) });
  },

  /** Incremental update for one event, at the moment it is shown. */
  apply(ev: BattleEvent) {
    switch (ev.t) {
      case 'turn':
        useHud.setState((s) => ({
          active: ev.uid,
          units: Object.fromEntries(Object.entries(s.units).map(([uid, u]) => [uid, { ...u, tm: ev.meters[uid] ?? u.tm }])),
        }));
        break;
      case 'hit':
        patch(ev.target, { hp: ev.hpAfter, shield: ev.shieldAfter });
        break;
      case 'dot':
        patch(ev.uid, { hp: ev.hpAfter });
        break;
      case 'heal':
        patch(ev.target, { hp: ev.hpAfter });
        break;
      case 'shield':
        patch(ev.target, { shield: ev.shieldAfter });
        break;
      case 'status': {
        if (ev.result !== 'applied') break;
        const u = useHud.getState().units[ev.target];
        if (!u) break;
        const rest = u.statuses.filter((s) => s.id !== ev.status);
        patch(ev.target, { statuses: [...rest, { id: ev.status, stacks: ev.stacks, turns: ev.turns }] });
        break;
      }
      case 'statusEnd': {
        const u = useHud.getState().units[ev.uid];
        if (u) patch(ev.uid, { statuses: u.statuses.filter((s) => s.id !== ev.status), ...(ev.status === 'shield' ? { shield: 0 } : {}) });
        break;
      }
      case 'cleanse': {
        const u = useHud.getState().units[ev.uid];
        if (u) patch(ev.uid, { statuses: u.statuses.filter((s) => !ev.removed.includes(s.id)) });
        break;
      }
      case 'tm': {
        const u = useHud.getState().units[ev.uid];
        if (u) patch(ev.uid, { tm: Math.max(0, Math.min(100, u.tm + ev.delta)) });
        break;
      }
      case 'actionEnd':
        patch(ev.uid, { cooldowns: ev.cooldowns });
        break;
      case 'death':
        patch(ev.uid, { alive: false, hp: 0, tm: 0, statuses: [], shield: 0 });
        break;
      case 'revive':
        patch(ev.uid, { alive: true, hp: ev.hpAfter, statuses: [] });
        break;
      default:
        break;
    }
  },

  setMarked(uid: string | null) {
    useHud.setState({ marked: uid });
  },
  setPaused(paused: boolean) {
    useHud.setState({ paused });
  },
};
