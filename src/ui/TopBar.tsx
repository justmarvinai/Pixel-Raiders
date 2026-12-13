import { audio } from '@/audio/audio';
import { CURRENCIES, CURRENCY_ORDER } from '@/data/currencies';
import { playerLevelGifts } from '@/data/economy';
import { CURRENT_MILESTONE, FEATURES } from '@/data/features';
import { PLAYER_LEVEL_CAP, playerXpToNext } from '@/data/scaling';
import { fmt } from '@/game/format';
import { useGame } from '@/game/store';
import { Bar, Icon } from './kit';
import { Reward } from './rewards';
import { Tip } from './tooltip';
import { openModal } from './uiStore';

function IconButton({ icon, tip, onClick, active }: { icon: string; tip: string; onClick: () => void; active?: boolean }) {
  return (
    <Tip tip={tip}>
      <button
        type="button"
        className={`icon-btn ${active ? 'is-on' : ''}`}
        onClick={() => {
          audio.ui('click');
          onClick();
        }}
        onMouseEnter={() => audio.ui('hover')}
      >
        <Icon name={icon} scale={3} />
      </button>
    </Tip>
  );
}

export function TopBar() {
  const player = useGame((s) => s.player);
  const currencies = useGame((s) => s.currencies);
  const muted = useGame((s) => s.settings.muted);
  const setSetting = useGame((s) => s.setSetting);
  const need = playerXpToNext(player.level);
  const capped = player.level >= PLAYER_LEVEL_CAP;
  // The next menu a level opens (in this build).
  const opens = FEATURES.filter((f) => f.milestone <= CURRENT_MILESTONE && (f.level ?? 1) > player.level).sort((a, b) => (a.level ?? 1) - (b.level ?? 1))[0];

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => {});
  };

  return (
    <header className="topbar f-topbar">
      <Tip
        tip={
          <>
            <b>Commander level {player.level}</b>
            <p>Earned by clearing waves. Every level brings gifts, and some open new menus. Each level will also grant a Skill Tree point once the tree opens.</p>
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
        <div className="player">
          <div className="player-badge f-chip">
            <Icon name="power" scale={3} />
          </div>
          <div className="player-info">
            <div className="player-line">
              <span className="accent-text">{player.name}</span>
              <span className="player-level">Lv {player.level}</span>
            </div>
            <Bar value={capped ? 1 : player.xp / need} color="#4fb8ff" height={15} className="xp-bar" />
          </div>
        </div>
      </Tip>

      <div className="currencies">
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
              <div className={`currency f-chip ${currencies[id] > 0 ? '' : 'is-empty'}`}>
                <Icon name={c.icon} scale={3} />
                <span key={currencies[id]} className="currency-value pop">
                  {fmt(currencies[id])}
                </span>
              </div>
            </Tip>
          );
        })}
      </div>

      <div className="topbar-actions">
        <IconButton icon={muted ? 'sound_off' : 'sound_on'} tip={muted ? 'Unmute (M)' : 'Mute (M)'} onClick={() => setSetting('muted', !muted)} />
        <IconButton icon="fullscreen" tip="Fullscreen (F)" onClick={toggleFullscreen} />
        <IconButton icon="info" tip="Testing tools (T)" onClick={() => openModal({ kind: 'tools' })} />
        <IconButton icon="cog" tip="Settings" onClick={() => openModal({ kind: 'settings' })} />
      </div>
    </header>
  );
}
