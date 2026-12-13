import { Howl, Howler } from 'howler';
import { ZZFX, zzfx } from 'zzfx';

/**
 * All sound goes through here. Recorded SFX, music and ambience come from the
 * asset pipeline (public/assets/audio); short UI blips are synthesised.
 */
interface Clip {
  kind: 'music' | 'ambience' | 'sfx';
  file: string;
  ext: string[];
  dur: number;
}

export interface Volumes {
  music: number;
  sfx: number;
  ambience: number;
  muted: boolean;
}

export type UiSound = 'click' | 'hover' | 'open' | 'close' | 'coin' | 'levelUp' | 'victory' | 'defeat' | 'error' | 'mark' | 'arm' | 'tick' | 'boss' | 'learn' | 'unlearn' | 'keystone' | 'blip' | 'page' | 'chapter';

const BASE = `${import.meta.env.BASE_URL}assets/audio/`;
const FADE_MS = 900;
const MAX_VOICES_PER_FAMILY = 3;
/** Input that browsers count as the user's permission to play sound. */
const GESTURES = ['pointerdown', 'keydown', 'touchend'] as const;

// zzfx parameter sets: [volume, randomness, frequency, attack, sustain, release, shape, shapeCurve, slide, deltaSlide, pitchJump, pitchJumpTime, repeatTime, noise, modulation, bitCrush, delay, sustainVolume, decay, tremolo]
const UI: Record<UiSound, (number | undefined)[][]> = {
  click: [[0.5, 0, 520, 0, 0.01, 0.05, 1, 1.6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.01]],
  hover: [[0.2, 0, 880, 0, 0.005, 0.02, 0, 1.2]],
  open: [[0.45, 0, 330, 0.01, 0.03, 0.1, 0, 1.4, 6, 0, 120, 0.05]],
  close: [[0.4, 0, 300, 0.01, 0.03, 0.09, 0, 1.4, -6, 0, -90, 0.05]],
  coin: [[0.35, 0, 1320, 0, 0.02, 0.09, 0, 1.3, 0, 0, 440, 0.03, 0, 0, 0, 0, 0, 0.8, 0.02]],
  levelUp: [
    [0.5, 0, 523, 0.01, 0.07, 0.12, 0, 1.5, 0, 0, 131, 0.07, 0, 0, 0, 0, 0, 0.8, 0.03],
    [0.5, 0, 784, 0.01, 0.12, 0.25, 0, 1.5, 0, 0, 262, 0.09, 0, 0, 0, 0, 0.16, 0.8, 0.03],
  ],
  victory: [
    [0.5, 0, 392, 0.01, 0.08, 0.1, 0, 1.6, 0, 0, 131, 0.08],
    [0.5, 0, 659, 0.01, 0.16, 0.35, 0, 1.6, 0, 0, 220, 0.1, 0, 0, 0, 0, 0.2],
  ],
  defeat: [[0.6, 0, 196, 0.02, 0.2, 0.6, 2, 1.2, -1.5, 0, -40, 0.2, 0, 0.1]],
  error: [[0.4, 0, 150, 0.01, 0.04, 0.1, 3, 1, 0, 0, -30, 0.05]],
  mark: [[0.4, 0, 700, 0, 0.02, 0.08, 1, 1.4, 0, 0, 350, 0.04]],
  /** A skill armed by hand: a rising, charged double note. */
  arm: [
    [0.4, 0, 440, 0.01, 0.04, 0.1, 1, 1.5, 4, 0, 220, 0.04, 0, 0, 0, 0, 0, 0.7],
    [0.35, 0, 880, 0.02, 0.05, 0.16, 0, 1.4, 0, 0, 0, 0, 0, 0, 0, 0, 0.06, 0.7],
  ],
  tick: [[0.15, 0, 1200, 0, 0.004, 0.015, 0, 1]],
  boss: [[0.7, 0, 82, 0.03, 0.3, 0.7, 2, 0.8, -0.4, 0, 0, 0, 0, 0.6, 0, 0.1, 0, 0.8, 0.1]],
  /** A Skill Tree rank: a star lights up, a high twinkle with an echo. */
  learn: [[0.32, 0, 1320, 0, 0.02, 0.1, 0, 1.5, 0, 0, 660, 0.04, 0, 0, 0, 0, 0.05, 0.6]],
  /** A rank given back: the twinkle falling. */
  unlearn: [[0.3, 0, 880, 0, 0.02, 0.12, 0, 1.4, -3, 0, -330, 0.04]],
  /** A keystone: a bright chord with a shimmer on top. */
  keystone: [
    [0.42, 0, 523, 0.01, 0.08, 0.16, 0, 1.5, 0, 0, 262, 0.08, 0, 0, 0, 0, 0, 0.8],
    [0.42, 0, 784, 0.01, 0.12, 0.26, 0, 1.5, 0, 0, 392, 0.1, 0, 0, 0, 0, 0.12, 0.8],
    [0.26, 0, 1568, 0.03, 0.2, 0.4, 0, 1.2, 0, 0, 0, 0, 0, 0, 3, 0, 0.18, 0.6],
  ],
  /** A speaking voice: one soft syllable while dialogue types out (pitched per speaker). */
  blip: [[0.1, 0.05, 330, 0, 0.012, 0.03, 1, 1.4]],
  /** A story panel turns: a low breath of air. */
  page: [[0.22, 0, 180, 0.06, 0.06, 0.32, 4, 1, -2, 0, 0, 0, 0, 0.4]],
  /** A chamber's title card: a deep bell with a slow echo. */
  chapter: [
    [0.5, 0, 98, 0.01, 0.25, 1.4, 0, 1.3, 0, 0, 0, 0, 0, 0, 0, 0, 0.3, 0.7, 0.15],
    [0.22, 0, 147, 0.02, 0.2, 1.1, 0, 1.2, 0, 0, 0, 0, 0, 0, 2, 0, 0.36, 0.6],
  ],
};

class AudioManager {
  private index: Record<string, Clip> = {};
  private families = new Map<string, string[]>();
  private howls = new Map<string, Howl>();
  private lastPlay = new Map<string, number>();
  private voices = new Map<string, number>();
  private volumes: Volumes = { music: 0.5, sfx: 0.7, ambience: 0.5, muted: false };
  /** While true the battle's own sounds are held back: a window covers the fight (the Summon screen). */
  battleQuiet = false;
  private musicId: string | null = null;
  private ambienceId: string | null = null;
  /** What should be playing, kept while the index is still loading. */
  private wanted: { music: string | null; ambience: string | null } = { music: null, ambience: null };
  private retryArmed = false;
  private ready = false;

  async init() {
    if (this.ready) return;
    try {
      const res = await fetch(`${BASE}audio.json`);
      this.index = (await res.json()) as Record<string, Clip>;
    } catch {
      this.index = {};
    }
    for (const id of Object.keys(this.index)) {
      if (this.index[id].kind !== 'sfx') continue;
      const m = /^(.*?)_(\d+)$/.exec(id);
      const family = m ? m[1] : id;
      this.families.set(family, [...(this.families.get(family) ?? []), id]);
    }
    this.ready = true;
    this.swap('music', this.wanted.music);
    this.swap('ambience', this.wanted.ambience);
  }

  /**
   * True until the browser lets the page make sound. Browsers allow it only after the player
   * has clicked or pressed a key; a desktop build can allow it from the start.
   */
  get locked(): boolean {
    Howler.volume(); // creates Howler's audio context if there is none yet
    const ctx = Howler.ctx as AudioContext | undefined;
    return !!ctx && ctx.state !== 'running';
  }

  /** Call from inside a click or key handler: wakes both audio engines. */
  unlock() {
    void (Howler.ctx as AudioContext | undefined)?.resume().catch(() => {});
    void ZZFX.audioContext.resume().catch(() => {});
  }

  /** Music or ambience that the browser refused to start is started again on the next click or key. */
  private retryOnGesture() {
    if (this.retryArmed) return;
    this.retryArmed = true;
    const again = () => {
      this.retryArmed = false;
      for (const e of GESTURES) document.removeEventListener(e, again, true);
      for (const kind of ['music', 'ambience'] as const) {
        const id = kind === 'music' ? this.musicId : this.ambienceId;
        const h = id ? this.howls.get(id) : null;
        if (h && !h.playing()) {
          h.play();
          h.fade(0, kind === 'music' ? this.volumes.music : this.volumes.ambience, FADE_MS);
        }
      }
    };
    for (const e of GESTURES) document.addEventListener(e, again, true);
  }

  private howl(id: string): Howl | null {
    const clip = this.index[id];
    if (!clip) return null;
    let h = this.howls.get(id);
    if (!h) {
      const streamed = clip.kind !== 'sfx';
      h = new Howl({ src: clip.ext.map((e) => `${BASE}${clip.file}.${e}`), loop: streamed, html5: clip.kind === 'music', preload: true, volume: 0 });
      this.howls.set(id, h);
    }
    return h;
  }

  /** Warm up the clips a wave is going to use so the first hit is not silent. */
  preload(families: Iterable<string>) {
    for (const f of families) for (const id of this.families.get(f) ?? []) this.howl(id);
  }

  setVolumes(v: Volumes) {
    this.volumes = v;
    Howler.mute(v.muted);
    if (this.musicId) this.howls.get(this.musicId)?.volume(v.music);
    if (this.ambienceId) this.howls.get(this.ambienceId)?.volume(v.ambience);
  }

  /** Play a random variant of an SFX family (or an exact id). */
  sfx(family: string, opts: { volume?: number; rate?: number; throttleMs?: number } = {}) {
    if (!this.ready || this.volumes.muted || this.volumes.sfx <= 0) return;
    const now = performance.now();
    if (now - (this.lastPlay.get(family) ?? -1e9) < (opts.throttleMs ?? 55)) return;
    if ((this.voices.get(family) ?? 0) >= MAX_VOICES_PER_FAMILY) return;
    const ids = this.families.get(family);
    const id = ids ? ids[Math.floor(Math.random() * ids.length)] : family;
    const h = this.howl(id);
    if (!h) return;
    this.lastPlay.set(family, now);
    this.voices.set(family, (this.voices.get(family) ?? 0) + 1);
    const sound = h.play();
    h.volume(this.volumes.sfx * (opts.volume ?? 1), sound);
    h.rate((opts.rate ?? 1) * (0.94 + Math.random() * 0.12), sound);
    h.once('end', () => this.voices.set(family, Math.max(0, (this.voices.get(family) ?? 1) - 1)), sound);
  }

  /** Synthesised interface sound; `pitch` scales its frequency. */
  ui(name: UiSound, volume = 1, pitch = 1) {
    if (this.volumes.muted || this.volumes.sfx <= 0) return;
    const now = performance.now();
    if (now - (this.lastPlay.get(`ui:${name}`) ?? -1e9) < 40) return;
    this.lastPlay.set(`ui:${name}`, now);
    try {
      for (const params of UI[name]) {
        const p = [...params];
        p[0] = (p[0] ?? 1) * this.volumes.sfx * volume;
        p[2] = (p[2] ?? 220) * pitch;
        zzfx(...p);
      }
    } catch {
      // Audio not unlocked yet.
    }
  }

  private swap(kind: 'music' | 'ambience', id: string | null) {
    const current = kind === 'music' ? this.musicId : this.ambienceId;
    if (current === id) return;
    const target = kind === 'music' ? this.volumes.music : this.volumes.ambience;
    if (current) {
      const old = this.howls.get(current);
      if (old) {
        old.fade(old.volume(), 0, FADE_MS);
        setTimeout(() => {
          if ((kind === 'music' ? this.musicId : this.ambienceId) !== current) old.stop();
        }, FADE_MS + 50);
      }
    }
    if (kind === 'music') this.musicId = id;
    else this.ambienceId = id;
    if (!id) return;
    const h = this.howl(id);
    if (!h) return;
    if (!h.playing()) {
      h.once('playerror', () => this.retryOnGesture());
      h.play();
    }
    h.fade(0, target, FADE_MS);
  }

  music(id: string | null) {
    this.wanted.music = id;
    if (this.ready) this.swap('music', id);
  }

  ambience(id: string | null) {
    this.wanted.ambience = id;
    if (this.ready) this.swap('ambience', id);
  }
}

export const audio = new AudioManager();
