import type { ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { AFFINITIES } from '@/data/affinities';
import { BALANCE } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { STATUSES } from '@/data/statuses';
import type { ChampionDef, PassiveDef, SkillDef } from '@/data/types';
import { turnsToReady } from '@/engine/battle';
import type { GearItem } from '@/engine/gear';
import { heroStats, heroXpNeed, levelCap, upgradedSkill, type ChampionProgress } from '@/engine/stats';
import { fmt } from '@/game/format';
import { useHud } from '@/game/hud';
import { maxSpeed } from '@/game/save';
import { useGame } from '@/game/store';
import type { HudUnit } from '@/game/types';
import { AffinityIcon, ChampionBust, Icon, SkillIcon, Stars, StatusTip } from './kit';
import { useWorn } from './gear/parts';
import { useTreeTotals } from './heroes/parts';
import { Tip } from './tooltip';
import { live, openWindow } from './uiStore';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function openRaiders() {
  audio.ui('click');
  openWindow('heroes');
}

function ChampionTip({ def, p, worn }: { def: ChampionDef; p: ChampionProgress; worn: readonly GearItem[] }) {
  const s = heroStats(def, p, worn, useTreeTotals());
  const max = levelCap(p.stars);
  return (
    <>
      <b className={`rar-${def.rarity}`}>{def.name}</b>
      <p className="dim">
        {def.title} · {cap(def.rarity)} {cap(def.role)}
      </p>
      <p>
        <Stars count={p.stars} awaken={p.awaken} scale={2} />
      </p>
      <p>
        <AffinityIcon affinity={def.affinity} /> <span style={{ color: AFFINITIES[def.affinity].color }}>{AFFINITIES[def.affinity].name}</span> <span className="dim">· {AFFINITIES[def.affinity].desc}</span>
      </p>
      <div className="stat-grid">
        <span>
          <Icon name="hp" scale={2} /> {fmt(s.hp)}
        </span>
        <span>
          <Icon name="atk" scale={2} /> {fmt(s.atk)}
        </span>
        <span>
          <Icon name="def" scale={2} /> {fmt(s.def)}
        </span>
        <span>
          <Icon name="spd" scale={2} /> {s.spd}
        </span>
        <span>
          <Icon name="crit_rate" scale={2} /> {s.critRate}%
        </span>
        <span>
          <Icon name="crit_dmg" scale={2} /> +{s.critDmg}%
        </span>
        <span>
          <Icon name="acc" scale={2} /> {s.acc}
        </span>
        <span>
          <Icon name="res" scale={2} /> {s.res}
        </span>
      </div>
      <p className="dim">
        Level {p.level} / {max}
        {p.level < max ? ` · ${fmt(p.xp)} / ${fmt(heroXpNeed(def, p))} XP` : ' · level cap for these stars'}
      </p>
    </>
  );
}

/** What clicking a skill does while auto skills are off. */
function manualNote(name: string, wait: number, armed: boolean): string {
  if (armed) return `Armed: ${name} casts it on the next turn it is ready. Click to take it back.`;
  if (wait === 0) return `Ready. Click to cast it on ${name}'s next turn.`;
  return `Ready in ${wait} turn${wait > 1 ? 's' : ''}. Click to cast it as soon as it is.`;
}

function SkillTip({ skill, label, note }: { skill: SkillDef; label: string; note?: string }) {
  return (
    <>
      <b>{skill.name}</b>
      <p className="dim">{skill.cooldown > 0 ? `${label} · cooldown ${skill.cooldown} turns` : label}</p>
      <p>{skill.desc}</p>
      {note && <p className="accent-text">{note}</p>}
    </>
  );
}

function PassiveTip({ passive }: { passive: PassiveDef }) {
  return (
    <>
      <b>{passive.name}</b>
      <p className="dim">Passive</p>
      <p>{passive.desc}</p>
    </>
  );
}

const share = (v: number) => `calc((100% - 6px) * ${Math.max(0, Math.min(1, v))})`;

/** The bust that leans over a squad card's top edge, with its affinity, and a skull once fallen. */
export function CardBust({ def, dead }: { def: ChampionDef; dead: boolean }) {
  return (
    <div className="hero-portrait">
      <ChampionBust def={def} />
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
export function CardVitals({ hp, maxHp, tm, shield }: { hp: number; maxHp: number; tm: number; shield: number }) {
  return (
    <div className="hero-vitals">
      <div className="hv-hp" style={{ width: share(maxHp > 0 ? hp / maxHp : 1) }} />
      <div className="hv-tm" style={{ width: share(tm / 100) }} />
      {maxHp > 0 && (
        <div className="hv-text num">
          {fmt(hp)} / {fmt(maxHp)}
          {shield > 0 ? <span className="shield-text">+{fmt(shield)}</span> : null}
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

/** Below this share of health a card turns its top edge red and says so. */
const LOW_HP = 0.35;
/** Status icons that fit on a card. */
const STATUS_ROOM = 6;

function HeroCard({ id }: { id: string }) {
  const def = CHAMPION_BY_ID[id];
  const p = useGame((s) => s.heroes[id]);
  const unit: HudUnit | undefined = useHud((s) => s.units[`h:${id}`]);
  const active = useHud((s) => s.active === `h:${id}`);
  const armed = useHud((s) => s.armed[`h:${id}`]);
  const manual = useGame((s) => !s.settings.autoSkills);
  const worn = useWorn(id);
  const tree = useTreeTotals();
  if (!def || !p) return null;

  const stats = heroStats(def, p, worn, tree);
  const hp = unit ? unit.hp : stats.hp;
  const maxHp = unit ? unit.maxHp : stats.hp;
  const dead = unit ? !unit.alive : false;
  const low = !dead && hp / maxHp < LOW_HP;
  const max = levelCap(p.stars);
  const skills = [upgradedSkill(def.basic, p.skillLv[0] ?? 0), ...(def.skill ? [upgradedSkill(def.skill, p.skillLv[1] ?? 0)] : [])];
  const statuses = unit?.statuses ?? [];
  // two rows of three beside the skills: all six, or five and a count of the rest
  const shown = statuses.length > STATUS_ROOM ? statuses.slice(0, STATUS_ROOM - 1) : statuses;
  const frame = low ? 'squad_low' : def.rarity === 'legendary' ? 'squad_legendary' : 'squad';

  return (
    <div className={`hero-card fx-${frame} ${dead ? 'is-dead' : ''} ${active ? 'is-active' : ''}`}>
      <Tip tip={<ChampionTip def={def} p={p} worn={worn} />} className="hero-portrait-host">
        <CardBust def={def} dead={dead} />
      </Tip>
      <div className="hero-info">
        <div className={`hero-name rar-${def.rarity}`}>{def.name}</div>
        <div className="hero-level">
          <small>Lv</small> <span className="num">{p.level}</span>
          {low && <span className="hero-low">Low HP</span>}
        </div>
        <div className="hero-xp">
          <i style={{ width: `${(p.level >= max ? 1 : p.xp / heroXpNeed(def, p)) * 100}%` }} />
        </div>
      </div>

      <CardVitals hp={hp} maxHp={maxHp} tm={unit?.tm ?? 0} shield={unit?.shield ?? 0} />

      <div className="hero-skills">
        {skills.map((sk, i) => {
          const wait = turnsToReady(unit?.cooldowns[i] ?? 0);
          if (!manual || i === 0) return <SkillSlot key={sk.id} def={def} skill={sk} label={i === 0 ? 'Basic attack' : 'Skill'} wait={wait} />;
          const isArmed = armed === i;
          return (
            <Tip key={sk.id} tip={<SkillTip skill={sk} label="Skill" note={manualNote(def.name, wait, isArmed)} />}>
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
                <b>More effects</b>
                {statuses.slice(shown.length).map((s) => (
                  <p key={s.id}>
                    <span style={{ color: STATUSES[s.id].color }}>{STATUSES[s.id].name}</span>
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
      <Control label="Speed">
        {BALANCE.speeds.map(({ speed: sp, after }) => {
          const locked = sp > fastest;
          return (
            <Tip key={sp} tip={locked ? `Speed x${sp} unlocks when you clear Stage ${after}.` : `Game speed x${sp} (key ${sp})`}>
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
        <Control label="Skills">
          <Tip
            tip={
              <>
                <b>Auto skills: {autoSkills ? 'on' : 'off'} (A)</b>
                <p>{autoSkills ? 'Raiders cast their skills as soon as they are ready.' : 'Raiders only attack until you click a skill on their card; they cast it on their next turn it is ready.'}</p>
                <p className="dim">{autoSkills ? 'Turn it off to choose the moment yourself, like saving an area skill for a full wave.' : 'Turn it on to let the squad decide again.'}</p>
              </>
            }
          >
            <button type="button" className={`ctl-btn ctl-auto ${autoSkills ? 'fx-tab_ash is-lit' : 'fx-tab'}`} onMouseEnter={() => audio.ui('hover')} onClick={press(() => setSetting('autoSkills', !autoSkills))}>
              <span>{autoSkills ? 'Auto' : 'Manual'}</span>
            </button>
          </Tip>
        </Control>
        <Control label={paused ? 'Resume' : 'Pause'}>
          <Tip
            tip={
              <>
                <b>{paused ? 'Resume' : 'Pause'} (Space)</b>
                <p>Pause lets the current move finish, then holds the battle.</p>
                <p className="dim">To pick a target, click an enemy on the field: the squad attacks it first.</p>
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
  return (
    <footer className="herobar">
      <div className="hero-cards" data-tut="squad">
        {team.map((id) => (
          <HeroCard key={id} id={id} />
        ))}
        {Array.from({ length: BALANCE.team.max - team.length }, (_, i) => (
          <Tip key={`empty-${i}`} block className="hero-card-host" tip="A free place in the squad. Click to pick a champion in Raiders.">
            <button type="button" className="hero-card is-empty fx-squad_empty" onMouseEnter={() => audio.ui('hover')} onClick={openRaiders}>
              <Icon name="plus" scale={2} />
              <span>Empty slot</span>
            </button>
          </Tip>
        ))}
      </div>
      <Controls />
    </footer>
  );
}
