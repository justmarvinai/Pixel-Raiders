import { audio } from '@/audio/audio';
import { BALANCE } from '@/data/balance';
import { CURRENT_MILESTONE, featureOpen } from '@/data/features';
import { cycleLook, stageAt } from '@/data/stages';
import { GEAR_SFX } from '@/data/fx';
import { GEAR_SLOTS } from '@/data/gear';
import { waveRewards } from '@/engine/progression';
import { fmt, roman, stageTitle } from '@/game/format';
import { hud, useHud } from '@/game/hud';
import { teamPower, useGame } from '@/game/store';
import { AffinityIcon, AffinityTip, Bar, Button, Icon, Mask } from './kit';
import { GEAR_PX, GearStars, gearArt } from './gear/parts';
import { Tip } from './tooltip';
import { live } from './uiStore';
import { PathTracker } from './quests/PathTracker';
import { AffinityInfo } from './AffinityInfo';

const { perStage, eliteEvery, midbossAt, bossAt } = BALANCE.wave;

type Special = 'boss' | 'warlord' | 'elite';
const SPECIAL_NAME: Record<Special, string> = { boss: 'Boss', warlord: 'Warlord', elite: 'Elite' };

/** Who leads wave `n`: the stage boss, the warlord, an elite, or a plain wave. */
function special(n: number): Special | undefined {
  if (n === bossAt) return 'boss';
  if (n === midbossAt) return 'warlord';
  return n % eliteEvery === 0 ? 'elite' : undefined;
}

/** The last wave of the ten that `wave` is in: an elite, the warlord or the boss. */
const decadeEnd = (wave: number) => Math.min(perStage, Math.ceil(wave / eliteEvery) * eliteEvery);

/** The special waves ahead: the end of these ten, then the next warlord or boss after it. */
function ahead(wave: number): { n: number; kind: Special }[] {
  const end = decadeEnd(wave);
  const list = [{ n: end, kind: special(end) ?? 'elite' }];
  const big = end < midbossAt ? midbossAt : end < bossAt ? bossAt : undefined;
  if (big) list.push({ n: big, kind: special(big) ?? 'boss' });
  return list;
}

/** These ten waves on one forged track: a notch per wave, a gold diamond where the squad is, and who waits at the end. */
function WaveTrack({ wave, training }: { wave: number; training: boolean }) {
  const end = decadeEnd(wave);
  const first = end - eliteEvery + 1;
  const at = (n: number) => `calc(15px + (100% - 66px) * ${(n - first) / (eliteEvery - 1)})`;
  const kind = special(end) ?? 'elite';
  return (
    <div className="wt fx-track_10">
      <div className={`wt-fill fx-fill_8${training ? '_training' : ''}`} style={{ width: `calc(${at(wave)} + 6px)` }} />
      {Array.from({ length: eliteEvery - 2 }, (_, i) => first + i + 1).map((n) => (
        <span key={n} className={`wt-notch ${n <= wave ? 'is-done' : ''}`} style={{ left: at(n) }} />
      ))}
      <span className="wt-end">{kind === 'elite' ? <Mask name="gl_crown" color="var(--gold)" scale={2} /> : <Mask name="gl_skull" color={kind === 'boss' ? 'var(--bad)' : 'var(--ember3)'} scale={2} />}</span>
      <span className="wt-marker fx-marker" style={{ left: at(wave) }} />
    </div>
  );
}

/** Top centre: the stage on a forged banner, these ten waves, and what waits ahead; the boss's health while one is up. */
function StageBanner() {
  const run = useGame((s) => s.run);
  const bossUp = useHud((s) => s.phase !== 'travel' && s.phase !== 'boot' && s.enemies.some((uid) => s.units[uid]?.rank === 'boss' || s.units[uid]?.rank === 'midboss'));
  const training = run.mode === 'training';
  const { cycle } = stageAt(run.stage);
  const next = waveRewards(run.stage, run.wave);
  return (
    <div className={`stage-banner fx-iron_46 ${training ? 'is-training' : ''}`} data-tut="wave-track">
      <div className="sb-id">
        <span className="sb-label">Stage</span>
        <span className="sb-num num">{run.stage}</span>
      </div>
      <div className="sb-title">
        <b>{stageTitle(run.stage)}</b>
        <span>
          {cycleLook(cycle).name} · Cycle {roman(cycle)}
        </span>
      </div>
      {bossUp ? (
        <BossBar />
      ) : (
        <Tip
          block
          className="sb-waves"
          tip={
            <>
              <b>
                Wave {run.wave} of {perStage}
              </b>
              <p>
                Every {eliteEvery}th wave is led by an elite and drops a few Starstones. Wave {midbossAt} is a warlord and wave {bossAt} is the stage boss; both drop many more.
              </p>
              {training ? (
                <p className="accent-text">The squad is training: the march waits at wave {run.wave} until it heads out again.</p>
              ) : (
                <p className="dim">
                  Clearing this wave pays {fmt(next.gold)} gold and {fmt(next.heroXp)} XP per champion.
                </p>
              )}
            </>
          }
        >
          <WaveTrack wave={run.wave} training={training} />
          <div className="sb-foot">
            <span className="sb-wave">
              {training ? (
                <>
                  Held at wave <span className="num">{run.wave}</span>
                </>
              ) : (
                <>
                  Wave <span className="num">{run.wave}</span>
                  <span className="num dim"> / {perStage}</span>
                </>
              )}
            </span>
            <span className="sb-ahead">
              {training ? (
                <span className="sb-training">Training Grounds</span>
              ) : (
                ahead(run.wave).map((a, i) => (
                  <span key={a.n} className={`is-${a.kind}`}>
                    {i > 0 && <span className="dim"> · </span>}
                    {SPECIAL_NAME[a.kind]} <span className="num">{a.n}</span>
                  </span>
                ))
              )}
            </span>
          </div>
        </Tip>
      )}
    </div>
  );
}

/** In the banner while a warlord or the boss is up: its health on the track, its name and affinity under it. */
function BossBar() {
  const boss = useHud((s) => s.enemies.map((uid) => s.units[uid]).find((u) => u && (u.rank === 'boss' || u.rank === 'midboss')));
  if (!boss) return null;
  return (
    <div className="boss-bar">
      <div className="boss-hp fx-track_10">
        <div className="boss-fill fx-fill_8_boss" style={{ width: `calc((100% - 6px) * ${Math.max(0, Math.min(1, boss.hp / boss.maxHp))})` }} />
        <div className="boss-text num">
          {fmt(boss.hp)} / {fmt(boss.maxHp)}
        </div>
      </div>
      <div className="sb-foot">
        <span className="boss-name">
          <Icon name="skull" scale={2} />
          <span>{boss.name}</span>
        </span>
        <Tip tip={<AffinityTip affinity={boss.affinity} />}>
          <span className="boss-affinity">
            <AffinityIcon affinity={boss.affinity} />
          </span>
        </Tip>
      </div>
    </div>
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
      <Tip
        block
        tip={
          <>
            <b>Training Grounds</b>
            <p>The squad was beaten on wave {run.wave}. It trains here against dummies for a slow trickle of gold and XP until it is ready to go again.</p>
            <p className="dim">Level up, gear up or change the squad meanwhile, then retry.</p>
          </>
        }
      >
        <div className="training-head">
          <Icon name="target" scale={2} />
          <span>Training Grounds</span>
          <small>beaten on wave {run.wave}</small>
        </div>
      </Tip>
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
          <span className="num">
            {fmt(power)} / {fmt(target)}
          </span>
          <small>{run.autoRetry ? `or ${roundsLeft} more round${roundsLeft === 1 ? '' : 's'}` : 'auto-retry off'}</small>
        </div>
        <Bar value={progress} color="var(--ember3)" back="var(--panel3)" height={9} />
      </Tip>
      {openSlots > 0 && (
        <div className="training-gear">
          <Icon name="slot_weapon" scale={2} />
          <span>
            {openSlots} empty gear slot{openSlots === 1 ? '' : 's'} in the squad, and the bag has gear for {openSlots === 1 ? 'it' : 'them'}.
          </span>
          <Button small kind="iron" onClick={(e) => gearUp(e.currentTarget)}>
            Auto-equip
          </Button>
        </div>
      )}
      <div className="training-actions">
        <Button small kind="iron" onClick={() => live.director?.retry()}>
          <Icon name="retry" scale={2} /> Retry now
        </Button>
        <Tip tip={run.autoRetry ? 'Auto-retry is on: the squad heads out by itself when it is ready. Click to turn it off.' : 'Auto-retry is off: the squad stays until you click Retry now. Click to turn it on.'}>
          <Button small kind={run.autoRetry ? 'ember' : 'iron'} onClick={() => patchRun({ autoRetry: !run.autoRetry })}>
            <Icon name={run.autoRetry ? 'check' : 'cross'} scale={2} /> Auto-retry
          </Button>
        </Tip>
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

/** The battle screen's own layer: shading at the edges, the stage banner, the next goal, training, toasts and tags. */
export function BattleHud() {
  const paused = useHud((s) => s.paused);
  const marked = useHud((s) => (s.marked ? s.units[s.marked] : undefined));
  return (
    <div className="hud">
      <div className="hud-shade is-bottom" />
      <div className="hud-shade is-left" />
      <StageBanner />
      <PathTracker />
      <TrainingBox />
      <AffinityInfo />
      <Toasts />
      {marked && (
        <div className="focus-tag fx-iron_18">
          <Icon name="target" scale={2} />
          <span>
            Focus: <b>{marked.name}</b>
          </span>
        </div>
      )}
      <div className="hud-version">
        v0.0.1 · M{CURRENT_MILESTONE}
      </div>
      {paused && (
        <div className="paused-tag">
          <span>Paused</span>
          <small>Space to resume</small>
        </div>
      )}
    </div>
  );
}
