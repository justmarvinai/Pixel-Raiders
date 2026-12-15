import { create } from 'zustand';
import type { RaidId } from '@/data/raids';
import type { Battle, BattleEvent } from '@/engine/battle';
import { activeRaidBattle, bossDamage, raidBeaten, raidBossUid, type RaidResult } from '@/engine/raids';
import { hud } from './hud';
import { useGame } from './store';
import { t } from './text';
import type { SceneApi } from './types';

export type RaidPhase = 'enter' | 'fight' | 'end';

/** The raid screen's readout, kept in step with the animation like the battle HUD. */
export interface RaidHud {
  id: RaidId | null;
  phase: RaidPhase;
  /** Damage the boss has taken so far, as shown. */
  damage: number;
  /** The same, by the champion (uid) who dealt it. */
  dealt: Record<string, number>;
  /** Turns the boss has taken, as shown. */
  bossTurns: number;
  /** Stacks of Fury on the boss, as shown. */
  fury: number;
  paused: boolean;
  /** The try is being fought to its end at once. */
  skipping: boolean;
  /** What the try paid, once it is over. */
  result: RaidResult | null;
}

export const useRaid = create<RaidHud>()(() => ({ id: null, phase: 'enter', damage: 0, dealt: {}, bossTurns: 0, fury: 0, paused: false, skipping: false, result: null }));

/**
 * Plays the active raid try (spent in the Raids menu) on the scene: the squad
 * takes its rows, the boss lands, then turn by turn until the squad falls or
 * the boss does, and the try is paid. Skip fights the rest at once; the same
 * seed and formation give the same result either way.
 */
export class RaidDirector {
  private disposed = false;
  private paused = false;
  private skipping = false;
  private resume: (() => void)[] = [];
  private unsubscribe: () => void;

  constructor(private scene: SceneApi) {
    scene.onPick = null;
    scene.setSpeed(useGame.getState().settings.speed);
    this.unsubscribe = useGame.subscribe((s, prev) => {
      if (s.settings.speed !== prev.settings.speed) scene.setSpeed(s.settings.speed);
    });
  }

  dispose() {
    this.disposed = true;
    this.unsubscribe();
    for (const go of this.resume.splice(0)) go();
    this.scene.skip(true);
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    useRaid.setState({ paused });
    hud.setPaused(paused);
    if (!paused) for (const go of this.resume.splice(0)) go();
  }

  /** Fight the rest of the try at once: only once the boss has been beaten (a first kill is watched to the end). */
  skip() {
    const { id, phase } = useRaid.getState();
    if (this.skipping || phase === 'end' || !id || !raidBeaten(useGame.getState().raids, id)) return;
    this.skipping = true;
    useRaid.setState({ skipping: true });
    this.scene.skip(true);
    this.setPaused(false);
  }

  private async hold() {
    while (this.paused && !this.skipping && !this.disposed) await new Promise<void>((r) => this.resume.push(r));
  }

  async run() {
    const g = useGame.getState();
    const fight = activeRaidBattle(g, g.raids);
    if (!fight) {
      useRaid.setState({ phase: 'end', result: null });
      return;
    }
    const { raid, heroes, boss, battle } = fight;
    const uid = raidBossUid(raid);
    useRaid.setState({ id: raid.id, phase: 'enter', damage: 0, dealt: {}, bossTurns: 0, fury: 0, paused: false, skipping: false, result: null });
    hud.begin(heroes, [boss], 'raid', raid.boss.name);

    await this.scene.enterWave({ heroes, enemies: [boss], backdrop: raid.backdrop, kind: 'raid', bossName: raid.boss.name, bossTitle: raid.title, fresh: true });
    if (this.disposed) return;
    hud.phase('fight');
    useRaid.setState({ phase: 'fight' });

    // The engine's own count is what the chest is paid on; the readout follows the animation.
    let damage = 0;
    const dealt: Record<string, number> = {};
    const step = async (events: BattleEvent[]) => {
      damage += bossDamage(events, uid, dealt);
      if (!this.skipping) await this.show(battle, events, uid);
    };
    await this.hold();
    await step(battle.start());
    while (battle.outcome === 'ongoing' && !this.disposed) {
      await this.hold();
      if (this.disposed) return;
      await step(battle.nextTurn());
    }
    if (this.disposed) return;

    const killed = battle.outcome === 'win';
    if (this.skipping) {
      hud.sync(battle);
      useRaid.setState({ damage, dealt: { ...dealt }, bossTurns: battle.unit(uid).turns, fury: battle.unit(uid).statuses.find((s) => s.id === 'raidEnrage')?.stacks ?? 0 });
    } else if (killed) {
      hud.phase('victory');
      await this.scene.victory({ heroXp: 0, levelUps: [], boss: true });
    } else {
      hud.phase('defeat');
      await this.scene.defeat(t('The squad has fallen. {boss} took the full blow of the try.', { boss: t(raid.boss.name) }));
    }
    if (this.disposed) return;
    const result = useGame.getState().endRaid(raid.id, damage, killed);
    useRaid.setState({ phase: 'end', damage, result });
  }

  private async show(battle: Battle, events: BattleEvent[], uid: string) {
    await this.scene.play(events, (ev) => {
      hud.apply(ev);
      if ((ev.t === 'hit' && ev.target === uid) || (ev.t === 'dot' && ev.uid === uid)) {
        const by = ev.source;
        useRaid.setState((s) => ({ damage: s.damage + ev.amount, dealt: { ...s.dealt, [by]: (s.dealt[by] ?? 0) + ev.amount } }));
      }
      else if (ev.t === 'turn' && ev.uid === uid) useRaid.setState((s) => ({ bossTurns: s.bossTurns + 1 }));
      else if (ev.t === 'status' && ev.target === uid && ev.status === 'raidEnrage' && ev.result === 'applied') useRaid.setState({ fury: ev.stacks });
      return undefined;
    });
    if (!this.skipping) hud.sync(battle);
  }
}
