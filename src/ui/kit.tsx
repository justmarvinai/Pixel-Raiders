import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import frames from '../../public/assets/ui/frames.json';
import icons from '../../public/assets/ui/icons.json';
import units from '../../public/assets/units/units.json';
import { audio } from '@/audio/audio';
import { AFFINITIES } from '@/data/affinities';
import { CURRENCIES, type CurrencyId, type Drops } from '@/data/currencies';
import { STATUSES } from '@/data/statuses';
import type { Affinity, ChampionDef, Element, StatusId } from '@/data/types';
import { fmt } from '@/game/format';
import { unitSpritePath } from '@/game/sprites';
import { t, tn } from '@/game/text';
import { Tip } from './tooltip';

/** One art pixel of the UI kit in stage pixels. */
export const U = 3;
const BASE = `${import.meta.env.BASE_URL}assets/`;
export const asset = (path: string) => BASE + path;

type IconRect = { x: number; y: number; w: number; h: number };
const ICONS = icons as Record<string, IconRect>;
const FRAMES = frames as Record<string, { w: number; h: number; slice: number | number[]; repeat?: boolean }>;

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

/**
 * Build the frame classes from the generated kit:
 *   .f-<name>   the frame as the element's border (it takes layout space)
 *   .fx-<name>  the same frame drawn behind the element (layout untouched)
 * States follow the frame names: <name>_hover on hover, <name>_down while pressed (or
 * .is-down), <name>_active or <name>_on with .is-on; buttons use button_disabled.
 */
export async function initKit() {
  const rules: string[] = [];
  const url = (name: string) => `url(${asset(`ui/frames/${name}.png`)})`;
  for (const [name, f] of Object.entries(FRAMES)) {
    const s = typeof f.slice === 'number' ? [f.slice, f.slice, f.slice, f.slice] : f.slice;
    const width = s.map((v) => `${v * U}px`).join(' ');
    const look = `border-style:solid;border-color:transparent;border-width:${width};border-image:${url(name)} ${s.join(' ')} fill / ${width} / 0 ${f.repeat ? 'repeat' : 'stretch'};image-rendering:pixelated;`;
    rules.push(`.f-${name}{${look}box-sizing:border-box;}`);
    // :where() keeps the position at no specificity, so a layout rule (position: absolute) always wins
    rules.push(`:where(.fx-${name}){position:relative;isolation:isolate;}.fx-${name}::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;box-sizing:border-box;${look}}`);
  }
  const state = (name: string, sel: string, src: string) => rules.push(`.f-${name}${sel},.fx-${name}${sel}::before{border-image-source:${url(src)};}`);
  for (const name of Object.keys(FRAMES)) {
    const has = (suffix: string) => `${name}_${suffix}` in FRAMES;
    if (has('hover')) state(name, ':hover:not(:disabled)', `${name}_hover`);
    if (has('down')) state(name, ':active:not(:disabled),.f-' + name + '.is-down', `${name}_down`);
    // doubled to match the hover rule's weight; written after it, so a lit tab stays lit under the mouse
    if (has('active')) state(name, '.is-on.is-on', `${name}_active`);
    if (has('on')) state(name, '.is-on.is-on', `${name}_on`);
    const size = name.match(/_(s|l)$/)?.[1];
    if (name.startsWith('button') && !/_(hover|down)$/.test(name) && !name.includes('disabled')) state(name, ':disabled', `button_disabled${size ? `_${size}` : ''}`);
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

/**
 * An atlas sprite used as a mask over a colour: white silhouettes in the atlas
 * take any tint (`color` is any CSS colour, a variable included).
 */
export function Mask({ name, color, scale = U, className = '', style }: { name: string; color: string; scale?: number; className?: string; style?: CSSProperties }) {
  const r = ICONS[name];
  if (!r) return null;
  const url = `url(${asset('ui/icons.png')})`;
  const position = `${-r.x * scale}px ${-r.y * scale}px`;
  const size = `${atlas.w * scale}px ${atlas.h * scale}px`;
  return (
    <span
      className={`mask ${className}`}
      style={{
        width: r.w * scale,
        height: r.h * scale,
        background: color,
        maskImage: url,
        WebkitMaskImage: url,
        maskPosition: position,
        WebkitMaskPosition: position,
        maskSize: size,
        WebkitMaskSize: size,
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

/** Star sockets: blue for awakened, gold for ascended, dark for the rest. `small` draws the 8px stars, for narrow rows. */
export function Stars({ count, awaken = 0, max = 6, scale = 2, small = false }: { count: number; awaken?: number; max?: number; scale?: number; small?: boolean }) {
  const base = small ? 'star_small' : 'star';
  return (
    <span className="stars">
      {Array.from({ length: max }, (_, i) => (
        <Icon key={i} name={i < awaken ? `${base}_blue` : i < count ? base : `${base}_empty`} scale={scale} />
      ))}
    </span>
  );
}

const UNIT_SIZE = units as Record<string, { size: number; top?: number }>;
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/**
 * A unit sprite still, facing the given direction, in a box of 32 x `scale` pixels.
 * Larger source art (64px) is drawn at the nearest whole-pixel scale and centred, so
 * it stays crisp; use even scales where the whole figure must fit. `tint` multiplies
 * the sprite's colours, exactly as the battle scene does.
 */
export function UnitSprite({ sprite, dir = 'south', scale = 3, tint, className = '' }: { sprite: string; dir?: string; scale?: number; tint?: number; className?: string }) {
  const src = asset(unitSpritePath(sprite, dir));
  const size = UNIT_SIZE[sprite]?.size ?? 32;
  const box = 32 * scale;
  const px = size * Math.max(1, Math.ceil((scale * 32) / size));
  // Larger than the box: centre sideways and favour the head over the feet.
  const off = (box - px) / 2;
  return (
    <span className={`unit-sprite ${className}`} style={{ width: box, height: box }}>
      <span className="unit-sprite-in" style={{ left: off, top: off < 0 ? Math.round(off * 0.4) : off, width: px, height: px }}>
        <img className="px" src={src} width={px} height={px} alt="" draggable={false} />
        {tint != null && tint !== 0xffffff && <span className="unit-tint" style={{ background: hex(tint), maskImage: `url(${src})`, WebkitMaskImage: `url(${src})` }} />}
      </span>
    </span>
  );
}

/**
 * Head and shoulders: `rows` rows of a champion's south still from where the figure
 * starts, at `scale` (32px art). Used where a portrait breaks out of a card.
 */
export function ChampionBust({ def, rows = 22, scale = 3 }: { def: ChampionDef; rows?: number; scale?: number }) {
  const top = UNIT_SIZE[def.sprite]?.top ?? 0;
  return (
    <span className="unit-bust" style={{ width: 32 * scale, height: rows * scale }}>
      <span className="unit-bust-in" style={{ top: -top * scale }}>
        <ChampionSprite def={def} scale={scale} />
      </span>
    </span>
  );
}

/** A champion's sprite with its tint. */
export function ChampionSprite({ def, dir = 'south', scale = 3, className = '' }: { def: ChampionDef; dir?: string; scale?: number; className?: string }) {
  return <UnitSprite sprite={def.sprite} tint={def.tint} dir={dir} scale={scale} className={className} />;
}

export function AffinityIcon({ affinity, scale = 2 }: { affinity: Affinity; scale?: number }) {
  return <Icon name={AFFINITIES[affinity].icon} scale={scale} />;
}

/** Tooltip body explaining an affinity. */
export function AffinityTip({ affinity }: { affinity: Affinity }) {
  const a = AFFINITIES[affinity];
  return (
    <>
      <b style={{ color: a.color }}>{t(a.name)}</b>
      <p>{t(a.desc)}</p>
    </>
  );
}

/** Tooltip body for a buff or debuff. Without `turns` (unknown) only the description shows. */
export function StatusTip({ id, stacks = 1, turns, owner }: { id: StatusId; stacks?: number; turns?: number; owner?: string }) {
  const sd = STATUSES[id];
  const kind = sd.kind === 'buff' ? t('Buff') : t('Debuff');
  return (
    <>
      <b style={{ color: sd.color }}>
        {t(sd.name)}
        {stacks > 1 ? ` x${stacks}` : ''}
      </b>
      <p className="dim">
        {owner ? t('{kind} on {owner}', { kind, owner }) : kind}
      </p>
      <p>{t(sd.desc)}</p>
      {!sd.permanent && turns != null && <p className="dim">{tn(turns, '{n} turn left', '{n} turns left')}</p>}
    </>
  );
}

/** A row of prices or rewards. With `have`, amounts the player cannot pay turn red. */
export function Cost({ cost, have, scale = 2, sign = '' }: { cost: Drops; have?: Record<CurrencyId, number>; scale?: number; sign?: string }) {
  const entries = Object.entries(cost) as [CurrencyId, number][];
  return (
    <span className="cost">
      {entries.map(([id, n]) => (
        <Tip
          key={id}
          tip={
            <>
              <b>{t(CURRENCIES[id].name)}</b>
              <p>{t(CURRENCIES[id].desc)}</p>
            </>
          }
        >
          <span className={`cost-item ${have && (have[id] ?? 0) < n ? 'is-short' : ''}`}>
            <Icon name={CURRENCIES[id].icon} scale={scale} />
            {sign}
            {fmt(n)}
          </span>
        </Tip>
      ))}
    </span>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** ember: the main action; iron: everything else; red: the irreversible */
  kind?: 'ember' | 'iron' | 'red';
  small?: boolean;
  large?: boolean;
  silent?: boolean;
};

/** A forged blade button. Its height is fixed by size (48, 60 or 90 px); the width follows the label. */
export function Button({ kind = 'ember', small, large, silent, className = '', onClick, onMouseEnter, children, ...rest }: ButtonProps) {
  const frame = `${kind === 'ember' ? 'button' : `button_${kind}`}${small ? '_s' : large ? '_l' : ''}`;
  return (
    <button
      type="button"
      className={`btn is-${kind} f-${frame} ${small ? 'btn-small' : ''} ${large ? 'btn-large' : ''} ${className}`}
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
export function Bar({ value, color, back = 'var(--ink)', height = 18, children, className = '', trail }: { value: number; color: string; back?: string; height?: number; children?: ReactNode; className?: string; trail?: number }) {
  const pct = `${Math.max(0, Math.min(1, value)) * 100}%`;
  return (
    <div className={`bar ${className}`} style={{ height, background: back }}>
      {trail != null && <div className="bar-trail" style={{ width: `${Math.max(0, Math.min(1, trail)) * 100}%` }} />}
      <div className="bar-fill" style={{ width: pct, background: color }} />
      {children && <div className="bar-text">{children}</div>}
    </div>
  );
}
