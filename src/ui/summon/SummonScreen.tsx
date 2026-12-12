import { useEffect, useRef, useState } from 'react';
import { audio } from '@/audio/audio';
import { SHARDS, SHARD_ORDER, type ShardId } from '@/data/summon';
import { useGame } from '@/game/store';
import { Icon } from '../kit';
import { Tip, hideTip } from '../tooltip';
import { closeWindow } from '../uiStore';
import { BattleStrip } from './BattleStrip';
import { RatesPanel, ShardList, SummonBar } from './Panels';
import { Board, RevealCard, Summary } from './Results';
import { RARITY_RANK, useRitual } from './ritual';
import { Sanctum } from './Sanctum';

/**
 * The Summoning Gate. A full-screen scene over the running battle: pick a shard,
 * read its chances, break one or ten. The summon is rolled first; the ritual then
 * plays it out and can be skipped at any time.
 */
export function SummonScreen() {
  const [selected, setSelected] = useState<ShardId>(() => {
    const c = useGame.getState().currencies;
    return SHARD_ORDER.find((id) => (c[SHARDS[id].currency] ?? 0) > 0) ?? SHARD_ORDER[0];
  });
  const shake = useGame((s) => s.settings.screenShake);
  const { state, start, skip, reset } = useRitual();
  const { phase, results } = state;
  const busy = phase === 'ritual' || phase === 'reveal';
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  useEffect(() => {
    audio.ui('open');
  }, []);

  // Space and Escape belong to this screen while it is open (they would pause the battle or close the screen).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const p = phaseRef.current;
      const playing = p === 'ritual' || p === 'reveal';
      if (e.key === ' ' || e.key === 'Enter') {
        if ((e.target as HTMLElement | null)?.tagName === 'BUTTON' && !playing) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (playing) skip();
      } else if (e.key === 'Escape' && p !== 'idle') {
        e.stopImmediatePropagation();
        if (playing) skip();
        else reset();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [skip, reset]);

  const summon = (count: number) => {
    const rolled = useGame.getState().summon(selected, count);
    if (rolled.length === 0) {
      audio.ui('error');
      return;
    }
    hideTip();
    start(selected, rolled);
  };

  const shard = phase === 'idle' ? selected : state.shard;
  const tier = state.path[state.level] ?? 'common';
  const tint = phase === 'idle' ? SHARDS[selected].color : `var(--${tier})`;
  const single = results.length === 1;

  return (
    <section className={`sm is-${phase}`} style={{ ['--tint' as string]: tint }}>
      <Sanctum shard={shard} beat={state.beat} level={phase === 'idle' ? 0 : RARITY_RANK.indexOf(tier)} pulse={state.pulse} shake={shake} tint={tint} grand={phase !== 'idle' && state.path[state.path.length - 1] === 'legendary'} />
      <div className="sm-shade" />

      <header className="sm-head">
        <div className="sm-title f-banner">Summoning Gate</div>
        <BattleStrip />
        <Tip tip="Back to the battle (Esc)">
          <button
            type="button"
            className="icon-btn sm-close"
            onMouseEnter={() => audio.ui('hover')}
            onClick={() => {
              audio.ui('close');
              closeWindow();
            }}
          >
            <Icon name="cross" scale={3} />
          </button>
        </Tip>
      </header>

      {phase === 'idle' && (
        <>
          <ShardList selected={selected} onSelect={setSelected} />
          <RatesPanel shard={selected} />
          <SummonBar shard={selected} onSummon={summon} />
        </>
      )}

      {busy && (
        <button type="button" className="sm-skip" onClick={skip}>
          <span>Click or press Space to skip</span>
        </button>
      )}

      {(phase === 'reveal' || phase === 'done') && (
        <div className={`sm-results ${single ? 'is-single' : 'is-multi'}`}>
          {single ? <RevealCard result={results[0]} /> : <Board results={results} shard={state.shard} shown={state.shown} />}
          <Summary ready={phase === 'done'} results={results} shard={state.shard} onAgain={summon} onDone={reset} />
        </div>
      )}
    </section>
  );
}
