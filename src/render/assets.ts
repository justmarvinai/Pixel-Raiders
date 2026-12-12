import { Assets, Rectangle, Texture, TextureSource } from 'pixi.js';

TextureSource.defaultOptions.scaleMode = 'nearest';

const BASE = `${import.meta.env.BASE_URL}assets/`;
export const assetUrl = (path: string) => BASE + path;

export interface VfxMeta {
  w: number;
  h: number;
  /** Pivot inside a frame. */
  px: number;
  py: number;
  n: number;
  ms: number;
  loop?: boolean;
  /** Frame on which the effect connects. */
  hit?: number;
  v?: string[];
}

export interface BackdropMeta {
  name: string;
  layers: { file: string; factor: number }[];
  horizon: number;
  ambient: string;
  shadow: string;
  particles?: string;
}

export interface IconRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Opaque bounds of a unit sprite, in texture pixels. */
export interface UnitArt {
  texture: Texture;
  silhouette: Texture;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const VFX_COLUMNS = 8;

let vfxIndex: Record<string, VfxMeta> = {};
let backdropIndex: Record<string, BackdropMeta> = {};
let iconIndex: Record<string, IconRect> = {};
let unitIndex: Record<string, { size: number }> = {};
let iconSheet: Texture | null = null;

const vfxFrames = new Map<string, Texture[]>();
const vfxLoading = new Map<string, Promise<void>>();
const units = new Map<string, UnitArt>();
const unitLoading = new Map<string, Promise<void>>();
const icons = new Map<string, Texture>();
const misc = new Map<string, Texture>();

async function json<T>(path: string): Promise<T> {
  const res = await fetch(assetUrl(path));
  if (!res.ok) throw new Error(`Missing asset index: ${path}`);
  return (await res.json()) as T;
}

async function tex(path: string): Promise<Texture> {
  try {
    return (await Assets.load(assetUrl(path))) as Texture;
  } catch {
    console.warn('[assets] missing', path);
    return Texture.WHITE;
  }
}

/** Load the indexes and the small always-needed textures. */
export async function loadCore() {
  [vfxIndex, backdropIndex, iconIndex, unitIndex] = await Promise.all([
    json<Record<string, VfxMeta>>('vfx/vfx.json'),
    json<Record<string, BackdropMeta>>('backdrops/backdrops.json'),
    json<Record<string, IconRect>>('ui/icons.json'),
    json<Record<string, { size: number }>>('units/units.json'),
  ]);
  iconSheet = await tex('ui/icons.png');
  await Promise.all(['shadow', 'coin', 'xp_orb'].map(async (name) => misc.set(name, await tex(`ui/sprites/${name}.png`))));
}

export const vfxMeta = (id: string): VfxMeta | undefined => vfxIndex[id.split('@')[0]];
export const backdropMeta = (id: string): BackdropMeta | undefined => backdropIndex[id];
export const miscTexture = (name: string): Texture => misc.get(name) ?? Texture.WHITE;
/** Side length of a unit's source art in pixels (32 or 64). Everything is drawn as if it were 32. */
export const unitSize = (sprite: string): number => unitIndex[sprite]?.size ?? UNIT_BASE;
export const UNIT_BASE = 32;

export function iconTexture(name: string): Texture {
  let t = icons.get(name);
  if (!t) {
    const r = iconIndex[name];
    t = r && iconSheet ? new Texture({ source: iconSheet.source, frame: new Rectangle(r.x, r.y, r.w, r.h) }) : Texture.EMPTY;
    icons.set(name, t);
  }
  return t;
}

/** Frames of a strip laid out left to right. */
export function stripFrames(texture: Texture, frameW: number): Texture[] {
  const n = Math.max(1, Math.floor(texture.width / frameW));
  return Array.from({ length: n }, (_, i) => new Texture({ source: texture.source, frame: new Rectangle(i * frameW, 0, frameW, texture.height) }));
}

export function loadVfx(id: string): Promise<void> {
  if (vfxFrames.has(id)) return Promise.resolve();
  let p = vfxLoading.get(id);
  if (!p) {
    const meta = vfxMeta(id);
    if (!meta) {
      console.warn('[assets] unknown vfx', id);
      vfxFrames.set(id, []);
      return Promise.resolve();
    }
    p = tex(`vfx/${id}.png`).then((sheet) => {
      const frames: Texture[] = [];
      for (let i = 0; i < meta.n; i++) {
        const frame = new Rectangle((i % VFX_COLUMNS) * meta.w, Math.floor(i / VFX_COLUMNS) * meta.h, meta.w, meta.h);
        frames.push(sheet === Texture.WHITE ? Texture.EMPTY : new Texture({ source: sheet.source, frame }));
      }
      vfxFrames.set(id, frames);
    });
    vfxLoading.set(id, p);
  }
  return p;
}

export const vfxTextures = (id: string): Texture[] | undefined => vfxFrames.get(id);

/** A white copy of a sprite, for hit flashes. */
function makeSilhouette(texture: Texture): { silhouette: Texture; bounds: Omit<UnitArt, 'texture' | 'silhouette'> } {
  const w = texture.width;
  const h = texture.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const bounds = { left: 0, right: w - 1, top: 0, bottom: h - 1 };
  try {
    ctx.drawImage(texture.source.resource as CanvasImageSource, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;
    let l = w;
    let r = -1;
    let t = h;
    let b = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 40) {
          if (x < l) l = x;
          if (x > r) r = x;
          if (y < t) t = y;
          if (y > b) b = y;
        }
      }
    }
    if (r >= 0) Object.assign(bounds, { left: l, right: r, top: t, bottom: b });
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
  } catch {
    // Leave an empty silhouette; the unit still renders.
  }
  return { silhouette: Texture.from(canvas), bounds };
}

/** `sprite` is a folder in assets/units, or 'dummy'. `facing` picks the direction file. */
export function loadUnit(sprite: string, facing: string): Promise<void> {
  const key = `${sprite}/${facing}`;
  if (units.has(key)) return Promise.resolve();
  let p = unitLoading.get(key);
  if (!p) {
    const path = sprite === 'dummy' ? 'ui/sprites/dummy.png' : `units/${sprite}/${facing}.png`;
    p = tex(path).then((texture) => {
      const { silhouette, bounds } = makeSilhouette(texture);
      units.set(key, { texture, silhouette, ...bounds });
    });
    unitLoading.set(key, p);
  }
  return p;
}

export const unitArt = (sprite: string, facing: string): UnitArt | undefined => units.get(`${sprite}/${facing}`);

export async function loadBackdrop(id: string): Promise<Texture[]> {
  const meta = backdropMeta(id);
  if (!meta) return [];
  return Promise.all(meta.layers.map((l) => tex(`backdrops/${l.file}`)));
}
