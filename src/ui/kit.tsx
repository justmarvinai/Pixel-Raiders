import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import frames from '../../public/assets/ui/frames.json';
import icons from '../../public/assets/ui/icons.json';
import { audio } from '@/audio/audio';
import type { Element } from '@/data/types';

/** One art pixel of the UI kit in stage pixels. */
export const U = 3;
const BASE = `${import.meta.env.BASE_URL}assets/`;
export const asset = (path: string) => BASE + path;

type IconRect = { x: number; y: number; w: number; h: number };
const ICONS = icons as Record<string, IconRect>;
const FRAMES = frames as Record<string, { w: number; h: number; slice: number | number[] }>;

let atlas = { w: 256, h: 256 };

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Nearest-neighbour upscale of a small image to a data URL (cursors cannot be scaled in CSS). */
function upscale(img: HTMLImageElement, scale: number): string {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth * scale;
  c.height = img.naturalHeight * scale;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL();
}

/** Build the frame classes (.f-panel, .f-button, ...) from the generated kit and read the icon atlas size. */
export async function initKit() {
  const rules: string[] = [];
  for (const [name, f] of Object.entries(FRAMES)) {
    const s = typeof f.slice === 'number' ? [f.slice, f.slice, f.slice, f.slice] : f.slice;
    const width = s.map((v) => `${v * U}px`).join(' ');
    rules.push(`.f-${name}{border-style:solid;border-color:transparent;border-width:${width};border-image:url(${asset(`ui/frames/${name}.png`)}) ${s.join(' ')} fill / ${width} / 0 stretch;image-rendering:pixelated;box-sizing:border-box;}`);
  }
  for (const kind of ['button', 'button_blue', 'button_red']) {
    const src = (state: string) => `url(${asset(`ui/frames/${kind}${state}.png`)})`;
    rules.push(`.f-${kind}:hover:not(:disabled){border-image-source:${src('_hover')};}`);
    rules.push(`.f-${kind}:active:not(:disabled),.f-${kind}.is-down{border-image-source:${src('_down')};}`);
    rules.push(`.f-${kind}:disabled{border-image-source:${src(kind === 'button' ? '_disabled' : '')};${kind === 'button' ? '' : 'filter:grayscale(1) brightness(.7);'}}`);
  }
  const style = document.createElement('style');
  style.textContent = rules.join('\n');
  document.head.appendChild(style);

  try {
    const [sheet, cursor] = await Promise.all([loadImage(asset('ui/icons.png')), loadImage(asset('ui/sprites/cursor.png'))]);
    atlas = { w: sheet.naturalWidth, h: sheet.naturalHeight };
    document.documentElement.style.setProperty('--cursor', `url(${upscale(cursor, 2)}) 2 2, auto`);
  } catch {
    // The game still works with default sizes and the system cursor.
  }
}

export function Icon({ name, scale = U, className = '', style }: { name: string; scale?: number; className?: string; style?: CSSProperties }) {
  const r = ICONS[name];
  if (!r) return <span className={`icon ${className}`} style={{ width: 16 * scale, height: 16 * scale, ...style }} />;
  return (
    <span
      className={`icon ${className}`}
      style={{
        width: r.w * scale,
        height: r.h * scale,
        backgroundImage: `url(${asset('ui/icons.png')})`,
        backgroundPosition: `${-r.x * scale}px ${-r.y * scale}px`,
        backgroundSize: `${atlas.w * scale}px ${atlas.h * scale}px`,
        ...style,
      }}
    />
  );
}

/** A skill tile: element-coloured plate with the skill's glyph on top. Passives use the octagonal plate. */
export function SkillIcon({ element, glyph, passive = false, scale = 2 }: { element: Element; glyph: string; passive?: boolean; scale?: number }) {
  return (
    <span className="skill-icon" style={{ width: 24 * scale, height: 24 * scale }}>
      <Icon name={`skbg_${element}${passive ? '_passive' : ''}`} scale={scale} />
      <Icon name={glyph} scale={scale} style={{ position: 'absolute', left: 4 * scale, top: 4 * scale }} />
    </span>
  );
}

export function Stars({ count, awaken = 0, max = 6, scale = 2 }: { count: number; awaken?: number; max?: number; scale?: number }) {
  return (
    <span className="stars">
      {Array.from({ length: max }, (_, i) => (
        <Icon key={i} name={i < awaken ? 'star_blue' : i < count ? 'star' : 'star_empty'} scale={scale} />
      ))}
    </span>
  );
}

/** A unit sprite still, facing the given direction. */
export function UnitSprite({ sprite, dir = 'south', scale = 3, className = '' }: { sprite: string; dir?: string; scale?: number; className?: string }) {
  return <img className={`px ${className}`} src={asset(`units/${sprite}/${dir}.png`)} width={32 * scale} height={32 * scale} alt="" draggable={false} />;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'gold' | 'blue' | 'red'; small?: boolean; silent?: boolean };

export function Button({ kind = 'gold', small, silent, className = '', onClick, onMouseEnter, children, ...rest }: ButtonProps) {
  const frame = kind === 'gold' ? 'button' : `button_${kind}`;
  return (
    <button
      type="button"
      className={`btn f-${frame} ${small ? 'btn-small' : ''} ${className}`}
      onClick={(e) => {
        if (!silent) audio.ui('click');
        onClick?.(e);
      }}
      onMouseEnter={(e) => {
        audio.ui('hover');
        onMouseEnter?.(e);
      }}
      {...rest}
    >
      <span className="btn-label">{children}</span>
    </button>
  );
}

export function Panel({ kind = 'panel', className = '', style, children }: { kind?: string; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div className={`f-${kind} ${className}`} style={style}>
      {children}
    </div>
  );
}

/** A flat pixel progress bar. `value` is 0..1. */
export function Bar({ value, color, back = '#0b0d1a', height = 18, children, className = '', trail }: { value: number; color: string; back?: string; height?: number; children?: ReactNode; className?: string; trail?: number }) {
  const pct = `${Math.max(0, Math.min(1, value)) * 100}%`;
  return (
    <div className={`bar ${className}`} style={{ height, background: back }}>
      {trail != null && <div className="bar-trail" style={{ width: `${Math.max(0, Math.min(1, trail)) * 100}%` }} />}
      <div className="bar-fill" style={{ width: pct, background: color }} />
      {children && <div className="bar-text">{children}</div>}
    </div>
  );
}
