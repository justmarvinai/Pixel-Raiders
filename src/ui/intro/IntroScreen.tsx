import { useCallback, useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { CHAMPION_BY_ID } from '@/data/champions';
import { ENEMIES } from '@/data/enemies';
import { INTRO, INTRO_SPEAKERS, INTRO_STAGE, type IntroLine } from '@/data/intro';
import { useHud } from '@/game/hud';
import { FIELD } from '../BattleCanvas';
import { Bar, Button, ChampionSprite, Icon, UnitSprite } from '../kit';
import { finishIntro, useIntro } from './introStore';

/** Reveals text letter by letter. `finish()` shows the rest at once. */
function useTyped(text: string, perSecond = 52) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const id = setInterval(() => setN((v) => (v >= text.length ? v : v + 1)), 1000 / perSecond);
    return () => clearInterval(id);
  }, [text, perSecond]);
  return { shown: text.slice(0, n), rest: text.slice(n), done: n >= text.length, finish: () => setN(text.length) };
}

/** Click, Space or Enter moves on. */
function useAdvance(advance: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [advance]);
}

function Narration({ lines, onDone }: { lines: string[]; onDone: () => void }) {
  const [i, setI] = useState(0);
  const typed = useTyped(lines[i] ?? '', 40);
  const advance = useCallback(() => {
    if (!typed.done) return typed.finish();
    audio.ui('tick');
    if (i + 1 < lines.length) setI(i + 1);
    else onDone();
  }, [typed, i, lines.length, onDone]);
  useAdvance(advance);
  return (
    <div className="intro-narration" onClick={advance}>
      <div className="intro-narration-lines">
        {lines.slice(0, i).map((l) => (
          <p key={l} className="is-old">
            {l}
          </p>
        ))}
        <p>
          {typed.shown}
          <span className="intro-ghost">{typed.rest}</span>
        </p>
      </div>
      <div className={`intro-continue ${typed.done ? 'is-ready' : ''}`}>
        <Icon name="arrow_right" scale={2} /> Click or press Space
      </div>
    </div>
  );
}

function Portrait({ who }: { who: string }) {
  const def = CHAMPION_BY_ID[who];
  if (def) return <ChampionSprite def={def} scale={6} dir="south" />;
  if (who === 'warden') return <UnitSprite sprite={ENEMIES[INTRO_STAGE.boss].sprite} tint={0x8a5cff} scale={6} dir="south" />;
  return null;
}

function Dialogue({ lines, onDone }: { lines: IntroLine[]; onDone: () => void }) {
  const [i, setI] = useState(0);
  const line = lines[i];
  const typed = useTyped(line?.text ?? '');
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
    <div className={`intro-dialogue f-panel ${line.who === 'warden' ? 'is-warden' : ''}`} onClick={advance}>
      <div className="intro-portrait f-inset" key={line.who}>
        <Portrait who={line.who} />
      </div>
      <div className="intro-speech">
        <div className={`intro-speaker ${def ? `rar-${def.rarity}` : ''}`} style={other ? { color: other.color } : undefined}>
          {def ? def.name : other?.name}
          {def && <small>{def.title}</small>}
        </div>
        <p>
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

/** The four raiders with live health, so the hero bar of the real game already feels familiar. */
function Raiders() {
  const units = useHud((s) => s.units);
  const active = useHud((s) => s.active);
  return (
    <div className="intro-raiders">
      {INTRO.squad.map((id) => {
        const def = CHAMPION_BY_ID[id];
        const u = units[`h:${id}`];
        if (!def) return null;
        return (
          <div key={id} className={`intro-raider f-card_${def.rarity} ${active === `h:${id}` ? 'is-active' : ''} ${u && !u.alive ? 'is-dead' : ''}`}>
            <ChampionSprite def={def} scale={2} />
            <div className="intro-raider-info">
              <span className={`rar-${def.rarity}`}>{def.name}</span>
              <Bar value={u ? u.hp / u.maxHp : 1} color="linear-gradient(#7af05c, #3fae36)" height={12} />
              <Bar value={(u?.tm ?? 0) / 100} color="#f2c14e" height={5} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function IntroScreen() {
  const { narration, talk, tip, next } = useIntro();
  const done = useCallback(() => next?.(), [next]);
  return (
    <div className="intro">
      <div className="intro-top">
        <div className="intro-chapter">
          <span>Prologue</span>
          <b>{INTRO_STAGE.name}</b>
        </div>
        <Button small className="intro-skip" onClick={finishIntro}>
          Skip prologue <Icon name="arrow_right" scale={2} />
        </Button>
      </div>
      <div className="intro-side" />
      <div className="intro-field" style={{ left: FIELD.x, top: FIELD.y, width: FIELD.w, height: FIELD.h }}>
        <div className="field-frame" />
        {tip && !talk && (
          <div className="intro-tip f-tooltip" key={tip}>
            <Icon name="info" scale={2} />
            <span>{tip}</span>
          </div>
        )}
      </div>
      <div className="intro-bottom">{talk ? <Dialogue key={talk[0]?.text} lines={talk} onDone={done} /> : <Raiders />}</div>
      {narration && <Narration key={narration[0]} lines={narration} onDone={done} />}
    </div>
  );
}
