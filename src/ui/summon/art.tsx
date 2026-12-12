import type { CSSProperties } from 'react';
import manifest from '../../../public/assets/summon/summon.json';
import type { ShardId } from '@/data/summon';
import { asset } from '../kit';

interface Point {
  x: number;
  y: number;
}

/** One image of the generated summon art set (see tools/art/summon). */
interface Img {
  file: string;
  w: number;
  h: number;
  /** Top-left in the scene, for fixed layers. */
  x?: number;
  y?: number;
  /** White art, meant to be coloured and blended as light. */
  tint?: boolean;
  /** Anchor inside the sprite, for free sprites. */
  ax?: number;
  ay?: number;
  /** Scene points the anchor is meant for. */
  at?: Point[];
  frames?: number;
  fw?: number;
  fh?: number;
  ms?: number;
}

const ART = manifest as unknown as {
  size: [number, number];
  scale: number;
  gate: Point & { rIn: number; rOut: number };
  dais: Point;
  shardFloat: Point;
  braziers: Point[];
  images: Record<string, Img>;
};

/** Stage pixels per art pixel. */
export const S = ART.scale;
export const SCENE = { w: ART.size[0] * S, h: ART.size[1] * S };
export const GATE = ART.gate;
export const DAIS = ART.dais;
export const SHARD_AT = ART.shardFloat;
export const FLAMES = ART.images.flame.at ?? ART.braziers;
export const BEAM = { w: ART.images.beam.w, h: ART.images.beam.h };
export const frameSize = (name: string) => ({ w: ART.images[name].fw ?? ART.images[name].w, h: ART.images[name].fh ?? ART.images[name].h });

export const artUrl = (name: string) => asset(`summon/${ART.images[name].file}`);
export const shardArt = (id: ShardId) => `shard_${id}`;

/** White art shows as flat light of the current tint, cut out by the image. Full-colour art is drawn as it is. */
function paint(img: Img, name: string): CSSProperties {
  const url = `url(${artUrl(name)})`;
  return img.tint
    ? { backgroundColor: 'var(--light, var(--tint))', maskImage: url, WebkitMaskImage: url, maskSize: '100% 100%', WebkitMaskSize: '100% 100%' }
    : { backgroundImage: url, backgroundSize: '100% 100%' };
}

/** A fixed layer of the scene, at its place from the manifest. */
export function Layer({ name, className = '' }: { name: string; className?: string }) {
  const img = ART.images[name];
  return <div className={`sm-art ${img.tint ? 'sm-light' : ''} ${className}`} style={{ left: (img.x ?? 0) * S, top: (img.y ?? 0) * S, width: img.w * S, height: img.h * S, ...paint(img, name) }} />;
}

/** A free sprite with its anchor on a scene point. `zoom` is a whole-number enlargement. */
export function Sprite({ name, at, zoom = 1, className = '', style }: { name: string; at: Point; zoom?: number; className?: string; style?: CSSProperties }) {
  const img = ART.images[name];
  const k = S * zoom;
  return (
    <div
      className={`sm-art ${img.tint ? 'sm-light' : ''} ${className}`}
      style={{ left: at.x * S - (img.ax ?? img.w / 2) * k, top: at.y * S - (img.ay ?? img.h / 2) * k, width: img.w * k, height: img.h * k, ...paint(img, name), ...style }}
    />
  );
}

/**
 * An animated strip. Loops by default; `once` plays through and vanishes, `hold`
 * plays through and keeps the last frame. `speed` shortens the frame time.
 */
export function Strip({ name, at, zoom = 1, mode = 'loop', speed = 1, className = '' }: { name: string; at: Point; zoom?: number; mode?: 'loop' | 'once' | 'hold'; speed?: number; className?: string }) {
  const img = ART.images[name];
  const frames = img.frames ?? 1;
  const fw = img.fw ?? img.w;
  const fh = img.fh ?? img.h;
  const k = S * zoom;
  const ms = ((img.ms ?? 100) * frames) / speed;
  const inner: CSSProperties =
    mode === 'hold'
      ? { animation: `sm-strip-hold ${Math.round((ms * (frames - 1)) / frames)}ms steps(${frames - 1}) 1 forwards`, ['--end' as string]: `${(-100 * (frames - 1)) / frames}%` }
      : { animation: `sm-strip ${Math.round(ms)}ms steps(${frames}) ${mode === 'loop' ? 'infinite' : '1 forwards'}` };
  return (
    <div className={`sm-art sm-strip ${img.tint ? 'sm-light' : ''} ${className}`} style={{ left: at.x * S - (img.ax ?? fw / 2) * k, top: at.y * S - (img.ay ?? fh / 2) * k, width: fw * k, height: fh * k }}>
      <div style={{ width: fw * frames * k, height: fh * k, ...paint(img, name), ...inner }} />
    </div>
  );
}

/** A shard sprite for cards and buttons, outside the scene. */
export function ShardArt({ id, zoom = 2, className = '' }: { id: ShardId; zoom?: number; className?: string }) {
  const img = ART.images[shardArt(id)];
  return <span className={`sm-shard-art ${className}`} style={{ width: img.w * zoom, height: img.h * zoom, backgroundImage: `url(${artUrl(shardArt(id))})` }} />;
}
