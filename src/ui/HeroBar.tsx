import { Fragment, type ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { ARTIFACTS, type ArtifactId } from '@/data/artifacts';
import { BALANCE } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { STATUSES } from '@/data/statuses';
import type { ChampionDef, PassiveDef, SkillDef } from '@/data/types';
import { artifactOf, placesOf } from '@/engine/artifacts';
import { turnsToReady } from '@/engine/battle';
import { heroStats, heroXpNeed, levelCap, upgradedSkill } from '@/engine/stats';
import { fmt } from '@/game/format';
import { useHud } from '@/game/hud';
import { maxSpeed } from '@/game/save';
import { useGame } from '@/game/store';
import { t, tn } from '@/game/text';
import type { HudUnit } from '@/game/types';
import { AffinityIcon, ChampionSprite, Icon, SkillIcon, Stars, StatusTip } from './kit';
import { ArtifactTip, useArtifact } from './artifacts/parts';
import { useWorn } from './gear/parts';
import { ChampionTip } from './heroes/ChampionTip';
import { useTreeTotals } from './heroes/parts';
import { Tip } from './tooltip';
import { live, openWindow } from './uiStore';

function openRaiders() {
  audio.ui('click');
  openWindow('heroes');
}

/** What clicking a skill does while auto skills are off. */
function manualNote(name: string, wait: number, armed: boolean): string {
  if (armed) return t('Armed: {name} casts it on the next turn it is ready. Click to take it back.', { name });
  if (wait === 0) return t('Ready. Click to cast it on {name}\'s next turn.', { name });
  return tn(wait, 'Ready in {n} turn. Click to cast it as soon as it is.', 'Ready in {n} turns. Click to cast it as soon as it is.');
}

function SkillTip({ skill, label, note }: { skill: SkillDef; label: string; note?: string }) {
  return (
    <>
      <b>{t(skill.name)}</b>
      <p className="dim">{skill.cooldown > 0 ? t('{label} · cooldown {n} turns', { label, n: skill.cooldown }) : label}</p>
      <p>{t(skill.desc)}</p>
      {note && <p className="accent-text">{note}</p>}
    </>
  );
}

function PassiveTip({ passive }: { passive: PassiveDef }) {
  return (
    <>
      <b>{t(passive.name)}</b>
      <p className="dim">{t('Passive')}</p>
      <p>{t(passive.desc)}</p>
    </>
  );
}

const share = (v: number) => `calc((100% - 6px) * ${Math.max(0, Math.min(1, v))})`;

/**
 * The portrait on a squad card: the champion standing in a well lit in its rarity colour,
 * its affinity in the corner, and a skull once fallen.
 */
export function CardPortrait({ def, dead }: { def: ChampionDef; dead: boolean }) {
  return (
    <div className={`hero-portrait fx-portrait_${def.rarity}`}>
      <span className="hero-figure">
        <ChampionSprite def={def} scale={3} />
      </span>
      <span className="hero-el">
        <AffinityIcon affinity={def.affinity} />
      </span>
      {dead && (
        <span className="hero-skull">
          <Icon name="skull" scale={3} />
        </span>
      )}
    </div>
  );
}

/** Health with its numbers, and the turn meter under it. Without a maximum yet the bar is full and bare. */
export function CardVitals({ hp, maxHp, tm, shield, low = false }: { hp: number; maxHp: number; tm: number; shield: number; low?: boolean }) {
  return (
    <div className={`hero-vitals ${low ? 'is-low' : ''}`}>
      <div className="hv-hp" style={{ width: share(maxHp > 0 ? hp / maxHp : 1) }} />
      {shield > 0 && maxHp > 0 && <div className="hv-shield" style={{ width: share(shield / maxHp) }} />}
      <div className="hv-tm" style={{ width: share(tm / 100) }} />
      {maxHp > 0 && (
        <div className="hv-text num">
          {/* a shield takes the place of the maximum: the bar still shows the share left */}
          {fmt(hp)}
          {shield > 0 ? <span className="shield-text">+{fmt(shield)}</span> : <> / {fmt(maxHp)}</>}
        </div>
      )}
    </div>
  );
}

/** A skill on a card, with the turns until it is ready. */
export function SkillSlot({ def, skill, label, wait }: { def: ChampionDef; skill: SkillDef; label: string; wait: number }) {
  return (
    <Tip tip={<SkillTip skill={skill} label={label} />}>
      <span className={`skill-slot ${wait > 0 ? 'on-cd' : ''}`}>
        <SkillIcon element={def.element} glyph={skill.icon} scale={2} />
        {wait > 0 && <span className="skill-cd num">{wait}</span>}
      </span>
    </Tip>
  );
}

/** The passive at the end of a card's skill row, if the champion has one. */
export function PassiveSlot({ def }: { def: ChampionDef }) {
  if (!def.passive) return null;
  return (
    <Tip tip={<PassiveTip passive={def.passive} />}>
      <span className="skill-slot">
        <SkillIcon element={def.element} glyph={def.passive.icon} passive scale={2} />
      </span>
    </Tip>
  );
}

/** The artifact a champion wears: a small tile in the portrait's top right corner, across from its affinity. */
export function ArtifactBadge({ artifact }: { artifact: ArtifactId | undefined }) {
  if (!artifact) return null;
  const def = ARTIFACTS[artifact];
  return (
    <Tip tip={<ArtifactTip id={artifact} />} className="hero-artifact-host">
      <span className={`hero-artifact card-artifact is-${def.rarity}`}>
        <Icon name={def.icon} scale={2} />
      </span>
    </Tip>
  );
}

/** The second place a Warlord's Banner bearer fills: the banner itself, raised over the line. */
function BannerCard({ id, artifact }: { id: string; artifact: ArtifactId }) {
  const def = ARTIFACTS[artifact];
  const who = CHAMPION_BY_ID[id];
  return (
    <Tip
      block
      className="hero-card-host"
      tip={
        <>
          <b className={`rar-${def.rarity}`}>{t(def.name)}</b>
          <p>
            {t('{who} carries it, so it fills {places} places in the squad. {boon}.', { who: who ? t(who.name) : t('Its bearer'), places: placesOf(artifact), boon: t(def.boons[0]) })}
          </p>
          <p className="dim">{t('Take it off in Raiders to free the place.')}</p>
        </>
      }
    >
      <button type="button" className="hero-card is-empty is-banner fx-card_empty" onMouseEnter={() => audio.ui('hover')} onClick={openRaiders}>
        <Icon name={def.icon} scale={4} />
        <span>{t(def.name)}</span>
      </button>
    </Tip>
  );
}

/** Below this share of health a card's health bar turns red and the card pulses. */
const LOW_HP = 0.35;
/** Status icons that fit in the row on top of a card. */
const STATUS_ROOM = 8;

function HeroCard({ id }: { id: string }) {
  const def = CHAMPION_BY_ID[id];
  const p = useGame((s) => s.heroes[id]);
  const unit: HudUnit | undefined = useHud((s) => s.units[`h:${id}`]);
  const active = useHud((s) => s.active === `h:${id}`);
  const armed = useHud((s) => s.armed[`h:${id}`]);
  const manual = useGame((s) => !s.settings.autoSkills);
  const worn = useWorn(id);
  const artifact = useArtifact(id);
  const tree = useTreeTotals();
  if (!def || !p) return null;

  const stats = heroStats(def, p, worn, tree, artifact);
  const hp = unit ? unit.hp : stats.hp;
  const maxHp = unit ? unit.maxHp : stats.hp;
  const dead = unit ? !unit.alive : false;
  const low = !dead && hp / maxHp < LOW_HP;
  const max = levelCap(p.stars);
  const skills = [upgradedSkill(def.basic, p.skillLv[0] ?? 0), ...(def.skill ? [upgradedSkill(def.skill, p.skillLv[1] ?? 0)] : [])];
  const statuses = unit?.statuses ?? [];
  // all of them, or as many as fit less one and a count of the rest
  const shown = statuses.length > STATUS_ROOM ? statuses.slice(0, STATUS_ROOM - 1) : statuses;

  return (
    <div className={`hero-card fx-card_${def.rarity} ${dead ? 'is-dead' : ''} ${active ? 'is-active' : ''} ${low ? 'is-low' : ''}`}>
      <Tip tip={<ChampionTip def={def} />} className="hero-portrait-host">
        <CardPortrait def={def} dead={dead} />
      </Tip>
      <ArtifactBadge artifact={artifact} />
      <div className="hero-info">
        <div className={`hero-name rar-${def.rarity}`}>{t(def.name)}</div>
        <div className="hero-meta">
          <Stars count={p.stars} awaken={p.awaken} small />
          <span className="hero-level">
            <small>{t('Lv')}</small> <span className="num">{p.level}</span>
          </span>
        </div>
        <div className="hero-xp">
          <i style={{ width: `${(p.level >= max ? 1 : p.xp / heroXpNeed(def, p)) * 100}%` }} />
        </div>
      </div>

      <CardVitals hp={hp} maxHp={maxHp} tm={unit?.tm ?? 0} shield={unit?.shield ?? 0} low={low} />

      <div className="hero-skills">
        {skills.map((sk, i) => {
          const wait = turnsToReady(unit?.cooldowns[i] ?? 0);
          if (!manual || i === 0) return <SkillSlot key={sk.id} def={def} skill={sk} label={i === 0 ? t('Basic attack') : t('Skill')} wait={wait} />;
          const isArmed = armed === i;
          return (
            <Tip key={sk.id} tip={<SkillTip skill={sk} label={t('Skill')} note={manualNote(t(def.name), wait, isArmed)} />}>
              <button
                type="button"
                className={`skill-slot is-manual ${wait > 0 ? 'on-cd' : dead ? '' : 'is-ready'} ${isArmed ? 'is-armed' : ''}`}
                data-tut="manual-skill"
                onMouseEnter={() => audio.ui('hover')}
                onClick={() => {
                  const on = live.director?.armSkill(id, i);
                  if (on === undefined) return audio.ui('error');
                  audio.ui(on ? 'arm' : 'close');
                }}
              >
                <SkillIcon element={def.element} glyph={sk.icon} scale={2} />
                {wait > 0 && <span className="skill-cd num">{wait}</span>}
              </button>
            </Tip>
          );
        })}
        <PassiveSlot def={def} />
      </div>
      <div className="hero-statuses">
        {shown.map((s) => {
          const sd = STATUSES[s.id];
          return (
            <Tip key={s.id} tip={<StatusTip id={s.id} stacks={s.stacks} turns={s.turns} />}>
              <span className="status-chip">
                <Icon name={sd.icon} scale={2} />
                {s.stacks > 1 && <span className="status-stacks num">{s.stacks}</span>}
              </span>
            </Tip>
          );
        })}
        {statuses.length > shown.length && (
          <Tip
            tip={
              <>
                <b>{t('More effects')}</b>
                {statuses.slice(shown.length).map((s) => (
                  <p key={s.id}>
                    <span style={{ color: STATUSES[s.id].color }}>{t(STATUSES[s.id].name)}</span>
                    {s.stacks > 1 ? ` x${s.stacks}` : ''}
                  </p>
                ))}
              </>
            }
          >
            <span className="status-more num">+{statuses.length - shown.length}</span>
          </Tip>
        )}
      </div>
    </div>
  );
}

/** One control with its small label above it (Speed, Skills, Pause). */
function Control({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="ctl">
      <div className="ctl-label">{label}</div>
      <div className="ctl-row">{children}</div>
    </div>
  );
}

function Controls() {
  const speed = useGame((s) => s.settings.speed);
  const autoSkills = useGame((s) => s.settings.autoSkills);
  const setSetting = useGame((s) => s.setSetting);
  const fastest = useGame((s) => maxSpeed(s));
  const paused = useHud((s) => s.paused);
  const press = (fn: () => void) => () => {
    audio.ui('click');
    fn();
  };
  return (
    <div className="controls" data-tut="controls">
      <Control label={t('Speed')}>
        {BALANCE.speeds.map(({ speed: sp, after }) => {
          const locked = sp > fastest;
          return (
            <Tip key={sp} tip={locked ? t('Speed x{n} unlocks when you clear Stage {stage}.', { n: sp, stage: after }) : t('Game speed x{n} (key {n})', { n: sp })}>
              <button
                type="button"
                disabled={locked}
                className={`ctl-btn ctl-speed fx-tab ${speed === sp ? 'is-on' : ''}`}
                onMouseEnter={() => audio.ui('hover')}
                onClick={press(() => setSetting('speed', sp))}
              >
                {locked ? <Icon name="lock" scale={2} /> : <span>×{sp}</span>}
              </button>
            </Tip>
          );
        })}
      </Control>
      <div className="ctl-pair">
        <Control label={t('Skills')}>
          <Tip
            tip={
              <>
                <b>{autoSkills ? t('Auto skills: on (A)') : t('Auto skills: off (A)')}</b>
                <p>{autoSkills ? t('Raiders cast their skills as soon as they are ready.') : t('Raiders only attack until you click a skill on their card; they cast it on their next turn it is ready.')}</p>
                <p className="dim">{autoSkills ? t('Turn it off to choose the moment yourself, like saving an area skill for a full wave.') : t('Turn it on to let the squad decide again.')}</p>
              </>
            }
          >
            <button type="button" className={`ctl-btn ctl-auto ${autoSkills ? 'fx-tab_ash is-lit' : 'fx-tab'}`} onMouseEnter={() => audio.ui('hover')} onClick={press(() => setSetting('autoSkills', !autoSkills))}>
              <span>{autoSkills ? t('Auto') : t('Manual')}</span>
            </button>
          </Tip>
        </Control>
        <Control label={paused ? t('Resume') : t('Pause')}>
          <Tip
            tip={
              <>
                <b>{paused ? t('Resume (Space)') : t('Pause (Space)')}</b>
                <p>{t('Pause lets the current move finish, then holds the battle.')}</p>
                <p className="dim">{t('To pick a target, click an enemy on the field: the squad attacks it first.')}</p>
              </>
            }
          >
            <button type="button" className={`ctl-btn ctl-pause fx-tab ${paused ? 'is-on' : ''}`} onMouseEnter={() => audio.ui('hover')} onClick={press(() => live.director?.setPaused(!paused))}>
              <Icon name={paused ? 'play' : 'pause'} scale={2} />
            </button>
          </Tip>
        </Control>
      </div>
    </div>
  );
}

/** The squad along the bottom edge, and the battle controls in the corner. */
export function HeroBar() {
  const team = useGame((s) => s.team);
  const artifacts = useGame((s) => s.artifacts);
  const bearers = team.map((id) => ({ id, artifact: artifactOf({ artifacts }, id) }));
  const filled = bearers.reduce((n, b) => n + placesOf(b.artifact), 0);
  return (
    <footer className="herobar">
      <div className="hero-cards" data-tut="squad">
        {bearers.map(({ id, artifact }) => (
          <Fragment key={id}>
            <HeroCard id={id} />
            {artifact && placesOf(artifact) > 1 && Array.from({ length: placesOf(artifact) - 1 }, (_, i) => <BannerCard key={i} id={id} artifact={artifact} />)}
          </Fragment>
        ))}
        {Array.from({ length: Math.max(0, BALANCE.team.max - filled) }, (_, i) => (
          <Tip key={`empty-${i}`} block className="hero-card-host" tip={t('A free place in the squad. Click to pick a champion in Raiders.')}>
            <button type="button" className="hero-card is-empty fx-card_empty" onMouseEnter={() => audio.ui('hover')} onClick={openRaiders}>
              <Icon name="plus" scale={2} />
              <span>{t('Empty slot')}</span>
            </button>
          </Tip>
        ))}
      </div>
      <Controls />
    </footer>
  );
}
