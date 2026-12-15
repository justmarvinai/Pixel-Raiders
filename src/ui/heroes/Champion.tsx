import { useState, type ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { AFFINITIES } from '@/data/affinities';
import { ARTIFACTS } from '@/data/artifacts';
import { AWAKEN_STAT, BALANCE, LEVEL_CAP, MAX_STARS, STAR_STAT } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { TOME_ORDER, type CurrencyId } from '@/data/currencies';
import { AWAKEN } from '@/data/economy';
import { featureOpen } from '@/data/features';
import { SFX } from '@/data/fx';
import type { ChampionDef, PassiveDef, SkillDef } from '@/data/types';
import { ascendCheck, awakenCap, awakenCheck, skillUpCheck, type Check } from '@/engine/account';
import { placesFilled, placesOf } from '@/engine/artifacts';
import type { GearItem } from '@/engine/gear';
import { championPower, championStats, heroStats, heroXpNeed, levelCap, upgradedSkill, type ChampionProgress } from '@/engine/stats';
import { fmt, pct } from '@/game/format';
import { useGame } from '@/game/store';
import { say, t, tn } from '@/game/text';
import { AffinityIcon, AffinityTip, Bar, Button, ChampionSprite, Icon, SkillIcon } from '../kit';
import { T } from '../text';
import { Tip } from '../tooltip';
import { live, openWindow } from '../uiStore';
import { ArtifactPicker } from '../artifacts/ArtifactPicker';
import { useArtifact } from '../artifacts/parts';
import { GearPicker, HeroGear, type Pickable } from '../gear/HeroGear';
import { useWorn } from '../gear/parts';
import { BackLink } from '../menu/Menu';
import { Price, Purse, StarRow, freshProgress, plateUrl, refuse, shardsFor, useAccount, useTreeTotals } from './parts';
import { RARITY_INFO, ROLE_INFO, STAT_INFO, STAT_ORDER } from './text';

/** A short celebration to play on the champion page. `n` makes every one unique so it replays. */
export interface Fx {
  kind: 'ascend' | 'awaken' | 'skill';
  id: string;
  /** Skill row, for 'skill'. */
  index?: number;
  n: number;
}

export type ChampionTab = 'overview' | 'skills' | 'gear';

const TABS: { id: ChampionTab; name: string }[] = [
  { id: 'overview', get name() { return t('Overview'); } },
  { id: 'skills', get name() { return t('Skills'); } },
  { id: 'gear', get name() { return t('Gear'); } },
];

// ------------------------------------------------------------------- the left column

function Plate({ def, p, owned, burst }: { def: ChampionDef; p: ChampionProgress; owned: boolean; burst: Fx | null }) {
  return (
    <div className={`hc-plate is-${def.rarity} ${owned ? '' : 'is-locked'}`} style={{ backgroundImage: `url(${plateUrl(def.rarity)})` }}>
      {owned && p.awaken > 0 && (
        <span className="hc-aura">
          {Array.from({ length: Math.min(6, p.awaken + 2) }, (_, i) => (
            <i key={i} />
          ))}
        </span>
      )}
      <ChampionSprite def={def} scale={10} className="hc-plate-sprite" />
      {!owned && (
        <span className="hc-plate-lock">
          <Icon name="lock" scale={6} />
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
  );
}

/** Add or remove from the squad: the one action every champion has. */
function SquadAction({ id, slot }: { id: string; slot: number }) {
  const size = useGame((s) => s.team.length);
  const free = useGame((s) => BALANCE.team.max - placesFilled(s, s.team));
  const artifact = useArtifact(id);
  const need = placesOf(artifact);
  const full = slot < 0 && need > free;
  const last = slot >= 0 && size <= BALANCE.team.min;
  const reason = full
    ? need > 1
      ? tn(free, 'Not enough room: with the {artifact} it fills {need} places, and {n} is free. Remove someone first.', 'Not enough room: with the {artifact} it fills {need} places, and {n} are free. Remove someone first.', { artifact: t(ARTIFACTS[artifact!].name), need })
      : t('The squad is full ({max} places). Remove someone first.', { max: BALANCE.team.max })
    : last
      ? t('The squad needs at least one champion.')
      : null;
  const toggle = (el: HTMLElement) => {
    if (!useGame.getState().toggleTeam(id)) return refuse(el);
    audio.ui(slot >= 0 ? 'close' : 'open');
    live.director?.restart();
  };
  return (
    <div className="hc-act">
      <p>
        {slot >= 0 ? (
          slot === 0 ? (
            <T text="In the squad, slot {slot} (front line)" values={{ slot: <b>{slot + 1}</b> }} />
          ) : (
            <T text="In the squad, slot {slot}" values={{ slot: <b>{slot + 1}</b> }} />
          )
        ) : (
          t('On the bench. Only the squad earns XP.')
        )}
      </p>
      <Tip
        tip={
          <>
            <b>{slot >= 0 ? t('Remove from squad') : t('Add to squad')}</b>
            <p>{reason ?? t('Changing the squad restarts the current wave.')}</p>
          </>
        }
      >
        <Button silent kind={slot >= 0 ? 'red' : 'ember'} className={reason ? 'is-off' : slot < 0 ? 'hz-go' : ''} data-tut="hero-squad-btn" onClick={(e) => toggle(e.currentTarget)}>
          {slot >= 0 ? t('Remove from squad') : t('Add to squad')}
        </Button>
      </Tip>
    </div>
  );
}

function Side({ def, p, owned, fx, worn, slot }: { def: ChampionDef; p: ChampionProgress; owned: boolean; fx: Fx | null; worn: readonly GearItem[]; slot: number }) {
  const max = levelCap(p.stars);
  const capped = p.level >= max;
  const tree = useTreeTotals();
  const artifact = useArtifact(def.id);
  const burst = fx && fx.id === def.id && fx.kind !== 'skill' ? fx : null;
  const aff = AFFINITIES[def.affinity];
  return (
    <aside className="hc-side mn-pane">
      <Plate def={def} p={p} owned={owned} burst={burst} />
      <div className={`hc-name rar-${def.rarity}`}>{t(def.name)}</div>
      <div className="hc-title">{t(def.title)}</div>
      <div className="hc-tags">
        <Tip
          tip={
            <>
              <b className={`rar-${def.rarity}`}>{RARITY_INFO[def.rarity].name}</b>
              <p>{RARITY_INFO[def.rarity].kit}</p>
            </>
          }
        >
          <span className={`hc-tag rar-${def.rarity}`}>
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
          <span className="hc-tag">
            <Icon name={`role_${def.role}`} scale={2} />
            {ROLE_INFO[def.role].name}
          </span>
        </Tip>
        <Tip tip={<AffinityTip affinity={def.affinity} />}>
          <span className="hc-tag" style={{ color: aff.color }}>
            <AffinityIcon affinity={def.affinity} />
            {t(aff.name)}
          </span>
        </Tip>
      </div>
      <Tip
        tip={
          <>
            <b>{t('Stars')}</b>
            <p>{t('Gold stars come from ascending: each one raises the level cap and all base stats, and starts the champion again at level 1, stronger than at the old cap.')}</p>
            <p>{t('Blue stars come from awakening: one for every gold star.')}</p>
          </>
        }
      >
        <StarRow stars={p.stars} awaken={p.awaken} scale={3} dim={!owned} pop={burst ? (burst.kind === 'ascend' ? p.stars - 1 : p.awaken - 1) : -1} />
      </Tip>
      <div className="hc-level">
        <span>
          <T text="Level {level} / {max}" values={{ level: <b>{owned ? p.level : 1}</b>, max }} />
        </span>
        <Tip
          tip={
            <>
              <b>{t('Power')}</b>
              <p>{t('One rating built from all of this champion\'s stats, skill upgrades, gear (set effects included), its artifact and the Skill Tree.')}</p>
            </>
          }
        >
          <span className="hc-power">
            <Icon name="power" scale={2} />
            {fmt(championPower(def, p, worn, tree, artifact))}
          </span>
        </Tip>
      </div>
      <Tip
        block
        tip={
          <>
            <b>{t('Experience')}</b>
            <p>{t('Earned in battle by the champions in the squad. Training pays a little too.')}</p>
            <p className="dim">{t('The level cap depends on stars: {caps}. Ascending starts again at level 1, and the levels of a higher star cost less XP each.', { caps: LEVEL_CAP.slice(1).join(' / ') })}</p>
          </>
        }
      >
        <Bar value={!owned ? 0 : capped ? 1 : p.xp / heroXpNeed(def, p)} color={capped ? 'linear-gradient(#ffd766, #c8892a)' : 'linear-gradient(#6fd0ff, #2f86d8)'} height={24} className={`hc-xp ${!owned ? 'is-none' : capped ? 'is-full' : ''}`}>
          {!owned ? t('Not summoned yet') : capped ? (p.stars >= MAX_STARS ? t('Highest level reached') : t('Level cap: ascend to go further')) : t('{xp} / {need} XP', { xp: fmt(p.xp), need: fmt(heroXpNeed(def, p)) })}
        </Bar>
      </Tip>
      {owned ? (
        <SquadAction id={def.id} slot={slot} />
      ) : (
        <div className="hc-act">
          <p>{t('Answers to {shards}.', { shards: shardsFor(def.rarity) })}</p>
          <Button
            kind="iron"
            onClick={() => {
              audio.ui('open');
              openWindow('summon');
            }}
          >
            {t('To the Summoning Gate')} <Icon name="arrow_right" scale={2} />
          </Button>
        </div>
      )}
    </aside>
  );
}

// --------------------------------------------------------------------- Overview tab

function GrowCard({ icon, title, purse, children }: { icon: string; title: string; purse: CurrencyId; children: ReactNode }) {
  return (
    <div className="hc-grow-card mn-pane">
      <div className="hc-grow-head">
        <Icon name={icon} scale={2} />
        <span>{title}</span>
        <Purse id={purse} />
      </div>
      {children}
    </div>
  );
}

function Growth({ def, p, onFx }: { def: ChampionDef; p: ChampionProgress; onFx: (kind: Fx['kind'], index?: number) => void }) {
  const acc = useAccount();
  const asc = ascendCheck(acc, def.id);
  const awk = awakenCheck(acc, def.id);
  const to = p.stars + 1;
  const starGain = p.stars < MAX_STARS ? STAR_STAT[to] / STAR_STAT[p.stars] - 1 : 0;
  const g = useGame.getState;

  const ascend = (el: HTMLElement) => {
    if (!g().ascend(def.id)) return refuse(el);
    audio.ui('levelUp');
    audio.sfx(SFX.levelUp, { volume: 0.8 });
    onFx('ascend');
  };
  const awaken = (el: HTMLElement) => {
    if (!g().awaken(def.id)) return refuse(el);
    audio.ui('victory', 0.7);
    onFx('awaken');
  };

  return (
    <div className="hc-grow">
      <GrowCard icon="star" title={t('Ascend')} purse="starstones">
        {p.stars >= MAX_STARS ? (
          <p className="hc-grow-text">{t('Fully ascended. This champion can reach level {level}.', { level: LEVEL_CAP[MAX_STARS] })}</p>
        ) : (
          <>
            <p className="hc-grow-text">
              <T text="{stars} stars: HP, ATK and DEF {gain} at once, then back to level 1 with a cap of {cap}." values={{ stars: to, gain: <b>+{pct(starGain)}</b>, cap: <b>{LEVEL_CAP[to]}</b> }} />
            </p>
            <div className="hc-grow-foot">
              <Price cost={asc.cost} />
              <Tip
                tip={
                  <>
                    <b>{t('Ascend to {stars} stars', { stars: to })}</b>
                    <p>
                      {t('The champion starts again at level 1 of {stars} stars, already stronger than at level {now} now, and can climb to level {cap}. It can also hold {blue} blue stars.', { stars: to, now: LEVEL_CAP[p.stars], cap: LEVEL_CAP[to], blue: Math.min(AWAKEN.max, to) })}
                    </p>
                    <p>{t('Starstones drop from the bosses of waves {mid} and {boss}, and from raid chests.', { mid: BALANCE.wave.midbossAt, boss: BALANCE.wave.bossAt })}</p>
                    {!asc.ok && <p className="hz-reason">{say(asc.reason)}</p>}
                  </>
                }
              >
                <Button silent className={asc.ok ? 'hz-go' : 'is-off'} data-tut="hero-ascend" onClick={(e) => ascend(e.currentTarget)}>
                  {t('Ascend')}
                </Button>
              </Tip>
            </div>
          </>
        )}
      </GrowCard>
      <GrowCard icon="star_blue" title={t('Awaken')} purse="soulfire">
        {p.awaken >= AWAKEN.max ? (
          <p className="hc-grow-text">{t('Fully awakened: HP, ATK and DEF +{gain}.', { gain: pct(AWAKEN_STAT * AWAKEN.max) })}</p>
        ) : (
          <>
            <p className="hc-grow-text">
              <T text="Blue star {n} of {max}: HP, ATK and DEF {gain}." values={{ n: p.awaken + 1, max: AWAKEN.max, gain: <b>+{pct(AWAKEN_STAT)}</b> }} />
              {p.awaken >= awakenCap(p) && <span className="hc-grow-note"> {t('Needs {n} gold stars: ascend first.', { n: p.awaken + 1 })}</span>}
            </p>
            <div className="hc-grow-foot">
              <Price cost={awk.cost} />
              <Tip
                tip={
                  <>
                    <b>{t('Awaken')}</b>
                    <p>{t('A champion holds one blue star for every gold star: {cap} at {stars} stars.', { cap: awakenCap(p), stars: p.stars })}</p>
                    <p>{t('Soulfire comes from summoning a champion you already own (the copy turns into Soulfire) and from stage bosses.')}</p>
                    {!awk.ok && <p className="hz-reason">{say(awk.reason)}</p>}
                  </>
                }
              >
                <Button silent className={awk.ok ? 'hz-go' : 'is-off'} onClick={(e) => awaken(e.currentTarget)}>
                  {t('Awaken')}
                </Button>
              </Tip>
            </div>
          </>
        )}
      </GrowCard>
    </div>
  );
}

function Overview({ def, p, owned, worn, onFx }: { def: ChampionDef; p: ChampionProgress; owned: boolean; worn: readonly GearItem[]; onFx: (kind: Fx['kind'], index?: number) => void }) {
  const tree = useTreeTotals();
  const artifact = useArtifact(def.id);
  const base = championStats(def, p);
  const geared = heroStats(def, p, worn);
  const armed = heroStats(def, p, worn, undefined, artifact);
  const stats = heroStats(def, p, worn, tree, artifact);
  return (
    <div className="hc-tab">
      <h3>{t('Stats')}{!owned && <small>{t('for a fresh copy at level 1')}</small>}</h3>
      <div className="hc-stats">
        {STAT_ORDER.map((k) => {
          const info = STAT_INFO[k];
          const extra = stats[k] - base[k];
          const fromGear = geared[k] - base[k];
          const fromArtifact = armed[k] - geared[k];
          const fromTree = stats[k] - armed[k];
          return (
            <Tip
              key={k}
              block
              tip={
                <>
                  <b>{info.name}</b>
                  <p>{info.desc}</p>
                  {extra !== 0 && (
                    <p className="dim">
                      {t('{n} from the champion', { n: fmt(base[k]) })}
                      {fromGear !== 0 && `, ${t('{n} from gear', { n: `${fromGear > 0 ? '+' : ''}${fmt(fromGear)}` })}`}
                      {fromArtifact !== 0 && `, ${t('{n} from the artifact', { n: `${fromArtifact > 0 ? '+' : ''}${fmt(fromArtifact)}` })}`}
                      {fromTree !== 0 && `, ${t('{n} from the Skill Tree', { n: `${fromTree > 0 ? '+' : ''}${fmt(fromTree)}` })}`}.
                    </p>
                  )}
                </>
              }
            >
              <div className={`hc-stat ${extra > 0 ? 'is-geared' : extra < 0 ? 'is-lowered' : ''}`}>
                <Icon name={info.icon} scale={2} />
                <span>{info.name}</span>
                <b>
                  {info.sign ?? ''}
                  {k === 'hp' || k === 'atk' || k === 'def' ? fmt(stats[k]) : stats[k]}
                  {info.unit ?? ''}
                </b>
              </div>
            </Tip>
          );
        })}
      </div>
      {owned && (
        <>
          <h3>{t('Grow')}</h3>
          <Growth def={def} p={p} onFx={onFx} />
        </>
      )}
      <p className="hc-lore">“{t(def.lore)}”</p>
    </div>
  );
}

// ----------------------------------------------------------------------- Skills tab

function Pips({ skill, done, fresh }: { skill: SkillDef; done: number; fresh: number }) {
  const steps = skill.upgrades ?? [];
  return (
    <Tip
      tip={
        <>
          <b>{t('Upgrades {done} / {total}', { done, total: steps.length })}</b>
          {steps.map((s, i) => (
            <p key={i} className={i < done ? 'accent-text' : 'dim'}>
              {i < done ? '+ ' : '· '}
              {t(s.label)}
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
    <div className="hc-skill mn-pane">
      {fresh > 0 && <span key={fresh} className="hz-skill-flash" />}
      <SkillIcon element={def.element} glyph={skill.icon} scale={3} />
      <div className="hc-skill-text">
        <div className="hc-skill-head">
          <span className="hc-skill-name">{t(skill.name)}</span>
          <span className="dim">{now.cooldown > 0 ? tn(now.cooldown, '{label} · cooldown {n} turn', '{label} · cooldown {n} turns', { label }) : label}</span>
        </div>
        <p>{t(skill.desc)}</p>
      </div>
      {steps.length > 0 && (
        <div className="hc-skill-side">
          <div className="hc-skill-ups">
            <span className="dim">{t('Upgrades')}</span>
            <Pips skill={skill} done={done} fresh={fresh} />
          </div>
          {next ? <p className="hc-skill-next">{t('Next: {step}', { step: t(next.label) })}</p> : <p className="hc-skill-next accent-text">{t('Mastered')}</p>}
          {check && next && (
            <div className="hc-skill-buy">
              <Price cost={check.cost} />
              <Tip
                tip={
                  <>
                    <b>{t('Upgrade {skill}', { skill: t(skill.name) })}</b>
                    <p>{check.ok ? t('Costs one tome of this champion’s rarity and a gold fee.') : say(check.reason)}</p>
                  </>
                }
              >
                <Button small silent kind="iron" className={check.ok ? '' : 'is-off'} onClick={(e) => onUpgrade(index, e.currentTarget)}>
                  {t('Upgrade')}
                </Button>
              </Tip>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PassiveRow({ def, passive }: { def: ChampionDef; passive: PassiveDef }) {
  return (
    <div className="hc-skill mn-pane">
      <SkillIcon element={def.element} glyph={passive.icon} passive scale={3} />
      <div className="hc-skill-text">
        <div className="hc-skill-head">
          <span className="hc-skill-name">{t(passive.name)}</span>
          <span className="dim">{t('Passive · always active')}</span>
        </div>
        <p>{t(passive.desc)}</p>
      </div>
    </div>
  );
}

function Skills({ def, p, owned, fx, onFx }: { def: ChampionDef; p: ChampionProgress; owned: boolean; fx: Fx | null; onFx: (kind: Fx['kind'], index?: number) => void }) {
  const acc = useAccount();
  const upgrade = (index: number, el: HTMLElement) => {
    if (!useGame.getState().upgradeSkill(def.id, index)) return refuse(el);
    audio.ui('coin');
    audio.ui('levelUp', 0.5);
    onFx('skill', index);
  };
  return (
    <div className="hc-tab">
      <div className="hc-skills-head">
        <p className="dim">{owned ? t('A skill upgrade costs one tome of the champion’s rarity and some gold.') : t('What this champion does in battle.')}</p>
        {owned && (
          <span className="hc-purses">
            {TOME_ORDER.map((t) => (
              <Purse key={t} id={t} />
            ))}
            <Purse id="gold" />
          </span>
        )}
      </div>
      <div className="hc-skills">
        <SkillRow def={def} skill={def.basic} index={0} label={t('Basic attack')} p={p} check={owned ? skillUpCheck(acc, def.id, 0) : null} fx={fx} onUpgrade={upgrade} />
        {def.skill && <SkillRow def={def} skill={def.skill} index={1} label={t('Skill')} p={p} check={owned ? skillUpCheck(acc, def.id, 1) : null} fx={fx} onUpgrade={upgrade} />}
        {def.passive && <PassiveRow def={def} passive={def.passive} />}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------- the page

/**
 * One champion: who they are and their place in the squad on the left; what they
 * can do and how to make them stronger on the right, one tab at a time.
 */
export function ChampionPage({
  id,
  tab,
  onTab,
  picking,
  onPick,
  onBack,
  browse,
}: {
  id: string;
  tab: ChampionTab;
  onTab: (tab: ChampionTab) => void;
  picking: Pickable | null;
  onPick: (slot: Pickable | null) => void;
  onBack: () => void;
  /** Step through the roster's list without going back to it. */
  browse: { pos: number; count: number; go: (step: number) => void } | null;
}) {
  const def = CHAMPION_BY_ID[id];
  const ownedP = useGame((s) => s.heroes[id]);
  const slot = useGame((s) => s.team.indexOf(id));
  const gearOpen = useGame((s) => featureOpen('inventory', s.player.level));
  const worn = useWorn(id);
  const [fx, setFx] = useState<Fx | null>(null);
  // Another champion: a celebration belongs to the one it was for.
  if (fx && fx.id !== id) setFx(null);
  if (!def) return null;
  const owned = !!ownedP;
  const p = ownedP ?? freshProgress(def);
  const onFx = (kind: Fx['kind'], index?: number) => setFx((prev) => ({ kind, id, index, n: (prev?.n ?? 0) + 1 }));

  const step = (by: number) => {
    audio.ui('tick');
    browse?.go(by);
  };

  return (
    <div className="mn-page hc">
      <div className="hc-top">
        <BackLink onClick={onBack}>{t('All champions')}</BackLink>
        <span className="mn-gap" />
        {browse && browse.count > 1 && (
          <span className="hc-browse">
            <Tip tip={t('Previous champion (←)')}>
              <button type="button" className="icon-btn f-plate" onMouseEnter={() => audio.ui('hover')} onClick={() => step(-1)}>
                <Icon name="arrow_left" scale={2} />
              </button>
            </Tip>
            <span>
              {browse.pos + 1} / {browse.count}
            </span>
            <Tip tip={t('Next champion (→)')}>
              <button type="button" className="icon-btn f-plate" onMouseEnter={() => audio.ui('hover')} onClick={() => step(1)}>
                <Icon name="arrow_right" scale={2} />
              </button>
            </Tip>
          </span>
        )}
      </div>
      <div className="hc-body">
        <Side def={def} p={p} owned={owned} fx={fx} worn={worn} slot={slot} />
        <div className="hc-main">
          <div className="mn-tabs">
            {TABS.map((t) => (
              <button
                type="button"
                key={t.id}
                className={`mn-tab fx-tab ${tab === t.id ? 'is-on' : ''}`}
                data-tut={`hero-tab-${t.id}`}
                onMouseEnter={() => audio.ui('hover')}
                onClick={() => {
                  if (tab === t.id && !picking) return;
                  audio.ui('tick');
                  onTab(t.id);
                }}
              >
                {t.id === 'gear' && (!gearOpen || !owned) && <Icon name="lock" scale={2} />}
                {t.name}
              </button>
            ))}
          </div>
          {tab === 'overview' && <Overview def={def} p={p} owned={owned} worn={worn} onFx={onFx} />}
          {tab === 'skills' && <Skills def={def} p={p} owned={owned} fx={fx} onFx={onFx} />}
          {tab === 'gear' &&
            (picking === 'artifact' && owned && gearOpen ? (
              <ArtifactPicker heroId={id} onClose={() => onPick(null)} />
            ) : picking && picking !== 'artifact' && owned && gearOpen ? (
              <GearPicker heroId={id} slot={picking} onClose={() => onPick(null)} />
            ) : (
              <HeroGear heroId={id} owned={owned} picking={picking} onPick={onPick} />
            ))}
        </div>
      </div>
    </div>
  );
}
