import type { ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { AFFINITIES } from '@/data/affinities';
import { AWAKEN_STAT, BALANCE, LEVEL_CAP, MAX_STARS, STAR_STAT } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { TOME_ORDER, type CurrencyId } from '@/data/currencies';
import { AWAKEN } from '@/data/economy';
import { SFX } from '@/data/fx';
import { heroXpToNext } from '@/data/scaling';
import type { ChampionDef, GearSlot, PassiveDef, SkillDef } from '@/data/types';
import { ascendCheck, awakenCheck, skillUpCheck, type Check } from '@/engine/account';
import type { GearItem } from '@/engine/gear';
import { championPower, championStats, heroStats, levelCap, upgradedSkill, type ChampionProgress } from '@/engine/stats';
import { fmt, pct } from '@/game/format';
import { useGame } from '@/game/store';
import { AffinityIcon, AffinityTip, Bar, Button, ChampionSprite, Icon, SkillIcon } from '../kit';
import { Tip } from '../tooltip';
import { live, openWindow } from '../uiStore';
import { HeroGear } from '../gear/HeroGear';
import { useWorn } from '../gear/parts';
import { freshProgress, shardsFor } from './Collection';
import { Price, Purse, StarRow, plateUrl, refuse, useAccount } from './parts';
import { RARITY_INFO, ROLE_INFO, STAT_INFO, STAT_ORDER, plural } from './text';

/** A short celebration to play on the detail panel. `n` makes every one unique so it replays. */
export interface Fx {
  kind: 'ascend' | 'awaken' | 'skill';
  id: string;
  /** Skill row, for 'skill'. */
  index?: number;
  n: number;
}

function Identity({ def, p, owned, fx, worn }: { def: ChampionDef; p: ChampionProgress; owned: boolean; fx: Fx | null; worn: readonly GearItem[] }) {
  const base = championStats(def, p);
  const stats = heroStats(def, p, worn);
  const max = levelCap(p.stars);
  const capped = p.level >= max;
  const burst = fx && fx.id === def.id && fx.kind !== 'skill' ? fx : null;
  const aff = AFFINITIES[def.affinity];
  return (
    <div className="hz-identity">
      <Tip
        tip={
          <>
            <b className={`rar-${def.rarity}`}>
              {def.name}, {def.title}
            </b>
            <p>{def.lore}</p>
          </>
        }
      >
        <div className={`hz-plate is-${def.rarity} ${owned ? '' : 'is-locked'}`} style={{ backgroundImage: `url(${plateUrl(def.rarity)})` }}>
          {owned && p.awaken > 0 && (
            <span className="hz-aura">
              {Array.from({ length: Math.min(6, p.awaken + 2) }, (_, i) => (
                <i key={i} />
              ))}
            </span>
          )}
          <ChampionSprite def={def} scale={6} className="hz-plate-sprite" />
          {!owned && (
            <span className="hz-plate-lock">
              <Icon name="lock" scale={4} />
            </span>
          )}
          {burst && (
            <span key={burst.n} className={`hz-burst is-${burst.kind}`}>
              {Array.from({ length: 8 }, (_, i) => (
                <i key={i} />
              ))}
            </span>
          )}
        </div>
      </Tip>
      <div className="hz-id">
        <div className="hz-id-top">
          <span className={`hz-name rar-${def.rarity}`}>{def.name}</span>
          <Tip
            tip={
              <>
                <b>Power</b>
                <p>One rating built from all of this champion's stats, skill upgrades and gear (set effects included).</p>
              </>
            }
          >
            <span className="hz-power">
              <Icon name="power" scale={2} />
              {fmt(championPower(def, p, worn))}
            </span>
          </Tip>
        </div>
        <div className="hz-title2">{def.title}</div>
        <div className="hz-tags">
          <Tip
            tip={
              <>
                <b className={`rar-${def.rarity}`}>{RARITY_INFO[def.rarity].name}</b>
                <p>{RARITY_INFO[def.rarity].kit}</p>
              </>
            }
          >
            <span className={`hz-tag rar-${def.rarity}`}>
              <span className={`hz-gem is-${def.rarity}`} />
              {RARITY_INFO[def.rarity].name}
            </span>
          </Tip>
          <Tip
            tip={
              <>
                <b>{ROLE_INFO[def.role].name}</b>
                <p>{ROLE_INFO[def.role].desc}</p>
              </>
            }
          >
            <span className="hz-tag">
              <Icon name={`role_${def.role}`} scale={2} />
              {ROLE_INFO[def.role].name}
            </span>
          </Tip>
          <Tip tip={<AffinityTip affinity={def.affinity} />}>
            <span className="hz-tag" style={{ color: aff.color }}>
              <AffinityIcon affinity={def.affinity} />
              {aff.name}
            </span>
          </Tip>
        </div>
        <div className="hz-level-row">
          <Tip
            tip={
              <>
                <b>Stars</b>
                <p>Gold stars come from ascending: each one raises the level cap and all base stats. Blue stars come from awakening.</p>
              </>
            }
          >
            <StarRow stars={p.stars} awaken={p.awaken} scale={3} dim={!owned} pop={burst ? (burst.kind === 'ascend' ? p.stars - 1 : p.awaken - 1) : -1} />
          </Tip>
          <span className="hz-level">
            {owned ? (
              <>
                Lv <b>{p.level}</b> / {max}
              </>
            ) : (
              <span className="dim">Lv 1 / {max}</span>
            )}
          </span>
        </div>
        <Tip
          block
          tip={
            <>
              <b>Experience</b>
              <p>Earned in battle by the champions in the squad. Training pays a little too.</p>
              <p className="dim">The level cap depends on stars: {LEVEL_CAP.slice(1).join(' / ')}.</p>
            </>
          }
        >
          <Bar value={!owned ? 0 : capped ? 1 : p.xp / heroXpToNext(p.level)} color={capped ? 'linear-gradient(#ffd766, #c8892a)' : 'linear-gradient(#6fd0ff, #2f86d8)'} height={21} className="hz-xp">
            {!owned ? 'Not yet summoned' : capped ? (p.stars >= MAX_STARS ? 'Highest level reached' : 'Level cap — ascend to go further') : `${fmt(p.xp)} / ${fmt(heroXpToNext(p.level))} XP`}
          </Bar>
        </Tip>
        <div className="hz-stats">
          {STAT_ORDER.map((k) => {
            const info = STAT_INFO[k];
            const extra = stats[k] - base[k];
            return (
              <Tip
                key={k}
                tip={
                  <>
                    <b>{info.name}</b>
                    <p>{info.desc}</p>
                    {extra !== 0 && (
                      <p className="dim">
                        {fmt(base[k])} from the champion, {extra > 0 ? '+' : ''}
                        {fmt(extra)} from gear.
                      </p>
                    )}
                  </>
                }
              >
                <span className={`hz-stat ${extra > 0 ? 'is-geared' : ''}`}>
                  <Icon name={info.icon} scale={2} />
                  {info.sign ?? ''}
                  {k === 'hp' || k === 'atk' || k === 'def' ? fmt(stats[k]) : stats[k]}
                  {info.unit ?? ''}
                </span>
              </Tip>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Pips({ skill, done, fresh }: { skill: SkillDef; done: number; fresh: number }) {
  const steps = skill.upgrades ?? [];
  if (steps.length === 0) return null;
  return (
    <Tip
      tip={
        <>
          <b>Upgrades {done} / {steps.length}</b>
          {steps.map((s, i) => (
            <p key={i} className={i < done ? 'accent-text' : 'dim'}>
              {i < done ? '+ ' : '· '}
              {s.label}
            </p>
          ))}
        </>
      }
    >
      <span className="hz-pips">
        {steps.map((_, i) => (
          <i key={fresh > 0 && i === done - 1 ? `new-${fresh}` : i} className={`${i < done ? 'is-on' : ''} ${fresh > 0 && i === done - 1 ? 'is-new' : ''}`} />
        ))}
      </span>
    </Tip>
  );
}

function SkillRow({ def, skill, index, label, p, check, fx, onUpgrade }: { def: ChampionDef; skill: SkillDef; index: number; label: string; p: ChampionProgress; check: Check | null; fx: Fx | null; onUpgrade: (index: number, el: HTMLElement) => void }) {
  const done = p.skillLv[index] ?? 0;
  const now = upgradedSkill(skill, done);
  const steps = skill.upgrades ?? [];
  const next = steps[done];
  const fresh = fx && fx.kind === 'skill' && fx.id === def.id && fx.index === index ? fx.n : 0;
  return (
    <div className="hz-skill">
      {fresh > 0 && <span key={fresh} className="hz-skill-flash" />}
      <SkillIcon element={def.element} glyph={skill.icon} scale={2} />
      <div className="hz-skill-text">
        <div className="hz-skill-head">
          <b>{skill.name}</b>
          <span className="dim">{now.cooldown > 0 ? `${label} · cooldown ${plural(now.cooldown, 'turn')}` : label}</span>
        </div>
        <p>{skill.desc}</p>
      </div>
      <div className="hz-skill-side">
        {steps.length > 0 && (
          <div className="hz-skill-ups">
            <span className="dim">Upgrades</span>
            <Pips skill={skill} done={done} fresh={fresh} />
          </div>
        )}
        {check &&
          (next ? (
            <Tip
              tip={
                <>
                  <b>Next: {next.label}</b>
                  <p>{check.ok ? 'Costs one tome of this champion’s tier and a gold fee.' : check.reason}</p>
                </>
              }
            >
              <Button small silent kind="blue" className={`hz-up ${check.ok ? '' : 'is-off'}`} onClick={(e) => onUpgrade(index, e.currentTarget)}>
                <Price cost={check.cost} />
              </Button>
            </Tip>
          ) : (
            <span className="hz-maxed">Mastered</span>
          ))}
      </div>
    </div>
  );
}

function PassiveRow({ def, passive }: { def: ChampionDef; passive: PassiveDef }) {
  return (
    <div className="hz-skill">
      <SkillIcon element={def.element} glyph={passive.icon} passive scale={2} />
      <div className="hz-skill-text">
        <div className="hz-skill-head">
          <b>{passive.name}</b>
          <span className="dim">Passive · always active</span>
        </div>
        <p>{passive.desc}</p>
      </div>
    </div>
  );
}

function ActionCard({ icon, title, purse, children }: { icon: string; title: string; purse?: CurrencyId; children: ReactNode }) {
  return (
    <div className="hz-action f-inset">
      <div className="hz-action-head">
        <Icon name={icon} scale={2} />
        <span>{title}</span>
        {purse && <Purse id={purse} />}
      </div>
      {children}
    </div>
  );
}

export type DetailTab = 'skills' | 'gear';

export function Detail({
  id,
  fx,
  onFx,
  tab,
  onTab,
  picking,
  onPick,
}: {
  id: string;
  fx: Fx | null;
  onFx: (kind: Fx['kind'], index?: number) => void;
  tab: DetailTab;
  onTab: (tab: DetailTab) => void;
  picking: GearSlot | null;
  onPick: (slot: GearSlot | null) => void;
}) {
  const def: ChampionDef | undefined = CHAMPION_BY_ID[id];
  const ownedP = useGame((s) => s.heroes[id]);
  const team = useGame((s) => s.team);
  const acc = useAccount();
  const worn = useWorn(id);
  if (!def) return <div className="hz-detail f-inset hz-none">Pick a champion on the left.</div>;

  const owned = !!ownedP;
  const p = ownedP ?? freshProgress(def);
  const slot = team.indexOf(id);
  const g = useGame.getState;

  const asc = owned ? ascendCheck(acc, id) : null;
  const awk = owned ? awakenCheck(acc, id) : null;
  const squadFull = slot < 0 && team.length >= BALANCE.team.max;
  const lastOne = slot >= 0 && team.length <= BALANCE.team.min;
  const squadReason = squadFull ? `The squad is full (${BALANCE.team.max}). Remove someone first.` : lastOne ? 'The squad needs at least one champion.' : null;

  const doAscend = (el: HTMLElement) => {
    if (!g().ascend(id)) return refuse(el);
    audio.ui('levelUp');
    audio.sfx(SFX.levelUp, { volume: 0.8 });
    onFx('ascend');
  };
  const doAwaken = (el: HTMLElement) => {
    if (!g().awaken(id)) return refuse(el);
    audio.ui('victory', 0.7);
    onFx('awaken');
  };
  const doUpgrade = (index: number, el: HTMLElement) => {
    if (!g().upgradeSkill(id, index)) return refuse(el);
    audio.ui('coin');
    audio.ui('levelUp', 0.5);
    onFx('skill', index);
  };
  const doSquad = (el: HTMLElement) => {
    if (!g().toggleTeam(id)) return refuse(el);
    audio.ui(slot >= 0 ? 'close' : 'open');
    live.director?.restart();
  };

  const to = p.stars + 1;
  const starGain = p.stars < MAX_STARS ? STAR_STAT[to] / STAR_STAT[p.stars] - 1 : 0;

  return (
    <div className="hz-detail">
      <Identity def={def} p={p} owned={owned} fx={fx} worn={worn} />
      <p className="hz-lore">“{def.lore}”</p>

      {tab === 'gear' ? (
        <HeroGear heroId={id} owned={owned} picking={picking} onPick={onPick} tabs={<Tabs tab={tab} onTab={onTab} />} />
      ) : (
        <>
          <div className="hz-skills f-inset">
            <div className="hz-skills-head">
              <Tabs tab={tab} onTab={onTab} />
              <span className="hz-tomes">
                {TOME_ORDER.map((t) => (
                  <Purse key={t} id={t} />
                ))}
              </span>
            </div>
            <div className="hz-skills-list">
              <SkillRow def={def} skill={def.basic} index={0} label="Basic attack" p={p} check={owned ? skillUpCheck(acc, id, 0) : null} fx={fx} onUpgrade={doUpgrade} />
              {def.skill && <SkillRow def={def} skill={def.skill} index={1} label="Skill" p={p} check={owned ? skillUpCheck(acc, id, 1) : null} fx={fx} onUpgrade={doUpgrade} />}
              {def.passive && <PassiveRow def={def} passive={def.passive} />}
            </div>
          </div>

          {owned && asc && awk ? (
            <div className="hz-actions">
              <ActionCard icon="star" title="Ascend" purse="starstones">
                {p.stars >= MAX_STARS ? (
                  <p className="hz-action-info">Fully ascended. This champion can reach level {LEVEL_CAP[MAX_STARS]}.</p>
                ) : (
                  <>
                    <p className="hz-action-info">
                      Level cap <b>{LEVEL_CAP[to]}</b> (now {LEVEL_CAP[p.stars]})
                      <br />
                      HP, ATK, DEF <b>+{pct(starGain)}</b>
                    </p>
                    <div className="hz-action-foot">
                      <Price cost={asc.cost} />
                      <Tip
                        tip={
                          <>
                            <b>
                              Ascend to {to} stars
                            </b>
                            <p>Raises the level cap and multiplies HP, ATK and DEF. Starstones drop only from the bosses of wave {BALANCE.wave.midbossAt} and {BALANCE.wave.bossAt}.</p>
                            {!asc.ok && <p className="hz-reason">{asc.reason}</p>}
                          </>
                        }
                      >
                        <Button small silent className={asc.ok ? 'hz-go' : 'is-off'} data-tut="hero-ascend" onClick={(e) => doAscend(e.currentTarget)}>
                          Ascend
                        </Button>
                      </Tip>
                    </div>
                  </>
                )}
              </ActionCard>

              <ActionCard icon="star_blue" title="Awaken" purse="soulfire">
                {p.awaken >= AWAKEN.max ? (
                  <p className="hz-action-info">Fully awakened: +{pct(AWAKEN_STAT * AWAKEN.max)} HP, ATK and DEF.</p>
                ) : (
                  <>
                    <p className="hz-action-info">
                      Blue star <b>{p.awaken + 1}</b> of {AWAKEN.max}
                      <br />
                      HP, ATK, DEF <b>+{pct(AWAKEN_STAT)}</b>
                    </p>
                    <div className="hz-action-foot">
                      <Price cost={awk.cost} />
                      <Tip
                        tip={
                          <>
                            <b>Awaken</b>
                            <p>
                              Each blue star adds {pct(AWAKEN_STAT)} HP, ATK and DEF. It costs Soulfire: summoning a champion you already own turns the duplicate into Soulfire, and stage bosses carry some too.
                            </p>
                            {!awk.ok && <p className="hz-reason">{awk.reason}</p>}
                          </>
                        }
                      >
                        <Button small silent kind="blue" className={awk.ok ? 'hz-go' : 'is-off'} onClick={(e) => doAwaken(e.currentTarget)}>
                          Awaken
                        </Button>
                      </Tip>
                    </div>
                  </>
                )}
              </ActionCard>

              <ActionCard icon="menu_heroes" title="Squad">
                <p className="hz-action-info">
                  {slot >= 0 ? (
                    <>
                      Fighting in slot <b>{slot + 1}</b>
                      <br />
                      {slot === 0 ? 'Front line' : 'Behind the front line'}
                    </>
                  ) : (
                    <>
                      On the bench
                      <br />
                      Only the squad earns XP
                    </>
                  )}
                </p>
                <div className="hz-action-foot is-end">
                  <Tip
                    tip={
                      <>
                        <b>{slot >= 0 ? 'Remove from squad' : 'Add to squad'}</b>
                        <p>{squadReason ?? 'Changing the squad restarts the current wave.'}</p>
                      </>
                    }
                  >
                    <Button small silent kind={slot >= 0 ? 'red' : 'blue'} className={squadReason ? 'is-off' : ''} data-tut="hero-squad-btn" onClick={(e) => doSquad(e.currentTarget)}>
                      {slot >= 0 ? 'Remove' : 'Add to squad'}
                    </Button>
                  </Tip>
                </div>
              </ActionCard>
            </div>
          ) : (
            <div className="hz-actions">
              <div className="hz-action hz-unowned f-inset">
                <div className="hz-action-head">
                  <Icon name="lock" scale={2} />
                  <span>Not yet summoned</span>
                </div>
                <p className="hz-action-info">
                  {def.name} has not answered your call. Stats above are for a fresh copy at level 1. Answers to: <b>{shardsFor(def.rarity)}</b>.
                </p>
                <div className="hz-action-foot is-end">
                  <Button
                    small
                    kind="blue"
                    onClick={() => {
                      audio.ui('open');
                      openWindow('summon');
                    }}
                  >
                    To the Summon Gate <Icon name="arrow_right" scale={2} />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Skills (with ascension and awakening) or Gear. */
function Tabs({ tab, onTab }: { tab: DetailTab; onTab: (tab: DetailTab) => void }) {
  const items: { id: DetailTab; name: string; tip: string }[] = [
    { id: 'skills', name: 'Skills', tip: 'Skills, ascension, awakening and the squad.' },
    { id: 'gear', name: 'Gear', tip: 'Six gear slots, set bonuses and what the gear adds.' },
  ];
  return (
    <span className="hz-tabs">
      {items.map((t) => (
        <Tip key={t.id} tip={t.tip}>
          <button
            type="button"
            className={`hz-tab ${tab === t.id ? 'is-on' : ''}`}
            data-tut={`hero-tab-${t.id}`}
            onMouseEnter={() => audio.ui('hover')}
            onClick={() => {
              if (tab === t.id) return;
              audio.ui('tick');
              onTab(t.id);
            }}
          >
            {t.name}
          </button>
        </Tip>
      ))}
    </span>
  );
}
