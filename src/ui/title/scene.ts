import { TITLE, type TitleArt } from './art';

/**
 * The living title scene: a Raider camp at dusk above the rift-torn valley.
 * Layers are drawn back to front on one 2D canvas; each moves against the camera by its own
 * depth factor. Everything that flickers, sways or drifts is drawn in code on top of the stills.
 */

const [LW] = TITLE.size;
const [OX, OY, VW, VH] = TITLE.view;
const { gate: GATE, fire: FIRE, pole: POLE, banner: BANNER, lantern: LANTERN, horizon: HORIZON } = TITLE;

/** How far each depth moves per pixel of camera travel. */
const DEPTH = {
  sky: 0.02,
  stars: 0.03,
  cloudsHigh: 0.06,
  cloudsLow: 0.05,
  mountains: 0.1,
  gate: 0.16,
  valley: 0.2,
  mistFar: 0.27,
  ridge: 0.38,
  mistNear: 0.46,
  cliff: 0.72,
  fore: 1,
};

/** The opening camera move: tilt down from the sky. */
const TILT = { from: -46, seconds: 3.6 };
const MOUSE = { x: 9, y: 3.5 };
const DRIFT = { x: 3.5, y: 1.2 };

const FLAME = ['#fff6c8', '#ffd97a', '#ffab40', '#f0702a', '#c2412c', '#7a1f3a'];
const EMBER = ['#fff0b0', '#ffc65a', '#ff8a30', '#c2412c'];
const RIFT_LIGHT = '#c8fff8';
const RIFT_MID = '#8ff0ea';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  seed: number;
}

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Smooth value noise in 0..1. */
const noise = (x: number) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
};
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);

export class TitleScene {
  private readonly ctx: CanvasRenderingContext2D;
  /** Canvas pixels per art pixel: 4 is native; drops to 2 on machines that cannot keep up. */
  private res = 4;
  private raf = 0;
  private last = 0;
  private time = 0;
  private slowFrames = 0;
  private frames = 0;
  private pointer = { x: 0, y: 0 };
  private cam = { x: 0, y: TILT.from };
  private look = { x: 0, y: 0 };
  /** Rift lightning: 1 at the strike, decays to 0. */
  private bolt = 0;
  private nextBolt = 2.4;
  private riftFrame = 0;
  private nextRift = 0;
  private embers: Spark[] = [];
  private motes: Spark[] = [];
  private meteors: Spark[] = [];
  private nextMeteor = 5;
  private readonly stars: { x: number; y: number; a: number; s: number }[] = [];
  /** Moments the soundscape follows: the rift strikes, a shard of the Gate falls. */
  on: { bolt?: () => void; meteor?: () => void } = {};

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly art: TitleArt,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.resize();
    for (let i = 0; i < 90; i++) {
      const y = hash(i * 3.1 + 1) * 150;
      this.stars.push({ x: hash(i * 7.7) * LW, y, a: (1 - y / 150) * (0.35 + 0.65 * hash(i * 1.3 + 5)), s: 0.6 + hash(i + 9) * 2.4 });
    }
  }

  start() {
    this.last = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.watchSpeed(dt);
      this.update(dt);
      this.draw();
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this.raf);
  }

  /** Pointer position over the stage, -1..1 on both axes. */
  setPointer(x: number, y: number) {
    this.pointer = { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
  }

  /** Jump to the settled camera. */
  skipIntro() {
    this.time = Math.max(this.time, TILT.seconds);
  }

  private resize() {
    this.canvas.width = VW * this.res;
    this.canvas.height = VH * this.res;
    this.ctx.imageSmoothingEnabled = false;
  }

  /** Halve the canvas if the first seconds run well below 40 fps. */
  private watchSpeed(dt: number) {
    if (this.res === 2 || this.frames > 150) return;
    this.frames++;
    if (this.frames > 30 && dt > 0.03) this.slowFrames++;
    if (this.slowFrames > 45) {
      this.res = 2;
      this.resize();
    }
  }

  private update(dt: number) {
    this.time += dt;
    const t = this.time;

    // Camera: opening tilt, a slow breathing drift, and the pointer.
    const tilt = TILT.from * (1 - easeOut(t / TILT.seconds));
    const k = 1 - Math.exp(-dt * 2.6);
    this.look.x += (this.pointer.x * MOUSE.x - this.look.x) * k;
    this.look.y += (this.pointer.y * MOUSE.y - this.look.y) * k;
    this.cam.x = this.look.x + Math.sin(t * 0.11) * DRIFT.x;
    this.cam.y = tilt + this.look.y + Math.sin(t * 0.17 + 1) * DRIFT.y;

    // The rift crackles; now and then it strikes.
    this.bolt *= Math.exp(-dt * 4.2);
    if (t > this.nextBolt) {
      this.bolt = 1;
      this.nextBolt = t + rand(3.5, 8);
      this.on.bolt?.();
    }
    if (t > this.nextRift) {
      this.riftFrame ^= 1;
      this.nextRift = t + (this.bolt > 0.25 ? 0.05 : rand(0.16, 0.5));
    }

    // Embers off the fire.
    if (Math.random() < dt * 5) this.embers.push({ x: FIRE.x + rand(-5, 5), y: FIRE.y - rand(3, 9), vx: rand(-2, 5), vy: rand(-26, -13), age: 0, life: rand(1.6, 3.6), seed: Math.random() * 100 });
    // Motes rising from the fissures and the fallen shards.
    if (Math.random() < dt * 9) {
      const [x, y] = TITLE.motes[Math.floor(Math.random() * TITLE.motes.length)];
      this.motes.push({ x, y, vx: rand(-1, 1), vy: rand(-9, -4), age: 0, life: rand(2, 4.5), seed: Math.random() * 100 });
    }
    // A shard of the Gate still falls, now and then.
    if (t > this.nextMeteor) {
      this.nextMeteor = t + rand(7, 15);
      this.on.meteor?.();
      this.meteors.push({ x: OX + rand(120, VW + 40), y: OY + rand(-10, 30), vx: rand(-120, -80), vy: rand(42, 60), age: 0, life: rand(0.8, 1.2), seed: 0 });
    }
    for (const list of [this.embers, this.motes, this.meteors]) {
      for (const p of list) {
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
    for (const p of this.embers) {
      p.vx += (3 + Math.sin(t * 1.7 + p.seed) * 9) * dt;
      p.vy += 2.5 * dt;
    }
    this.embers = this.embers.filter((p) => p.age < p.life);
    this.motes = this.motes.filter((p) => p.age < p.life);
    this.meteors = this.meteors.filter((p) => p.age < p.life);
  }

  /** Aim the context at a depth: afterwards one unit is one art pixel, in layer coordinates. */
  private at(depth: number) {
    const r = this.res;
    this.ctx.setTransform(r, 0, 0, r, Math.round(-(OX + this.cam.x * depth) * r), Math.round(-(OY + this.cam.y * depth) * r));
  }

  private px(x: number, y: number, color: string, alpha = 1, w = 1, h = 1) {
    const c = this.ctx;
    c.globalAlpha = alpha;
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  }

  private img(name: string, x = 0, y = 0, alpha = 1) {
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(this.art[name], x, y);
  }

  /** A layer that tiles in x, scrolled by `shift`. */
  private wrapped(name: string, shift: number, y = 0, alpha = 1) {
    const x = -((((shift % LW) + LW) % LW) | 0);
    this.img(name, x, y, alpha);
    this.img(name, x + LW, y, alpha);
  }

  private draw() {
    const c = this.ctx;
    const t = this.time;
    const bolt = this.bolt;
    const breath = 0.5 + 0.5 * Math.sin(t * 0.9);
    // Firelight never holds still.
    const flick = 0.55 * noise(t * 9) + 0.45 * noise(t * 23 + 40);
    const wind = 0.75 + 0.25 * Math.sin(t * 0.37) + 0.2 * noise(t * 0.8);

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;

    // ---- sky
    this.at(DEPTH.sky);
    this.img('sky');
    this.at(DEPTH.stars);
    for (const s of this.stars) this.px(s.x, s.y, '#e8e4ff', s.a * (0.45 + 0.55 * Math.sin(t * s.s + s.x)));
    for (const m of this.meteors) {
      const fade = Math.sin(Math.PI * clamp(m.age / m.life));
      const n = Math.hypot(m.vx, m.vy);
      for (let i = 0; i < 12; i++) this.px(m.x - (m.vx / n) * i, m.y - (m.vy / n) * i, i < 2 ? '#ffffff' : RIFT_MID, fade * (1 - i / 12));
    }
    this.at(DEPTH.cloudsHigh);
    this.wrapped('clouds_near', t * 1.7);
    this.at(DEPTH.cloudsLow);
    this.wrapped('clouds_far', t * 0.7);
    this.at(DEPTH.mountains);
    this.img('mountains');

    // ---- the Gate of Echoes
    this.at(DEPTH.gate);
    c.globalCompositeOperation = 'lighter';
    const sway = 0.5 + 0.5 * Math.sin(t * 0.45);
    this.img('rays_a', GATE.x - 130, GATE.y - 130, Math.min(1, (0.3 + 0.5 * sway) * (1 + bolt)));
    this.img('rays_b', GATE.x - 130, GATE.y - 130, Math.min(1, (0.3 + 0.5 * (1 - sway)) * (1 + bolt)));
    const gs = 220 * (1 + 0.05 * breath + 0.1 * bolt);
    c.globalAlpha = Math.min(1, 0.6 + 0.25 * breath + 0.5 * bolt);
    c.drawImage(this.art.gate_glow, GATE.x - gs / 2, GATE.y - gs / 2, gs, gs);
    c.globalCompositeOperation = 'source-over';
    this.img('gate');
    this.img('veil', 0, 0, Math.min(1, 0.7 + 0.2 * breath + 0.3 * bolt));
    const rift = this.riftFrame ? 'rift_b' : 'rift_a';
    this.img(rift, GATE.x - 32, GATE.y - 36, 0.9 + 0.1 * noise(t * 14));
    if (bolt > 0.05) {
      c.globalCompositeOperation = 'lighter';
      this.img(rift, GATE.x - 32, GATE.y - 36, bolt);
      c.globalCompositeOperation = 'source-over';
    }
    // Runes on the ring answer one after another.
    TITLE.runes.forEach(([x, y], i) => {
      const a = Math.pow(Math.max(0, Math.sin(t * 1.4 - i * 0.55)), 6) * 0.9 + bolt * 0.6;
      if (a > 0.04) this.px(x, y, RIFT_LIGHT, Math.min(1, a));
    });
    // Broken pieces hang in the air.
    TITLE.shards.forEach((s, i) => {
      c.globalAlpha = 1;
      c.drawImage(this.art.shards, s.sx, s.sy, s.w, s.h, s.x + Math.round(Math.sin(t * 0.4 + i * 2.1) * 1.2), s.y + Math.round(Math.sin(t * 0.7 + i * 1.7) * 2.2), s.w, s.h);
    });

    // ---- valley
    this.at(DEPTH.valley);
    this.img('valley');
    this.img('veins', 0, 0, Math.min(1, 0.6 + 0.3 * Math.sin(t * 1.3) + 0.5 * bolt));
    TITLE.lights.forEach(([x, y], i) => this.px(x, y, '#fff0b0', 0.25 + 0.75 * noise(t * 2.2 + i * 17)));
    // Glints on the lake.
    const [sx0, sy0, sx1, sy1] = TITLE.shimmer;
    for (let i = 0; i < 16; i++) {
      const beat = t / 0.9 + i * 0.37;
      const n = Math.floor(beat) * 13 + i * 101;
      const x = sx0 + hash(n) * (sx1 - sx0);
      const near = 1 - clamp(Math.abs(x - GATE.x) / 60);
      this.px(x, sy0 + Math.floor(hash(n + 1) * (sy1 - sy0)), near > 0.4 ? RIFT_LIGHT : '#ffd9a0', Math.sin(Math.PI * (beat % 1)) * (0.35 + 0.4 * near), 2 + Math.floor(hash(n + 2) * 5), 1);
    }
    for (const m of this.motes) {
      const a = Math.sin(Math.PI * clamp(m.age / m.life));
      this.px(m.x + Math.sin(m.age * 2 + m.seed) * 1.5, m.y, m.seed > 70 ? '#ffffff' : RIFT_MID, a * 0.9);
    }
    this.at(DEPTH.mistFar);
    this.wrapped('mist', t * 2.2, HORIZON + 14, 0.9);
    this.at(DEPTH.ridge);
    this.img('ridge');
    this.at(DEPTH.mistNear);
    this.wrapped('mist', 260 - t * 3.4, HORIZON + 44, 0.85);

    // ---- the camp
    this.at(DEPTH.cliff);
    this.img('cliff');
    this.img('cliff_lit', 0, 0, 0.62 + 0.38 * flick);
    this.grass(TITLE.grass.cliff, t, wind, '#2e284f', '#4c4780', true);
    c.globalCompositeOperation = 'lighter';
    this.img('fire_glow', FIRE.x - 85, FIRE.y - 39, 0.5 + 0.5 * flick);
    this.img('halo', FIRE.x - 36, FIRE.y - 48, 0.55 + 0.45 * flick);
    c.globalCompositeOperation = 'source-over';
    this.flame(t);
    for (const e of this.embers) {
      const u = e.age / e.life;
      this.px(e.x, e.y, EMBER[Math.min(EMBER.length - 1, Math.floor(u * EMBER.length))], u > 0.7 ? (1 - u) / 0.3 : 1);
    }
    this.banner(t, wind);

    // ---- foreground
    this.at(DEPTH.fore);
    this.img('fore');
    this.grass(TITLE.grass.fore, t, wind, '#0a0918', '#231e46', false);
    this.lantern(t, wind);

    c.globalAlpha = 1;
  }

  /** Pixel fire: a column of light per pixel of width, licking at twelve frames a second. */
  private flame(t: number) {
    const q = Math.floor(t * 12) / 12;
    for (let dx = -6; dx <= 6; dx++) {
      const shape = 1 - Math.pow(Math.abs(dx) / 6.6, 1.6);
      const h = Math.round(shape * (5 + 12 * noise(dx * 0.5 + q * 3.4 + 20)) + 2.5 * noise(dx * 1.4 - q * 6) - 1);
      for (let y = 0; y < h; y++) {
        const rel = y / Math.max(1, h);
        const lean = Math.round(Math.sin(q * 5 + y * 0.45) * rel * 1.4 + rel * 1.2);
        const core = Math.abs(dx) <= 2.4 * (1 - rel * 1.6);
        const col = core ? (rel < 0.25 ? 0 : 1) : rel < 0.32 ? 1 : rel < 0.56 ? 2 : rel < 0.8 ? 3 : rel < 0.93 ? 4 : 5;
        this.px(FIRE.x + dx + lean, FIRE.y - 1 - y, FLAME[col]);
      }
    }
    // Loose tongues above the body.
    for (let i = 0; i < 3; i++) {
      const beat = q * 2.2 + i * 0.37;
      const u = beat % 1;
      const n = Math.floor(beat) * 7 + i * 31;
      this.px(FIRE.x - 3 + hash(n) * 7 + u * 2, FIRE.y - 10 - u * 9, FLAME[u < 0.4 ? 2 : u < 0.75 ? 3 : 4], 1, 1, u < 0.5 ? 2 : 1);
    }
  }

  /** The standard: flat cloth bent column by column, hoisted on its right edge. */
  private banner(t: number, wind: number) {
    const c = this.ctx;
    const { w, h } = BANNER;
    c.globalAlpha = 1;
    for (let x = 0; x < w; x++) {
      const d = (w - 1 - x) / w;
      const phase = t * 4.6 - d * 7.2;
      const wave = Math.sin(phase) + 0.35 * Math.sin(phase * 2.3 + 1);
      const dy = Math.round(wave * (0.3 + 2.4 * d) * wind + d * d * 2.2 * (1.2 - wind));
      const slope = Math.cos(phase);
      const shade = d < 0.07 ? 1 : slope > 0.5 ? 2 : slope < -0.45 ? 0 : 1;
      c.drawImage(this.art.banner, x, shade * h, 1, h, POLE.x - w + x, POLE.y + dy, 1, h);
    }
  }

  private grass(blades: [number, number, number][], t: number, wind: number, body: string, tip: string, firelit: boolean) {
    const c = this.ctx;
    c.globalAlpha = 1;
    for (const [x, y, h] of blades) {
      const gust = Math.sin(t * 1.5 - x * 0.07) + 0.5 * Math.sin(t * 3.1 + x * 0.21 + y);
      const bend = gust * wind * h * 0.3;
      // Blades near the fire catch its light.
      const d = firelit ? Math.hypot(x - FIRE.x, (y - FIRE.y) * 2) : 999;
      const [stem, top] = d < 38 ? ['#6b4040', '#96583f'] : d < 72 ? ['#43304a', '#6a4450'] : [body, tip];
      for (let i = 0; i < h; i++) {
        const u = i / Math.max(1, h - 1);
        c.fillStyle = i === h - 1 ? top : stem;
        c.fillRect(x + Math.round(bend * u * u), y - 1 - i, 1, 1);
      }
    }
  }

  /** The lantern swings on its cord and throws a warm halo. */
  private lantern(t: number, wind: number) {
    const c = this.ctx;
    const a = (Math.sin(t * 1.25) * 0.13 + Math.sin(t * 2.9) * 0.03) * wind;
    const glow = 0.75 + 0.25 * noise(t * 6 + 9);
    for (let i = 1; i <= LANTERN.len; i++) this.px(LANTERN.x + Math.sin(a) * i, LANTERN.y + Math.cos(a) * i, '#100d20');
    const lx = Math.round(LANTERN.x + Math.sin(a) * LANTERN.len);
    const ly = Math.round(LANTERN.y + Math.cos(a) * LANTERN.len);
    c.globalCompositeOperation = 'lighter';
    this.img('halo', lx - 36, ly - 31, glow);
    this.img('halo', lx - 36, ly - 31, glow * 0.6);
    c.globalCompositeOperation = 'source-over';
    this.img('lantern', lx - 3, ly);
  }
}
