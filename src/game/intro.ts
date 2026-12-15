import { INTRO, INTRO_STAGE, INTRO_TIMING, type Bark, type FocusLesson, type IntroBeat, type IntroLine, type StoryPanel } from '@/data/intro';
import { Battle, type BattleEvent, type UnitSpec } from '@/engine/battle';
import { hashSeed } from '@/engine/rng';
import type { ChampionProgress } from '@/engine/stats';
import { buildScripted, heroSpec } from '@/engine/waves';
import { hud, useHud } from './hud';
import { t } from './text';
import type { IntroSceneApi } from './types';

type FightBeat = Extract<IntroBeat, { kind: 'fight' }>;

/** What the prologue needs from the UI. Each promise resolves when the player has read on. */
export interface IntroUi {
  /** Illustrated story panels; resolves after the last caption. */
  story(panels: StoryPanel[]): Promise<void>;
  /** A chamber's title card; resolves once it has faded away. */
  chamber(numeral: string, name: string): Promise<void>;
  /** Dialogue; `onLine` fires as each line starts. */
  talk(lines: IntroLine[], onLine: (line: IntroLine) => void): Promise<void>;
  /** Words out of the dark; `onLine` fires as each one lands. */
  voice(lines: string[], onLine: () => void): Promise<void>;
  /** A hint shown while a fight runs; null clears it. */
  tip(text: string | null): void;
  music(id: string): void;
  done(): void;
}

/** The squad as it fights in the prologue: veterans, whose cooldowns carry from fight to fight. */
export function introSquad(cooldowns: Record<string, number[]> = {}): UnitSpec[] {
  const progress: ChampionProgress = { level: INTRO.level, xp: 0, stars: INTRO.stars, awaken: 0, skillLv: [0, 0] };
  return INTRO.squad.map((id, i) => heroSpec(id, progress, i, { cooldowns: cooldowns[id] }));
}

/** A prologue fight, ready to run. `index` is the beat's place in the script (it seeds the fight). */
export function introBattle(beat: FightBeat, index: number, cooldowns: Record<string, number[]> = {}) {
  const heroes = introSquad(cooldowns);
  const plan = buildScripted(INTRO_STAGE, beat.enemies, beat.mult, hashSeed('intro', index));
  return { heroes, plan, battle: new Battle({ heroes, enemies: plan.enemies, seed: plan.seed }) };
}

/** Whether a scripted fight stops before the engine would end it (the finale never lets the squad win). */
export function introCutShort(beat: FightBeat, battle: Battle, turns: number): boolean {
  const u = beat.until;
  if (!u) return false;
  const boss = battle.units.find((x) => x.rank === 'boss' || x.rank === 'midboss');
  return turns >= u.turns || (!!boss && boss.hp <= boss.maxHp * u.bossHpBelow) || battle.units.some((h) => h.side === 'hero' && !h.alive);
}

/** Every emote the script shows, so the scene can load them up front. */
const emotes = (beats: IntroBeat[]) => [...new Set(beats.flatMap((b) => (b.kind === 'talk' ? b.lines.flatMap((l) => (l.emote ? [l.emote] : [])) : [])))];

/** Fires each of a fight's barks once, when its moment comes. */
class Barks {
  private left: Bark[];

  constructor(
    barks: Bark[],
    private battle: Battle,
    private say: (uid: string, text: string) => void,
  ) {
    this.left = [...barks];
  }

  fire(on: Bark['on'], uid?: string) {
    const i = this.left.findIndex((b) => b.on === on && (uid === undefined || `h:${b.who}` === uid));
    if (i < 0) return;
    const [b] = this.left.splice(i, 1);
    this.say(`h:${b.who}`, b.text);
  }

  /** Called as each event becomes visible. */
  see(ev: BattleEvent) {
    if (ev.t === 'actionStart' && ev.slot > 0 && !ev.counter) this.fire('skill', ev.uid);
    else if (ev.t === 'death' && ev.killer) this.fire('kill', ev.killer);
    else if (ev.t === 'hit') {
      const u = this.battle.units.find((x) => x.uid === ev.target);
      if (u && u.side === 'hero' && ev.hpAfter > 0 && ev.hpAfter < u.maxHp / 2) this.fire('hurt', ev.target);
    }
  }
}

/**
 * Plays the scripted prologue (data in src/data/intro.ts) with the real battle
 * engine and scene: story panels, three chambers with their talk and fights,
 * a lesson, and the finale. Nothing here touches the save; the player owns no
 * champions yet.
 */
export class IntroDirector {
  private battle: Battle | null = null;
  private cooldowns: Record<string, number[]> = {};
  private fresh = true;
  private disposed = false;
  private bossUid = '';
  private backdrop = INTRO_STAGE.backdrop;
  /** While a lesson holds the fight: called with each enemy the player focuses. */
  private onFocus: ((uid: string | null) => void) | null = null;

  constructor(
    private scene: IntroSceneApi,
    private ui: IntroUi,
  ) {
    scene.onPick = (uid) => this.mark(uid);
    scene.setSpeed(1);
  }

  dispose() {
    this.disposed = true;
    this.onFocus?.(null);
    this.scene.onPick = null;
    this.scene.skip(true);
    this.ui.tip(null);
  }

  async run() {
    try {
      await this.scene.preloadFx(emotes(INTRO.beats));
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
    if (next) this.onFocus?.(next);
  }

  private async play(beat: IntroBeat, index: number) {
    switch (beat.kind) {
      case 'story':
        if (beat.music) this.ui.music(beat.music);
        return this.ui.story(beat.panels);
      case 'chamber':
        this.backdrop = beat.backdrop;
        this.fresh = true;
        await Promise.all([this.ui.chamber(beat.numeral, beat.name), this.arrive()]);
        return;
      case 'talk':
        if (this.fresh) await this.arrive();
        await this.ui.talk(beat.lines, (line) => this.scene.spotlight(`h:${line.who}`, line.emote));
        this.scene.spotlight(null);
        return;
      case 'voice':
        if (this.fresh) await this.arrive();
        this.scene.omen(true);
        await this.ui.voice(beat.lines, () => this.scene.quake());
        this.scene.omen(false);
        return;
      case 'fight':
        if (beat.music) this.ui.music(beat.music);
        return this.fight(beat, index);
      case 'cataclysm':
        return this.scene.cataclysm(this.bossUid, t(beat.title), t(beat.sub));
    }
  }

  /** The raiders walk into the chamber before anyone speaks. */
  private async arrive() {
    const heroes = introSquad(this.cooldowns);
    hud.begin(heroes, [], 'normal');
    this.fresh = false;
    await this.scene.enterWave({ heroes, enemies: [], backdrop: this.backdrop, kind: 'normal', fresh: true });
  }

  private async fight(beat: FightBeat, index: number) {
    const { heroes, plan, battle } = introBattle(beat, index, this.cooldowns);
    this.battle = battle;
    hud.begin(heroes, plan.enemies, plan.kind, plan.bossName);
    this.scene.setMarked(null);

    await this.scene.enterWave({ heroes, enemies: plan.enemies, backdrop: this.backdrop, kind: plan.kind, bossName: plan.bossName, fresh: this.fresh });
    this.fresh = false;
    if (this.disposed) return;

    const barks = new Barks(beat.barks ?? [], battle, (uid, text) => this.scene.say(uid, t(text), INTRO_TIMING.bark));
    this.ui.tip(beat.tip ?? null);
    hud.phase('fight');
    barks.fire('start');
    await this.show(battle, battle.start(), barks);
    const boss = battle.units.find((u) => u.rank === 'boss' || u.rank === 'midboss');
    if (boss) this.bossUid = boss.uid;
    let turns = 0;
    while (battle.outcome === 'ongoing' && !this.disposed && !introCutShort(beat, battle, turns)) {
      if (beat.lesson && turns === beat.lesson.afterTurns) await this.lesson(beat.lesson, plan.enemies[beat.lesson.target].uid);
      if (this.disposed) break;
      await this.show(battle, battle.nextTurn(), barks);
      turns++;
    }
    this.ui.tip(null);
    if (this.disposed) return;

    for (const u of battle.units) if (u.side === 'hero') this.cooldowns[u.defId] = [...u.cooldowns];
    if (battle.outcome === 'win') {
      hud.phase('victory');
      barks.fire('win');
      await this.scene.victory({ heroXp: 0, levelUps: [], boss: false });
    }
  }

  /** Holds the fight until the player focuses the lesson's target (it may already be). */
  private async lesson(lesson: FocusLesson, uid: string) {
    const target = this.battle?.units.find((u) => u.uid === uid);
    if (!target?.alive) return;
    if (useHud.getState().marked !== uid) {
      this.ui.tip(lesson.tip);
      this.scene.pointAt(uid);
      await new Promise<void>((resolve) => {
        this.onFocus = (picked) => {
          if (picked !== null && picked !== uid) return;
          this.onFocus = null;
          resolve();
        };
      });
      if (this.disposed) return;
      this.scene.pointAt(null);
    }
    this.ui.tip(lesson.done);
  }

  private async show(battle: Battle, events: BattleEvent[], barks: Barks) {
    await this.scene.play(events, (ev) => {
      hud.apply(ev);
      barks.see(ev);
      if (ev.t === 'death' && useHud.getState().marked === ev.uid) hud.setMarked(null);
      return undefined;
    });
    if (!this.disposed) hud.sync(battle);
  }
}
