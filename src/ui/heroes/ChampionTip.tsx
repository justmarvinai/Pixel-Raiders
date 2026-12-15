import type { ReactNode } from 'react';
import { AFFINITIES } from '@/data/affinities';
import { ARTIFACTS } from '@/data/artifacts';
import type { ChampionDef } from '@/data/types';
import { heroStats, heroXpNeed, levelCap } from '@/engine/stats';
import { fmt } from '@/game/format';
import { useGame } from '@/game/store';
import { t } from '@/game/text';
import { useArtifact } from '../artifacts/parts';
import { useWorn } from '../gear/parts';
import { AffinityIcon, Icon, Stars } from '../kit';
import { useTreeTotals } from './parts';
import { RARITY_INFO, ROLE_INFO } from './text';

/**
 * A champion at a glance, the same wherever it is hovered (the squad cards on the battle screen,
 * the squad and the roster in Raiders): rarity, role, stars, affinity, its stats with gear and the
 * Skill Tree, and its level. `note` says what clicking or dragging does where it is shown.
 */
export function ChampionTip({ def, note }: { def: ChampionDef; note?: ReactNode }) {
  const p = useGame((s) => s.heroes[def.id]);
  const worn = useWorn(def.id);
  const artifact = useArtifact(def.id);
  const tree = useTreeTotals();
  const aff = AFFINITIES[def.affinity];
  const s = p ? heroStats(def, p, worn, tree, artifact) : null;
  const art = artifact ? ARTIFACTS[artifact] : null;
  const max = p ? levelCap(p.stars) : 0;
  return (
    <>
      <b className={`rar-${def.rarity}`}>{t(def.name)}</b>
      <p className="dim">
        {t(def.title)} · {RARITY_INFO[def.rarity].name} {ROLE_INFO[def.role].name}
      </p>
      {p && (
        <p>
          <Stars count={p.stars} awaken={p.awaken} scale={2} />
        </p>
      )}
      <p>
        <AffinityIcon affinity={def.affinity} /> <span style={{ color: aff.color }}>{t(aff.name)}</span> <span className="dim">· {t(aff.desc)}</span>
      </p>
      {p && s && (
        <>
          <div className="stat-grid">
            <span>
              <Icon name="hp" scale={2} /> {fmt(s.hp)}
            </span>
            <span>
              <Icon name="atk" scale={2} /> {fmt(s.atk)}
            </span>
            <span>
              <Icon name="def" scale={2} /> {fmt(s.def)}
            </span>
            <span>
              <Icon name="spd" scale={2} /> {s.spd}
            </span>
            <span>
              <Icon name="crit_rate" scale={2} /> {s.critRate}%
            </span>
            <span>
              <Icon name="crit_dmg" scale={2} /> +{s.critDmg}%
            </span>
            <span>
              <Icon name="acc" scale={2} /> {s.acc}
            </span>
            <span>
              <Icon name="res" scale={2} /> {s.res}
            </span>
          </div>
          <p className="dim">
            {t('Level {level} / {max}', { level: p.level, max })}
            {p.level < max ? ` · ${t('{xp} / {need} XP', { xp: fmt(p.xp), need: fmt(heroXpNeed(def, p)) })}` : ` · ${t('level cap for these stars')}`}
          </p>
          {art && (
            <p className="ct-art">
              <Icon name={art.icon} scale={2} />
              <span>
                <span className={`rar-${art.rarity}`}>{t(art.name)}</span>
                {art.places && art.places > 1 ? <span className="dim"> · {t('fills {n} places', { n: art.places })}</span> : null}
              </span>
            </p>
          )}
        </>
      )}
      {note && <p className="tip-note">{note}</p>}
    </>
  );
}
