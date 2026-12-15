import { useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { ARTIFACTS } from '@/data/artifacts';
import { CHAMPION_BY_ID } from '@/data/champions';
import { PATH, QUEST_TRAINING_TALLY, type PathStep } from '@/data/quests';
import type { Account } from '@/engine/account';
import { msUntil, type Clock } from '@/engine/calendar';
import { QUEST_SETS, chestReady, measure, pathCurrent, pathReady, questClaimed, questReady, questValue, questsClaimed, type Period } from '@/engine/quests';
import { fmtUntil, roman } from '@/game/format';
import { useGame } from '@/game/store';
import { t, tn } from '@/game/text';
import { Purse, plateUrl, useAccount } from '../heroes/parts';
import { GEAR_RARITY_NAME, RARITY_INFO } from '../heroes/text';
import { Bar, Button, ChampionSprite, Icon } from '../kit';
import { MenuScreen } from '../menu/Menu';
import { ArtifactEffects, ArtifactReward, ArtifactTip } from '../artifacts/parts';
import { ChampionReward, Reward, useClock } from '../rewards';
import { Tip } from '../tooltip';
import { useUi, type QuestTab } from '../uiStore';
import { GoalBar, GoalRow, claimAllQuests, claimChest, claimPathStep, claimQuest } from './parts';

/** What training adds to a daily or weekly quest (see QUEST_TRAINING_TALLY). */
const TRAINING_NOTE: Record<string, () => string> = { trainingRounds: () => t('Training rounds count too'), dummies: () => t('Training dummies count too') };

const TABS: { id: QuestTab; name: () => string }[] = [
  { id: 'path', name: () => t('Path of the Raider') },
  { id: 'day', name: () => t('Daily') },
  { id: 'week', name: () => t('Weekly') },
];

/** Things to claim on a tab: reached quests and an openable chest, or the Path step. */
function readyOn(acc: Account, tab: QuestTab): number {
  if (tab === 'path') return pathReady(acc) ? 1 : 0;
  return QUEST_SETS[tab].quests.filter((q) => questReady(acc, tab, q)).length + (chestReady(acc, tab) ? 1 : 0);
}

/**
 * The Quests menu: the Path of the Raider (the questline that guides the first
 * hours), twelve daily quests and five weekly ones, each set with a chest that
 * opens once enough of it is claimed (any ten dailies, every weekly).
 */
export function QuestsMenu() {
  const acc = useAccount();
  const clock = useClock();
  const focus = useUi((s) => s.questFocus);
  const [tab, setTab] = useState<QuestTab>(() => focus ?? TABS.find((t) => readyOn(acc, t.id) > 0)?.id ?? 'path');

  // A new day or week starts on time while the menu is open.
  useEffect(() => {
    useGame.getState().tick(clock);
  }, [clock.day, clock.week]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <MenuScreen id="quests" title={t('Quests')} tone="road">
      <div className="mn-page qz-page">
        <div className="mn-tabs" data-tut="quests-tabs">
          {TABS.map((t) => {
            const ready = readyOn(acc, t.id);
            return (
              <button
                key={t.id}
                type="button"
                className={`mn-tab fx-tab ${tab === t.id ? 'is-on' : ''}`}
                onMouseEnter={() => audio.ui('hover')}
                onClick={() => {
                  audio.ui('click');
                  setTab(t.id);
                }}
              >
                {t.name()}
                {ready > 0 && <span className="qz-dot">{ready}</span>}
              </button>
            );
          })}
          <span className="mn-gap" />
          <span className="qz-tabs-purse">
            <Purse id="gems" />
          </span>
        </div>
        {tab === 'path' ? <PathPage acc={acc} /> : <PeriodPage key={tab} acc={acc} period={tab} clock={clock} />}
      </div>
    </MenuScreen>
  );
}

// ------------------------------------------------------- Path of the Raider

function PathPage({ acc }: { acc: Account }) {
  const cur = pathCurrent(acc);
  if (!cur) {
    return (
      <div className="mn-empty qz-path-end">
        <Icon name="gl_crown" scale={6} />
        <p>{t('You have walked the whole Path of the Raider. New chapters come with later milestones.')}</p>
      </div>
    );
  }
  const { chapter, step } = cur;
  const steps = chapter.steps;
  const at = steps.indexOf(step);
  const value = measure(acc, step.goal.measure);
  const ready = value >= step.goal.target;
  return (
    <div className="qz-path">
      <section className="qz-steps mn-pane">
        <div className="mn-label">{t('Chapter {n} of {total}', { n: roman(PATH.indexOf(chapter) + 1), total: roman(PATH.length) })}</div>
        <div className="qz-chapter">{t(chapter.name)}</div>
        <ol className="qz-step-list">
          {steps.map((s, i) => (
            <li key={s.id} className={i < at ? 'is-done' : i === at ? 'is-now' : ''}>
              <span className="qz-step-mark">{i < at ? <Icon name="check" scale={2} /> : i + 1}</span>
              <span className="qz-step-name">{t(s.name)}</span>
              <span className="qz-step-reward">
                {s.champion && <ChampionReward id={s.champion} />}
                {s.artifact && <ArtifactReward id={s.artifact} />}
                <Reward drops={s.reward} />
              </span>
            </li>
          ))}
        </ol>
      </section>
      <div className="qz-path-side">
        <section className={`qz-now mn-pane ${ready ? 'is-ready' : ''}`}>
          <div className="mn-label">{t('Step {n} of {total}', { n: at + 1, total: steps.length })}</div>
          <div className="qz-now-name">{t(step.name)}</div>
          <p className="qz-now-hint">{t(step.hint)}</p>
          <GoalBar value={value} target={step.goal.target} measure={step.goal.measure} />
          <div className="qz-now-foot">
            <span className="mn-label">{t('Reward')}</span>
            <Reward drops={step.reward} big />
            {step.champion && <ChampionReward id={step.champion} />}
            {step.artifact && <ArtifactReward id={step.artifact} />}
            <span className="mn-gap" />
            <Button silent className={ready ? 'hz-go' : 'is-off'} onClick={(e) => claimPathStep(e.currentTarget)}>
              {ready ? t('Claim') : t('Not yet')}
            </Button>
          </div>
        </section>
        <Finale step={steps[steps.length - 1]} left={steps.length - 1 - at} chapter={PATH.indexOf(chapter)} />
      </div>
    </div>
  );
}

/** Rows on the road: the finished chapters as one, this chapter, the next ones. */
const ROAD_ROWS = 4;

/** What the end of the chapter brings (a champion or an artifact on a plate, or its reward), and the chapters around it. */
function Finale({ step, left, chapter }: { step: PathStep; left: number; chapter: number }) {
  const def = step.champion ? CHAMPION_BY_ID[step.champion] : undefined;
  const art = step.artifact ? ARTIFACTS[step.artifact] : undefined;
  const when = left === 0 ? t('This is the last step of the chapter.') : tn(left, '{n} more step after this one.', '{n} more steps after this one.');
  // The finished chapters fold into one row, so the road keeps its height as the Path grows.
  const ahead = PATH.slice(chapter, chapter + ROAD_ROWS - (chapter > 0 ? 1 : 0));
  const later = PATH.length - chapter - ahead.length;
  return (
    <section className="qz-finale mn-pane">
      <div className="mn-label">{t('End of the chapter')}</div>
      {def ? (
        <div className="qz-finale-body">
          <div className="qz-plate" style={{ backgroundImage: `url(${plateUrl(def.rarity)})` }}>
            <ChampionSprite def={def} dir="south" scale={6} />
          </div>
          <div className="qz-finale-text">
            <div className={`qz-finale-name rar-${def.rarity}`}>{t(def.name)}</div>
            <div className="qz-finale-title">
              {t(def.title)} · {RARITY_INFO[def.rarity].name}
            </div>
            <p>{t('Joins your banner when the chapter ends. No shard can call {name}.', { name: t(def.name) })}</p>
            <p className="dim">{when}</p>
          </div>
        </div>
      ) : art ? (
        <div className="qz-finale-body">
          <Tip tip={<ArtifactTip id={art.id} />}>
            <div className="qz-plate qz-plate-art" style={{ backgroundImage: `url(${plateUrl(art.rarity)})` }}>
              <Icon name={art.icon} scale={8} />
            </div>
          </Tip>
          <div className="qz-finale-text">
            <div className={`qz-finale-name rar-${art.rarity}`}>{t(art.name)}</div>
            <div className="qz-finale-title">{t('{rarity} artifact, with the last step’s reward', { rarity: GEAR_RARITY_NAME[art.rarity] })}</div>
            <ArtifactEffects def={art} />
            <p className="dim">{when}</p>
          </div>
        </div>
      ) : (
        <div className="qz-finale-body">
          <Reward drops={step.reward} big className="qz-finale-reward" />
          <div className="qz-finale-text">
            <p>{t('Waits at the end of the chapter, with the last step: {step}.', { step: t(step.name).toLowerCase() })}</p>
            <p className="dim">{when}</p>
          </div>
        </div>
      )}
      <div className="qz-road">
        <div className="mn-label">
          {t('The road ahead')}
          {later > 0 && <span className="mn-label-note">{t('then {n} more', { n: later })}</span>}
        </div>
        {chapter > 0 && (
          <div className="qz-road-row is-done">
            <span className="qz-road-num">
              <Icon name="check" scale={2} />
            </span>
            <span className="qz-road-name">{chapter === 1 ? t(PATH[0].name) : t('Chapters I–{last}', { last: roman(chapter) })}</span>
            <span className="qz-road-reward">{t('Done')}</span>
          </div>
        )}
        {ahead.map((c, k) => {
          const last = c.steps[c.steps.length - 1];
          return (
            <div key={c.id} className={`qz-road-row ${k === 0 ? 'is-now' : ''}`}>
              <span className="qz-road-num">{roman(chapter + k + 1)}</span>
              <span className="qz-road-name">{t(c.name)}</span>
              <span className="qz-road-reward">{last.champion ? <ChampionReward id={last.champion} /> : last.artifact ? <ArtifactReward id={last.artifact} /> : <Reward drops={last.reward} />}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ------------------------------------------------------------ daily, weekly

function PeriodPage({ acc, period, clock }: { acc: Account; period: Period; clock: Clock }) {
  const set = QUEST_SETS[period];
  const claimed = questsClaimed(acc, period);
  const all = set.need >= set.quests.length;
  const opened = acc.quests[period].chest;
  const canOpen = chestReady(acc, period);
  const ready = set.quests.filter((q) => questReady(acc, period, q)).length;
  const day = period === 'day';
  return (
    <div className="qz-period">
      <section className={`qz-chest mn-pane ${canOpen ? 'is-ready' : opened ? 'is-open' : ''}`}>
        <Icon name="chest" scale={6} className="qz-chest-art" />
        <div className="qz-chest-text">
          <div className="mn-label">{day ? t('Daily chest') : t('Weekly chest')}</div>
          <div className="qz-chest-what">
            {opened
              ? day
                ? t('Opened. A new chest comes with the next day.')
                : t('Opened. A new chest comes with the next week.')
              : canOpen
                ? all
                  ? t('Every quest is claimed. Open it!')
                  : t('{n} quests are claimed. Open it!', { n: set.need })
                : all
                  ? t('Claim all {n} quests to open it.', { n: set.quests.length })
                  : t('Claim any {n} of the {total} quests to open it.', { n: set.need, total: set.quests.length })}
          </div>
          <div className="qz-chest-bar">
            <Bar value={Math.min(1, claimed / set.need)} color={opened ? 'var(--panel3)' : 'var(--ember3)'} height={12} />
            <span>
              {Math.min(claimed, set.need)} / {set.need}
            </span>
          </div>
        </div>
        <Reward drops={set.chest} big />
        <div className="qz-chest-act">
          {opened ? (
            <span className="qz-claimed">
              <Icon name="check" scale={2} /> {t('Opened')}
            </span>
          ) : (
            <Button silent className={canOpen ? 'hz-go' : 'is-off'} onClick={(e) => claimChest(e.currentTarget, period)}>
              {t('Open')}
            </Button>
          )}
        </div>
      </section>
      <div className="mn-toolbar qz-period-bar">
        <span className="mn-label">
          {day ? t('Resets at midnight') : t('Resets on Monday at midnight')} · <b>{fmtUntil(msUntil(clock, period))}</b>
        </span>
        <span className="mn-gap" />
        {ready > 1 && (
          <Button silent small onClick={(e) => claimAllQuests(e.currentTarget, period)}>
            {t('Claim all ({n})', { n: ready })}
          </Button>
        )}
      </div>
      <div className="qz-list">
        {set.quests.map((q) => (
          <GoalRow
            key={q.id}
            name={t(q.name)}
            note={TRAINING_NOTE[QUEST_TRAINING_TALLY[q.tally] ?? '']?.()}
            measure={q.tally}
            value={questValue(acc, period, q)}
            target={q.target}
            reward={q.reward}
            claimed={questClaimed(acc, period, q.id)}
            onClaim={(el) => claimQuest(el, period, q.id)}
          />
        ))}
      </div>
    </div>
  );
}
