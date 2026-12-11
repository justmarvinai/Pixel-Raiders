import { BALANCE } from '@/data/balance';
import { TRAINING_BACKDROP, stageAt } from '@/data/stages';
import { Battle, type BattleEvent } from '@/engine/battle';
import { advance, killGold, trainingRewards, waveRewards } from '@/engine/progression';
import { buildTraining, buildWave, heroSpec, type WavePlan } from '@/engine/waves';
import { hud, useHud } from './hud';
import { saveNow, teamPower, useGame } from './store';
import type { LevelUp, SceneApi } from './types';

/**
 * Runs the endless loop: build a wave, let the engine resolve it turn by turn,
 * hand the events to the scene, pay out, move on. On a wipe it drops into
 * training mode until the player (or auto-retry) pushes again.
 *
 * The engine resolves instantly; the only thing this waits on is the scene.
 */
export class BattleDirector {
  private battle: Battle | null = null;
  /** Cooldowns carried from wave to wave, by champion id. */
  private cooldowns: Record<string, number[]> = {};
  private fresh = true;
  private replace = false;
  private disposed = false;
  private attempt = 0;
  private unsubscribe: () => void;

  constructor(private scene: SceneApi) {
    scene.onPick = (uid) => this.mark(uid);
    scene.setSpeed(useGame.getState().settings.speed);
    this.unsubscribe = useGame.subscribe((s, prev) => {
      if (s.settings.speed !== prev.settings.speed) scene.setSpeed(s.settings.speed);
    });
  }

  dispose() {
    this.disposed = true;
    this.unsubscribe();
    this.scene.onPick = null;
    this.scene.skip(true);
  }

  async run() {
    while (!this.disposed) {
      try {
        await this.wave();
      } catch (err) {
        console.error('[director]', err);
        await new Promise((r) => setTimeout(r, 1000));
        this.fresh = true;
      }
    }
  }

  // ------------------------------------------------------------- controls

  /** Toggle the focus target. */
  mark(uid: string) {
    const b = this.battle;
    if (!b) return;
    // The rules run a turn ahead of the screen, so clearing a mark must always work.
    const clear = useHud.getState().marked === uid;
    const u = b.units.find((x) => x.uid === uid);
    if (!clear && (b.outcome !== 'ongoing' || !u || u.side !== 'enemy' || !u.alive)) return;
    const next = clear ? null : uid;
    b.marked = next;
    hud.setMarked(next);
    this.scene.setMarked(next);
  }

  setPaused(paused: boolean) {
    hud.setPaused(paused);
    this.scene.setPaused(paused);
  }

  /** Leave training and try the wall again. */
  retry() {
    const g = useGame.getState();
    if (g.run.mode !== 'training') return;
    g.patchRun({ mode: 'push', trainingRound: 0 });
    this.restart();
  }

  /** Throw away the current wave and rebuild it (squad or progress changed under us). */
  restart() {
    this.replace = true;
    this.fresh = true;
    this.cooldowns = {};
    this.setPaused(false);
    this.scene.skip(true);
  }

  // ----------------------------------------------------------------- loop

  private async wave() {
    const g = useGame.getState();
    const { stage, wave, mode, trainingRound } = g.run;
    const training = mode === 'training';
    const plan: WavePlan = training ? buildTraining(stage, wave, trainingRound) : buildWave(stage, wave);
    const team = g.team;
    const heroes = team.map((id, i) => heroSpec(id, g.heroes[id], i, BALANCE.wave.carryCooldowns ? this.cooldowns[id] : undefined));
    const battle = new Battle({ heroes, enemies: plan.enemies, seed: plan.seed + this.attempt });

    this.battle = battle;
    this.replace = false;
    this.scene.skip(false);
    hud.begin(heroes, plan.enemies, plan.kind, plan.bossName);
    this.scene.setMarked(null);

    await this.scene.enterWave({
      heroes,
      enemies: plan.enemies,
      backdrop: training ? TRAINING_BACKDROP : stageAt(stage).def.backdrop,
      kind: plan.kind,
      bossName: plan.bossName,
      fresh: this.fresh,
    });
    this.fresh = false;
    if (this.replace || this.disposed) return;

    hud.phase('fight');
    await this.show(battle, battle.start(), stage, wave);
    while (battle.outcome === 'ongoing' && !this.replace && !this.disposed) {
      await this.show(battle, battle.nextTurn(), stage, wave);
    }
    if (this.replace || this.disposed) return;

    for (const u of battle.units) if (u.side === 'hero') this.cooldowns[u.defId] = [...u.cooldowns];

    if (battle.outcome === 'win') {
      if (training) await this.trainingRoundDone(stage, wave, team);
      else await this.waveCleared(stage, wave, team, plan);
    } else {
      await this.wiped(training);
    }
    saveNow();
  }

  private async show(battle: Battle, events: BattleEvent[], stage: number, wave: number) {
    await this.scene.play(events, (ev) => {
      hud.apply(ev);
      if (ev.t !== 'death') return undefined;
      const u = battle.unit(ev.uid);
      if (u.side !== 'enemy') return undefined;
      if (useHud.getState().marked === ev.uid) hud.setMarked(null);
      const gold = killGold(stage, wave, u.rank);
      const g = useGame.getState();
      if (gold > 0) g.addCurrency('gold', gold);
      if (u.rank !== 'dummy') g.bump('kills');
      return { gold };
    });
    if (!this.replace) hud.sync(battle);
  }

  private levelUps(heroLevels: Record<string, number>): LevelUp[] {
    const heroes = useGame.getState().heroes;
    return Object.keys(heroLevels).map((id) => ({ uid: `h:${id}`, level: heroes[id].level }));
  }

  private async waveCleared(stage: number, wave: number, team: string[], plan: WavePlan) {
    const g = useGame.getState();
    const rewards = waveRewards(stage, wave);
    const res = g.grant(rewards, team);
    g.bump('waves');
    const boss = plan.kind === 'boss' || plan.kind === 'midboss';
    if (boss) g.bump('bosses');

    hud.phase('victory');
    await this.scene.victory({ heroXp: rewards.heroXp, levelUps: this.levelUps(res.heroLevels), boss });

    const next = advance(stage, wave);
    const run = useGame.getState().run;
    const better = next.stage > run.bestStage || (next.stage === run.bestStage && next.wave > run.bestWave);
    useGame.getState().patchRun({ ...next, ...(better ? { bestStage: next.stage, bestWave: next.wave } : {}) });
  }

  private async trainingRoundDone(stage: number, wave: number, team: string[]) {
    const g = useGame.getState();
    const rewards = trainingRewards(stage, wave);
    const res = g.grant(rewards, team);
    const round = g.run.trainingRound + 1;

    hud.phase('victory');
    await this.scene.victory({ heroXp: rewards.heroXp, levelUps: this.levelUps(res.heroLevels), boss: false });

    const now = useGame.getState();
    const t = BALANCE.training;
    const stronger = teamPower(now) >= now.run.powerAtDefeat * (1 + t.autoRetryPowerGain);
    if (now.run.mode === 'training' && now.run.autoRetry && (stronger || round >= t.autoRetryRounds)) {
      now.patchRun({ mode: 'push', trainingRound: 0 });
      this.fresh = true;
      this.cooldowns = {};
    } else {
      now.patchRun({ trainingRound: round });
    }
  }

  private async wiped(training: boolean) {
    const g = useGame.getState();
    this.attempt++;
    this.fresh = true;
    this.cooldowns = {};
    if (!training) {
      g.bump('wipes');
      g.patchRun({ mode: 'training', trainingRound: 0, powerAtDefeat: teamPower(g) });
    } else {
      g.patchRun({ trainingRound: g.run.trainingRound + 1 });
    }
    hud.phase('defeat');
    await this.scene.defeat();
  }
}
