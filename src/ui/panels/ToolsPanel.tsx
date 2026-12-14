import { useState } from 'react';
import { BALANCE, MAX_STARS } from '@/data/balance';
import { CHAMPIONS } from '@/data/champions';
import { DAY, HOUR } from '@/engine/calendar';
import { awakenCap } from '@/engine/account';
import { levelCap } from '@/engine/stats';
import { fmt, fmtUntil, stageTitle } from '@/game/format';
import { teamPower, useGame } from '@/game/store';
import { tickOnce } from '@/game/ticker';
import { ARTIFACTS } from '@/data/artifacts';
import { CURRENCIES } from '@/data/currencies';
import { EVENT_SHARDS, SHARD_ORDER, SHARDS } from '@/data/summon';
import { AffinityIcon, Button, ChampionSprite, Icon, Stars } from '../kit';
import { live } from '../uiStore';
import { Modal } from './Modal';

/**
 * Testing tools (key T): shortcuts around the normal progression so any part of
 * the game can be reached quickly. Not part of the released game.
 */
export function ToolsPanel() {
  const team = useGame((s) => s.team);
  const heroes = useGame((s) => s.heroes);
  const run = useGame((s) => s.run);
  const power = useGame((s) => teamPower(s));
  const flags = useGame((s) => s.flags);
  const commander = useGame((s) => s.player.level);
  const [selected, setSelected] = useState(team[0] ?? CHAMPIONS[0].id);
  const g = useGame.getState;
  const refresh = () => live.director?.restart();

  const toggle = (id: string) => {
    setSelected(id);
    const cur = g().team;
    if (cur.includes(id)) {
      if (cur.length > BALANCE.team.min) g().setTeam(cur.filter((x) => x !== id));
    } else if (cur.length < BALANCE.team.max) {
      g().setTeam([...cur, id]);
    } else return;
    refresh();
  };
  const setHero = (id: string, patch: { level?: number; stars?: number; awaken?: number }) => {
    g().devSetHero(id, patch);
    if (g().team.includes(id)) refresh();
  };
  const setAll = (level: number) => {
    for (const id of g().team) {
      const stars = Math.max(g().heroes[id].stars, [1, 2, 3, 4, 5, 6].find((s) => levelCap(s) >= level) ?? MAX_STARS);
      g().devSetHero(id, { stars, level });
    }
    refresh();
  };
  const jump = (stage: number, wave: number) => {
    const s = Math.max(1, stage);
    const w = Math.max(1, Math.min(BALANCE.wave.perStage, wave));
    g().patchRun({ stage: s, wave: w, mode: 'push', trainingRound: 0 });
    refresh();
  };

  /** Move the calendar and let the daily systems catch up at once (new day, week, event, shelves). */
  const shiftClock = (ms: number | null) => {
    g().devShiftClock(ms);
    tickOnce();
  };

  const sel = heroes[selected];
  return (
    <Modal title="Testing Tools" width={1320}>
      <p className="dim">Shortcuts for testing: set levels, stars and blue stars by hand, jump through the stages, hand out shards, materials and artifacts, move the calendar. Squad changes restart the current wave.</p>
      <div className="tools-grid">
        <section>
          <h3>
            Squad <small>click to add or remove · {team.length}/{BALANCE.team.max} · power {fmt(power)}</small>
          </h3>
          <div className="roster">
            {CHAMPIONS.filter((c) => heroes[c.id]).map((c) => {
              const p = heroes[c.id];
              const slot = team.indexOf(c.id);
              return (
                <button type="button" key={c.id} className={`roster-card f-card_${c.rarity} ${slot >= 0 ? 'in-team' : ''} ${selected === c.id ? 'is-selected' : ''}`} onClick={() => toggle(c.id)}>
                  <ChampionSprite def={c} scale={2} />
                  <span className={`roster-name rar-${c.rarity}`}>{c.name}</span>
                  <span className="roster-meta">
                    <AffinityIcon affinity={c.affinity} />
                    <Icon name={`role_${c.role}`} scale={2} />
                    Lv {p.level}
                  </span>
                  {slot >= 0 && <span className="roster-slot">{slot + 1}</span>}
                </button>
              );
            })}
          </div>
        </section>
        <section>
          <h3>Champion</h3>
          {sel && (
            <div className="tools-box f-inset">
              <div className="tools-line">
                <b>{CHAMPIONS.find((c) => c.id === selected)?.name}</b>
                <Stars count={sel.stars} scale={2} />
              </div>
              <div className="tools-line">
                <span>
                  Level {sel.level} / {levelCap(sel.stars)}
                </span>
                <span className="tools-btns">
                  <Button small onClick={() => setHero(selected, { level: sel.level - 10 })}>-10</Button>
                  <Button small onClick={() => setHero(selected, { level: sel.level - 1 })}>-1</Button>
                  <Button small onClick={() => setHero(selected, { level: sel.level + 1 })}>+1</Button>
                  <Button small onClick={() => setHero(selected, { level: sel.level + 10 })}>+10</Button>
                </span>
              </div>
              <div className="tools-line">
                <span>Stars {sel.stars}</span>
                <span className="tools-btns">
                  <Button small onClick={() => setHero(selected, { stars: sel.stars - 1 })}>-1</Button>
                  <Button small onClick={() => setHero(selected, { stars: sel.stars + 1 })}>+1</Button>
                </span>
              </div>
              <div className="tools-line">
                <span>
                  Blue stars {sel.awaken} / {awakenCap(sel)}
                </span>
                <span className="tools-btns">
                  <Button small onClick={() => setHero(selected, { awaken: sel.awaken - 1 })}>-1</Button>
                  <Button small onClick={() => setHero(selected, { awaken: sel.awaken + 1 })}>+1</Button>
                </span>
              </div>
            </div>
          )}
          <h3>Whole squad to level</h3>
          <div className="tools-btns">
            {[1, 10, 25, 40, 65, 80, 100].map((lv) => (
              <Button small key={lv} onClick={() => setAll(lv)}>
                {lv}
              </Button>
            ))}
          </div>
          <h3>
            Progress <small>{stageTitle(run.stage)}</small>
          </h3>
          <div className="tools-box f-inset">
            <div className="tools-line">
              <span>Stage {run.stage}</span>
              <span className="tools-btns">
                <Button small onClick={() => jump(run.stage - 10, 1)}>-10</Button>
                <Button small onClick={() => jump(run.stage - 1, 1)}>-1</Button>
                <Button small onClick={() => jump(run.stage + 1, 1)}>+1</Button>
                <Button small onClick={() => jump(run.stage + 10, 1)}>+10</Button>
              </span>
            </div>
            <div className="tools-line">
              <span>Wave {run.wave}</span>
              <span className="tools-btns">
                <Button small onClick={() => jump(run.stage, run.wave - 10)}>-10</Button>
                <Button small onClick={() => jump(run.stage, run.wave - 1)}>-1</Button>
                <Button small onClick={() => jump(run.stage, run.wave + 1)}>+1</Button>
                <Button small onClick={() => jump(run.stage, run.wave + 10)}>+10</Button>
              </span>
            </div>
            <div className="tools-line">
              <span>Jump to</span>
              <span className="tools-btns">
                <Button small onClick={() => jump(run.stage, BALANCE.wave.eliteEvery)}>Elite</Button>
                <Button small onClick={() => jump(run.stage, BALANCE.wave.midbossAt)}>Warlord</Button>
                <Button small onClick={() => jump(run.stage, BALANCE.wave.bossAt)}>Boss</Button>
              </span>
            </div>
          </div>
          <h3>
            Commander and calendar <small>{flags.clockShift > 0 ? `calendar ${fmtUntil(flags.clockShift)} ahead` : 'calendar on real time'}</small>
          </h3>
          <div className="tools-box f-inset">
            <div className="tools-line">
              <span>Commander level {commander}</span>
              <span className="tools-btns">
                <Button small onClick={() => g().devSetCommander(commander - 1)}>-1</Button>
                <Button small onClick={() => g().devSetCommander(commander + 1)}>+1</Button>
                <Button small onClick={() => g().devSetCommander(commander + 5)}>+5</Button>
              </span>
            </div>
            <div className="tools-line">
              <span>Calendar</span>
              <span className="tools-btns">
                <Button small onClick={() => shiftClock(HOUR)}>+1 hour</Button>
                <Button small onClick={() => shiftClock(DAY)}>+1 day</Button>
                <Button small onClick={() => shiftClock(7 * DAY)}>+1 week</Button>
              </span>
            </div>
            <div className="tools-line">
              <span>Back to the real clock</span>
              <span className="tools-btns">
                <Button small onClick={() => shiftClock(null)}>Reset</Button>
              </span>
            </div>
          </div>
          <div className="tools-btns" style={{ marginTop: 18 }}>
            <Button small onClick={() => g().addCurrency('gold', 10000)}>
              <Icon name="gold" scale={2} /> +10K
            </Button>
            <Button small onClick={() => g().addCurrency('starstones', 50)}>
              <Icon name="starstone" scale={2} /> +50
            </Button>
            <Button small onClick={() => g().addCurrency('soulfire', 100)}>
              <Icon name="soulfire" scale={2} /> +100
            </Button>
            <Button small onClick={() => g().addCurrency('gems', 500)}>
              <Icon name={CURRENCIES.gems.icon} scale={2} /> +500
            </Button>
            <Button small onClick={() => g().addCurrency('skill_point', 25)}>
              <Icon name={CURRENCIES.skill_point.icon} scale={2} /> +25
            </Button>
            {SHARD_ORDER.map((id) => (
              <Button small key={id} onClick={() => g().addCurrency(SHARDS[id].currency, 10)}>
                <Icon name={CURRENCIES[SHARDS[id].currency].icon} scale={2} /> +10
              </Button>
            ))}
            {EVENT_SHARDS.map((id) => (
              <Button small key={id} onClick={() => g().addCurrency(SHARDS[id].currency, 1)}>
                <Icon name={CURRENCIES[SHARDS[id].currency].icon} scale={2} /> +1
              </Button>
            ))}
            {(['tome_rare', 'tome_epic', 'tome_legendary'] as const).map((id) => (
              <Button small key={id} onClick={() => g().addCurrency(id, 5)}>
                <Icon name={CURRENCIES[id].icon} scale={2} /> +5
              </Button>
            ))}
          </div>
          <div className="tools-btns" style={{ marginTop: 12 }}>
            <Button small onClick={() => g().devUnlockAll()}>
              Unlock every champion
            </Button>
            <Button small onClick={() => g().devGiveArtifacts()}>
              <Icon name={ARTIFACTS.banner.icon} scale={2} /> One of each artifact
            </Button>
            <Button small className={flags.allSpeeds ? 'is-down' : ''} onClick={() => g().setFlag('allSpeeds', !flags.allSpeeds)}>
              <Icon name={flags.allSpeeds ? 'check' : 'cross'} scale={2} /> All speeds
            </Button>
            <Button small onClick={() => g().setFlag('tutorial', 'done')}>
              End tutorial
            </Button>
          </div>
        </section>
      </div>
    </Modal>
  );
}
