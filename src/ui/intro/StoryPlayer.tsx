import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { audio } from '@/audio/audio';
import { CHAMPION_BY_ID } from '@/data/champions';
import { INTRO, INTRO_TIMING, type StoryPanel, type StoryParticles } from '@/data/intro';
import { t } from '@/game/text';
import { ChampionSprite, Icon, asset } from '../kit';
import { useAdvance, useTyped } from './typing';

/** public/assets/story/story.json, written by `npm run art -- story`. */
interface StoryManifest {
  size: [number, number];
  view: [number, number];
  scale: number;
  panels: Record<string, { layers: { file: string; factor: number; blend?: string }[] }>;
}

let manifest: Promise<StoryManifest> | null = null;
/** Loads the manifest once and warms every panel image, so panels never pop in. */
function loadStory(): Promise<StoryManifest> {
  manifest ??= fetch(asset('story/story.json'))
    .then((r) => r.json() as Promise<StoryManifest>)
    .then(async (m) => {
      const files = Object.values(m.panels).flatMap((p) => p.layers.map((l) => l.file));
      await Promise.all(
        files.map(
          (f) =>
            new Promise<void>((resolve) => {
              const img = new Image();
              img.onload = img.onerror = () => resolve();
              img.src = asset(`story/${f}`);
            }),
        ),
      );
      return m;
    });
  return manifest;
}

/** Stable pseudo-random numbers for particle layouts. */
const hash = (i: number, salt: number) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const PARTICLES: Record<StoryParticles, { count: number; colors: string[]; size: [number, number]; ms: [number, number] }> = {
  motes: { count: 26, colors: ['#ffe0a0', '#ffc857', '#fff4c8'], size: [4, 8], ms: [9000, 15000] },
  shards: { count: 18, colors: ['#e6d0ff', '#b07cff', '#7fe3ff'], size: [4, 4], ms: [1500, 2900] },
  embers: { count: 24, colors: ['#ff9438', '#ffd27a', '#ff6b3d'], size: [4, 8], ms: [4500, 8000] },
  snow: { count: 40, colors: ['#ffffff', '#dfe7f2', '#b9c2cf'], size: [4, 8], ms: [8000, 14000] },
  sparks: { count: 22, colors: ['#e6d0ff', '#c79bff', '#ffffff'], size: [4, 4], ms: [3500, 6500] },
};

function Particles({ kind }: { kind: StoryParticles }) {
  const spec = PARTICLES[kind];
  const items = useMemo(
    () =>
      Array.from({ length: spec.count }, (_, i) => {
        const size = Math.round((spec.size[0] + hash(i, 1) * (spec.size[1] - spec.size[0])) / 4) * 4;
        const ms = spec.ms[0] + hash(i, 2) * (spec.ms[1] - spec.ms[0]);
        return {
          left: `${(hash(i, 3) * 104 - 2).toFixed(1)}%`,
          width: size,
          height: kind === 'shards' ? 28 : size,
          background: spec.colors[i % spec.colors.length],
          animationDuration: `${Math.round(ms)}ms`,
          animationDelay: `${-Math.round(hash(i, 4) * ms)}ms`,
        } satisfies CSSProperties;
      }),
    [kind, spec],
  );
  return (
    <div className={`story-particles is-${kind}`}>
      {items.map((style, i) => (
        <i key={i} style={style} />
      ))}
    </div>
  );
}

/** The four raiders tumbling through their four skies: the sprite turns through its eight directions. */
const TURN = ['south', 'south-west', 'west', 'north-west', 'north', 'north-east', 'east', 'south-east'];
function Fallers() {
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setT((v) => v + 1), 180);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="story-fallers">
      {INTRO.squad.map((id, k) => {
        const def = CHAMPION_BY_ID[id];
        if (!def) return null;
        return (
          <div key={id} className="story-faller" style={{ left: `${(k + 0.5) * 25}%`, animationDelay: `${-k * 1900}ms` }}>
            <ChampionSprite def={def} scale={5} dir={TURN[(t + k * 3) % TURN.length]} />
          </div>
        );
      })}
    </div>
  );
}

function Panel({ panel, meta, m }: { panel: StoryPanel; meta: StoryManifest['panels'][string]; m: StoryManifest }) {
  const [w, h] = m.size.map((v) => v * m.scale);
  const travel = m.size[0] - m.view[0];
  return (
    <div className={`story-panel ${panel.still ? 'is-still' : ''}`}>
      {meta.layers.map((l) => (
        <div
          key={l.file}
          className="story-layer"
          style={
            {
              width: w,
              height: h,
              backgroundImage: `url(${asset(`story/${l.file}`)})`,
              mixBlendMode: (l.blend ?? 'normal') as CSSProperties['mixBlendMode'],
              animationDuration: `${INTRO_TIMING.panelSlide}ms`,
              '--pan': `${-Math.round(travel * l.factor) * m.scale}px`,
            } as CSSProperties
          }
        />
      ))}
      {panel.particles && <Particles kind={panel.particles} />}
      {panel.fallers && <Fallers />}
    </div>
  );
}

/** Full-screen illustrated story: panels cross-fade, captions type out, a click or Space reads on. */
export function StoryPlayer({ panels, onDone }: { panels: StoryPanel[]; onDone: () => void }) {
  const [m, setM] = useState<StoryManifest | null>(null);
  const [at, setAt] = useState({ panel: 0, line: 0 });
  useEffect(() => {
    let live = true;
    void loadStory().then((x) => live && setM(x));
    return () => {
      live = false;
    };
  }, []);
  const panel = panels[at.panel];
  const typed = useTyped(m ? t(panel?.lines[at.line] ?? '') : '', INTRO_TIMING.captionSpeed);
  const advance = useCallback(() => {
    if (!m) return;
    if (!typed.done) return typed.finish();
    if (at.line + 1 < panel.lines.length) {
      audio.ui('tick');
      setAt({ panel: at.panel, line: at.line + 1 });
    } else if (at.panel + 1 < panels.length) {
      audio.ui('page');
      setAt({ panel: at.panel + 1, line: 0 });
    } else onDone();
  }, [m, typed, at, panel, panels.length, onDone]);
  useAdvance(advance);

  return (
    <div className="story" onClick={advance}>
      {m &&
        panels.map((p, k) =>
          k === at.panel || k === at.panel - 1 ? (
            <div key={p.art} className={`story-frame ${k === at.panel ? 'is-current' : ''}`}>
              {m.panels[p.art] && <Panel panel={p} meta={m.panels[p.art]} m={m} />}
            </div>
          ) : null,
        )}
      <div className="story-caption">
        <div className="story-lines">
          {panel?.lines.slice(0, at.line).map((l) => (
            <p key={l} className="is-old">
              {t(l)}
            </p>
          ))}
          <p>
            {typed.shown}
            <span className="intro-ghost">{typed.rest}</span>
          </p>
        </div>
        <div className={`intro-continue ${m && typed.done ? 'is-ready' : ''}`}>
          <Icon name="arrow_right" scale={2} /> {t('Click or press Space')}
        </div>
      </div>
    </div>
  );
}
