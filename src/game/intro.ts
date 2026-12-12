import { INTRO, INTRO_STAGE, type IntroBeat, type IntroLine } from '@/data/intro';
import { Battle, type BattleEvent, type UnitSpec } from '@/engine/battle';
import { hashSeed } from '@/engine/rng';
import type { ChampionProgress } from '@/engine/stats';
import { buildScripted, heroSpec } from '@/engine/waves';
import { hud, useHud } from './hud';
import type { SceneApi } from './types';

/** What the prologue needs from the UI. Each promise resolves when the player has read on. */
export interface IntroUi {
  narrate(lines: string[]): Promise<void>;
  talk(lines: IntroLine[]): Promise<void>;
  /** A hint shown while a fight runs; null clears it. */
  tip(text: string | null): void;
  done(): void;
}

/**
 * Plays the scripted prologue (data in src/data/intro.ts) with the real battle
 * engine and scene: narration, dialogue, a few fights, and the finale.
 * Nothing here touches the save; the player owns no champions yet.
 */
export class IntroDirector {
  private battle: Battle | null = null;
  private cooldowns: Record<string, number[]> = {};
  private fresh = true;
  private disposed = false;
  private bossUid = '';

  constructor(
    private scene: SceneApi,
    private ui: IntroUi,
  ) {
    scene.onPick = (uid) => this.mark(uid);
    scene.setSpeed(1);
  }

  dispose() {
    this.disposed = true;
    this.scene.onPick = null;
    this.scene.skip(true);
    this.ui.tip(null);
  }

  async run() {
    try {
      for (const [i, beat] of INTRO.beats.entries()) {
        if (this.disposed) return;
        await this.play(beat, i);
      }
    } catch (err) {
      console.error('[intro]', err);
    }
    if (!this.disposed) this.ui.done();
  }

  mark(uid: string) {
    const b = this.battle;
    if (!b) return;
    const clear = useHud.getState().marked === uid;
    const u = b.units.find((x) => x.uid === uid);
    if (!clear && (b.outcome !== 'ongoing' || !u || u.side !== 'enemy' || !u.alive)) return;
    const next = clear ? null : uid;
    b.marked = next;
    hud.setMarked(next);
    this.scene.setMarked(next);
  }

  private async play(beat: IntroBeat, index: number) {
    switch (beat.kind) {
      case 'narration':
        return this.ui.narrate(beat.lines);
      case 'talk':
        if (this.fresh) await this.arrive();
        return this.ui.talk(beat.lines);
      case 'fight':
        return this.fight(beat, index);
      case 'cataclysm':
        return this.scene.cataclysm(this.bossUid, beat.title, beat.sub);
    }
  }

  private squad(): UnitSpec[] {
    const progress: ChampionProgress = { level: INTRO.level, xp: 0, stars: INTRO.stars, awaken: 0, skillLv: [0, 0] };
    return INTRO.squad.map((id, i) => heroSpec(id, progress, i, this.cooldowns[id]));
  }

  /** The raiders walk into the vault before anyone speaks. */
  private async arrive() {
    const heroes = this.squad();
    hud.begin(heroes, [], 'normal');
    await this.scene.enterWave({ heroes, enemies: [], backdrop: INTRO_STAGE.backdrop, kind: 'normal', fresh: true });
    this.fresh = false;
  }

  private async fight(beat: Extract<IntroBeat, { kind: 'fight' }>, index: number) {
    const heroes = this.squad();
    const plan = buildScripted(INTRO_STAGE, beat.enemies, beat.mult, hashSeed('intro', index));
    const battle = new Battle({ heroes, enemies: plan.enemies, seed: plan.seed });
    this.battle = battle;
    hud.begin(heroes, plan.enemies, plan.kind, plan.bossName);
    this.scene.setMarked(null);

    await this.scene.enterWave({ heroes, enemies: plan.enemies, backdrop: INTRO_STAGE.backdrop, kind: plan.kind, bossName: plan.bossName, fresh: this.fresh });
    this.fresh = false;
    if (this.disposed) return;

    this.ui.tip(beat.tip ?? null);
    hud.phase('fight');
    await this.show(battle, battle.start());
    const boss = battle.units.find((u) => u.rank === 'boss' || u.rank === 'midboss');
    if (boss) this.bossUid = boss.uid;
    let turns = 0;
    while (battle.outcome === 'ongoing' && !this.disposed) {
      const u = beat.until;
      if (u && (turns >= u.turns || (boss && boss.hp <= boss.maxHp * u.bossHpBelow) || battle.units.some((h) => h.side === 'hero' && !h.alive))) break;
      await this.show(battle, battle.nextTurn());
      turns++;
    }
    this.ui.tip(null);
    if (this.disposed) return;

    for (const u of battle.units) if (u.side === 'hero') this.cooldowns[u.defId] = [...u.cooldowns];
    if (battle.outcome === 'win') {
      hud.phase('victory');
      await this.scene.victory({ heroXp: 0, levelUps: [], boss: false });
    }
  }

  private async show(battle: Battle, events: BattleEvent[]) {
    await this.scene.play(events, (ev) => {
      hud.apply(ev);
      if (ev.t === 'death' && useHud.getState().marked === ev.uid) hud.setMarked(null);
      return undefined;
    });
    if (!this.disposed) hud.sync(battle);
  }
}
