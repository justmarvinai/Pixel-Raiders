import { useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { CURRENCIES, CURRENCY_ORDER } from '@/data/currencies';
import { playerLevelGifts } from '@/data/economy';
import { CURRENT_MILESTONE, FEATURES } from '@/data/features';
import { PLAYER_LEVEL_CAP, playerXpToNext } from '@/data/scaling';
import { fmt } from '@/game/format';
import { teamPower, useGame } from '@/game/store';
import { Bar, Icon } from './kit';
import { Reward } from './rewards';
import { Tip } from './tooltip';
import { openModal, openWindow } from './uiStore';

function IconButton({ icon, tip, onClick, active }: { icon: string; tip: string; onClick: () => void; active?: boolean }) {
  return (
    <Tip tip={tip}>
      <button
        type="button"
        className={`icon-btn is-small f-plate ${active ? 'is-on' : ''}`}
        onClick={() => {
          audio.ui('click');
          onClick();
        }}
        onMouseEnter={() => audio.ui('hover')}
      >
        <Icon name={icon} scale={2} />
      </button>
    </Tip>
  );
}

/** Gold and hero XP per minute over the last minute of play. */
function useRates() {
  const [rates, setRates] = useState({ gold: 0, xp: 0 });
  useEffect(() => {
    const samples: { t: number; gold: number; xp: number }[] = [];
    const sample = () => {
      const s = useGame.getState().session;
      const now = performance.now();
      samples.push({ t: now, gold: s.gold, xp: s.heroXp });
      while (samples.length > 2 && now - samples[0].t > 60000) samples.shift();
      const minutes = (now - samples[0].t) / 60000;
      if (minutes > 0.08) setRates({ gold: (s.gold - samples[0].gold) / minutes, xp: (s.heroXp - samples[0].xp) / minutes });
    };
    sample();
    const id = setInterval(sample, 2000);
    return () => clearInterval(id);
  }, []);
  return rates;
}

/** Top left: the commander's level on an ember nut, the name and the XP to the next level; under it, the squad's power. */
function Commander() {
  const player = useGame((s) => s.player);
  const power = useGame((s) => teamPower(s));
  const need = playerXpToNext(player.level);
  const capped = player.level >= PLAYER_LEVEL_CAP;
  const progress = capped ? 1 : player.xp / need;
  // The next menu a level opens (in this build).
  const opens = FEATURES.filter((f) => f.milestone <= CURRENT_MILESTONE && (f.level ?? 1) > player.level).sort((a, b) => (a.level ?? 1) - (b.level ?? 1))[0];
  return (
    <div className="cmd-host">
      <Tip
        block
        tip={
          <>
            <b>Commander level {player.level}</b>
            <p>Earned by clearing waves. Every level brings gifts, a Skill Point among them, and some open new menus.</p>
            <p className="dim">{capped ? 'Maximum level reached.' : `${fmt(player.xp)} / ${fmt(need)} XP to the next level`}</p>
            {!capped && (
              <div className="tip-gifts">
                <span className="dim">Level {player.level + 1} brings</span>
                <Reward drops={playerLevelGifts(player.level + 1)} />
              </div>
            )}
            {opens && (
              <p className="accent-text">
                {opens.name} opens at level {opens.level}.
              </p>
            )}
          </>
        }
      >
        <div className="cmd fx-iron_24">
          <span className="cmd-nut fx-nut">
            <span className="num">{player.level}</span>
          </span>
          <div className="cmd-info">
            <div className="cmd-name">
              <b>{player.name}</b>
              <span>Commander</span>
            </div>
            <div className="cmd-xp">
              <Bar value={progress} color="var(--gold)" back="var(--panel3)" height={9} />
              <span className="num">{capped ? 'Max' : `${Math.floor(progress * 100)}%`}</span>
            </div>
          </div>
        </div>
      </Tip>
      <Tip
        block
        tip={
          <>
            <b>Squad power</b>
            <p>A single rating built from every champion's stats. Compare it with what a wave demands to judge a wall.</p>
            <p className="accent-text">Click to open Raiders.</p>
          </>
        }
      >
        <button
          type="button"
          className="squad-power fx-iron_18"
          onMouseEnter={() => audio.ui('hover')}
          onClick={() => {
            audio.ui('click');
            openWindow('heroes');
          }}
        >
          <Icon name="power" scale={2} />
          <span className="dim">Squad power</span>
          <span className="num">{fmt(power)}</span>
        </button>
      </Tip>
    </div>
  );
}

/** Top right: what the account holds, what the battle earns per minute, and the sound, screen, tools and settings buttons. */
function Treasury() {
  const currencies = useGame((s) => s.currencies);
  const muted = useGame((s) => s.settings.muted);
  const mode = useGame((s) => s.run.mode);
  const setSetting = useGame((s) => s.setSetting);
  const rates = useRates();
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => {});
  };
  return (
    <div className="treasury">
      <div className="treasury-bar fx-iron_18">
        {CURRENCY_ORDER.map((id) => {
          const c = CURRENCIES[id];
          return (
            <Tip
              key={id}
              tip={
                <>
                  <b>{c.name}</b>
                  <p>{c.desc}</p>
                  <p className="dim">{currencies[id].toLocaleString('en-US')} owned</p>
                </>
              }
            >
              <div className={`currency ${currencies[id] > 0 ? '' : 'is-empty'}`}>
                <Icon name={c.icon} scale={2} />
                <span key={currencies[id]} className="currency-value num pop">
                  {fmt(currencies[id])}
                </span>
              </div>
            </Tip>
          );
        })}
      </div>
      <div className="treasury-sub">
        <Tip
          tip={
            <>
              <b>Battle income</b>
              <p>What the squad has been earning per minute, measured over the last minute.</p>
              <p className="dim">{mode === 'training' ? 'Training pays a fraction of real waves.' : 'Game speed raises income: faster fights, more waves.'}</p>
            </>
          }
        >
          <div className="income">
            <Icon name="gold" scale={2} />
            <span className="num">+{fmt(rates.gold)}</span>
            <small>/min</small>
            <Icon name="xp" scale={2} />
            <span className="num">+{fmt(rates.xp)}</span>
            <small>/min</small>
          </div>
        </Tip>
        <div className="topbar-actions">
          <IconButton icon={muted ? 'sound_off' : 'sound_on'} tip={muted ? 'Unmute (M)' : 'Mute (M)'} onClick={() => setSetting('muted', !muted)} />
          <IconButton icon="fullscreen" tip="Fullscreen (F)" onClick={toggleFullscreen} />
          <IconButton icon="info" tip="Testing tools (T)" onClick={() => openModal({ kind: 'tools' })} />
          <IconButton icon="cog" tip="Settings" onClick={() => openModal({ kind: 'settings' })} />
        </div>
      </div>
    </div>
  );
}

/** The battle screen's top corners. */
export function TopBar() {
  return (
    <>
      <Commander />
      <Treasury />
    </>
  );
}
