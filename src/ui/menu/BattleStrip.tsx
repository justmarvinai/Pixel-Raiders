import { BALANCE } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { ENEMIES } from '@/data/enemies';
import { stageTitle } from '@/game/format';
import { useHud } from '@/game/hud';
import { useGame } from '@/game/store';
import { t } from '@/game/text';
import type { HudUnit } from '@/game/types';
import { Icon, UnitSprite } from '../kit';
import { T } from '../text';
import { Tip } from '../tooltip';

const CHIP_SCALE = 1.5;

function Chip({ unit, active }: { unit: HudUnit; active: boolean }) {
  const hero = unit.side === 'hero';
  const def = hero ? CHAMPION_BY_ID[unit.defId] : ENEMIES[unit.defId];
  const hp = unit.maxHp > 0 ? Math.max(0, Math.min(1, unit.hp / unit.maxHp)) : 0;
  return (
    <span className={`mb-chip ${hero ? 'is-hero' : 'is-enemy'} ${unit.alive ? '' : 'is-dead'} ${active ? 'is-active' : ''} ${unit.rank === 'boss' || unit.rank === 'midboss' ? 'is-boss' : ''}`}>
      {def && <UnitSprite sprite={def.sprite} tint={def.tint} dir={hero ? 'south-east' : 'south-west'} scale={CHIP_SCALE} />}
      <span className="mb-chip-hp">
        <i style={{ width: `${hp * 100}%` }} />
      </span>
    </span>
  );
}

/**
 * The menu header's live readout of the march: stage, wave progress and a small
 * animated line-up of the squad against the current pack. The battle keeps
 * running under every menu; this is how the player keeps an eye on it.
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

  const per = BALANCE.wave.perStage;
  const training = run.mode === 'training';
  const heroes = heroIds.map((uid) => units[uid]).filter(Boolean);
  const enemies = enemyIds.map((uid) => units[uid]).filter(Boolean);
  const fighting = phase === 'fight' && !paused;

  const status = paused
    ? t('Paused')
    : training
      ? t('Training at camp')
      : phase === 'travel' || phase === 'boot'
        ? t('On the march')
        : phase === 'victory'
          ? t('Wave cleared')
          : phase === 'defeat'
            ? t('Squad beaten')
            : kind === 'boss'
              ? t('Stage boss')
              : kind === 'midboss'
                ? t('Warlord')
                : kind === 'elite'
                  ? t('Elite wave')
                  : t('In battle');
  const wave = <span className="num">{run.wave}</span>;

  return (
    <Tip
      block
      className="mb-host"
      tip={
        <>
          <b>{t('The march goes on')}</b>
          <p>{t('Your squad keeps fighting while you are in a menu. Close the menu (Esc) to watch it.')}</p>
        </>
      }
    >
      <div className={`mb fx-iron_24 ${training ? 'is-training' : ''} ${fighting ? 'is-fighting' : ''} is-${phase}`}>
        <div className="mb-where">
          <span className="mb-stage">
            <T text="Stage {n}" values={{ n: <span className="num">{run.stage}</span> }} />
          </span>
          <span className="mb-name">
            {stageTitle(run.stage)}
          </span>
        </div>
        <div className="mb-wave">
          <span>
            {training ? <T text="Held at wave {n}" values={{ n: wave }} /> : <T text="Wave {n}" values={{ n: wave }} />}
            {!training && <span className="num dim"> / {per}</span>}
          </span>
          <div className="mb-bar">
            <i style={{ width: `${((run.wave - 1) / (per - 1)) * 100}%` }} />
          </div>
        </div>
        <div className="mb-lineup">
          <span className="mb-side">
            {heroes.map((u) => (
              <Chip key={u.uid} unit={u} active={fighting && active === u.uid} />
            ))}
          </span>
          <span className="mb-clash">
            <Icon name={training ? 'potion_xp' : 'atk'} scale={2} />
          </span>
          <span className="mb-side">
            {enemies.slice(0, BALANCE.team.max).map((u) => (
              <Chip key={u.uid} unit={u} active={fighting && active === u.uid} />
            ))}
          </span>
        </div>
        <div className="mb-status">{status}</div>
      </div>
    </Tip>
  );
}
