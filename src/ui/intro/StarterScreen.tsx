import { useMemo, useState } from 'react';
import { audio } from '@/audio/audio';
import { AFFINITIES } from '@/data/affinities';
import { BASE_STARS } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { COMMANDER_NAME_MAX, STARTERS, STARTER_GIFT, STARTER_NOTES } from '@/data/starter';
import type { ChampionDef, SkillDef, Stats } from '@/data/types';
import { championStats } from '@/engine/stats';
import { useGame } from '@/game/store';
import { t } from '@/game/text';
import { ROLE_INFO } from '../heroes/text';
import { AffinityIcon, AffinityTip, Button, ChampionSprite, Cost, Icon, SkillIcon, Stars, asset } from '../kit';
import { Tip } from '../tooltip';
import { useUi } from '../uiStore';

const BARS: { key: keyof Stats; label: string; icon: string }[] = [
  { key: 'hp', label: 'Health', icon: 'hp' },
  { key: 'atk', label: 'Attack', icon: 'atk' },
  { key: 'def', label: 'Defense', icon: 'def' },
  { key: 'spd', label: 'Speed', icon: 'spd' },
];

function SkillRow({ def, skill, label }: { def: ChampionDef; skill: SkillDef; label: string }) {
  return (
    <Tip
      block
      tip={
        <>
          <b>{t(skill.name)}</b>
          <p className="dim">{skill.cooldown > 0 ? t('{label} · cooldown {n} turns', { label, n: skill.cooldown }) : label}</p>
          <p>{t(skill.desc)}</p>
        </>
      }
    >
      <div className="starter-skill">
        <SkillIcon element={def.element} glyph={skill.icon} scale={2} />
        <div>
          <b>{t(skill.name)}</b>
          <small>{label}</small>
        </div>
      </div>
    </Tip>
  );
}

function StarterCard({ def, stats, best, picked, dimmed, onPick }: { def: ChampionDef; stats: Stats; best: Stats; picked: boolean; dimmed: boolean; onPick: () => void }) {
  const aff = AFFINITIES[def.affinity];
  return (
    <button
      type="button"
      className={`starter-card f-card_${def.rarity} ${picked ? 'is-picked' : ''} ${dimmed ? 'is-dimmed' : ''}`}
      onClick={() => {
        audio.ui('click');
        onPick();
      }}
      onMouseEnter={() => audio.ui('hover')}
    >
      <div className="starter-art">
        <span className="starter-glow" style={{ background: `radial-gradient(closest-side, ${aff.color}66, transparent)` }} />
        <ChampionSprite def={def} scale={8} dir="south" className="starter-sprite" />
        <span className="starter-shadow" />
      </div>
      <div className={`starter-name rar-${def.rarity}`}>{t(def.name)}</div>
      <div className="starter-title">{t(def.title)}</div>
      <Stars count={BASE_STARS[def.rarity]} scale={2} />
      <div className="starter-tags">
        <span>
          <Icon name={`role_${def.role}`} scale={2} /> {ROLE_INFO[def.role].name}
        </span>
        <Tip tip={<AffinityTip affinity={def.affinity} />}>
          <span style={{ color: aff.color }}>
            <AffinityIcon affinity={def.affinity} /> {t(aff.name)}
          </span>
        </Tip>
      </div>
      <p className="starter-note">{t(STARTER_NOTES[def.id] ?? def.lore)}</p>
      <div className="starter-bars">
        {BARS.map((b) => (
          <div key={b.key} className="starter-bar">
            <Icon name={b.icon} scale={2} />
            <span className="starter-bar-track">
              <span style={{ width: `${(stats[b.key] / best[b.key]) * 100}%` }} />
            </span>
          </div>
        ))}
      </div>
      <div className="starter-skills">
        <SkillRow def={def} skill={def.basic} label={t('Basic attack')} />
        {def.skill && <SkillRow def={def} skill={def.skill} label={t('Skill')} />}
      </div>
    </button>
  );
}

/** After the prologue: choose the one raider the banner calls back, and name the commander. */
export function StarterScreen() {
  const [pick, setPick] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [leaving, setLeaving] = useState(false);
  const defs = useMemo(() => STARTERS.map((id) => CHAMPION_BY_ID[id]).filter(Boolean), []);
  const stats = useMemo(() => defs.map((d) => championStats(d, { level: 1, stars: BASE_STARS[d.rarity], awaken: 0 })), [defs]);
  const best = useMemo(() => {
    const out = { ...stats[0] };
    for (const s of stats) for (const k of Object.keys(out) as (keyof Stats)[]) out[k] = Math.max(out[k], s[k]);
    return out;
  }, [stats]);
  const chosen = pick ? CHAMPION_BY_ID[pick] : null;

  const begin = () => {
    if (!pick || leaving) return;
    setLeaving(true);
    audio.ui('victory');
    useGame.getState().begin(pick, name);
    setTimeout(() => useUi.setState({ screen: 'game' }), 900);
  };

  return (
    <div className={`starter ${leaving ? 'is-leaving' : ''}`}>
      <div className="starter-bg" style={{ backgroundImage: `url(${asset('backdrops/vault/far.png')}), url(${asset('backdrops/vault/sky.png')})` }} />
      <div className="starter-rift" />
      <div className="starter-motes">
        {Array.from({ length: 18 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 53) % 100}%`, animationDelay: `${-(i * 0.7)}s`, animationDuration: `${7 + (i % 5)}s` }} />
        ))}
      </div>
      <header className="starter-head">
        <h1>{t('Whom does your banner call back?')}</h1>
        <p>{t('Choose one raider to lead your company. The other three are still out there, beyond the rift; summoning may yet bring them home.')}</p>
      </header>
      <div className="starter-cards">
        {defs.map((d, i) => (
          <StarterCard key={d.id} def={d} stats={stats[i]} best={best} picked={pick === d.id} dimmed={pick !== null && pick !== d.id} onPick={() => setPick(d.id)} />
        ))}
      </div>
      <footer className={`starter-foot f-panel ${chosen ? 'is-open' : ''}`}>
        {chosen ? (
          <>
            <label className="starter-namefield">
              <span>{t('Your name, Commander')}</span>
              <input
                type="text"
                className="text-input"
                value={name}
                maxLength={COMMANDER_NAME_MAX}
                placeholder={t('Commander')}
                spellCheck={false}
                autoFocus
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && begin()}
              />
            </label>
            <div className="starter-gift">
              <span>{t('You also start with')}</span>
              <Cost cost={STARTER_GIFT} sign="x" />
            </div>
            <Button className="starter-go" data-tut="starter-go" onClick={begin}>
              {t('March with {name}', { name: t(chosen.name) })}
            </Button>
          </>
        ) : (
          <span className="starter-hint">
            <Icon name="info" scale={2} /> {t('Pick a raider. Hover skills and tags to read what they do.')}
          </span>
        )}
      </footer>
      {leaving && <div className="starter-flash" />}
    </div>
  );
}
