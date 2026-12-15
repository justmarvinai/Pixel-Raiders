import { useEffect, useRef, useState } from 'react';
import { audio } from '@/audio/audio';
import { AFFINITIES, AFFINITY_ORDER } from '@/data/affinities';
import { BALANCE } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { stageAt } from '@/data/stages';
import type { Affinity } from '@/data/types';
import { pct } from '@/game/format';
import { useGame } from '@/game/store';
import { t } from '@/game/text';
import { AffinityIcon, ChampionSprite, Icon } from './kit';
import { T } from './text';
import { Tip } from './tooltip';

const { beats, advantageDmg, advantageCrit, disadvantageDmg } = BALANCE.affinity;
/** The affinity that `a` loses to, if any. */
const beatenBy = (a: Affinity) => AFFINITY_ORDER.find((x) => beats[x] === a);
/** The circle of advantage, starting at the first affinity that beats another. */
const CIRCLE: Affinity[] = (() => {
  const first = AFFINITY_ORDER.find((a) => beats[a]);
  const out: Affinity[] = [];
  for (let a = first; a && !out.includes(a); a = beats[a]) out.push(a);
  return first ? [...out, first] : out;
})();

function Name({ a }: { a: Affinity | undefined }) {
  if (!a) return <span className="dim">{t('nobody')}</span>;
  return (
    <span className="afi-name" style={{ color: AFFINITIES[a].color }}>
      <AffinityIcon affinity={a} /> {t(AFFINITIES[a].name)}
    </span>
  );
}

/** Who in the squad has the edge over the stage's enemies, and who is at a disadvantage. */
function SquadEdge({ foe }: { foe: Affinity }) {
  const team = useGame((s) => s.team);
  const mark = (a: Affinity) => (beats[a] === foe ? 'is-up' : beats[foe] === a ? 'is-down' : '');
  return (
    <div className="afi-squad">
      {team.map((id) => {
        const def = CHAMPION_BY_ID[id];
        if (!def) return null;
        const m = mark(def.affinity);
        const who = { name: t(def.name), affinity: t(AFFINITIES[def.affinity].name) };
        return (
          <Tip key={id} tip={m === 'is-up' ? t('{name} ({affinity}): has the edge here', who) : m === 'is-down' ? t('{name} ({affinity}): is at a disadvantage here', who) : t('{name} ({affinity}): neutral here', who)}>
            <span className={`afi-unit ${m}`}>
              <ChampionSprite def={def} scale={2} />
              {m && <Icon name={m === 'is-up' ? 'arrow_up' : 'arrow_down'} scale={2} />}
            </span>
          </Tip>
        );
      })}
    </div>
  );
}

/**
 * A small button on the battlefield that opens a card with the circle of
 * affinities: who beats whom, what the edge is worth, and how the squad
 * stands against the enemies of the current stage.
 */
export function AffinityInfo() {
  const [open, setOpen] = useState(false);
  const stage = useGame((s) => s.run.stage);
  const foe = stageAt(stage).def.affinity;
  const box = useRef<HTMLDivElement>(null);

  // A click anywhere else or Esc closes the card.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
      audio.ui('close');
    };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', key, true);
    };
  }, [open]);

  const toggle = () => {
    audio.ui(open ? 'close' : 'open');
    setOpen(!open);
  };

  return (
    <div className="afi" ref={box}>
      <Tip tip={open ? t('Close the affinity card') : t('Affinities: who beats whom')}>
        <button type="button" className={`afi-btn fx-iron_18 ${open ? 'is-open' : ''}`} onMouseEnter={() => audio.ui('hover')} onClick={toggle}>
          <span className="afi-tri">
            {CIRCLE.slice(0, 3).map((a) => (
              <AffinityIcon key={a} affinity={a} scale={1} />
            ))}
          </span>
          {t('Affinities')}
        </button>
      </Tip>
      {open && (
        <div className="afi-card f-tooltip">
          <h3>{t('Affinities')}</h3>
          <div className="afi-circle">
            {CIRCLE.map((a, i) => (
              <span key={`${a}-${i}`} className="afi-step">
                {i > 0 && <Icon name="arrow_right" scale={2} />}
                <span className="afi-big" style={{ color: AFFINITIES[a].color }}>
                  <AffinityIcon affinity={a} />
                  {t(AFFINITIES[a].name)}
                </span>
              </span>
            ))}
          </div>
          <p className="dim">{t('Each one beats the next. Rift stands outside the circle.')}</p>
          <table className="afi-table">
            <thead>
              <tr>
                <th />
                <th>{t('Strong against')}</th>
                <th>{t('Weak against')}</th>
              </tr>
            </thead>
            <tbody>
              {AFFINITY_ORDER.map((a) => (
                <tr key={a}>
                  <td>
                    <Name a={a} />
                  </td>
                  <td>
                    <Name a={beats[a]} />
                  </td>
                  <td>
                    <Name a={beatenBy(a)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            <T
              text="{strong} +{more} damage and +{crit}% critical chance. {weak} {less} damage."
              values={{ strong: <b className="good-text">{t('Strong:')}</b>, more: pct(advantageDmg - 1), crit: advantageCrit, weak: <b className="bad-text">{t('Weak:')}</b>, less: pct(disadvantageDmg - 1) }}
            />
          </p>
          <p className="dim">{t('The same holds for enemies. Rift is never strong or weak against anyone.')}</p>
          <div className="afi-stage">
            <div className="afi-foe">
              <span>{t('Enemies of {stage}:', { stage: t(stageAt(stage).def.name) })}</span>
              <Name a={foe} />
            </div>
            <div className="afi-foe">
              {beatenBy(foe) ? (
                <>
                  <Name a={beatenBy(foe)} />
                  <span>{t('raiders have the edge here.')}</span>
                </>
              ) : (
                <span className="dim">{t('Nobody has the edge here.')}</span>
              )}
            </div>
            <SquadEdge foe={foe} />
          </div>
        </div>
      )}
    </div>
  );
}
