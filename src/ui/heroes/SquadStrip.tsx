import { audio } from '@/audio/audio';
import { BALANCE } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { fmt } from '@/game/format';
import { teamPower, useGame } from '@/game/store';
import { ChampionSprite, Icon } from '../kit';
import { Tip } from '../tooltip';
import { live } from '../uiStore';

/** The squad in formation order. Click a slot to inspect it; the arrows between two slots swap them. */
export function SquadStrip({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const team = useGame((s) => s.team);
  const heroes = useGame((s) => s.heroes);
  const power = useGame((s) => teamPower(s));
  const max = BALANCE.team.max;

  const swap = (i: number) => {
    if (!team[i] || !team[i + 1]) {
      audio.ui('error');
      return;
    }
    const next = [...team];
    [next[i], next[i + 1]] = [next[i + 1], next[i]];
    audio.ui('tick');
    useGame.getState().setTeam(next);
    live.director?.restart();
  };

  return (
    <div className="hz-squad">
      <Tip
        tip={
          <>
            <b>Squad</b>
            <p>Up to {max} champions fight. Slot 1 stands in the front line; later slots stand further back.</p>
            <p className="dim">The arrows swap two neighbours. Changing the squad restarts the current wave.</p>
          </>
        }
      >
        <div className="hz-squad-label">
          <span>
            Squad {team.length}/{max}
          </span>
          <span className="hz-squad-power">
            <Icon name="power" scale={2} />
            {fmt(power)}
          </span>
        </div>
      </Tip>
      <div className="hz-squad-slots">
        {Array.from({ length: max }, (_, i) => {
          const id = team[i];
          const def = id ? CHAMPION_BY_ID[id] : undefined;
          const p = id ? heroes[id] : undefined;
          return (
            <div className="hz-squad-cell" key={i}>
              {i > 0 && (
                <Tip tip={team[i] ? `Swap slots ${i} and ${i + 1}` : 'Nothing to swap yet'}>
                  <button type="button" className={`hz-swap ${team[i] ? '' : 'is-off'}`} onMouseEnter={() => audio.ui('hover')} onClick={() => swap(i - 1)}>
                    <Icon name="arrow_left" scale={2} />
                    <Icon name="arrow_right" scale={2} />
                  </button>
                </Tip>
              )}
              {def && p ? (
                <Tip
                  tip={
                    <>
                      <b className={`rar-${def.rarity}`}>{def.name}</b>
                      <p className="dim">
                        Slot {i + 1}
                        {i === 0 ? ' · front line' : ''} · Level {p.level}
                      </p>
                    </>
                  }
                >
                  <button
                    type="button"
                    className={`hz-slot is-${def.rarity} ${selected === id ? 'is-selected' : ''}`}
                    onMouseEnter={() => audio.ui('hover')}
                    onClick={() => {
                      audio.ui('click');
                      onSelect(def.id);
                    }}
                  >
                    <ChampionSprite def={def} scale={2} />
                    <span className="hz-slot-num">{i + 1}</span>
                  </button>
                </Tip>
              ) : (
                <Tip tip={`Slot ${i + 1} is free. Pick a champion below and add it to the squad.`}>
                  <span className="hz-slot is-empty">
                    <Icon name="plus" scale={2} />
                    <span className="hz-slot-num">{i + 1}</span>
                  </span>
                </Tip>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
