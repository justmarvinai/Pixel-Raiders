import { useEffect, useRef, useState } from 'react';
import { audio } from '@/audio/audio';
import { BALANCE } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { RAID_BY_ID, RAID_ENRAGE_EVERY, RAID_PLACES, RAID_ROWS, type RaidDef } from '@/data/raids';
import { STATUSES } from '@/data/statuses';
import { chestTier, raidBeaten, turnsToFury } from '@/engine/raids';
import { fmt } from '@/game/format';
import { useHud } from '@/game/hud';
import { RaidDirector, useRaid } from '@/game/raid';
import { maxSpeed } from '@/game/save';
import { useGame } from '@/game/store';
import { t, tn } from '@/game/text';
import type { HudStatus } from '@/game/types';
import type { BattleScene } from '@/render/scene';
import { FIELD, type SceneDriver } from '../BattleCanvas';
import { AffinityIcon, Bar, Button, ChampionSprite, Icon, SkillIcon, StatusTip } from '../kit';
import { T } from '../text';
import { Tip } from '../tooltip';
import { leaveRaid, live, useUi } from '../uiStore';
import { ChestArt, ChestTip, RaidAffinityTip, RaidResults, chestNeed } from './parts';

/** The raid screen's scene driver: plays the active try (see RaidDirector). */
export function startRaid(scene: BattleScene): SceneDriver {
  const director = new RaidDirector(scene);
  live.raid = director;
  void director.run().catch((err: unknown) => {
    // Never strand the player in the arena: fight the try out at once and pay it.
    console.error('[raid]', err);
    const result = useGame.getState().settleRaid();
    useRaid.setState({ phase: 'end', result, damage: result?.damage ?? 0 });
  });
  return {
    dispose() {
      director.dispose();
      live.raid = null;
    },
  };
}

function useRaidDef(): RaidDef | null {
  const id = useRaid((s) => s.id) ?? useUi.getState().raidFocus;
  return id ? RAID_BY_ID[id] : null;
}

function Statuses({ list, max = 6 }: { list: HudStatus[]; max?: number }) {
  return (
    <>
      {list.slice(0, max).map((s) => (
        <Tip key={s.id} tip={<StatusTip id={s.id} stacks={s.stacks} turns={s.turns} />}>
          <span className="status-chip">
            <Icon name={STATUSES[s.id].icon} scale={2} />
            {s.stacks > 1 && <span className="status-stacks">{s.stacks}</span>}
          </span>
        </Tip>
      ))}
    </>
  );
}

/** The raid's name plate (top left) and speed, pause and Skip (top right), as on the battle screen. */
function TopBar({ raid }: { raid: RaidDef }) {
  const speed = useGame((s) => s.settings.speed);
  const fastest = useGame((s) => maxSpeed(s));
  const setSetting = useGame((s) => s.setSetting);
  const paused = useRaid((s) => s.paused);
  const phase = useRaid((s) => s.phase);
  const skipping = useRaid((s) => s.skipping);
  const beaten = useGame((s) => raidBeaten(s.raids, raid.id));
  const over = phase === 'end' || skipping;
  return (
    <header className="rs-top">
      <div className="hud-plate fx-iron_24">
        <span className="hud-plate-tag">{t('Raid')}</span>
        <span className="hud-plate-name">{t(raid.place)}</span>
      </div>
      <div className="rs-controls">
        {BALANCE.speeds.map(({ speed: sp, after }) => {
          const locked = sp > fastest;
          return (
            <Tip key={sp} tip={locked ? t('Speed x{n} unlocks when you clear Stage {stage}.', { n: sp, stage: after }) : t('Game speed x{n} (key {key})', { n: sp, key: sp })}>
              <button
                type="button"
                disabled={locked}
                className={`ctl-btn ctl-speed fx-tab ${speed === sp ? 'is-on' : ''}`}
                onMouseEnter={() => audio.ui('hover')}
                onClick={() => {
                  audio.ui('click');
                  setSetting('speed', sp);
                }}
              >
                {locked ? <Icon name="lock" scale={2} /> : <span>×{sp}</span>}
              </button>
            </Tip>
          );
        })}
        <Tip tip={paused ? t('Resume (Space)') : t('Pause (Space)')}>
          <button
            type="button"
            className={`ctl-btn ctl-pause fx-tab ${paused ? 'is-on' : ''}`}
            onMouseEnter={() => audio.ui('hover')}
            onClick={() => {
              if (over) return audio.ui('error');
              audio.ui('click');
              live.raid?.setPaused(!paused);
            }}
          >
            <Icon name={paused ? 'play' : 'pause'} scale={2} />
          </button>
        </Tip>
        <Tip
          tip={
            beaten ? (
              <>
                <b>{t('Skip to the end')}</b>
                <p>{t('Fights the rest of the try at once. The result is the same as watching it: the try is already decided by your formation.')}</p>
              </>
            ) : (
              <>
                <b>{t('Skip is locked')}</b>
                <p>{t('Beat {boss} once and you can skip its fights from then on. The first kill is fought out in full.', { boss: t(raid.boss.name) })}</p>
              </>
            )
          }
        >
          <button
            type="button"
            disabled={over}
            className={`ctl-btn rs-skip fx-tab ${beaten ? '' : 'is-locked'}`}
            onMouseEnter={() => audio.ui('hover')}
            onClick={() => {
              if (!beaten) return audio.ui('error');
              audio.ui('click');
              live.raid?.skip();
            }}
          >
            {!beaten && <Icon name="lock" scale={2} />}
            <span>{t('Skip')}</span>
          </button>
        </Tip>
      </div>
    </header>
  );
}

/** The chests down the left side, the kill at the top: which ones this try has earned so far. */
function Ladder({ raid }: { raid: RaidDef }) {
  const damage = useRaid((s) => s.damage);
  const tier = chestTier(raid, damage, false);
  const last = useRef(tier);
  const flash = tier > last.current;
  useEffect(() => {
    if (tier > last.current) audio.ui('levelUp', 0.7);
    last.current = tier;
  }, [tier]);
  return (
    <aside className="rs-ladder">
      <div className="rs-dmg">
        <span className="mn-label">{t('Damage')}</span>
        <b>{fmt(damage)}</b>
      </div>
      {[...raid.chests].reverse().map((chest) => {
        const got = chest.tier <= tier;
        const next = chest.tier === tier + 1 && chest.tier <= raid.thresholds.length;
        const from = chest.tier > 1 ? raid.thresholds[chest.tier - 2] : 0;
        const to = raid.thresholds[chest.tier - 1] ?? raid.boss.stats.hp;
        return (
          <Tip key={chest.tier} block tip={<ChestTip raid={raid} chest={chest} />}>
            <div className={`rs-rung ${got ? 'is-got' : ''} ${next ? 'is-next' : ''} ${got && flash && chest.tier === tier ? 'is-new' : ''}`}>
              <ChestArt tier={chest.tier} open={got} scale={2} className="rs-rung-art" />
              <span className="rs-rung-text">
                <span className="rs-rung-name">{t(chest.name)}</span>
                <span className="rs-rung-need">{chestNeed(raid, chest.tier)}</span>
              </span>
              {next && <Bar value={Math.max(0, Math.min(1, (damage - from) / (to - from)))} color="var(--ember3)" height={6} className="rs-rung-bar" />}
            </div>
          </Tip>
        );
      })}
    </aside>
  );
}

/**
 * The boss's abilities under its banner, to read during the fight: each with
 * its turns until ready (hover for the whole text), the one it just used lit,
 * and its passive last.
 */
function BossAbilities({ raid }: { raid: RaidDef }) {
  const cooldowns = useHud((s) => s.units[s.enemies[0] ?? '']?.cooldowns);
  const b = raid.boss;
  const skills = [b.basic, ...b.skills];
  // The skill whose cooldown just went up is the one the boss used (n replays the flash).
  const before = useRef(cooldowns);
  const [used, setUsed] = useState({ i: -1, n: 0 });
  useEffect(() => {
    const prev = before.current;
    before.current = cooldowns;
    const i = prev && cooldowns ? cooldowns.findIndex((cd, k) => cd > (prev[k] ?? 0)) : -1;
    if (i > 0) setUsed((u) => ({ i, n: u.n + 1 }));
  }, [cooldowns]);
  return (
    <div className="rs-abilities">
      {skills.map((sk, i) => {
        const cd = cooldowns?.[i] ?? 0;
        const basic = i === 0;
        const lit = used.i === i;
        return (
          <Tip
            key={lit ? `${sk.id}:${used.n}` : sk.id}
            tip={
              <>
                <b>{t(sk.name)}</b>
                <p className="dim">{basic ? t('Basic attack') : tn(sk.cooldown, 'Cooldown {n} turn', 'Cooldown {n} turns')}</p>
                <p>{t(sk.desc)}</p>
                {!basic && <p className="dim">{cd > 0 ? tn(cd, 'Ready in {n} turn of the boss.', 'Ready in {n} turns of the boss.') : t('Ready: the boss may use it on its next turn.')}</p>}
              </>
            }
          >
            <span className={`rs-ab ${lit ? 'is-used' : ''} ${!basic && cd === 0 ? 'is-ready' : ''}`}>
              <SkillIcon element={b.element} glyph={sk.icon} scale={2} />
              <span className="rs-ab-text">
                <span className="rs-ab-name">{t(sk.name)}</span>
                <span className="rs-ab-cd">{basic ? t('Basic') : cd > 0 ? <T text="in {n}" values={{ n: <span className="num">{cd}</span> }} /> : t('Ready')}</span>
              </span>
            </span>
          </Tip>
        );
      })}
      <Tip
        tip={
          <>
            <b>{t(b.passive.name)}</b>
            <p className="dim">{t('Passive')}</p>
            <p>{t(b.passive.desc)}</p>
          </>
        }
      >
        <span className="rs-ab is-passive">
          <SkillIcon element={b.element} glyph={b.passive.icon} passive scale={2} />
          <span className="rs-ab-text">
            <span className="rs-ab-name">{t(b.passive.name)}</span>
            <span className="rs-ab-cd">{t('Passive')}</span>
          </span>
        </span>
      </Tip>
    </div>
  );
}

/** The boss banner at the top: name, affinity, Fury and health, its statuses, and its abilities under it. */
function BossBar({ raid }: { raid: RaidDef }) {
  const boss = useHud((s) => s.units[s.enemies[0] ?? '']);
  const fury = useRaid((s) => s.fury);
  const bossTurns = useRaid((s) => s.bossTurns);
  if (!boss) return null;
  const toFury = turnsToFury(bossTurns, RAID_ENRAGE_EVERY);
  const def = STATUSES.raidEnrage;
  const others = boss.statuses.filter((s) => s.id !== 'raidEnrage');
  const f = Math.max(0, Math.min(1, boss.hp / boss.maxHp));
  return (
    <div className="rs-boss">
      <div className="rs-banner fx-iron_46">
        <div className="rs-boss-head">
          <Icon name="skull" scale={2} />
          <span className="rs-boss-name">{t(boss.name)}</span>
          <Tip tip={<RaidAffinityTip raid={raid} affinity={boss.affinity} />}>
            <span className="boss-affinity">
              <AffinityIcon affinity={boss.affinity} />
            </span>
          </Tip>
          <span className="mn-gap" />
          <Tip
            tip={
              <>
                <b>{t('Fury')} {fury > 0 ? `x${fury}` : ''}</b>
                <p>{t(def.desc)}</p>
                <p className="dim">
                  {tn(toFury, 'Next stack in {n} boss turn.', 'Next stack in {n} boss turns.')}
                </p>
              </>
            }
          >
            <span className={`rs-fury ${fury > 0 ? 'is-on' : ''}`}>
              <Icon name={def.icon} scale={2} />
              <T text="Fury {n}" values={{ n: <span className="num">{fury}</span> }} />
              <small>
                <T text="next in {n}" values={{ n: <span className="num">{toFury}</span> }} />
              </small>
            </span>
          </Tip>
        </div>
        <div className="boss-hp rs-boss-hp fx-track_10">
          <div className="boss-fill fx-fill_8_boss" style={{ width: `calc((100% - 6px) * ${f})` }} />
          <div className="boss-text num">
            {fmt(boss.hp)} / {fmt(boss.maxHp)}
            {boss.shield > 0 ? <span className="shield-text">+{fmt(boss.shield)}</span> : null}
          </div>
        </div>
        <div className="rs-boss-statuses">
          <Statuses list={others} max={10} />
        </div>
      </div>
      <BossAbilities raid={raid} />
    </div>
  );
}

/** What one champion has dealt to the boss this try, and their share of it. */
function Dealt({ uid, name }: { uid: string; name: string }) {
  const dealt = useRaid((s) => s.dealt[uid] ?? 0);
  const total = useRaid((s) => s.damage);
  const top = useRaid((s) => Math.max(0, ...Object.values(s.dealt)));
  const share = total > 0 ? Math.round((dealt / total) * 100) : 0;
  return (
    <Tip
      block
      tip={
        <>
          <b>{t('Damage to the boss')}</b>
          <p>
            {t('{name} has dealt {dealt} this try: {share}% of the squad’s. Hits and reflected hits count, and so does the damage over time of every Burn, Poison or Bleed they laid.', { name, dealt: fmt(dealt), share })}
          </p>
          <p className="dim">{t('The best dealer’s bar is full.')}</p>
        </>
      }
    >
      <div className="rs-card-dmg">
        <Icon name="atk" scale={2} />
        <b>{fmt(dealt)}</b>
        <span className="dim">{share}%</span>
      </div>
      <Bar value={top > 0 ? dealt / top : 0} color="linear-gradient(#ffb04a, #e2531f)" height={6} className="rs-card-dmgbar" />
    </Tip>
  );
}

function SquadCard({ uid, row }: { uid: string; row: number }) {
  const u = useHud((s) => s.units[uid]);
  const active = useHud((s) => s.active === uid);
  const def = u ? CHAMPION_BY_ID[u.defId] : undefined;
  if (!u || !def) return null;
  return (
    <div className={`rs-card f-card_${def.rarity} ${u.alive ? '' : 'is-dead'} ${active ? 'is-active' : ''}`}>
      <div className="rs-card-top">
        <span className="rs-card-art">
          <ChampionSprite def={def} dir="south-east" scale={2} />
          {!u.alive && <Icon name="skull" scale={2} className="rs-card-skull" />}
        </span>
        <span className="rs-card-info">
          <span className={`rs-card-name rar-${def.rarity}`}>{t(def.name)}</span>
          <span className="rs-card-row">{RAID_ROWS[row] && t(RAID_ROWS[row].name)}</span>
        </span>
      </div>
      <Bar value={u.hp / u.maxHp} color="linear-gradient(#7af05c, #3fae36)" height={24} className="rs-card-hp">
        {fmt(u.hp)}
        {u.shield > 0 ? <span className="shield-text"> +{fmt(u.shield)}</span> : null}
      </Bar>
      <Bar value={u.tm / 100} color="#f2c14e" height={6} className="rs-card-tm" />
      <div className="rs-card-statuses">
        <Statuses list={u.statuses} max={5} />
      </div>
      <Dealt uid={uid} name={t(def.name)} />
    </div>
  );
}

/** The formation along the bottom, in arena order: back row on the left, front row nearest the boss. */
function Squad({ raid }: { raid: RaidDef }) {
  const heroes = useHud((s) => s.heroes);
  const lineup = useGame((s) => s.raids.lineups[raid.id]);
  const rowOf = (uid: string) => RAID_PLACES[lineup?.indexOf(uid.slice(2)) ?? -1] ?? 1;
  const ordered = [...heroes].sort((a, b) => rowOf(b) - rowOf(a));
  return (
    <div className="rs-squad">
      {ordered.map((uid) => (
        <SquadCard key={uid} uid={uid} row={rowOf(uid)} />
      ))}
    </div>
  );
}

/** Everything over and around the raid arena while a try is fought, and its chest when it ends. */
export function RaidScreen() {
  const raid = useRaidDef();
  const phase = useRaid((s) => s.phase);
  const result = useRaid((s) => s.result);
  const paused = useRaid((s) => s.paused);
  const skipping = useRaid((s) => s.skipping);
  if (!raid) return null;
  return (
    <div className="rs">
      <TopBar raid={raid} />
      <Ladder raid={raid} />
      <BossBar raid={raid} />
      <div className="rs-field" style={{ left: FIELD.x, top: FIELD.y, width: FIELD.w, height: FIELD.h }}>
        {paused && phase !== 'end' && (
          <div className="paused-tag">
            <span>{t('Paused')}</span>
            <small>{t('Space to resume')}</small>
          </div>
        )}
        {skipping && phase !== 'end' && <div className="rs-skipping f-banner">{t('Fighting to the end…')}</div>}
      </div>
      <Squad raid={raid} />
      {phase === 'end' && (
        <div className="rs-end">
          <div className="rs-end-panel f-panel">
            {result ? (
              <RaidResults result={result} onDone={leaveRaid} />
            ) : (
              <div className="rr">
                <div className="rr-title f-banner">{t('No try in progress')}</div>
                <div className="rr-actions">
                  <Button kind="iron" onClick={leaveRaid}>
                    {t('Back to the Raids')}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
