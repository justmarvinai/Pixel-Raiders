import { BALANCE } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { ENEMIES } from '@/data/enemies';
import { stageAt } from '@/data/stages';
import { roman } from '@/game/format';
import { useHud } from '@/game/hud';
import { useGame } from '@/game/store';
import type { HudUnit } from '@/game/types';
import { Icon, UnitSprite } from '../kit';
import { Tip } from '../tooltip';

const CHIP_SCALE = 1.5;

function Chip({ unit, active }: { unit: HudUnit; active: boolean }) {
  const hero = unit.side === 'hero';
  const def = hero ? CHAMPION_BY_ID[unit.defId] : ENEMIES[unit.defId];
  const hp = unit.maxHp > 0 ? Math.max(0, Math.min(1, unit.hp / unit.maxHp)) : 0;
  return (
    <span className={`sm-chip ${hero ? 'is-hero' : 'is-enemy'} ${unit.alive ? '' : 'is-dead'} ${active ? 'is-active' : ''} ${unit.rank === 'boss' || unit.rank === 'midboss' ? 'is-boss' : ''}`}>
      {def && <UnitSprite sprite={def.sprite} tint={def.tint} dir={hero ? 'south-east' : 'south-west'} scale={CHIP_SCALE} />}
      <span className="sm-chip-hp">
        <i style={{ width: `${hp * 100}%` }} />
      </span>
    </span>
  );
}

/**
 * The header's live readout of the march: stage, wave progress and a small
 * animated line-up of the squad against the current pack. The battle keeps
 * running under the Summon screen; this is how the player keeps an eye on it.
 */
export function BattleStrip() {
  const run = useGame((s) => s.run);
  const phase = useHud((s) => s.phase);
  const kind = useHud((s) => s.kind);
  const paused = useHud((s) => s.paused);
  const units = useHud((s) => s.units);
  const heroIds = useHud((s) => s.heroes);
  const enemyIds = useHud((s) => s.enemies);
  const active = useHud((s) => s.active);

  const { def, cycle } = stageAt(run.stage);
  const per = BALANCE.wave.perStage;
  const training = run.mode === 'training';
  const heroes = heroIds.map((uid) => units[uid]).filter(Boolean);
  const enemies = enemyIds.map((uid) => units[uid]).filter(Boolean);
  const fighting = phase === 'fight' && !paused;

  const status = paused
    ? 'Paused'
    : training
      ? 'Training at camp'
      : phase === 'travel' || phase === 'boot'
        ? 'On the march'
        : phase === 'victory'
          ? 'Wave cleared'
          : phase === 'defeat'
            ? 'Squad beaten'
            : kind === 'boss'
              ? 'Stage boss'
              : kind === 'midboss'
                ? 'Warlord'
                : kind === 'elite'
                  ? 'Elite wave'
                  : 'In battle';

  return (
    <Tip
      block
      className="sm-strip-host"
      tip={
        <>
          <b>The march goes on</b>
          <p>Your squad keeps fighting while you are at the Gate. New champions join the fight once you give them a place in the Heroes screen.</p>
        </>
      }
    >
      <div className={`sm-battle ${training ? 'is-training' : ''} ${fighting ? 'is-fighting' : ''} is-${phase}`}>
        <div className="sm-battle-where">
          <span className="sm-battle-stage">Stage {run.stage}</span>
          <span className="sm-battle-name">
            {def.name}
            {cycle > 1 ? ` ${roman(cycle)}` : ''}
          </span>
        </div>
        <div className="sm-battle-wave">
          <span>{training ? `Held at wave ${run.wave}` : `Wave ${run.wave} / ${per}`}</span>
          <div className="wave-bar">
            <div className="wave-fill" style={{ width: `${((run.wave - 1) / (per - 1)) * 100}%` }} />
          </div>
        </div>
        <div className="sm-lineup">
          <span className="sm-side">
            {heroes.map((u) => (
              <Chip key={u.uid} unit={u} active={fighting && active === u.uid} />
            ))}
          </span>
          <span className="sm-clash">
            <Icon name={training ? 'potion_xp' : 'atk'} scale={2} />
          </span>
          <span className="sm-side">
            {enemies.slice(0, BALANCE.team.max).map((u) => (
              <Chip key={u.uid} unit={u} active={fighting && active === u.uid} />
            ))}
          </span>
        </div>
        <div className="sm-battle-status">{status}</div>
      </div>
    </Tip>
  );
}
