import { Application, Container, Graphics, Rectangle, Sprite } from 'pixi.js';
import { audio, type UiSound } from '@/audio/audio';
import { FX, GEAR_SFX, SFX } from '@/data/fx';
import { GEAR_RARITIES } from '@/data/gear';
import { STATUSES } from '@/data/statuses';
import type { GearRarity, SkillDef, SkillFx, StatusId } from '@/data/types';
import type { BattleEvent, UnitSpec } from '@/engine/battle';
import { fmt } from '@/game/format';
import { t } from '@/game/text';
import type { LevelUp, SceneApi, WaveIntro } from '@/game/types';
import { backdropMeta, loadCore, loadUnit, miscTexture, stripFrames } from './assets';
import { Backdrop } from './backdrop';
import { Clock, ease, lerp } from './clock';
import { ART, BANNER_MAX_W, BOSS_SLOTS, COLORS, ENEMY_SLOTS, FIELD_AT, FLOAT, GEAR_BEAM, GOLD_TARGET, HERO_SLOTS, RAID_BOSS_SLOT, RAID_HERO_SCALE, RAID_SLOTS, RARITY_COLORS, SCREEN, TIME, VIEW } from './config';
import { FxPlayer, type FxHandle } from './fx';
import { loadFonts, textSprite, type TextStyle } from './pixelText';
import { UnitView, facingOf } from './unitView';

type Show = (ev: BattleEvent) => { gold: number } | undefined;
type Ev<T extends BattleEvent['t']> = Extract<BattleEvent, { t: T }>;

interface Step {
  hits: Ev<'hit'>[];
  after: BattleEvent[];
}

interface ActionPlan {
  start: Ev<'actionStart'>;
  /** Events before the first hit (buffs, heals of a non-damaging skill). */
  pre: BattleEvent[];
  steps: Step[];
  counters: BattleEvent[][];
  end?: BattleEvent;
}

interface ActionCtx {
  fx: SkillFx;
  /** Allies that already showed this action's ally effect. */
  allyShown: Set<string>;
  hitSound: boolean;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** Bosses get an entrance, a heavier death and a boss-coloured bar. */
const isBoss = (rank: UnitSpec['rank']) => rank === 'boss' || rank === 'midboss' || rank === 'raid';

/**
 * The battle presentation. It knows nothing about rules: it receives engine
 * events and stages them. Everything is timed on `clock`.
 */
export class BattleScene implements SceneApi {
  onPick: ((uid: string) => void) | null = null;
  onStatusHover: ((info: { uid: string; status: StatusId; clientX: number; clientY: number } | null) => void) | null = null;
  readonly clock = new Clock();
  /** Screen shake and full-screen flash strength, 0 to 1 (the player's settings). */
  shakeScale = 1;
  flashScale = 1;
  numbersEnabled = true;

  private app!: Application;
  private root = new Container();
  private world = new Container();
  private ground = new Container();
  private units = new Container();
  private fxLayer = new Container();
  private ambient = new Container();
  private hudLayer = new Container();
  private floatLayer = new Container();
  private overlay = new Container();
  private dim = new Graphics();
  private fadeRect = new Graphics();
  private flashRect = new Graphics();
  private backdrop = new Backdrop();
  private fx = new FxPlayer(this.clock);
  private views = new Map<string, UnitView>();
  private k = 1;
  private trauma = 0;
  private zoom = 1;
  private markFx: FxHandle | null = null;
  private marked: string | null = null;
  private ambientFx: FxHandle[] = [];
  private destroyed = false;
  /** Prologue staging: the current speaker's emote, speech bubbles by unit, the lesson pointer. */
  private emoteFx: FxHandle | null = null;
  private bubbles = new Map<string, Container>();
  private pointer: { uid: string; arrow: Graphics; next: number } | null = null;

  static async create(host: HTMLElement): Promise<BattleScene> {
    const scene = new BattleScene();
    const app = new Application();
    await app.init({ width: SCREEN.w, height: SCREEN.h, backgroundAlpha: 0, antialias: false, preference: 'webgl', resolution: 1, autoDensity: false, roundPixels: true });
    scene.app = app;
    app.canvas.style.width = '100%';
    app.canvas.style.height = '100%';
    app.canvas.style.display = 'block';
    app.canvas.style.imageRendering = 'pixelated';
    host.appendChild(app.canvas);
    await Promise.all([loadCore(), loadFonts()]);
    scene.build();
    return scene;
  }

  private build() {
    // Wide enough to cover the screen from the field's coordinates and the screen's, shaken or zoomed.
    const full = (g: Graphics, color: number) => g.rect(-600, -600, SCREEN.w + 1200, SCREEN.h + 1200).fill(color);
    full(this.dim, 0x05060f);
    this.dim.alpha = 0;
    full(this.fadeRect, 0x05060f);
    this.fadeRect.alpha = 1;
    full(this.flashRect, 0xffffff);
    this.flashRect.alpha = 0;

    this.units.sortableChildren = true;
    this.world.addChild(this.backdrop.back, this.dim, this.ground, this.units, this.fxLayer, this.backdrop.fore, this.ambient, this.hudLayer, this.floatLayer);
    this.world.pivot.set(VIEW.w / 2, VIEW.h / 2);
    this.world.position.set(FIELD_AT.x + VIEW.w / 2, FIELD_AT.y + VIEW.h / 2);
    this.overlay.addChild(this.flashRect, this.fadeRect);
    this.root.addChild(this.world, this.overlay);
    this.app.stage.addChild(this.root);
    // Only enemy units take pointer input; everything painted over them must not swallow the click.
    for (const layer of [this.backdrop.back, this.dim, this.ground, this.fxLayer, this.backdrop.fore, this.ambient, this.floatLayer, this.overlay]) layer.eventMode = 'none';

    this.app.ticker.add((t) => this.clock.update(t.deltaMS));
    this.clock.onTick((dt) => this.tick(dt));
  }

  /** Advance scene time without a frame (the tab is hidden and frames have stopped), at `speed`. */
  advance(ms: number, speed: number) {
    this.clock.update(ms, speed);
  }

  /** At most this many frames a second (light graphics); 0 draws every frame the screen shows. */
  set frameCap(fps: number) {
    if (!this.destroyed) this.app.ticker.maxFPS = fps;
  }

  /** Match the canvas to its on-screen size in device pixels. */
  resize(widthPx: number, heightPx: number) {
    if (this.destroyed) return;
    const w = Math.max(1, Math.round(widthPx));
    const h = Math.max(1, Math.round(heightPx));
    this.app.renderer.resize(w, h);
    this.k = w / SCREEN.w;
    this.root.scale.set(this.k);
    this.backdrop.layout(this.k);
    this.fx.layout(this.k);
    for (const v of this.views.values()) v.layout(this.k);
  }

  destroy() {
    this.destroyed = true;
    this.clock.skipping = true;
    this.clock.stopped = true;
    this.app.destroy({ removeView: true }, { children: true });
  }

  // ------------------------------------------------------------ SceneApi

  setSpeed(speed: number) {
    this.clock.speed = speed;
  }

  skip(on: boolean) {
    this.clock.skipping = on;
  }

  setMarked(uid: string | null) {
    this.marked = uid;
    this.markFx?.stop();
    this.markFx = null;
    const v = uid ? this.views.get(uid) : undefined;
    if (v?.alive) {
      this.markFx = this.fx.spawn(FX.mark, this.fxLayer, v.chest.x, v.chest.y, { loop: true });
      this.ui('mark');
    }
  }

  async enterWave(intro: WaveIntro): Promise<void> {
    await this.preload(intro);
    if (this.destroyed) return;

    const themeChanged = intro.backdrop !== this.backdrop.id || (intro.look?.name ?? null) !== (this.backdrop.look?.name ?? null);
    const heroViews = [...this.views.values()].filter((v) => v.spec.side === 'hero');
    const fresh = intro.fresh || themeChanged || heroViews.length !== intro.heroes.length || intro.heroes.some((h) => !this.views.has(h.uid));

    if (themeChanged && this.backdrop.id) await this.fade(1, 240);
    if (themeChanged) {
      await this.backdrop.set(intro.backdrop, intro.look);
      this.spawnAmbient(intro.backdrop);
    }
    // A raid arena is composed for one view: its layers line up only unscrolled.
    if (intro.kind === 'raid') this.backdrop.setScroll(0);

    this.setMarked(null);
    this.dim.alpha = 0;
    for (const [uid, v] of [...this.views]) {
      if (v.spec.side === 'enemy' || fresh) {
        v.destroy();
        this.views.delete(uid);
      }
    }

    // A raid is an arena: champions stand in their rows, the boss waits, nothing scrolls.
    const arena = intro.kind === 'raid';
    const heroSlots = HERO_SLOTS[Math.min(5, Math.max(1, intro.heroes.length))];
    const inRow = [0, 0, 0];
    const raidSlot = (row = 1) => {
      const slots = RAID_SLOTS[Math.min(2, Math.max(0, row))];
      return slots[Math.min(slots.length - 1, inRow[row]++)];
    };
    const heroes = intro.heroes.map((given, i) => {
      const spec = arena ? { ...given, view: { ...given.view, scale: given.view.scale * RAID_HERO_SCALE } } : given;
      let v = this.views.get(spec.uid);
      const [hx, hy] = arena ? raidSlot(spec.row) : (heroSlots[i] ?? heroSlots[heroSlots.length - 1]);
      const rejoin = !!v && !v.alive;
      if (v) v.reset(spec);
      else v = this.addView(spec);
      v.setHome(hx, hy);
      if (fresh) v.place(hx - 760 - i * 40, hy);
      else if (rejoin) {
        v.place(hx - 260, hy);
        void v.appear(300);
      }
      v.setOverheadVisible(!fresh);
      return v;
    });

    const big = intro.enemies.some((e) => isBoss(e.rank));
    const enemySlots = big && intro.enemies.length === BOSS_SLOTS.length ? BOSS_SLOTS : ENEMY_SLOTS[Math.min(5, Math.max(1, intro.enemies.length))];
    const distance = arena ? 0 : TIME.travelDistance;
    const enemies = intro.enemies.map((spec, i) => {
      const v = this.addView(spec);
      const [ex, ey] = arena ? RAID_BOSS_SLOT : (enemySlots[i] ?? enemySlots[enemySlots.length - 1]);
      v.setHome(ex, ey);
      v.place(ex + distance, ey);
      // The raid boss is not there until the squad has taken its place.
      if (arena) v.hide();
      v.setOverheadVisible(false);
      v.root.eventMode = 'static';
      v.root.cursor = 'pointer';
      const b = v.bounds;
      v.root.hitArea = new Rectangle(b.x, b.y, b.w, b.h);
      v.root.on('pointertap', () => this.onPick?.(spec.uid));
      return v;
    });

    if (this.fadeRect.alpha > 0) void this.fade(0, 320);

    // Travel: the ground scrolls under the squad and the next pack comes into view.
    const scroll0 = this.backdrop.scroll;
    const starts = heroes.map((v) => ({ x: v.x, y: v.y }));
    let lastStep = -1;
    for (const v of heroes) v.setBreathing(false);
    await this.clock.tween(
      fresh ? TIME.enter + 250 : TIME.travel,
      (t) => {
        this.backdrop.setScroll(scroll0 + distance * t);
        enemies.forEach((v) => v.place(v.home.x + distance * (1 - t), v.home.y));
        heroes.forEach((v, i) => {
          v.place(lerp(starts[i].x, v.home.x, t), lerp(starts[i].y, v.home.y, t));
          v.runCycle(t);
        });
        const step = Math.floor(t * 5);
        if (step !== lastStep && t < 0.95) {
          lastStep = step;
          this.sfx(SFX.step, { volume: 0.35 });
          const v = heroes[step % heroes.length];
          if (v) this.fx.spawn(FX.step, this.ground, v.x - 20, v.y, { alpha: 0.8 });
        }
      },
      ease.inOutQuad,
    );
    for (const v of heroes) {
      v.setBreathing(true);
      v.setOverheadVisible(true);
      v.place(v.home.x, v.home.y);
    }
    for (const v of enemies) v.setOverheadVisible(true);

    if (big) await this.bossIntro(enemies.find((v) => isBoss(v.spec.rank)), intro);
  }

  async play(events: BattleEvent[], onShow: Show): Promise<void> {
    let i = 0;
    try {
      // A director can still be mid-turn when its canvas goes away (the march, when a raid opens).
      while (i < events.length && !this.destroyed) {
        const ev = events[i];
        if (ev.t === 'actionStart') {
          const end = matchEnd(events, i);
          await this.playAction(planAction(events.slice(i, end + 1)), onShow);
          i = end + 1;
        } else {
          await this.showLoose(ev, onShow);
          i++;
        }
      }
    } catch (err) {
      // Views torn down under a running animation: nothing left to show.
      if (!this.destroyed) throw err;
    }
    await this.clock.wait(TIME.turnGap);
  }

  async victory(info: { heroXp: number; levelUps: LevelUp[]; boss: boolean; gear?: GearRarity[] }): Promise<void> {
    const heroes = [...this.views.values()].filter((v) => v.spec.side === 'hero' && v.alive);
    if (info.gear?.length) this.gearBeams(info.gear);
    heroes.forEach((v, i) => {
      void this.clock.wait(i * 45).then(() => v.hop(20, 240));
    });
    if (heroes.length && info.heroXp > 0) {
      const cx = heroes.reduce((a, v) => a + v.x, 0) / heroes.length;
      const top = Math.min(...heroes.map((v) => v.head.y));
      this.floatText(t('+{xp} XP', { xp: fmt(info.heroXp) }), cx, top - 40, { fill: COLORS.xp }, 3, 1000);
    }
    if (info.boss) {
      this.ui('victory');
      this.flash(0.5, 500);
      void this.banner(t('Victory'), { fill: 0xffd24a }, 1300, VIEW.h * 0.36, 4);
      await this.clock.wait(1100);
    }
    for (const up of info.levelUps) {
      const v = this.views.get(up.uid);
      if (!v) continue;
      this.fx.spawn(FX.levelUp, this.fxLayer, v.x, v.y, {});
      v.flashColor(0xfff0b0, 0.9, 420);
      this.floatText(t('LEVEL UP!'), v.x, v.head.y - 30, { fill: COLORS.crit }, 4, 1100);
      this.floatText(t('Lv {level}', { level: up.level }), v.x, v.head.y + 6, { fill: 0xffffff }, 3, 1100);
    }
    if (info.levelUps.length) {
      this.ui('levelUp');
      await this.clock.wait(520);
    }
    await this.clock.wait(TIME.victory);
  }

  async defeat(sub = t('The squad falls back to the training grounds')): Promise<void> {
    this.ui('defeat');
    void this.clock.tween(300, (t) => {
      this.dim.alpha = 0.6 * t;
    });
    void this.banner(t('Defeated'), { fill: 0xff5a4a }, TIME.defeat - 300, VIEW.h * 0.36, 4, sub);
    await this.clock.wait(TIME.defeat);
    await this.fade(1, 320);
    this.dim.alpha = 0;
  }

  async cataclysm(bossUid: string, title: string, sub: string): Promise<void> {
    const boss = this.views.get(bossUid);
    const heroes = [...this.views.values()].filter((v) => v.spec.side === 'hero' && v.alive);
    const cx = VIEW.w / 2;
    const cy = 500;
    for (const v of this.views.values()) {
      v.setBreathing(false);
      v.setOverheadVisible(false);
    }
    void this.clock.tween(500, (t) => {
      this.dim.alpha = 0.6 * t;
    });
    if (boss) {
      this.fx.spawn(FX.enrage, this.fxLayer, boss.x, boss.y - boss.height * 0.5, { scale: 2 });
      this.fx.spawn(FX.bossRoar, this.fxLayer, boss.x, boss.y - boss.height * 0.5, { scale: 2, flipX: true });
      boss.flashColor(0xb080ff, 1, 700);
    }
    this.sfx(SFX.bossIntro);
    this.shake(0.6);
    void this.banner(title, { fill: 0xc9a0ff }, 1700, VIEW.h * 0.26, 4, sub, -1);
    await this.clock.wait(1100);

    // The rift opens between the two sides and drags the squad in.
    const rift = this.fx.spawn(FX.rift, this.fxLayer, cx, cy, { scale: 3, loop: true });
    this.flash(0.7, 500);
    this.shake(1);
    this.sfx(SFX.crit);
    await this.clock.wait(450);
    const starts = heroes.map((v) => ({ x: v.x, y: v.y }));
    for (const v of heroes) this.fx.spawn(FX.blinkOut, this.fxLayer, v.x, v.y - v.height * 0.5, {});
    await this.clock.tween(
      900,
      (t) => {
        heroes.forEach((v, i) => {
          const a = t * (4 + i);
          const r = (1 - t) * 60;
          v.place(lerp(starts[i].x, cx, t) + Math.cos(a) * r, lerp(starts[i].y, cy + 40, t) + Math.sin(a) * r * 0.5 - Math.sin(t * Math.PI) * 120);
          v.root.scale.set(1 - 0.85 * t);
          v.root.alpha = 1 - t * t;
        });
        if (Math.random() < 0.3) this.shake(0.3);
      },
      ease.inQuad,
    );
    for (const v of heroes) v.root.visible = false;
    rift?.stop();
    this.fx.spawn(FX.riftCollapse, this.fxLayer, cx, cy, { scale: 4 });
    this.flash(1, 1200);
    this.shake(1);
    this.sfx(SFX.death);
    await this.clock.wait(500);
    await this.fade(1, 1100);
    this.dim.alpha = 0;
  }

  // ------------------------------------------------------- prologue staging

  async preloadFx(ids: string[]): Promise<void> {
    await this.fx.preload(ids);
  }

  spotlight(uid: string | null, emote?: string) {
    this.emoteFx?.stop();
    this.emoteFx = null;
    for (const v of this.views.values()) v.setShade(uid !== null && v.spec.uid !== uid);
    const v = uid ? this.views.get(uid) : undefined;
    if (!v?.alive) return;
    void v.hop(16, 240);
    if (emote) this.emoteFx = this.fx.spawn(emote, this.floatLayer, v.head.x + 6, v.head.y - 34, { scale: 1.25 });
  }

  say(uid: string, text: string, ms: number) {
    const v = this.views.get(uid);
    if (!v?.alive || this.clock.skipping) return;
    this.bubbles.get(uid)?.destroy({ children: true });
    const p = this.snap(ART.ui);
    const label = textSprite(text, { fill: 0x24170e, outline: 0xf3ecdc }, 3, this.k);
    const w = Math.ceil(label.width / p) * p + p * 8;
    const h = Math.ceil(label.height / p) * p + p * 4;
    const g = new Graphics();
    // A pixel bubble: cut corners, an ink rim and a short tail pointing down at the speaker.
    g.rect(-w / 2 + p, -h, w - 2 * p, h).fill(COLORS.ink);
    g.rect(-w / 2, -h + p, w, h - 2 * p).fill(COLORS.ink);
    g.rect(-w / 2 + p, -h + p, w - 2 * p, h - 2 * p).fill(0xf3ecdc);
    g.rect(-w / 2 + p, -h + p, w - 2 * p, p).fill(0xffffff);
    for (let i = 0; i < 3; i++) g.rect(-p * (2 - i), -p + i * p, p * (4 - i * 2), p).fill(i === 2 ? COLORS.ink : 0xf3ecdc);
    g.rect(-p * 3, -p, p, p).fill(COLORS.ink);
    g.rect(p * 2, -p, p, p).fill(COLORS.ink);
    label.position.set(0, -h / 2);
    const box = new Container();
    box.addChild(g, label);
    this.floatLayer.addChild(box);
    this.bubbles.set(uid, box);
    const place = () => {
      const x = Math.max(w / 2 + 8, Math.min(VIEW.w - w / 2 - 8, v.head.x));
      box.position.set(Math.round(x * this.k) / this.k, Math.round((v.head.y - 40) * this.k) / this.k);
    };
    this.ui('tick', 0.6);
    void this.clock
      .tween(ms, (t) => {
        // The speaker can leave before the words do (the next chamber brings a fresh squad).
        if (v.gone) return void (box.visible = false);
        place();
        box.scale.set(t < 0.06 ? lerp(0.6, 1, t / 0.06) : 1);
        box.alpha = !v.alive || t > 0.88 ? Math.max(0, 1 - (t - 0.88) / 0.12) : 1;
      })
      .then(() => {
        if (this.bubbles.get(uid) === box) this.bubbles.delete(uid);
        box.destroy({ children: true });
      });
  }

  pointAt(uid: string | null) {
    this.pointer?.arrow.destroy();
    this.pointer = null;
    if (!uid || !this.views.get(uid)?.alive) return;
    // Twice the UI pixel: it has to stand out against busy sprites and the health bar under it.
    const p = this.snap(ART.ui * 2);
    const arrow = new Graphics();
    // A gold arrow pointing down, drawn pixel by pixel with an ink rim.
    const rows = ['..xxxxx..', '..xooox..', '..xooox..', 'xxxoooxxx', '.xooooox.', '..xooox..', '...xox...', '....x....'];
    rows.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (ch !== '.') arrow.rect((i - 4) * p, (j - rows.length) * p, p, p).fill(ch === 'x' ? COLORS.ink : 0xffc857);
      }),
    );
    this.floatLayer.addChild(arrow);
    this.pointer = { uid, arrow, next: 0 };
    this.ui('mark', 0.8);
  }

  omen(on: boolean) {
    const from = this.dim.alpha;
    void this.clock.tween(on ? 600 : 400, (t) => {
      this.dim.alpha = lerp(from, on ? 0.55 : 0, t);
    });
  }

  quake() {
    this.shake(0.75);
    this.flash(0.35, 450);
    this.sfx(SFX.bossIntro, { volume: 0.7 });
  }

  // --------------------------------------------------------------- setup

  private addView(spec: UnitSpec): UnitView {
    const v = new UnitView(spec, this.clock, this.fx);
    v.layout(this.k);
    this.units.addChild(v.root);
    this.hudLayer.addChild(v.overhead);
    v.onStatusHover = (status, clientX, clientY) => this.onStatusHover?.(status ? { uid: spec.uid, status, clientX, clientY } : null);
    this.views.set(spec.uid, v);
    return v;
  }

  private async preload(intro: WaveIntro) {
    const specs = [...intro.heroes, ...intro.enemies];
    const ids = new Set<string>(Object.values(FX));
    const sounds = new Set<string>(Object.values(SFX));
    for (const s of Object.values(STATUSES)) for (const id of [s.aura, s.applyFx]) if (id) ids.add(id);
    for (const u of specs) {
      for (const sk of u.skills) {
        for (const id of [sk.fx.cast, sk.fx.projectile, sk.fx.impact, sk.fx.area, sk.fx.ally]) if (id) ids.add(id);
        for (const id of [sk.fx.sfxCast, sk.fx.sfxHit]) if (id) sounds.add(id);
      }
      for (const p of u.passives ?? []) for (const t of p.triggers ?? []) if (t.fx) ids.add(t.fx);
    }
    const particles = backdropMeta(intro.backdrop)?.particles;
    if (particles) ids.add(particles);
    audio.preload(sounds);
    await Promise.all([this.fx.preload(ids), ...specs.map((u) => loadUnit(u.view.sprite, facingOf(u)))]);
  }

  private spawnAmbient(backdrop: string) {
    for (const h of this.ambientFx) h.stop();
    this.ambientFx = [];
    const id = backdropMeta(backdrop)?.particles;
    if (!id) return;
    const n = 7;
    for (let i = 0; i < n; i++) {
      const h = this.fx.spawn(id, this.ambient, ((i + 0.5) / n) * SCREEN.w - FIELD_AT.x + rand(-60, 60), rand(200, 660), { loop: true, alpha: 0.6, scale: 0.75, from: Math.floor(rand(0, 20)), rate: rand(0.7, 1) });
      if (h) this.ambientFx.push(h);
    }
  }

  /** A raid boss gains a stack of Fury: it roars, the field flashes red and a banner says how angry it is now. */
  private async fury(boss: UnitView, stacks: number) {
    const def = STATUSES.raidEnrage;
    this.sfx(SFX.bossIntro, { volume: 0.9 });
    this.ui('boss');
    this.fx.spawn(FX.enrage, this.fxLayer, boss.chest.x, boss.chest.y, { scale: Math.max(1.6, boss.spec.view.scale) });
    boss.flashColor(0xff3b3b, 1, 600);
    void boss.hop(18, 380);
    this.flash(0.35, 380);
    this.shake(0.9);
    void this.punch(0.03, 600);
    const mult = (def.dmgMult ?? 1) ** stacks;
    const spd = Math.round((def.mods?.spdPct ?? 0) * stacks * 100);
    await this.banner(t('Fury {stacks}', { stacks }), { fill: 0xff4b3b }, 1400, VIEW.h * 0.3, 4, t('{name} deals x{mult} damage, +{spd}% speed', { name: t(boss.spec.name), mult: mult.toFixed(mult < 10 ? 2 : 1), spd }));
  }

  private async bossIntro(boss: UnitView | undefined, intro: WaveIntro) {
    if (!boss) return;
    if (intro.kind === 'raid') {
      // The raid boss lands: dust, a flash and the ground shaking.
      this.sfx(SFX.bossIntro, { volume: 0.9 });
      void boss.appear(220);
      this.fx.spawn(FX.dashDust, this.ground, boss.x - 80, boss.y, { scale: 2.5, flipX: true });
      this.fx.spawn(FX.dashDust, this.ground, boss.x + 80, boss.y, { scale: 2.5 });
      this.flash(0.55, 420);
      this.shake(1);
      await this.clock.wait(380);
    }
    this.ui('boss');
    this.sfx(SFX.bossIntro, { volume: 0.8 });
    void this.clock.tween(250, (t) => {
      this.dim.alpha = 0.45 * t;
    });
    this.shake(0.7);
    this.fx.spawn(FX.bossRoar, this.fxLayer, boss.chest.x, boss.chest.y, { scale: Math.max(1.6, boss.spec.view.scale), flipX: true });
    void boss.hop(26, 420);
    const title = intro.bossTitle !== undefined ? t(intro.bossTitle) : intro.kind === 'boss' ? t('Stage Boss') : t('Warlord');
    void this.punch(0.035, 700);
    await this.banner(t(intro.bossName ?? boss.spec.name), { fill: 0xff8a2a }, TIME.bossIntro, VIEW.h * 0.3, 4, title);
    await this.clock.tween(200, (t) => {
      this.dim.alpha = 0.45 * (1 - t);
    });
  }

  // -------------------------------------------------------- choreography

  private view(uid: string): UnitView | undefined {
    return this.destroyed ? undefined : this.views.get(uid);
  }

  private sfx(family: string | undefined, opts?: { volume?: number; rate?: number; throttleMs?: number }) {
    if (family && !this.clock.skipping && !audio.battleQuiet) audio.sfx(family, opts);
  }

  private ui(name: UiSound, volume?: number) {
    if (!audio.battleQuiet) audio.ui(name, volume);
  }

  /** Events that are not part of an action: turn start, status ticks, skips. */
  private async showLoose(ev: BattleEvent, onShow: Show) {
    switch (ev.t) {
      case 'turn': {
        onShow(ev);
        for (const [uid, v] of this.views) v.setMeter(ev.meters[uid] ?? 0);
        const v = this.view(ev.uid);
        if (v?.alive) void v.pulse();
        break;
      }
      case 'skip': {
        onShow(ev);
        const v = this.view(ev.uid);
        if (v) {
          const def = STATUSES[ev.status];
          this.label(v, t(def.name).toUpperCase(), Number.parseInt(def.color.slice(1), 16));
          v.flashColor(Number.parseInt(def.color.slice(1), 16), 0.6, 300);
        }
        await this.clock.wait(TIME.skip);
        break;
      }
      case 'dot': {
        onShow(ev);
        const v = this.view(ev.uid);
        if (v) {
          const color = Number.parseInt(STATUSES[ev.status].color.slice(1), 16);
          v.setHp(ev.hpAfter);
          v.flashColor(color, 0.7, 240);
          this.number(v, fmt(ev.amount), color, 3);
          this.sfx(SFX.dot, { volume: 0.5 });
        }
        await this.clock.wait(TIME.dotTick);
        break;
      }
      case 'end':
        onShow(ev);
        break;
      default: {
        const busy = this.showMinor(ev, onShow, { fx: { kind: 'cast' }, allyShown: new Set(), hitSound: false });
        if (ev.t === 'death' || ev.t === 'passive' || ev.t === 'revive') await this.clock.wait(160);
        await busy;
      }
    }
  }

  private async playAction(plan: ActionPlan, onShow: Show): Promise<void> {
    const { start } = plan;
    const actor = this.view(start.uid);
    onShow(start);
    if (!actor) {
      for (const ev of [...plan.pre, ...plan.steps.flatMap((s) => [...s.hits, ...s.after])]) onShow(ev);
      if (plan.end) onShow(plan.end);
      return;
    }
    await actor.settled;

    const skill = start.skill;
    const fx = skill.fx;
    const ctx: ActionCtx = { fx, allyShown: new Set(), hitSound: false };
    const targets = start.targets.map((uid) => this.view(uid)).filter((v): v is UnitView => !!v);
    const foes = targets.filter((v) => v.spec.side !== actor.spec.side);
    const signature = !!fx.cutIn && !start.counter;

    if (signature) await this.cutIn(actor, skill);

    const hasHits = plan.steps.length > 0;
    if (fx.kind === 'melee' && hasHits && foes.length) {
      await this.melee(actor, foes, plan, ctx, onShow);
    } else if (fx.kind === 'ranged' && hasHits) {
      await this.ranged(actor, plan, ctx, onShow);
    } else {
      await this.cast(actor, foes.length ? foes : targets, plan, ctx, onShow);
    }

    if (signature) {
      void this.clock.tween(180, (t) => {
        this.dim.alpha = 0.5 * (1 - t);
      });
    }
    if (plan.end) onShow(plan.end);
    for (const counter of plan.counters) await this.playAction(planAction(counter), onShow);
  }

  private async melee(actor: UnitView, foes: UnitView[], plan: ActionPlan, ctx: ActionCtx, onShow: Show) {
    const cx = foes.reduce((a, v) => a + v.x, 0) / foes.length;
    const cy = foes.reduce((a, v) => a + v.y, 0) / foes.length;
    // A giant stops short of a group instead of standing in it.
    const reach = foes.length === 1 ? foes[0].width * 0.5 + actor.width * 0.42 : Math.max(190, actor.width * 0.42 + 70);
    const tx = cx - actor.dir * reach;
    const ty = cy + 4;

    this.sfx(ctx.fx.sfxCast, { volume: 0.7 });
    if (ctx.fx.cast) this.fx.spawn(ctx.fx.cast, this.fxLayer, actor.chest.x, actor.chest.y, { flipX: actor.dir < 0 });
    for (const ev of plan.pre) void this.showMinor(ev, onShow, ctx);
    await actor.anticipate();
    this.fx.spawn(FX.dashDust, this.ground, actor.x, actor.y, { flipX: actor.dir < 0 });
    this.afterimages(actor, tx, ty);
    await actor.moveTo(tx, ty, TIME.dash, ease.inCubic);
    actor.root.zIndex = ty + 1;

    for (let i = 0; i < plan.steps.length; i++) {
      const step = plan.steps[i];
      await actor.strike(i === 0 ? TIME.strike : TIME.strike * 0.7);
      if (i === 0 && ctx.fx.area) this.fx.spawn(ctx.fx.area, this.fxLayer, cx, cy - 60, { flipX: actor.dir < 0 });
      this.showStep(step, actor, ctx, onShow);
      await this.clock.wait(i === plan.steps.length - 1 ? 110 : TIME.stepGap);
      if (i < plan.steps.length - 1) await actor.anticipate(50);
    }
    void actor.release();
    void actor.goHome();
    await this.clock.wait(TIME.recover * 0.55);
  }

  private async ranged(actor: UnitView, plan: ActionPlan, ctx: ActionCtx, onShow: Show) {
    this.sfx(ctx.fx.sfxCast, { volume: 0.7 });
    if (ctx.fx.cast) this.fx.spawn(ctx.fx.cast, this.fxLayer, actor.chest.x + actor.dir * 30, actor.chest.y, { flipX: actor.dir < 0 });
    for (const ev of plan.pre) void this.showMinor(ev, onShow, ctx);
    await actor.anticipate(TIME.anticipation + 40);

    const flights: Promise<void>[] = [];
    for (let i = 0; i < plan.steps.length; i++) {
      const step = plan.steps[i];
      void actor.recoil();
      const shots = step.hits.filter((h) => !h.reflected).map((h) => this.projectile(actor, this.view(h.target), ctx.fx.projectile));
      flights.push(Promise.all(shots).then(() => this.showStep(step, actor, ctx, onShow)));
      if (i < plan.steps.length - 1) await this.clock.wait(TIME.stepGap + 30);
    }
    await Promise.all(flights);
    void actor.release();
    await this.clock.wait(120);
  }

  private async cast(actor: UnitView, targets: UnitView[], plan: ActionPlan, ctx: ActionCtx, onShow: Show) {
    this.sfx(ctx.fx.sfxCast, { volume: 0.75 });
    if (ctx.fx.cast) this.fx.spawn(ctx.fx.cast, this.fxLayer, actor.chest.x, actor.chest.y, { flipX: actor.dir < 0 });
    await actor.channel();

    for (const ev of plan.pre) void this.showMinor(ev, onShow, ctx);

    if (plan.steps.length) {
      const aim = targets.length ? targets : [actor];
      const cx = aim.reduce((a, v) => a + v.x, 0) / aim.length;
      const cy = aim.reduce((a, v) => a + v.y, 0) / aim.length;
      if (ctx.fx.area) {
        const h = this.fx.spawn(ctx.fx.area, this.fxLayer, cx, cy - 40, { flipX: actor.dir < 0, scale: 1.5 });
        await this.clock.wait(Math.min(360, h?.hitMs ?? 120));
      }
      for (let i = 0; i < plan.steps.length; i++) {
        this.showStep(plan.steps[i], actor, ctx, onShow);
        await this.clock.wait(i === plan.steps.length - 1 ? 140 : TIME.stepGap + 20);
      }
    } else {
      if (ctx.fx.area) {
        const allies = [...this.views.values()].filter((v) => v.spec.side === actor.spec.side && v.alive);
        const cx = allies.reduce((a, v) => a + v.x, 0) / Math.max(1, allies.length);
        const cy = allies.reduce((a, v) => a + v.y, 0) / Math.max(1, allies.length);
        this.fx.spawn(ctx.fx.area, this.fxLayer, cx, cy - 40, { scale: 1.5 });
      }
      await this.clock.wait(260);
    }
    await actor.land();
  }

  /** Land one volley: every hit in the step at once, then whatever they caused. */
  private showStep(step: Step, actor: UnitView, ctx: ActionCtx, onShow: Show) {
    let crit = false;
    let landed = false;
    for (const h of step.hits) {
      this.showHit(h, actor, ctx, onShow);
      if (!h.reflected) {
        landed = true;
        crit ||= h.crit;
      }
    }
    if (landed) {
      const power = ctx.fx.shake ?? 0.15;
      this.sfx(ctx.fx.sfxHit ?? SFX.hit, { volume: 0.55 + power * 0.4 });
      if (crit) this.sfx(SFX.crit, { volume: 0.7 });
      this.shake(power * (crit ? 1.35 : 1));
      this.clock.hitStop(28 + power * 46 + (crit ? 34 : 0));
      if (crit && power > 0.5) this.flash(0.22, 180);
    }
    for (const ev of step.after) void this.showMinor(ev, onShow, ctx);
  }

  private showHit(ev: Ev<'hit'>, actor: UnitView, ctx: ActionCtx, onShow: Show) {
    onShow(ev);
    const v = this.view(ev.target);
    if (!v) return;
    v.setHp(ev.hpAfter, ev.shieldAfter);

    if (ev.reflected) {
      v.flashColor(0xb06aff, 0.8, 240);
      this.number(v, fmt(ev.amount), 0xc9a0ff, 3);
      return;
    }
    const dir = actor.dir;
    if (ev.amount === 0 && ev.absorbed > 0) {
      this.fx.spawn(FX.shieldBlock, this.fxLayer, v.chest.x, v.chest.y, { flipX: dir > 0 });
      v.flashColor(COLORS.shield, 0.7, 220);
      this.label(v, t('BLOCK'), COLORS.shield);
      this.sfx(SFX.block, { volume: 0.6 });
      return;
    }
    void v.hurt(dir, ev.crit ? 1.5 : 1);
    const jitter = { x: rand(-14, 14), y: rand(-16, 12) };
    this.fx.spawn(ctx.fx.impact ?? FX.hit, this.fxLayer, v.chest.x + jitter.x, v.chest.y + jitter.y, { flipX: dir < 0 });
    if (ev.crit) this.fx.spawn(FX.crit, this.fxLayer, v.chest.x, v.chest.y, { flipX: dir < 0 });

    const heroHurt = v.spec.side === 'hero';
    const color = ev.crit ? COLORS.crit : ev.adv > 0 ? COLORS.strong : ev.adv < 0 ? COLORS.weak : heroHurt ? 0xff9a8a : COLORS.dmg;
    this.number(v, ev.crit ? `${fmt(ev.amount)}!` : fmt(ev.amount), color, ev.crit ? 6 : 4, ev.crit);
  }

  /** Everything that is not a direct hit: statuses, heals, deaths, passives. Resolves when its own animation is done. */
  private showMinor(ev: BattleEvent, onShow: Show, ctx: ActionCtx): Promise<void> {
    const loot = onShow(ev);
    switch (ev.t) {
      case 'status': {
        const v = this.view(ev.target);
        if (!v) break;
        const def = STATUSES[ev.status];
        if (ev.result === 'applied') {
          v.addStatus(ev.status, ev.stacks);
          const color = Number.parseInt(def.color.slice(1), 16);
          if (ev.status === 'raidEnrage') return this.fury(v, ev.stacks);
          this.label(v, t(def.name).toUpperCase(), color);
          const quiet = def.kind === 'buff' && ctx.allyShown.has(ev.target);
          if (!quiet) {
            const fxId = def.applyFx ?? (def.aura ? undefined : def.kind === 'buff' ? FX.buff : FX.debuff);
            if (fxId) this.fx.spawn(fxId, this.fxLayer, v.chest.x, v.chest.y - 10, {});
          }
        } else {
          this.label(v, ev.result === 'immune' ? t('IMMUNE') : t('RESIST'), COLORS.resist);
          if (ev.result === 'resisted') this.sfx(SFX.resist, { volume: 0.35 });
        }
        break;
      }
      case 'statusEnd': {
        const v = this.view(ev.uid);
        if (ev.status === 'shield') {
          v?.setShield(0);
          if (v?.alive) this.fx.spawn(FX.shieldBreak, this.fxLayer, v.chest.x, v.chest.y, {});
        }
        v?.removeStatus(ev.status);
        break;
      }
      case 'cleanse': {
        const v = this.view(ev.uid);
        if (!v) break;
        for (const id of ev.removed) v.removeStatus(id);
        this.fx.spawn(FX.cleanse, this.fxLayer, v.x, v.y, {});
        this.label(v, t('CLEANSED'), 0xbff7ff);
        break;
      }
      case 'heal': {
        const v = this.view(ev.target);
        if (!v) break;
        v.setHp(ev.hpAfter);
        v.flashColor(COLORS.heal, 0.6, 320);
        this.number(v, `+${fmt(ev.amount)}`, COLORS.heal, 4);
        this.allyFx(v, ctx);
        this.sfx(SFX.heal, { volume: 0.35, throttleMs: 400 });
        break;
      }
      case 'shield': {
        const v = this.view(ev.target);
        if (!v) break;
        v.setShield(ev.shieldAfter);
        v.flashColor(COLORS.shield, 0.6, 320);
        this.number(v, `+${fmt(ev.amount)}`, COLORS.shield, 3);
        this.allyFx(v, ctx);
        break;
      }
      case 'tm': {
        const v = this.view(ev.uid);
        if (!v) break;
        v.bumpMeter(ev.delta);
        this.label(v, t('{delta}% TURN', { delta: `${ev.delta > 0 ? '+' : ''}${ev.delta}` }), ev.delta > 0 ? COLORS.buff : COLORS.debuff);
        break;
      }
      case 'passive': {
        const v = this.view(ev.uid);
        if (!v) break;
        this.label(v, t(ev.name), 0xffe08a, 3, true);
        v.flashColor(0xffe08a, 0.5, 300);
        if (ev.fx) this.fx.spawn(ev.fx, this.fxLayer, v.chest.x, v.chest.y, { scale: Math.max(1, v.spec.view.scale * 0.6) });
        break;
      }
      case 'extraTurn': {
        const v = this.view(ev.uid);
        if (v) this.label(v, t('EXTRA TURN!'), 0xffe08a, 3, true);
        break;
      }
      case 'revive': {
        const v = this.view(ev.uid);
        if (!v) break;
        // Let the fall finish first, so the revive reads as its own beat.
        return v.dying.then(() => {
          v.restore(ev.hpAfter);
          this.fx.spawn(FX.revive, this.fxLayer, v.x, v.y, {});
          this.label(v, t('REVIVED'), 0xfff2b0, 4, true);
          return v.appear(300);
        });
      }
      case 'death': {
        const v = this.view(ev.uid);
        if (!v || !v.alive) break;
        const killer = ev.killer ? this.view(ev.killer) : undefined;
        const from = killer ? killer.dir : (-v.dir as 1 | -1);
        if (this.marked === ev.uid) this.setMarked(null);
        this.fx.spawn(FX.death, this.fxLayer, v.chest.x, v.chest.y, { scale: Math.max(1, v.spec.view.scale) });
        this.sfx(SFX.death, { volume: 0.5 });
        const big = isBoss(v.spec.rank);
        if (big) {
          this.clock.hitStop(420);
          this.flash(0.6, 500);
          this.shake(1);
        }
        if (loot && loot.gold > 0) this.dropGold(v.x, v.y, loot.gold, big ? 14 : v.spec.rank === 'elite' ? 8 : 4);
        return v.die(from);
      }
      default:
        break;
    }
    return Promise.resolve();
  }

  private allyFx(v: UnitView, ctx: ActionCtx) {
    if (ctx.allyShown.has(v.spec.uid)) return;
    ctx.allyShown.add(v.spec.uid);
    this.fx.spawn(ctx.fx.ally ?? FX.heal, this.fxLayer, v.x, v.y - (ctx.fx.ally ? 0 : v.height * 0.5), {});
  }

  private async projectile(actor: UnitView, target: UnitView | undefined, id: string | undefined): Promise<void> {
    if (!target) return;
    const from = { x: actor.chest.x + actor.dir * 40, y: actor.chest.y };
    const to = target.chest;
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const ms = Math.max(120, Math.min(320, (dist / 900) * TIME.projectile + 110));
    const h = id ? this.fx.spawn(id, this.fxLayer, from.x, from.y, { loop: true, rotation: Math.atan2(to.y - from.y, to.x - from.x) }) : null;
    await this.clock.tween(
      ms,
      (t) => {
        h?.sprite.position.set(lerp(from.x, to.x, t), lerp(from.y, to.y, t) - Math.sin(t * Math.PI) * 18);
      },
      ease.inQuad,
    );
    h?.stop();
  }

  private afterimages(actor: UnitView, tx: number, ty: number) {
    if (this.clock.skipping) return;
    const sx = actor.x;
    const sy = actor.y;
    for (let i = 1; i <= 3; i++) {
      void this.clock.wait(i * (TIME.dash / 4)).then(() => {
        if (this.clock.skipping || !actor.alive) return;
        const ghost = actor.ghost();
        const t = ease.inCubic(i / 4);
        ghost.position.set(lerp(sx, tx, t), lerp(sy, ty, t));
        ghost.zIndex = ty - 1;
        this.units.addChild(ghost);
        void this.clock
          .tween(170, (u) => {
            ghost.alpha = 0.45 * (1 - u);
          })
          .then(() => ghost.destroy());
      });
    }
  }

  private async cutIn(actor: UnitView, skill: SkillDef) {
    void this.clock.tween(110, (t) => {
      this.dim.alpha = 0.5 * t;
    });
    actor.flashColor(0xffffff, 0.8, 300);
    void this.punch(0.025, TIME.cutIn + 200);
    this.ui('open', 0.6);
    void this.banner(t(skill.name), { fill: 0xfff0b0 }, TIME.cutIn + 420, 236, 3, t(actor.spec.name), actor.dir);
    await this.clock.wait(TIME.cutIn * 0.6);
  }

  // ------------------------------------------------------------- effects

  private snap(nominal: number): number {
    return Math.max(1, Math.round(nominal * this.k)) / this.k;
  }

  private number(v: UnitView, text: string, color: number, size: number, crit = false) {
    if (!this.numbersEnabled || this.destroyed) return;
    const ms = crit ? TIME.floater + 200 : TIME.floater;
    const off = this.stack(v.lastNumber, crit ? FLOAT.popRise : FLOAT.rise, ms);
    this.floatText(text, v.x + rand(-22, 22), v.head.y + 20 + off, { fill: color, shadow: true }, size, ms, crit);
  }

  /** Start offset for a new floater: above the previous one while that is still close, so they never overlap. */
  private stack(track: { off: number; at: number }, rise: number, ms: number): number {
    const age = this.clock.now - track.at;
    const prev = track.off - rise * (age / ms);
    const off = age < ms && prev > -FLOAT.gap ? prev - FLOAT.gap : 0;
    track.off = off;
    track.at = this.clock.now;
    return off;
  }

  /** Small word over a unit (status names, RESIST, passive names). */
  private label(v: UnitView, text: string, color: number, size = 3, keepCase = false) {
    if (this.destroyed) return;
    const off = this.stack(v.lastLabel, FLOAT.rise, TIME.floater);
    this.floatText(keepCase ? text : text.toUpperCase(), v.x, v.head.y - 14 + off, { fill: color }, size, TIME.floater, false, true);
  }

  private floatText(text: string, x: number, y: number, style: TextStyle, size: number, ms: number, pop = false, cached = false) {
    if (this.clock.skipping) return;
    const s = textSprite(text, style, size, this.k, cached);
    const base = 1 / this.k;
    s.position.set(x, y);
    this.floatLayer.addChild(s);
    const drift = rand(-10, 10);
    void this.clock
      .tween(ms, (t) => {
        const grow = t < 0.12 ? lerp(pop ? 1.9 : 1.4, 1, t / 0.12) : 1;
        s.scale.set(base * grow);
        s.position.set(x + drift * t, y - (pop ? FLOAT.popRise : FLOAT.rise) * t);
        s.alpha = t > 0.75 ? 1 - (t - 0.75) / 0.25 : 1;
      })
      .then(() => s.destroy(cached ? false : { texture: true, textureSource: true }));
  }

  private dropGold(x: number, y: number, gold: number, coins: number) {
    if (this.clock.skipping) return;
    const frames = stripFrames(miscTexture('coin'), 8);
    const scale = this.snap(ART.ui);
    this.floatText(`+${fmt(gold)}`, x, y - 70, { fill: COLORS.gold, shadow: true }, 3, 1000);
    for (let i = 0; i < coins; i++) {
      const coin = new Sprite(frames[0]);
      coin.anchor.set(0.5);
      coin.scale.set(scale);
      this.floatLayer.addChild(coin);
      const lx = x + rand(-80, 80);
      const ly = y + rand(-14, 22);
      const arc = rand(50, 110);
      const spin = rand(0, 4);
      const off = this.clock.onTick(() => {
        if (!coin.destroyed) coin.texture = frames[Math.floor(this.clock.now / 70 + spin) % frames.length];
      });
      void (async () => {
        await this.clock.tween(rand(260, 360), (t) => coin.position.set(lerp(x, lx, t), lerp(y - 50, ly, t) - Math.sin(t * Math.PI) * arc));
        await this.clock.wait(rand(140, 380));
        const sx = coin.x;
        const sy = coin.y;
        await this.clock.tween(rand(320, 420), (t) => coin.position.set(lerp(sx, GOLD_TARGET[0], t), lerp(sy, GOLD_TARGET[1], t)), ease.inCubic);
        off();
        coin.destroy();
        if (i === 0) this.ui('coin', 0.7);
      })();
    }
  }

  /** Pillars of light in the rarity colours where the enemies fell: gear dropped. */
  private gearBeams(rarities: GearRarity[]) {
    if (this.clock.skipping) return;
    const best = rarities.reduce((a, b) => (GEAR_RARITIES.indexOf(b) > GEAR_RARITIES.indexOf(a) ? b : a));
    this.sfx(GEAR_SFX.drop[best], { volume: 0.8 });
    if (best === 'legendary' || best === 'mythical') this.ui('victory', 0.6);
    const spots = ENEMY_SLOTS[Math.min(4, rarities.length)] ?? ENEMY_SLOTS[1];
    const p = this.snap(ART.ui);
    rarities.forEach((rarity, i) => {
      const [x, y] = spots[i % spots.length];
      const color = RARITY_COLORS[rarity];
      const g = new Graphics();
      this.fxLayer.addChild(g);
      void (async () => {
        await this.clock.wait(i * GEAR_BEAM.stagger);
        await this.clock.tween(GEAR_BEAM.ms, (t) => {
          const grow = Math.min(1, t / 0.2);
          const fade = t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45;
          const h = Math.round((GEAR_BEAM.height * grow) / p) * p;
          const w = GEAR_BEAM.width * p;
          g.clear();
          g.rect(x - w / 2, y - h, w, h).fill({ color, alpha: 0.3 * fade });
          g.rect(x - w / 4, y - h, w / 2, h).fill({ color, alpha: 0.6 * fade });
          g.rect(x - p, y - h, p * 2, h).fill({ color: 0xffffff, alpha: 0.8 * fade });
          g.ellipse(x, y, w, w / 4).fill({ color, alpha: 0.5 * fade });
          for (let k = 0; k < 6; k++) {
            const rise = ((t * 1.6 + k / 6) % 1) * GEAR_BEAM.height * grow;
            const sx = x + ((k * 7) % 5 - 2) * p * 2;
            g.rect(Math.round(sx / p) * p, Math.round((y - rise) / p) * p, p * 2, p * 2).fill({ color: k % 2 ? 0xffffff : color, alpha: fade });
          }
        });
        g.destroy();
      })();
    });
  }

  /** A band across the field with a title, used for signature skills, bosses and results. */
  private async banner(text: string, style: TextStyle, ms: number, y: number, size: number, sub?: string, from: 1 | -1 = 1) {
    if (this.clock.skipping) return;
    const box = new Container();
    const band = new Graphics();
    let title = textSprite(text, { font: 'title', ...style }, size, this.k, true);
    // Width grows with the size, so one step down is enough to see whether a smaller size fits.
    const fit = Math.max(2, Math.min(size, Math.floor((size * BANNER_MAX_W) / title.width)));
    if (fit < size) {
      title.destroy();
      title = textSprite(text, { font: 'title', ...style }, fit, this.k, true);
    }
    const h = Math.round(26 * size * 0.82) + (sub ? 34 : 0);
    const p = this.snap(ART.ui);
    // a forged iron band across the screen: lit along the top, an ember line along the bottom
    band.rect(0, -h / 2, SCREEN.w, h).fill({ color: 0x16110e, alpha: 0.86 });
    band.rect(0, -h / 2, SCREEN.w, p).fill(0x5a4a3b);
    band.rect(0, -h / 2 + p, SCREEN.w, p).fill({ color: 0x3d3229, alpha: 0.9 });
    band.rect(0, h / 2 - 2 * p, SCREEN.w, p).fill(0x9c3a12);
    band.rect(0, h / 2 - p, SCREEN.w, p).fill(0xf0712c);
    box.addChild(band, title);
    title.position.set(SCREEN.w / 2, sub ? -14 : 0);
    if (sub) {
      const s = textSprite(sub.toUpperCase(), { fill: 0xd8c9a8 }, 3, this.k, true);
      s.position.set(SCREEN.w / 2, h / 2 - 28);
      box.addChild(s);
    }
    box.position.set(0, FIELD_AT.y + y);
    this.overlay.addChildAt(box, 0);
    const inMs = 130;
    const outMs = 150;
    await this.clock.tween(inMs, (t) => {
      band.scale.y = t;
      box.alpha = t;
      title.x = SCREEN.w / 2 - from * 260 * (1 - ease.outCubic(t));
    });
    await this.clock.tween(Math.max(0, ms - inMs - outMs), (t) => {
      title.x = SCREEN.w / 2 + from * 24 * t;
    });
    await this.clock.tween(outMs, (t) => {
      box.alpha = 1 - t;
      band.scale.y = 1 - t;
    });
    box.destroy({ children: true });
  }

  private fade(to: number, ms: number): Promise<void> {
    const from = this.fadeRect.alpha;
    return this.clock.tween(ms, (t) => {
      this.fadeRect.alpha = lerp(from, to, t);
    });
  }

  private flash(strength: number, ms: number) {
    if (this.clock.skipping || this.flashScale <= 0) return;
    const peak = strength * this.flashScale;
    void this.clock.tween(ms, (t) => {
      this.flashRect.alpha = peak * (1 - t);
    });
  }

  private shake(amount: number) {
    if (this.shakeScale > 0 && !this.clock.skipping) this.trauma = Math.min(1, this.trauma + amount * 0.6);
  }

  private punch(amount: number, ms: number): Promise<void> {
    return this.clock.tween(ms, (t) => {
      this.zoom = 1 + amount * ease.yoyo(t);
    });
  }

  private tick(dt: number) {
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dt * 0.0022);
    const mag = this.trauma * this.trauma * 20 * this.shakeScale;
    const ox = mag ? rand(-mag, mag) : 0;
    const oy = mag ? rand(-mag, mag) * 0.7 : 0;
    this.world.position.set(Math.round((FIELD_AT.x + VIEW.w / 2 + ox) * this.k) / this.k, Math.round((FIELD_AT.y + VIEW.h / 2 + oy) * this.k) / this.k);
    this.world.scale.set(this.zoom);

    if (this.markFx && this.marked) {
      const v = this.views.get(this.marked);
      if (v) this.markFx.sprite.position.set(v.chest.x, v.chest.y);
    }

    if (this.pointer) {
      const v = this.views.get(this.pointer.uid);
      if (!v?.alive) return this.pointAt(null);
      const bob = Math.round(Math.abs(Math.sin(this.clock.now / 190)) * 4) * this.snap(ART.ui);
      this.pointer.arrow.position.set(Math.round(v.head.x * this.k) / this.k, Math.round((v.head.y - 44 - bob) * this.k) / this.k);
      if (this.clock.now >= this.pointer.next) {
        this.pointer.next = this.clock.now + 900;
        this.fx.spawn(FX.clickHint, this.fxLayer, v.chest.x, v.chest.y, { scale: 1.5 });
      }
    }
  }
}

/** Index of the `actionEnd` that closes the `actionStart` at `from` (actions can nest for counters). */
function matchEnd(events: BattleEvent[], from: number): number {
  let depth = 0;
  for (let i = from; i < events.length; i++) {
    if (events[i].t === 'actionStart') depth++;
    else if (events[i].t === 'actionEnd' && --depth === 0) return i;
  }
  return events.length - 1;
}

/** Split an action's events into volleys of simultaneous hits, each with its consequences. */
function planAction(seg: BattleEvent[]): ActionPlan {
  const start = seg[0] as Ev<'actionStart'>;
  const last = seg[seg.length - 1];
  const end = last.t === 'actionEnd' ? last : undefined;
  const body = seg.slice(1, end ? -1 : undefined);
  const plan: ActionPlan = { start, pre: [], steps: [], counters: [], end };
  let cur: Step | null = null;
  for (let i = 0; i < body.length; i++) {
    const ev = body[i];
    if (ev.t === 'actionStart') {
      const close = matchEnd(body, i);
      plan.counters.push(body.slice(i, close + 1));
      i = close;
    } else if (ev.t === 'hit' && !ev.reflected && ev.source === start.uid) {
      // Same hit index on a new target joins the current volley; anything else starts the next one.
      const first = cur?.hits[0];
      if (cur && first && first.hit === ev.hit && !cur.hits.some((h) => !h.reflected && h.target === ev.target)) {
        cur.hits.push(ev);
      } else {
        cur = { hits: [ev], after: [] };
        plan.steps.push(cur);
      }
    } else if (ev.t === 'hit' && cur) {
      cur.hits.push(ev);
    } else if (cur) {
      cur.after.push(ev);
    } else {
      plan.pre.push(ev);
    }
  }
  return plan;
}
