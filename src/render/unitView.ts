import { Container, Graphics, Sprite } from 'pixi.js';
import { AFFINITIES } from '@/data/affinities';
import { STATUSES } from '@/data/statuses';
import type { StatusId } from '@/data/types';
import type { UnitSpec } from '@/engine/battle';
import { UNIT_BASE, iconTexture, miscTexture, unitArt, unitSize, type UnitArt } from './assets';
import { ease, lerp, type Clock, type Ease } from './clock';
import { ART, COLORS, TIME } from './config';
import type { FxHandle, FxPlayer } from './fx';
import { textSprite } from './pixelText';

const hexColor = (css: string) => Number.parseInt(css.slice(1), 16);

export const facingOf = (spec: UnitSpec) => (spec.side === 'hero' ? 'south-east' : 'south-west');

interface StatusView {
  id: StatusId;
  stacks: number;
}

/** One combatant on the field: sprite, shadow, overhead bars, status effects, and its motion vocabulary. */
export class UnitView {
  /** Ground position (feet). */
  readonly root = new Container();
  /** HP bar, turn meter and status icons; lives in a layer above all units. */
  readonly overhead = new Container();
  readonly dir: 1 | -1;
  home = { x: 0, y: 0 };
  alive = true;
  /** Logical size of the visible art. */
  height = 0;
  width = 0;
  /** Where the latest damage number / label started and when, so the next one stacks clear of it. */
  lastNumber = { off: 0, at: -1e9 };
  lastLabel = { off: 0, at: -1e9 };
  /** Resolves when the unit is back at its post. */
  settled: Promise<void> = Promise.resolve();
  /** Resolves when the current death animation has finished. */
  dying: Promise<void> = Promise.resolve();

  private art: UnitArt | undefined;
  private shadow: Sprite;
  private lift = new Container();
  private body = new Container();
  private sprite: Sprite;
  private flash: Sprite;
  private bar = new Graphics();
  private icons = new Container();
  private auras = new Map<StatusId, FxHandle>();
  private statuses: StatusView[] = [];
  private k = 1;
  private scale = 1;
  /** Source art pixels per base (32px) pixel: 1 for 32px sprites, 2 for 64px ones. */
  private density: number;
  private hovered: StatusId | null = null;
  /** Called when the pointer enters or leaves one of the status icons. */
  onStatusHover: ((status: StatusId | null, clientX: number, clientY: number) => void) | null = null;
  private hp: number;
  private maxHp: number;
  private shield = 0;
  private trail: number;
  private trailHold = 0;
  private tm = 0;
  private tmShown = 0;
  private dirty = true;
  private phase = Math.random() * Math.PI * 2;
  private breathing = true;
  private barWidth: number;
  private off: () => void;

  constructor(
    public spec: UnitSpec,
    private clock: Clock,
    private fx: FxPlayer,
  ) {
    this.dir = spec.side === 'hero' ? 1 : -1;
    this.hp = this.maxHp = this.trail = spec.stats.hp;
    this.art = unitArt(spec.view.sprite, facingOf(spec));
    this.density = unitSize(spec.view.sprite) / UNIT_BASE;
    this.barWidth = spec.rank === 'raid' ? 64 : spec.rank === 'boss' ? 46 : spec.rank === 'midboss' ? 40 : spec.rank === 'elite' ? 34 : 28;

    this.shadow = new Sprite(miscTexture('shadow'));
    this.shadow.anchor.set(0.5);
    this.shadow.alpha = 0.55;

    this.sprite = new Sprite(this.art?.texture);
    this.flash = new Sprite(this.art?.silhouette);
    this.flash.alpha = 0;
    if (this.art) {
      const ax = (this.art.left + this.art.right + 1) / 2 / this.art.texture.width;
      const ay = (this.art.bottom + 1) / this.art.texture.height;
      this.sprite.anchor.set(ax, ay);
      this.flash.anchor.set(ax, ay);
    }
    if (spec.view.tint != null) this.sprite.tint = spec.view.tint;

    this.body.addChild(this.sprite, this.flash);
    this.lift.addChild(this.body);
    this.root.addChild(this.shadow, this.lift);
    this.overhead.addChild(this.bar, this.icons);

    this.off = clock.onTick((dt) => this.tick(dt));
  }

  destroy() {
    this.off();
    for (const a of this.auras.values()) a.stop();
    this.auras.clear();
    this.root.destroy({ children: true });
    this.overhead.destroy({ children: true });
  }

  layout(k: number) {
    this.k = k;
    this.scale = Math.max(1, Math.round(((ART.unit * this.spec.view.scale) / this.density) * k)) / k;
    this.sprite.scale.set(this.scale);
    this.flash.scale.set(this.scale);
    const artH = this.art ? this.art.bottom - this.art.top + 1 : UNIT_BASE;
    const artW = this.art ? this.art.right - this.art.left + 1 : UNIT_BASE;
    this.height = artH * this.scale;
    this.width = artW * this.scale;
    const shadowScale = Math.max(1, Math.round(ART.unit * k)) / k;
    this.shadow.scale.set((shadowScale * artW) / this.density / 24, shadowScale * Math.min(1.6, this.spec.view.scale));
    this.dirty = true;
    this.layoutIcons();
  }

  // ------------------------------------------------------------ positions

  place(x: number, y: number) {
    this.root.position.set(x, y);
    this.root.zIndex = y;
  }

  setHome(x: number, y: number) {
    this.home = { x, y };
  }

  /** Chest height, where hits land and projectiles leave from. */
  get chest() {
    return { x: this.root.x, y: this.root.y - this.height * 0.5 };
  }
  get head() {
    return { x: this.root.x, y: this.root.y - this.height };
  }
  get x() {
    return this.root.x;
  }
  /** Torn down (a fresh wave or chamber replaced it); its sprites must not be touched any more. */
  get gone() {
    return this.root.destroyed;
  }

  /** The unit's own motions: once it is gone they stop touching it (they can outlive it by a moment). */
  private tween(ms: number, step: (t: number) => void, easing?: Ease): Promise<void> {
    return this.clock.tween(
      ms,
      (t) => {
        if (!this.gone) step(t);
      },
      easing,
    );
  }
  get y() {
    return this.root.y;
  }

  moveTo(x: number, y: number, ms: number, easing = ease.outCubic): Promise<void> {
    const sx = this.root.x;
    const sy = this.root.y;
    return this.tween(ms, (t) => this.place(lerp(sx, x, t), lerp(sy, y, t)), easing);
  }

  goHome(ms = TIME.recover): Promise<void> {
    this.settled = this.moveTo(this.home.x, this.home.y, ms, ease.outCubic);
    return this.settled;
  }

  // -------------------------------------------------------------- motions

  /** Lean back before striking. */
  anticipate(ms = TIME.anticipation): Promise<void> {
    return this.tween(ms, (t) => {
      this.lift.x = -this.dir * 12 * t;
      this.body.scale.set(1 + 0.06 * t, 1 - 0.07 * t);
    });
  }

  /** Snap forward into a strike; call `release` afterwards. */
  strike(ms = TIME.strike): Promise<void> {
    return this.tween(
      ms,
      (t) => {
        this.lift.x = lerp(-this.dir * 12, this.dir * 26, t);
        this.body.scale.set(lerp(1.06, 1.12, t), lerp(0.93, 0.92, t));
      },
      ease.outExpo,
    );
  }

  release(ms = 110): Promise<void> {
    const sx = this.lift.x;
    const bx = this.body.scale.x;
    const by = this.body.scale.y;
    return this.tween(
      ms,
      (t) => {
        this.lift.x = lerp(sx, 0, t);
        this.body.scale.set(lerp(bx, 1, t), lerp(by, 1, t));
      },
      ease.outQuad,
    );
  }

  /** Small jump, used for casts and celebrations. */
  hop(height = 22, ms = 260): Promise<void> {
    return this.tween(ms, (t) => {
      const a = ease.yoyo(t);
      this.lift.y = -height * a;
      this.body.scale.set(1 - 0.05 * a, 1 + 0.07 * a);
    });
  }

  /** Raise up and hold while channelling; returns a function that lands the unit. */
  async channel(ms = TIME.castWindup): Promise<void> {
    await this.tween(
      ms,
      (t) => {
        this.lift.y = -14 * t;
        this.body.scale.set(1 - 0.04 * t, 1 + 0.06 * t);
      },
      ease.outBack,
    );
  }

  land(ms = 140): Promise<void> {
    const sy = this.lift.y;
    const bx = this.body.scale.x;
    const by = this.body.scale.y;
    return this.tween(
      ms,
      (t) => {
        this.lift.y = lerp(sy, 0, t);
        this.body.scale.set(lerp(bx, 1, t), lerp(by, 1, t));
      },
      ease.inQuad,
    );
  }

  /** Recoil from firing a projectile. */
  recoil(ms = 160): Promise<void> {
    return this.tween(ms, (t) => {
      const a = ease.yoyo(t);
      this.lift.x = -this.dir * 10 * a;
      this.body.scale.set(1 - 0.05 * a, 1 + 0.04 * a);
    });
  }

  /** Brief pop when the unit's turn starts. */
  pulse(): Promise<void> {
    return this.tween(140, (t) => {
      const a = ease.yoyo(t);
      this.body.scale.set(1 + 0.05 * a, 1 + 0.05 * a);
    });
  }

  /** Take a hit: white flash, knockback, squash. `from` is the attacker's facing. */
  hurt(from: 1 | -1, power = 1): Promise<void> {
    const push = from * (10 + 14 * power);
    this.flashColor(0xffffff, 1);
    return this.tween(TIME.hurt, (t) => {
      const a = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75;
      this.lift.x = push * a;
      this.body.scale.set(1 - 0.12 * a * power, 1 + 0.08 * a * power);
      this.flash.alpha = Math.max(0, 1 - t * 2.2);
    });
  }

  /** Tint the whole sprite briefly (status ticks, heals, buffs). */
  flashColor(color: number, strength = 0.8, ms = 260) {
    this.flash.tint = color;
    void this.tween(ms, (t) => {
      this.flash.alpha = strength * (1 - t);
    });
  }

  die(from: 1 | -1): Promise<void> {
    this.alive = false;
    this.clearStatuses();
    this.overhead.visible = false;
    this.flash.tint = 0xffffff;
    this.dying = this.tween(
      TIME.death,
      (t) => {
        if (this.alive) return;
        this.lift.x = from * 46 * ease.outCubic(t);
        this.lift.y = -18 * ease.yoyo(Math.min(1, t * 1.6));
        this.flash.alpha = Math.max(0, 0.9 - t * 1.4);
        this.body.alpha = t < 0.35 ? 1 : 1 - (t - 0.35) / 0.65;
        this.body.scale.set(1 + 0.25 * t, 1 - 0.55 * ease.inQuad(t));
        this.shadow.alpha = 0.55 * (1 - t);
      },
    ).then(() => {
      if (!this.alive && !this.gone) this.root.visible = false;
    });
    return this.dying;
  }

  /** Stand back up (revive, or returning for the next wave). */
  restore(hp: number) {
    this.alive = true;
    this.root.visible = true;
    this.overhead.visible = true;
    this.lift.position.set(0, 0);
    this.body.alpha = 1;
    this.body.scale.set(1);
    this.shadow.alpha = 0.55;
    this.flash.alpha = 0;
    this.hp = this.trail = hp;
    this.dirty = true;
  }

  /** Not there yet (only the shadow shows): `appear` brings the body in. */
  hide() {
    this.body.alpha = 0;
  }

  /** Fade and slide in (enemies arriving, heroes regrouping). */
  appear(ms = 260): Promise<void> {
    this.body.alpha = 0;
    return this.tween(ms, (t) => {
      this.body.alpha = t;
    });
  }

  /** A faded copy of the sprite as it looks now, for dash trails. The caller owns it. */
  ghost(): Sprite {
    const g = new Sprite(this.sprite.texture);
    g.anchor.copyFrom(this.sprite.anchor);
    g.scale.set(this.scale);
    g.tint = 0x9fd0ff;
    g.alpha = 0.45;
    return g;
  }

  setBreathing(on: boolean) {
    this.breathing = on;
  }

  /** A shade darker, for a unit that waits while another speaks. */
  setShade(on: boolean) {
    this.body.tint = on ? 0x9a9db4 : 0xffffff;
  }

  setOverheadVisible(on: boolean) {
    this.overhead.visible = on && this.alive;
  }

  /** Bob as if running; `t` is the travel progress 0..1. */
  runCycle(t: number, strides = 5) {
    const a = Math.abs(Math.sin(t * Math.PI * strides + this.phase));
    this.lift.y = t >= 1 ? 0 : -10 * a;
    this.body.scale.set(1, t >= 1 ? 1 : 1 - 0.04 * (1 - a));
  }

  // ------------------------------------------------------------------ hud

  /** Refresh for a new wave: full health, new stat block. */
  reset(spec: UnitSpec) {
    this.spec = spec;
    this.maxHp = spec.stats.hp;
    this.shield = 0;
    this.tm = this.tmShown = 0;
    this.clearStatuses();
    this.restore(spec.stats.hp);
  }

  setHp(hp: number, shield?: number) {
    if (hp < this.hp) this.trailHold = 260;
    else this.trail = hp;
    this.hp = hp;
    if (shield != null) this.setShield(shield);
    this.dirty = true;
  }

  setShield(amount: number) {
    this.shield = amount;
    this.dirty = true;
    this.syncAura('shield', amount > 0);
  }

  setMeter(tm: number) {
    this.tm = Math.max(0, Math.min(100, tm));
  }

  bumpMeter(delta: number) {
    this.setMeter(this.tm + delta);
  }

  /** Clickable area in local coordinates (enemies can be marked). */
  get bounds() {
    return { x: -this.width / 2 - 10, y: -this.height - 10, w: this.width + 20, h: this.height + 20 };
  }

  addStatus(id: StatusId, stacks: number) {
    const s = this.statuses.find((x) => x.id === id);
    if (s) s.stacks = stacks;
    else this.statuses.push({ id, stacks });
    this.syncAura(id, true);
    this.layoutIcons();
  }

  removeStatus(id: StatusId) {
    this.statuses = this.statuses.filter((s) => s.id !== id);
    this.syncAura(id, false);
    this.layoutIcons();
  }

  clearStatuses() {
    this.statuses = [];
    for (const a of this.auras.values()) a.stop();
    this.auras.clear();
    this.layoutIcons();
  }

  private syncAura(id: StatusId, on: boolean) {
    const def = STATUSES[id];
    const has = this.auras.get(id);
    if (on && !has && def.aura && this.alive) {
      const h = this.fx.spawn(def.aura, this.lift, 0, -this.height * 0.45, { loop: true, alpha: def.kind === 'buff' ? 0.5 : 0.85, scale: def.kind === 'buff' ? 0.75 : 1 });
      if (h) this.auras.set(id, h);
    } else if (!on && has) {
      has.stop();
      this.auras.delete(id);
    }
  }

  private layoutIcons() {
    this.icons.removeChildren().forEach((c) => c.destroy());
    if (this.hovered) {
      this.hovered = null;
      this.onStatusHover?.(null, 0, 0);
    }
    const s = Math.max(1, Math.round(2 * this.k)) / this.k;
    const shown = this.statuses.filter((x) => x.id !== 'shield').slice(0, 6);
    const step = 12 * s + 2;
    const startX = -((shown.length - 1) * step) / 2;
    shown.forEach((st, i) => {
      const icon = new Sprite(iconTexture(STATUSES[st.id].icon));
      icon.anchor.set(0.5, 1);
      icon.scale.set(s);
      icon.position.set(startX + i * step, 0);
      icon.eventMode = 'static';
      icon.cursor = 'help';
      const over = (e: { clientX: number; clientY: number }) => {
        this.hovered = st.id;
        this.onStatusHover?.(st.id, e.clientX, e.clientY);
      };
      icon.on('pointerover', over);
      icon.on('pointermove', over);
      icon.on('pointerout', () => {
        if (this.hovered !== st.id) return;
        this.hovered = null;
        this.onStatusHover?.(null, 0, 0);
      });
      this.icons.addChild(icon);
      if (st.stacks > 1) {
        const n = textSprite(String(st.stacks), { fill: 0xffffff }, 2, this.k, true);
        n.position.set(icon.x + 5 * s, -3 * s);
        this.icons.addChild(n);
      }
    });
  }

  private drawBar() {
    const p = Math.max(1, Math.round(ART.ui * this.k)) / this.k;
    const w = this.barWidth;
    const g = this.bar;
    g.clear();
    g.scale.set(p);
    const x0 = -Math.round(w / 2);
    // affinity pip
    g.rect(x0 - 7, 0, 7, 7).fill(COLORS.ink);
    g.rect(x0 - 6, 1, 5, 5).fill(hexColor(AFFINITIES[this.spec.affinity].color));
    g.rect(x0 - 6, 4, 5, 2).fill({ color: 0x000000, alpha: 0.22 });
    // frame
    g.rect(x0 - 1, 0, w + 2, 7).fill(COLORS.ink);
    g.rect(x0, 1, w, 3).fill(COLORS.hpBack);
    const frac = (v: number) => Math.max(0, Math.min(w, Math.ceil((v / this.maxHp) * w)));
    const hpW = this.hp > 0 ? Math.max(1, frac(this.hp)) : 0;
    const trailW = frac(this.trail);
    if (trailW > hpW) g.rect(x0 + hpW, 1, trailW - hpW, 3).fill(COLORS.hpTrail);
    const color = this.spec.side === 'hero' ? COLORS.heroHp : this.spec.rank === 'boss' || this.spec.rank === 'midboss' || this.spec.rank === 'raid' ? COLORS.bossHp : COLORS.enemyHp;
    if (hpW > 0) {
      g.rect(x0, 1, hpW, 3).fill(color);
      g.rect(x0, 1, hpW, 1).fill({ color: 0xffffff, alpha: 0.35 });
      g.rect(x0, 3, hpW, 1).fill({ color: 0x000000, alpha: 0.25 });
    }
    if (this.shield > 0) {
      const sw = Math.max(1, Math.min(w, Math.ceil((this.shield / this.maxHp) * w)));
      g.rect(x0, 1, sw, 2).fill({ color: COLORS.shield, alpha: 0.9 });
    }
    // turn meter
    g.rect(x0, 5, w, 1).fill(COLORS.tmBack);
    const tw = Math.round((this.tmShown / 100) * w);
    if (tw > 0) g.rect(x0, 5, tw, 1).fill(COLORS.tm);
    this.icons.y = -2 * p;
    this.bar.y = 0;
  }

  private tick(dt: number) {

    if (this.trailHold > 0) {
      this.trailHold -= dt;
    } else if (this.trail > this.hp) {
      this.trail = Math.max(this.hp, this.trail - this.maxHp * dt * 0.0022);
      this.dirty = true;
    }
    if (Math.abs(this.tmShown - this.tm) > 0.5) {
      this.tmShown = this.tm < this.tmShown ? this.tm : Math.min(this.tm, this.tmShown + dt * 0.6);
      this.dirty = true;
    }
    if (this.dirty) {
      this.dirty = false;
      this.drawBar();
    }

    if (this.alive && this.breathing) {
      const b = Math.sin(this.clock.now / 420 + this.phase);
      this.sprite.scale.set(this.scale * (1 - 0.012 * b), this.scale * (1 + 0.022 * b));
      this.flash.scale.copyFrom(this.sprite.scale);
    }

    const k = this.k;
    this.overhead.position.set(Math.round(this.root.x * k) / k, Math.round((this.root.y - this.height - 26) * k) / k);
  }
}
