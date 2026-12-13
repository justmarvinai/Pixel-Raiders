import { useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { BALANCE } from '@/data/balance';
import { featureOpen } from '@/data/features';
import { GEAR_SFX } from '@/data/fx';
import { GEAR_SLOTS } from '@/data/gear';
import { stageAt } from '@/data/stages';
import { waveRewards } from '@/engine/progression';
import { fmt, roman } from '@/game/format';
import { hud, useHud } from '@/game/hud';
import { teamPower, useGame } from '@/game/store';
import { FIELD } from './BattleCanvas';
import { AffinityIcon, AffinityTip, Bar, Button, Icon } from './kit';
import { GEAR_PX, GearStars, gearArt } from './gear/parts';
import { Tip } from './tooltip';
import { live } from './uiStore';
import { PathTracker } from './quests/PathTracker';
import { AffinityInfo } from './AffinityInfo';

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

function StageBanner() {
  const run = useGame((s) => s.run);
  const bossUp = useHud((s) => s.phase !== 'travel' && s.phase !== 'boot' && s.enemies.some((uid) => s.units[uid]?.rank === 'boss' || s.units[uid]?.rank === 'midboss'));
  const { def, cycle } = stageAt(run.stage);
  const training = run.mode === 'training';
  const per = BALANCE.wave.perStage;
  const marks = Array.from({ length: per / BALANCE.wave.eliteEvery - 1 }, (_, i) => (i + 1) * BALANCE.wave.eliteEvery);
  const next = waveRewards(run.stage, run.wave);
  return (
    <div className="stage-banner">
      <div className="stage-title f-banner">
        <span className="stage-num">Stage {run.stage}</span>
        <span className="stage-name">
          {def.name}
          {cycle > 1 ? ` ${roman(cycle)}` : ''}
        </span>
      </div>
      {bossUp ? (
        <BossBar />
      ) : (
      <Tip
        block
        tip={
          <>
            <b>
              Wave {run.wave} of {per}
            </b>
            <p>Every 10th wave is led by an elite and drops a few Starstones. Wave {BALANCE.wave.midbossAt} is a warlord and wave {BALANCE.wave.bossAt} is the stage boss; both drop many more.</p>
            <p className="dim">
              Clearing this wave pays {fmt(next.gold)} gold and {fmt(next.heroXp)} XP per champion.
            </p>
          </>
        }
      >
        <div className={`wave-track ${training ? 'is-training' : ''}`} data-tut="wave-track">
          <div className="wave-label">{training ? `Held at wave ${run.wave}` : `Wave ${run.wave} / ${per}`}</div>
          <div className="wave-bar">
            <div className="wave-fill" style={{ width: `${((run.wave - 1) / (per - 1)) * 100}%` }} />
            {marks.map((m) => (
              <span key={m} className={`wave-mark ${m === BALANCE.wave.midbossAt ? 'is-boss' : ''} ${m < run.wave ? 'is-done' : ''}`} style={{ left: `${((m - 1) / (per - 1)) * 100}%` }} />
            ))}
            <span className="wave-skull" style={{ left: `${((BALANCE.wave.midbossAt - 1) / (per - 1)) * 100}%` }}>
              <Icon name="skull" scale={2} />
            </span>
            <span className="wave-skull is-end">
              <Icon name="skull" scale={2} />
            </span>
          </div>
        </div>
      </Tip>
      )}
    </div>
  );
}

function BossBar() {
  const boss = useHud((s) => s.enemies.map((uid) => s.units[uid]).find((u) => u && (u.rank === 'boss' || u.rank === 'midboss')));
  if (!boss) return null;
  return (
    <div className="boss-bar">
      <div className="boss-name">
        <Icon name="skull" scale={3} />
        <span>{boss.name}</span>
        <Tip tip={<AffinityTip affinity={boss.affinity} />}>
          <AffinityIcon affinity={boss.affinity} />
        </Tip>
      </div>
      <div className="boss-hp f-bar">
        <Bar value={boss.hp / boss.maxHp} color="linear-gradient(#ffb04a, #e2531f)" height={24}>
          {fmt(boss.hp)} / {fmt(boss.maxHp)}
        </Bar>
      </div>
    </div>
  );
}

function RewardsBox() {
  const rates = useRates();
  const mode = useGame((s) => s.run.mode);
  return (
    <Tip
      block
      className="rewards-box-host"
      tip={
        <>
          <b>Battle income</b>
          <p>What the squad has been earning per minute, measured over the last minute.</p>
          <p className="dim">{mode === 'training' ? 'Training pays a fraction of real waves.' : 'Game speed raises income: faster fights, more waves.'}</p>
        </>
      }
    >
      <div className="rewards-box f-hud">
        <Icon name="chest" scale={3} />
        <div className="rewards-lines">
          <div>
            <Icon name="gold" scale={2} />
            <span>+{fmt(rates.gold)}</span>
            <small>/min</small>
          </div>
          <div>
            <Icon name="xp" scale={2} />
            <span>+{fmt(rates.xp)}</span>
            <small>/min</small>
          </div>
        </div>
      </div>
    </Tip>
  );
}

/** Empty gear slots in the squad that the bag could fill: the first thing to try at a wall. */
function useOpenSlots(): number {
  return useGame((s) => {
    if (!featureOpen('inventory', s.player.level)) return 0;
    const bag = new Set(s.gear.filter((g) => !g.owner).map((g) => g.slot));
    let n = 0;
    for (const id of s.team) {
      const worn = new Set(s.gear.filter((g) => g.owner === id).map((g) => g.slot));
      for (const slot of GEAR_SLOTS) if (!worn.has(slot) && bag.has(slot)) n++;
    }
    return n;
  });
}

function gearUp(el: HTMLElement) {
  const g = useGame.getState();
  const n = g.autoEquip(g.team);
  if (n === 0) return audio.ui('mark');
  audio.sfx(GEAR_SFX.equip, { volume: 0.8 });
  audio.ui('levelUp', 0.4);
  el.animate([{ filter: 'brightness(1.6)' }, { filter: 'none' }], { duration: 300, easing: 'steps(3)' });
  hud.toast('menu_heroes', `Squad geared up: ${n} slot${n === 1 ? '' : 's'} changed`);
}

function TrainingBox() {
  const run = useGame((s) => s.run);
  const openSlots = useOpenSlots();
  const power = useGame((s) => teamPower(s));
  const patchRun = useGame((s) => s.patchRun);
  if (run.mode !== 'training') return null;
  const t = BALANCE.training;
  const target = Math.ceil(run.powerAtDefeat * (1 + run.retryGain));
  const progress = target > run.powerAtDefeat ? (power - run.powerAtDefeat) / (target - run.powerAtDefeat) : 1;
  const roundsLeft = Math.max(0, t.autoRetryRounds - run.trainingRound);
  return (
    <div className="training-box f-hud">
      <div className="training-head">
        <Icon name="target" scale={2} />
        <span>Training Grounds</span>
      </div>
      <p>The squad was beaten on wave {run.wave}. It trains here for a slow trickle of gold and XP until it is ready to go again.</p>
      <Tip
        block
        tip={
          <>
            <b>Auto-retry</b>
            <p>
              The squad heads back out once its power has grown by {Math.round(run.retryGain * 100)}%, or after {t.autoRetryRounds} training rounds, whichever comes first. The closer the lost fight was, the less it needs.
            </p>
          </>
        }
      >
        <div className="training-power">
          <Icon name="power" scale={2} />
          <span>
            {fmt(power)} / {fmt(target)}
          </span>
          <small>{run.autoRetry ? `or ${roundsLeft} more round${roundsLeft === 1 ? '' : 's'}` : 'auto-retry off'}</small>
        </div>
        <Bar value={progress} color="var(--ember3)" height={12} />
      </Tip>
      {openSlots > 0 && (
        <div className="training-gear">
          <Icon name="slot_weapon" scale={2} />
          <span>
            {openSlots} empty gear slot{openSlots === 1 ? '' : 's'} in the squad, and the bag has gear for {openSlots === 1 ? 'it' : 'them'}.
          </span>
          <Button small kind="blue" onClick={(e) => gearUp(e.currentTarget)}>
            Auto-equip
          </Button>
        </div>
      )}
      <div className="training-actions">
        <Button kind="blue" onClick={() => live.director?.retry()}>
          <Icon name="retry" scale={2} /> Retry now
        </Button>
        <Button small className={run.autoRetry ? 'is-down' : ''} onClick={() => patchRun({ autoRetry: !run.autoRetry })}>
          <Icon name={run.autoRetry ? 'check' : 'cross'} scale={2} /> Auto
        </Button>
      </div>
    </div>
  );
}

function Toasts() {
  const toasts = useHud((s) => s.toasts);
  return (
    <div className="toasts">
      {toasts.map((t) => (
        <div key={t.key} className={`toast f-tooltip is-${t.tone ?? 'loot'}`} onAnimationEnd={() => hud.dropToast(t.key)}>
          {t.gear ? <img className="px" src={gearArt(t.gear.set, t.gear.slot)} width={GEAR_PX} height={GEAR_PX} alt="" /> : <Icon name={t.icon} scale={2} />}
          <span className={t.gear ? `rar-${t.gear.rarity}` : undefined}>{t.text}</span>
          {t.gear && <GearStars stars={t.gear.stars} awaken={0} />}
        </div>
      ))}
    </div>
  );
}

export function BattleHud() {
  const paused = useHud((s) => s.paused);
  const marked = useHud((s) => (s.marked ? s.units[s.marked] : undefined));
  return (
    <div className="field" style={{ left: FIELD.x, top: FIELD.y, width: FIELD.w, height: FIELD.h }}>
      <StageBanner />
      <RewardsBox />
      <PathTracker />
      <TrainingBox />
      <AffinityInfo />
      <Toasts />
      {marked && (
        <div className="focus-tag f-tooltip">
          <Icon name="target" scale={2} /> Focus: {marked.name}
        </div>
      )}
      {paused && <div className="paused-tag">Paused</div>}
      <div className="field-frame" />
    </div>
  );
}
