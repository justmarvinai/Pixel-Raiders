import { audio } from '@/audio/audio';
import { AFFINITIES } from '@/data/affinities';
import { BALANCE } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { heroXpToNext } from '@/data/scaling';
import { STATUSES } from '@/data/statuses';
import type { ChampionDef, PassiveDef, SkillDef } from '@/data/types';
import { turnsToReady } from '@/engine/battle';
import type { GearItem } from '@/engine/gear';
import { championPower, heroStats, levelCap, upgradedSkill, type ChampionProgress } from '@/engine/stats';
import { fmt } from '@/game/format';
import { useHud } from '@/game/hud';
import { maxSpeed } from '@/game/save';
import { teamPower, useGame } from '@/game/store';
import type { HudUnit } from '@/game/types';
import { AffinityIcon, Bar, Button, ChampionSprite, Icon, SkillIcon, Stars, StatusTip } from './kit';
import { useWorn, useWornBy } from './gear/parts';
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
        {p.level < max ? ` · ${fmt(p.xp)} / ${fmt(heroXpToNext(p.level))} XP` : ' · level cap for these stars'}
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
  const max = levelCap(p.stars);
  const skills = [upgradedSkill(def.basic, p.skillLv[0] ?? 0), ...(def.skill ? [upgradedSkill(def.skill, p.skillLv[1] ?? 0)] : [])];
  const statuses = unit?.statuses ?? [];

  return (
    <div className={`hero-card f-card_${def.rarity} ${dead ? 'is-dead' : ''} ${active ? 'is-active' : ''}`}>
      <div className="hero-top">
        <Tip tip={<ChampionTip def={def} p={p} worn={worn} />}>
          <div className="hero-portrait">
            <ChampionSprite def={def} scale={3} />
            <span className="hero-el">
              <AffinityIcon affinity={def.affinity} />
            </span>
            {dead && (
              <span className="hero-skull">
                <Icon name="skull" scale={3} />
              </span>
            )}
          </div>
        </Tip>
        <div className="hero-info">
          <div className={`hero-name rar-${def.rarity}`}>{def.name}</div>
          <div className="hero-level">Lv {p.level}</div>
          <Bar value={p.level >= max ? 1 : p.xp / heroXpToNext(p.level)} color="#4fb8ff" height={6} className="hero-xp" />
        </div>
      </div>

      <Bar value={hp / maxHp} color="linear-gradient(#7af05c, #3fae36)" height={21} className="hero-hp">
        {fmt(hp)} / {fmt(maxHp)}
        {unit && unit.shield > 0 ? <span className="shield-text"> +{fmt(unit.shield)}</span> : null}
      </Bar>
      <Bar value={(unit?.tm ?? 0) / 100} color="#f2c14e" height={6} className="hero-tm" />

      <div className="hero-bottom">
        <div className="hero-skills">
          {skills.map((sk, i) => {
            const wait = turnsToReady(unit?.cooldowns[i] ?? 0);
            const inner = (
              <>
                <SkillIcon element={def.element} glyph={sk.icon} scale={2} />
                {wait > 0 && <span className="skill-cd">{wait}</span>}
              </>
            );
            if (!manual || i === 0) {
              return (
                <Tip key={sk.id} tip={<SkillTip skill={sk} label={i === 0 ? 'Basic attack' : 'Skill'} />}>
                  <span className={`skill-slot ${wait > 0 ? 'on-cd' : ''}`}>{inner}</span>
                </Tip>
              );
            }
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
                  {inner}
                </button>
              </Tip>
            );
          })}
          {def.passive && (
            <Tip tip={<PassiveTip passive={def.passive} />}>
              <span className="skill-slot">
                <SkillIcon element={def.element} glyph={def.passive.icon} passive scale={2} />
              </span>
            </Tip>
          )}
        </div>
        <div className="hero-statuses">
          {statuses.slice(0, 6).map((s) => {
            const sd = STATUSES[s.id];
            return (
              <Tip
                key={s.id}
                tip={<StatusTip id={s.id} stacks={s.stacks} turns={s.turns} />}
              >
                <span className="status-chip">
                  <Icon name={sd.icon} scale={2} />
                  {s.stacks > 1 && <span className="status-stacks">{s.stacks}</span>}
                </span>
              </Tip>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Controls() {
  const speed = useGame((s) => s.settings.speed);
  const autoSkills = useGame((s) => s.settings.autoSkills);
  const setSetting = useGame((s) => s.setSetting);
  const fastest = useGame((s) => maxSpeed(s));
  const paused = useHud((s) => s.paused);
  return (
    <div className="controls f-well" data-tut="controls">
      <div className="speed-row">
        {BALANCE.speeds.map(({ speed: sp, after }) => {
          const locked = sp > fastest;
          return (
            <Tip key={sp} tip={locked ? `Speed x${sp} unlocks when you clear Stage ${after}.` : `Game speed x${sp} (key ${sp})`}>
              <Button small disabled={locked} className={speed === sp ? 'is-down is-selected' : ''} onClick={() => setSetting('speed', sp)}>
                {locked ? <Icon name="lock" scale={2} /> : `x${sp}`}
              </Button>
            </Tip>
          );
        })}
      </div>
      <Tip
        block
        tip={
          <>
            <b>Auto skills: {autoSkills ? 'on' : 'off'} (A)</b>
            <p>{autoSkills ? 'Raiders cast their skills as soon as they are ready.' : 'Raiders only attack until you click a skill on their card; they cast it on their next turn it is ready.'}</p>
            <p className="dim">{autoSkills ? 'Turn it off to choose the moment yourself, like saving an area skill for a full wave.' : 'Turn it on to let the squad decide again.'}</p>
          </>
        }
      >
        <Button small className={`auto-btn ${autoSkills ? 'is-down is-selected' : ''}`} onClick={() => setSetting('autoSkills', !autoSkills)}>
          <Icon name={autoSkills ? 'check' : 'cross'} scale={2} /> Auto skills
        </Button>
      </Tip>
      <Tip
        block
        tip={
          <>
            <b>{paused ? 'Resume' : 'Pause'} (Space)</b>
            <p>Pause lets the current move finish, then holds the battle.</p>
            <p className="dim">To pick a target, click an enemy on the field: the squad attacks it first.</p>
          </>
        }
      >
        <Button kind={paused ? 'blue' : 'ember'} className="pause-btn" onClick={() => live.director?.setPaused(!paused)}>
          <Icon name={paused ? 'play' : 'pause'} scale={2} /> {paused ? 'Resume' : 'Pause'}
        </Button>
      </Tip>
    </div>
  );
}

export function HeroBar() {
  const team = useGame((s) => s.team);
  const power = useGame((s) => teamPower(s));
  const heroes = useGame((s) => s.heroes);
  const worn = useWornBy();
  const tree = useTreeTotals();
  const strongest = team.reduce((best, id) => Math.max(best, championPower(CHAMPION_BY_ID[id], heroes[id], worn[id], tree)), 0);
  return (
    <footer className="herobar f-tray" data-tut="squad">
      <Tip
        tip={
          <>
            <b>Squad power</b>
            <p>A single rating built from every champion's stats. Compare it with what a wave demands to judge a wall.</p>
            <p className="dim">Strongest champion: {fmt(strongest)}</p>
            <p className="accent-text">Click to open Raiders.</p>
          </>
        }
      >
        <button type="button" className="squad-block f-well" onMouseEnter={() => audio.ui('hover')} onClick={openRaiders}>
          <Icon name="menu_heroes" scale={2} />
          <div className="squad-title">Squad</div>
          {team.length < BALANCE.team.max && (
            <div className="squad-count">
              {team.length} / {BALANCE.team.max}
            </div>
          )}
          <div className="squad-power">
            <Icon name="power" scale={2} />
            <span>{fmt(power)}</span>
          </div>
        </button>
      </Tip>
      <div className="hero-cards">
        {team.map((id) => (
          <HeroCard key={id} id={id} />
        ))}
        {Array.from({ length: BALANCE.team.max - team.length }, (_, i) => (
          <Tip key={`empty-${i}`} block className="hero-card-host" tip="A free place in the squad. Click to pick a champion in Raiders.">
            <button type="button" className="hero-card is-empty f-card_common" onMouseEnter={() => audio.ui('hover')} onClick={openRaiders}>
              <span>Empty slot</span>
            </button>
          </Tip>
        ))}
      </div>
      <Controls />
    </footer>
  );
}
