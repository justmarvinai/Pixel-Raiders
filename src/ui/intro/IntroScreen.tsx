import { useCallback, useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { CHAMPION_BY_ID } from '@/data/champions';
import { INTRO, INTRO_SPEAKERS, INTRO_STAGE, INTRO_TIMING, INTRO_VOICES, type IntroLine } from '@/data/intro';
import { useHud } from '@/game/hud';
import { FIELD } from '../BattleCanvas';
import { Bar, Button, ChampionSprite, Icon } from '../kit';
import { finishIntro, useIntro } from './introStore';
import { StoryPlayer } from './StoryPlayer';
import { useAdvance, useTyped } from './typing';

/** Every chamber of the script, for the progress marks in the top bar. */
const CHAMBERS = INTRO.beats.flatMap((b) => (b.kind === 'chamber' ? [b.numeral] : []));

function Dialogue({ lines, onLine, onDone }: { lines: IntroLine[]; onLine: (line: IntroLine) => void; onDone: () => void }) {
  const [i, setI] = useState(0);
  const line = lines[i];
  const pitch = INTRO_VOICES[line?.who ?? ''] ?? 1;
  const typed = useTyped(line?.text ?? '', INTRO_TIMING.typeSpeed, (k, ch) => {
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
          {def ? def.name : other?.name}
          {def && <small>{def.title}</small>}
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
          {l}
        </p>
      ))}
      <div className={`intro-continue ${ready ? 'is-ready' : ''}`}>
        <Icon name="arrow_right" scale={2} /> {INTRO_SPEAKERS.warden.name}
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
  const { story, talk, voice, chamber, card, tip, next } = useIntro();
  const done = useCallback(() => next?.(), [next]);
  const reached = chamber ? CHAMBERS.indexOf(chamber.numeral) : -1;
  return (
    <div className="intro">
      <div className="intro-top">
        <div className="intro-chapter">
          <span>Prologue</span>
          <b>{INTRO_STAGE.name}</b>
          {chamber && (
            <em key={chamber.numeral}>
              {chamber.numeral} · {chamber.name}
            </em>
          )}
        </div>
        <div className="intro-progress">
          {CHAMBERS.map((n, k) => (
            <i key={n} className={k < reached ? 'is-done' : k === reached ? 'is-here' : ''}>
              {n}
            </i>
          ))}
        </div>
        <Button small className="intro-skip" onClick={finishIntro}>
          Skip prologue <Icon name="arrow_right" scale={2} />
        </Button>
      </div>
      <div className="intro-side" />
      <div className="intro-field" style={{ left: FIELD.x, top: FIELD.y, width: FIELD.w, height: FIELD.h }}>
        <div className="field-frame" />
        {tip && !talk && !voice && (
          <div className="intro-tip f-tooltip" key={tip}>
            <Icon name="info" scale={2} />
            <span>{tip}</span>
          </div>
        )}
        {voice && <Voice key={voice.lines[0]} lines={voice.lines} onLine={voice.onLine} onDone={done} />}
        {chamber && (
          <div className={`intro-card ${card ? 'is-on' : ''}`} key={chamber.numeral}>
            <span>Chamber {chamber.numeral}</span>
            <b>{chamber.name}</b>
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
