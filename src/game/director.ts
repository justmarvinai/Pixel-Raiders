import { BALANCE } from '@/data/balance';
import type { Drops } from '@/data/currencies';
import { CURRENT_MILESTONE, FEATURES, featureOpen } from '@/data/features';
import { TRAINING_BACKDROP, cycleLook, stageAt } from '@/data/stages';
import { TIPS } from '@/data/tutorial';
import type { GearRarity } from '@/data/types';
import { Battle, type BattleEvent } from '@/engine/battle';
import { gearOf } from '@/engine/account';
import { artifactOf } from '@/engine/artifacts';
import { advance, applyRules, killGold, retryPowerGain, trainingRewards, waveRewards } from '@/engine/progression';
import { Rng, hashSeed } from '@/engine/rng';
import { treeTotals } from '@/engine/skilltree';
import { buildTraining, buildWave, heroSpec, type WavePlan } from '@/engine/waves';
import { fmt, stageTitle } from './format';
import { hud, useHud } from './hud';
import { maxSpeed } from './save';
import { saveNow, teamPower, useGame, type GrantResult } from './store';
import { t, tn } from './text';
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
  private paused = false;
  private resume: (() => void)[] = [];
  private unsubscribe: () => void;

  constructor(private scene: SceneApi) {
    scene.onPick = (uid) => this.mark(uid);
    scene.setSpeed(useGame.getState().settings.speed);
    this.unsubscribe = useGame.subscribe((s, prev) => {
      if (s.settings.speed !== prev.settings.speed) scene.setSpeed(s.settings.speed);
      if (s.settings.autoSkills !== prev.settings.autoSkills) this.setAutoSkills(s.settings.autoSkills);
    });
  }

  dispose() {
    this.disposed = true;
    this.setPaused(false);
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

  /** Auto skills on: the squad decides again and anything armed is dropped. Off: the player arms each cast. */
  private setAutoSkills(auto: boolean) {
    if (this.battle) {
      this.battle.autoSkills = auto;
      if (auto) this.battle.armed = {};
    }
    if (auto) hud.clearArmed();
    else hud.tip('manualSkills', useGame.getState().seeTip('manualSkills'));
  }

  /**
   * Arm a champion's skill, or take it back if it is armed (auto skills off).
   * The cast happens on the champion's next turn the skill is ready, in this
   * wave or a later one. Returns whether the skill is armed now.
   */
  armSkill(heroId: string, slot: number): boolean {
    const b = this.battle;
    const uid = `h:${heroId}`;
    if (!b || useGame.getState().settings.autoSkills) return false;
    const on = useHud.getState().armed[uid] !== slot;
    if (!b.arm(uid, on ? slot : null)) return false;
    hud.setArmed(uid, on ? slot : null);
    return on;
  }

  /**
   * Pausing never freezes the picture: whatever is being animated plays out,
   * then the squads stand idle until the battle is resumed.
   */
  setPaused(paused: boolean) {
    hud.setPaused(paused);
    this.paused = paused;
    if (!paused) for (const go of this.resume.splice(0)) go();
  }

  /** Resolves at once, or when the battle is resumed. */
  private async hold() {
    while (this.paused && !this.replace && !this.disposed) await new Promise<void>((r) => this.resume.push(r));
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
    const tree = treeTotals(g.tree);
    const heroes = team.map((id, i) => heroSpec(id, g.heroes[id], i, { cooldowns: BALANCE.wave.carryCooldowns ? this.cooldowns[id] : undefined, gear: gearOf(g, id), tree, artifact: artifactOf(g, id) }));
    // Skills armed by hand and not cast yet carry into the next wave.
    const battle = new Battle({ heroes, enemies: plan.enemies, seed: plan.seed + this.attempt, autoSkills: g.settings.autoSkills, armed: this.battle?.armed });

    this.battle = battle;
    this.replace = false;
    this.scene.skip(false);
    hud.begin(heroes, plan.enemies, plan.kind, plan.bossName);
    this.scene.setMarked(null);

    await this.scene.enterWave({
      heroes,
      enemies: plan.enemies,
      backdrop: training ? TRAINING_BACKDROP : stageAt(stage).def.backdrop,
      look: training ? undefined : cycleLook(stageAt(stage).cycle),
      kind: plan.kind,
      bossName: plan.bossName,
      fresh: this.fresh,
    });
    this.fresh = false;
    if (this.replace || this.disposed) return;

    hud.phase('fight');
    if (!training && stageAt(stage).def.affinity !== 'rift') hud.tip('affinity', g.seeTip('affinity'));
    await this.hold();
    await this.show(battle, battle.start(), stage, wave);
    while (battle.outcome === 'ongoing' && !this.replace && !this.disposed) {
      await this.hold();
      if (this.replace || this.disposed) break;
      await this.show(battle, battle.nextTurn(), stage, wave);
    }
    if (this.replace || this.disposed) return;

    for (const u of battle.units) if (u.side === 'hero') this.cooldowns[u.defId] = [...u.cooldowns];

    if (battle.outcome === 'win') {
      if (training) await this.trainingRoundDone(stage, wave, team);
      else await this.waveCleared(stage, wave, team, plan);
    } else {
      await this.wiped(training, battle.enemyHpLeft());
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
      const g = useGame.getState();
      const gold = Math.round(killGold(stage, wave, u.rank) * g.mods().gold);
      if (gold > 0) g.addCurrency('gold', gold);
      g.bump(u.rank === 'dummy' ? 'dummies' : 'kills');
      return { gold };
    });
    if (!this.replace) hud.sync(battle);
  }

  /** Tell the player about materials picked up, commander levels gained and the features they open. */
  private announce(drops: Drops, res: GrantResult) {
    hud.loot(drops);
    if (res.playerLevels > 0) {
      const g = useGame.getState();
      hud.toast('xp', t('Commander level {level}', { level: g.player.level }), 'level');
      for (const f of FEATURES) {
        const at = f.level ?? 1;
        if (f.milestone > CURRENT_MILESTONE || at <= g.player.level - res.playerLevels || at > g.player.level) continue;
        hud.toast(f.icon, t('{name} unlocked', { name: t(f.name) }), 'level');
        if (f.id in TIPS) hud.tip(f.id, g.seeTip(f.id));
      }
    }
    hud.loot(res.gifts);
  }

  private levelUps(heroLevels: Record<string, number>): LevelUp[] {
    const heroes = useGame.getState().heroes;
    return Object.keys(heroLevels).map((id) => ({ uid: `h:${id}`, level: heroes[id].level }));
  }

  private async waveCleared(stage: number, wave: number, team: string[], plan: WavePlan) {
    const g = useGame.getState();
    const rewards = applyRules(waveRewards(stage, wave), g.mods(), new Rng(hashSeed('loot', g.createdAt, g.stats.waves)));
    const res = g.grant(rewards, team);
    this.announce(rewards.drops, res);
    const gear = this.dropGear(stage, plan);
    g.bump('waves');
    if (plan.kind === 'elite') g.bump('elites');
    const boss = plan.kind === 'boss' || plan.kind === 'midboss';
    if (boss) {
      g.bump('bosses');
      hud.tip('starstones', g.seeTip('starstones'));
    }

    hud.phase('victory');
    await this.scene.victory({ heroXp: rewards.heroXp, levelUps: this.levelUps(res.heroLevels), boss, gear });

    const next = advance(stage, wave);
    const run = useGame.getState().run;
    const better = next.stage > run.bestStage || (next.stage === run.bestStage && next.wave > run.bestWave);
    const fastest = maxSpeed(useGame.getState());
    useGame.getState().patchRun({ ...next, ...(better ? { bestStage: next.stage, bestWave: next.wave } : {}) });
    const faster = maxSpeed(useGame.getState());
    if (faster > fastest) hud.toast('speed', t('Speed x{speed} unlocked', { speed: faster }), 'level');
    if (next.stage > stage) {
      const { cycle } = stageAt(next.stage);
      const title = stageTitle(next.stage);
      hud.toast('menu_battle', cycle > 1 ? t('Stage {stage}: {title}, {look}', { stage: next.stage, title, look: t(cycleLook(cycle).name) }) : t('Stage {stage}: {title}', { stage: next.stage, title }), 'level');
    }
  }

  /** Gear from a cleared wave, once the Inventory is open. Returns the rarities kept, for the scene. */
  private dropGear(stage: number, plan: WavePlan): GearRarity[] {
    const g = useGame.getState();
    if (plan.kind === 'training' || !featureOpen('inventory', g.player.level)) return [];
    const drop = g.dropGear(stage, plan.kind);
    for (const item of drop.kept) hud.gear(item);
    if (drop.sold.length > 0) hud.toast('gold', tn(drop.sold.length, 'Sold {n} item: +{gold} Gold', 'Sold {n} items: +{gold} Gold', { gold: fmt(drop.gold) }));
    if (drop.kept.length > 0) hud.tip('gear', g.seeTip('gear'));
    return drop.kept.map((item) => item.rarity);
  }

  private async trainingRoundDone(stage: number, wave: number, team: string[]) {
    const g = useGame.getState();
    const rewards = trainingRewards(stage, wave, g.mods());
    const res = g.grant(rewards, team);
    this.announce(rewards.drops, res);
    g.bump('trainingRounds');
    const round = g.run.trainingRound + 1;

    hud.phase('victory');
    await this.scene.victory({ heroXp: rewards.heroXp, levelUps: this.levelUps(res.heroLevels), boss: false });

    const now = useGame.getState();
    const t = BALANCE.training;
    const stronger = teamPower(now) >= now.run.powerAtDefeat * (1 + now.run.retryGain);
    if (now.run.mode === 'training' && now.run.autoRetry && (stronger || round >= t.autoRetryRounds)) {
      now.patchRun({ mode: 'push', trainingRound: 0 });
      this.fresh = true;
      this.cooldowns = {};
    } else {
      now.patchRun({ trainingRound: round });
    }
  }

  private async wiped(training: boolean, hpLeft: number) {
    const g = useGame.getState();
    this.attempt++;
    this.fresh = true;
    this.cooldowns = {};
    if (!training) {
      hud.tip('training', g.seeTip('training'));
      g.bump('wipes');
      g.patchRun({ mode: 'training', trainingRound: 0, powerAtDefeat: teamPower(g), retryGain: retryPowerGain(hpLeft, g.mods()) });
    } else {
      g.patchRun({ trainingRound: g.run.trainingRound + 1 });
    }
    hud.phase('defeat');
    await this.scene.defeat();
  }
}
