import { useMemo, useState, type ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { CURRENCIES, type CurrencyId, type Drops } from '@/data/currencies';
import type { Rarity } from '@/data/types';
import type { Account } from '@/engine/account';
import { fmt } from '@/game/format';
import { useGame } from '@/game/store';
import { Icon } from '../kit';
import { Tip } from '../tooltip';

/** The slice of the save the account rules (ascendCheck, awakenCheck, ...) read. */
export function useAccount(): Account {
  const player = useGame((s) => s.player);
  const currencies = useGame((s) => s.currencies);
  const heroes = useGame((s) => s.heroes);
  const pity = useGame((s) => s.pity);
  const gear = useGame((s) => s.gear);
  const gearSeq = useGame((s) => s.gearSeq);
  return useMemo(() => ({ player, currencies, heroes, pity, gear, gearSeq }), [player, currencies, heroes, pity, gear, gearSeq]);
}

/** A refused click: error sound and a quick shake of the button. */
export function refuse(el: HTMLElement) {
  audio.ui('error');
  el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 240, easing: 'steps(4)' });
}

export function toggle<T>(set: Set<T>, v: T): Set<T> {
  const next = new Set(set);
  if (next.has(v)) next.delete(v);
  else next.add(v);
  return next;
}

/** A square filter toggle. */
export function Chip({ on, onClick, tip, children, className = '' }: { on: boolean; onClick: () => void; tip: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Tip tip={tip}>
      <button
        type="button"
        className={`icon-btn hz-chip ${on ? 'is-on' : ''} ${className}`}
        onMouseEnter={() => audio.ui('hover')}
        onClick={() => {
          audio.ui('tick');
          onClick();
        }}
      >
        {children}
      </button>
    </Tip>
  );
}

/** A small drop-down list. */
export function SortSelect<T extends string>({ value, options, onChange, label = 'Sort' }: { value: T; options: readonly { id: T; name: string }[]; onChange: (v: T) => void; label?: string }) {
  const [open, setOpen] = useState(false);
  const current = options.find((s) => s.id === value) ?? options[0];
  return (
    <div className="hz-sort" onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        className={`icon-btn hz-sort-btn ${open ? 'is-on' : ''}`}
        onMouseEnter={() => audio.ui('hover')}
        onClick={() => {
          audio.ui('click');
          setOpen(!open);
        }}
      >
        <span className="dim">{label}</span>
        <span>{current.name}</span>
        <Icon name={open ? 'arrow_up' : 'arrow_down'} scale={2} />
      </button>
      {open && (
        <div className="hz-sort-list f-tooltip">
          {options.map((s) => (
            <button
              type="button"
              key={s.id}
              className={`hz-sort-item ${s.id === value ? 'is-on' : ''}`}
              onMouseEnter={() => audio.ui('hover')}
              onClick={() => {
                audio.ui('click');
                onChange(s.id);
                setOpen(false);
              }}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** A currency counter with an explaining tooltip. */
export function Purse({ id, scale = 2 }: { id: CurrencyId; scale?: number }) {
  const have = useGame((s) => s.currencies[id]);
  const c = CURRENCIES[id];
  return (
    <Tip
      tip={
        <>
          <b>{c.name}</b>
          <p>{c.desc}</p>
        </>
      }
    >
      <span className="hz-purse">
        <Icon name={c.icon} scale={scale} />
        {fmt(have)}
      </span>
    </Tip>
  );
}

/**
 * What an action costs, as "have / need" per currency. Amounts the player cannot
 * pay are red. Each entry explains its currency on hover.
 */
export function Price({ cost }: { cost: Drops }) {
  const currencies = useGame((s) => s.currencies);
  const entries = Object.entries(cost) as [CurrencyId, number][];
  return (
    <span className="hz-price">
      {entries.map(([id, need]) => {
        const c = CURRENCIES[id];
        const have = currencies[id] ?? 0;
        return (
          <Tip
            key={id}
            tip={
              <>
                <b>{c.name}</b>
                <p>{c.desc}</p>
                <p className="dim">
                  You have {fmt(have)}, this needs {fmt(need)}.
                </p>
              </>
            }
          >
            <span className={`hz-price-item ${have < need ? 'is-short' : ''}`}>
              <Icon name={c.icon} scale={2} />
              {fmt(need)}
            </span>
          </Tip>
        );
      })}
    </span>
  );
}

/** Six star sockets: blue for awakened, gold for ascended. `pop` marks the star that was just earned. */
export function StarRow({ stars, awaken = 0, scale = 2, pop = -1, dim = false }: { stars: number; awaken?: number; scale?: number; pop?: number; dim?: boolean }) {
  return (
    <span className={`stars hz-stars ${dim ? 'is-dim' : ''}`}>
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i === pop ? `pop-${i}-${stars}-${awaken}` : i} className={i === pop ? 'hz-star-pop' : undefined}>
          <Icon name={i < awaken ? 'star_blue' : i < stars ? 'star' : 'star_empty'} scale={scale} />
        </span>
      ))}
    </span>
  );
}

// ----------------------------------------------------------------- plate art

const PLATE = 68;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const plates = new Map<string, string>();

function rgb(hex: string): [number, number, number] {
  const h = hex.trim().replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  return Number.isNaN(n) ? [200, 200, 220] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Backdrop for the big champion portrait: a dithered halo in the rarity colour over
 * a stone dais. Drawn once per rarity on a 68px canvas and shown at 3x, so it sits
 * on the same pixel grid as the rest of the UI.
 */
export function plateUrl(rarity: Rarity): string {
  const cached = plates.get(rarity);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = PLATE;
  canvas.height = PLATE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const tint = rgb(getComputedStyle(document.documentElement).getPropertyValue(`--${rarity}`));
  const img = ctx.createImageData(PLATE, PLATE);
  const put = (x: number, y: number, c: readonly number[]) => {
    const i = (y * PLATE + x) * 4;
    img.data[i] = c[0];
    img.data[i + 1] = c[1];
    img.data[i + 2] = c[2];
    img.data[i + 3] = 255;
  };
  const mix = (a: readonly number[], b: readonly number[], t: number) => [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * t));
  const sky = [
    [11, 13, 26],
    [15, 18, 38],
    [21, 25, 52],
  ];
  const steps = [0, 0.14, 0.3, 0.5, 0.74];
  const rays = rarity === 'legendary' ? 12 : rarity === 'epic' ? 8 : 0;

  for (let y = 0; y < PLATE; y++) {
    for (let x = 0; x < PLATE; x++) {
      const dither = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      // Backdrop: three flat bands, dithered where they meet.
      const band = Math.min(2, Math.max(0, Math.floor((y / PLATE) * 3 + (dither - 0.5) * 0.5)));
      let c: readonly number[] = sky[band];
      // Halo behind the champion.
      const dx = x - 33.5;
      const dy = y - 33;
      const d = Math.sqrt(dx * dx + dy * dy) / 31;
      let glow = Math.max(0, 1 - d);
      if (rays && d < 1.05) {
        const a = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1;
        if (Math.floor(a * rays * 2) % 2 === 0) glow += 0.1 * Math.max(0, 1.05 - d);
      }
      const level = Math.min(steps.length - 1, Math.floor(glow * (steps.length - 1) + dither * 0.9));
      if (level > 0) c = mix(c, tint, steps[level]);
      put(x, y, c);
    }
  }

  // Dais: a flat pixel ellipse with a lit rim and a darker front face.
  const cx = 33.5;
  const cy = 61;
  const rx = 25;
  const ry = 4.5;
  const stoneTop = mix([52, 64, 122], tint, 0.16);
  const stoneLit = mix([120, 134, 190], tint, 0.45);
  const stoneFace = [24, 28, 58];
  for (let y = 53; y < PLATE; y++) {
    for (let x = 0; x < PLATE; x++) {
      const inTop = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
      const inFace = !inTop && y > cy && ((x - cx) / rx) ** 2 + ((y - 3 - cy) / ry) ** 2 <= 1;
      const rim = inTop && ((x - cx) / rx) ** 2 + ((y - 1 - cy) / ry) ** 2 > 1;
      if (inTop) put(x, y, rim ? stoneLit : (x + y) % 7 === 0 ? mix(stoneTop, [11, 13, 26], 0.25) : stoneTop);
      else if (inFace) put(x, y, x % 9 === 4 ? [11, 13, 26] : stoneFace);
    }
  }

  // A few fixed motes of light.
  const bright = mix(tint, [255, 255, 255], 0.55);
  for (const [x, y, big] of [
    [9, 12, 1],
    [57, 9, 0],
    [61, 30, 1],
    [6, 38, 0],
    [15, 26, 0],
    [52, 20, 0],
  ]) {
    put(x, y, bright);
    if (big) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) put(x + ox, y + oy, mix(sky[1], tint, 0.6));
  }

  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL();
  plates.set(rarity, url);
  return url;
}
