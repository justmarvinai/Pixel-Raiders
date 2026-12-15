import { useCallback, useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { CHAMPION_BY_ID } from '@/data/champions';
import { INTRO, INTRO_SPEAKERS, INTRO_STAGE, INTRO_TIMING, INTRO_VOICES, type IntroLine } from '@/data/intro';
import { turnsToReady } from '@/engine/battle';
import { useHud } from '@/game/hud';
import { t } from '@/game/text';
import { FIELD } from '../BattleCanvas';
import { CardPortrait, CardVitals, PassiveSlot, SkillSlot } from '../HeroBar';
import { ROLE_INFO } from '../heroes/text';
import { Button, ChampionSprite, Icon } from '../kit';
import { finishIntro, useIntro } from './introStore';
import { StoryPlayer } from './StoryPlayer';
import { useAdvance, useTyped } from './typing';

/** Every chamber of the script, for the progress marks in the top bar. */
const CHAMBERS = INTRO.beats.flatMap((b) => (b.kind === 'chamber' ? [b.numeral] : []));

function Dialogue({ lines, onLine, onDone }: { lines: IntroLine[]; onLine: (line: IntroLine) => void; onDone: () => void }) {
  const [i, setI] = useState(0);
  const line = lines[i];
  const pitch = INTRO_VOICES[line?.who ?? ''] ?? 1;
  const typed = useTyped(line ? t(line.text) : '', INTRO_TIMING.typeSpeed, (k, ch) => {
    if (k % INTRO_TIMING.blipEvery === 0 && ch !== ' ') audio.ui('blip', 1, pitch * (0.96 + (k % 5) * 0.02));
  });
  useEffect(() => {
    if (line) onLine(line);
  }, [line, onLine]);
  const advance = useCallback(() => {
    if (!typed.done) return typed.finish();
    audio.ui('tick');
    if (i + 1 < lines.length) setI(i + 1);
    else onDone();
  }, [typed, i, lines.length, onDone]);
  useAdvance(advance);
  if (!line) return null;
  const def = CHAMPION_BY_ID[line.who];
  const other = INTRO_SPEAKERS[line.who];
  return (
    <div className="intro-dialogue f-panel" onClick={advance}>
      <div className="intro-portrait f-inset" key={line.who}>
        {def && <ChampionSprite def={def} scale={6} dir="south" />}
      </div>
      <div className="intro-speech">
        <div className={`intro-speaker ${def ? `rar-${def.rarity}` : ''}`} style={other ? { color: other.color } : undefined}>
          {def ? t(def.name) : other && t(other.name)}
          {def && <small>{t(def.title)}</small>}
        </div>
        <p key={i}>
          {typed.shown}
          <span className="intro-ghost">{typed.rest}</span>
        </p>
      </div>
      <div className={`intro-continue ${typed.done ? 'is-ready' : ''}`}>
        <Icon name="arrow_right" scale={2} />
      </div>
    </div>
  );
}

/** The Warden's words: one huge line at a time over the darkened field. */
function Voice({ lines, onLine, onDone }: { lines: string[]; onLine: () => void; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setReady(false);
    onLine();
    const id = setTimeout(() => setReady(true), INTRO_TIMING.voiceLine);
    return () => clearTimeout(id);
  }, [i, onLine]);
  const advance = useCallback(() => {
    if (!ready) return;
    if (i + 1 < lines.length) setI(i + 1);
    else onDone();
  }, [ready, i, lines.length, onDone]);
  useAdvance(advance);
  return (
    <div className="intro-voice" onClick={advance}>
      {lines.slice(0, i + 1).map((l, k) => (
        <p key={l} className={k < i ? 'is-old' : ''}>
          {t(l)}
        </p>
      ))}
      <div className={`intro-continue ${ready ? 'is-ready' : ''}`}>
        <Icon name="arrow_right" scale={2} /> {t(INTRO_SPEAKERS.warden.name)}
      </div>
    </div>
  );
}

/** The four raiders on the squad cards of the real game, so the battle screen already feels familiar. */
function Raiders() {
  const units = useHud((s) => s.units);
  const active = useHud((s) => s.active);
  return (
    <div className="intro-raiders">
      {INTRO.squad.map((id) => {
        const def = CHAMPION_BY_ID[id];
        const u = units[`h:${id}`];
        if (!def) return null;
        const dead = !!u && !u.alive;
        const skills = def.skill ? [def.basic, def.skill] : [def.basic];
        return (
          <div key={id} className={`hero-card fx-card_${def.rarity} ${active === `h:${id}` ? 'is-active' : ''} ${dead ? 'is-dead' : ''}`}>
            <div className="hero-portrait-host">
              <CardPortrait def={def} dead={dead} />
            </div>
            <div className="hero-info">
              <div className={`hero-name rar-${def.rarity}`}>{t(def.name)}</div>
              <div className="hero-meta">
                <span className="hero-level">
                  <Icon name={`role_${def.role}`} scale={2} /> {ROLE_INFO[def.role].name}
                </span>
              </div>
            </div>
            <CardVitals hp={u?.hp ?? 0} maxHp={u?.maxHp ?? 0} tm={u?.tm ?? 0} shield={u?.shield ?? 0} />
            <div className="hero-skills">
              {skills.map((sk, i) => (
                <SkillSlot key={sk.id} def={def} skill={sk} label={i === 0 ? t('Basic attack') : t('Skill')} wait={turnsToReady(u?.cooldowns[i] ?? 0)} />
              ))}
              <PassiveSlot def={def} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function IntroScreen() {
  const { story, talk, voice, chamber, card, tip, next } = useIntro();
  const done = useCallback(() => next?.(), [next]);
  const reached = chamber ? CHAMBERS.indexOf(chamber.numeral) : -1;
  return (
    <div className="intro">
      <header className="intro-top">
        <div className="hud-plate fx-iron_24">
          <span className="hud-plate-tag">{chamber ? t('Prologue · Chamber {numeral}', { numeral: chamber.numeral }) : t('Prologue')}</span>
          <span className="hud-plate-name intro-place" key={chamber?.numeral ?? '-'}>
            {chamber ? t(chamber.name) : t(INTRO_STAGE.name)}
          </span>
        </div>
        <div className="intro-controls">
          <div className="intro-progress">
            {CHAMBERS.map((n, k) => (
              <i key={n} className={`fx-tab ${k < reached ? 'is-done' : k === reached ? 'is-on' : ''}`}>
                {n}
              </i>
            ))}
          </div>
          <Button small className="intro-skip" onClick={finishIntro}>
            {t('Skip prologue')} <Icon name="arrow_right" scale={2} />
          </Button>
        </div>
      </header>
      <div className="intro-field" style={{ left: FIELD.x, top: FIELD.y, width: FIELD.w, height: FIELD.h }}>
        {tip && !talk && !voice && (
          <div className="intro-tip f-tooltip" key={tip}>
            <Icon name="info" scale={2} />
            <span>{t(tip)}</span>
          </div>
        )}
        {voice && <Voice key={voice.lines[0]} lines={voice.lines} onLine={voice.onLine} onDone={done} />}
        {chamber && (
          <div className={`intro-card ${card ? 'is-on' : ''}`} key={chamber.numeral}>
            <span>{t('Chamber {numeral}', { numeral: chamber.numeral })}</span>
            <b>{t(chamber.name)}</b>
          </div>
        )}
      </div>
      <div className="intro-bottom">{talk ? <Dialogue key={talk.lines[0]?.text} lines={talk.lines} onLine={talk.onLine} onDone={done} /> : <Raiders />}</div>
      {story && <StoryPlayer key={story[0]?.art} panels={story} onDone={done} />}
      {/* Black until the first beat starts, so the empty field never flashes up before the story. */}
      {!story && !chamber && <div className="story" />}
    </div>
  );
}
