import type { CSSProperties } from 'react';
import type { ShardId } from '@/data/summon';
import { BEAM, DAIS, FLAMES, GATE, Layer, S, SCENE, SHARD_AT, Sprite, Strip, artUrl, shardArt } from './art';
import type { Beat } from './ritual';

/** Repeatable scatter: the same mote always sits in the same place. */
const scatter = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

const MOTES = Array.from({ length: 30 }, (_, i) => ({
  left: Math.round((60 + scatter(i, 1) * (SCENE.w - 120)) / S) * S,
  top: Math.round((330 + scatter(i, 2) * 560) / S) * S,
  size: scatter(i, 3) > 0.7 ? S * 2 : S,
  rise: 240 + Math.round(scatter(i, 4) * 300),
  seconds: 6 + scatter(i, 5) * 7,
  delay: -scatter(i, 6) * 13,
}));

/** Sparks drawn into the gate while the ritual builds. */
const DRAWN = Array.from({ length: 18 }, (_, i) => {
  const a = (i / 18) * Math.PI * 2 + scatter(i, 7);
  const r = 420 + scatter(i, 8) * 330;
  return { x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r * 0.62), delay: scatter(i, 9) * 0.7, size: scatter(i, 10) > 0.6 ? S * 2 : S };
});

/**
 * The Sanctum of Echoes. Idle it breathes (flames, rune pulse, a faint veil in the
 * gate, drifting motes); during a summon the classes `b-<beat>` and `lv-<level>`
 * (0 common .. 3 legendary) drive the light. `--tint` is the colour of the light;
 * `grand` adds the rays and the darkened hall of a legendary pull.
 */
export function Sanctum({ shard, beat, level, pulse, shake, tint, grand }: { shard: ShardId; beat: Beat; level: number; pulse: number; shake: boolean; tint: string; grand: boolean }) {
  const building = beat === 'rise' || beat === 'climb' || beat === 'omen' || beat === 'crack';
  const shardShown = beat === 'idle' || building;
  const portalSpeed = beat === 'idle' ? 0.6 : beat === 'after' ? 1 : 1.3 + level * 0.5;
  const shakeClass = !shake || pulse === 0 ? '' : pulse % 2 ? 'shake-a' : 'shake-b';
  const beam: CSSProperties = { backgroundColor: 'var(--light, var(--tint))', left: (GATE.x - BEAM.w / 2) * S, top: 0, width: BEAM.w * S, height: DAIS.y * S, maskImage: `url(${artUrl('beam')})`, WebkitMaskImage: `url(${artUrl('beam')})`, maskSize: `${BEAM.w * S}px ${BEAM.h * S}px`, WebkitMaskSize: `${BEAM.w * S}px ${BEAM.h * S}px`, ['--beam-h' as string]: `${BEAM.h * S}px` };
  return (
    <div className={`sm-scene b-${beat} lv-${level} ${grand ? 'is-grand' : ''} ${shakeClass}`} style={{ width: SCENE.w, height: SCENE.h, ['--tint' as string]: tint }}>
      <Layer name="bg" />
      <div className="sm-rays" style={{ left: GATE.x * S, top: GATE.y * S }} />
      <div className="sm-dark" style={{ ['--gx' as string]: `${GATE.x * S}px`, ['--gy' as string]: `${GATE.y * S}px` }} />
      <Layer name="floor_light" className="sm-floor-light" />
      <Layer name="floor_runes" className="sm-runes" />
      <Sprite name="glow" at={GATE} className="sm-glow" />
      <Strip key={`portal-${portalSpeed}`} name="portal" at={GATE} speed={portalSpeed} className="sm-portal" />
      <div className="sm-art sm-light sm-beam" style={beam} />
      <Layer name="gate" />
      <Layer name="gate_lit" className="sm-gate-lit" />
      {FLAMES.map((p, i) => (
        <Strip key={`flame-${i}`} name="flame" at={p} className={i ? 'sm-flame-b' : ''} />
      ))}
      <div className="sm-motes">
        {MOTES.map((m, i) => (
          <span key={i} style={{ left: m.left, top: m.top, width: m.size, height: m.size, animationDuration: `${m.seconds.toFixed(2)}s`, animationDelay: `${m.delay.toFixed(2)}s`, ['--rise' as string]: `${-m.rise}px` }} />
        ))}
      </div>
      {building && (
        <div className="sm-drawn" style={{ left: GATE.x * S, top: GATE.y * S }}>
          {DRAWN.map((d, i) => (
            <span key={i} style={{ width: d.size, height: d.size, animationDelay: `${d.delay.toFixed(2)}s`, ['--x' as string]: `${d.x}px`, ['--y' as string]: `${d.y}px` }} />
          ))}
        </div>
      )}
      {shardShown && (
        <div className="sm-shard">
          <div className="sm-shard-in">
            <Sprite name={shardArt(shard)} at={SHARD_AT} />
            {beat === 'crack' && <Strip name="shard_crack" at={SHARD_AT} mode="hold" className="sm-crack" />}
          </div>
        </div>
      )}
      {beat === 'burst' && <Strip name="burst" at={SHARD_AT} zoom={2} mode="once" className="sm-burst" />}
      {pulse > 0 && <div key={pulse} className={`sm-flash ${beat === 'burst' ? 'is-big' : ''}`} />}
    </div>
  );
}
