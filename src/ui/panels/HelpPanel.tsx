import { useState } from 'react';
import { audio } from '@/audio/audio';
import { FEATURES, featureLock } from '@/data/features';
import { GUIDES, TIPS, TUTORIAL, type GuideStep } from '@/data/tutorial';
import { useGame } from '@/game/store';
import { t } from '@/game/text';
import { Button, Icon } from '../kit';
import { lockText } from '../SideMenu';
import { Credits } from '../title/panels';
import { Tip } from '../tooltip';
import { fill } from '../tutorial/Tutorial';
import { TOOLS, closeModal, openModal } from '../uiStore';
import { Modal } from './Modal';

type Tab = 'guide' | 'keys' | 'credits';

const tabs = (): { id: Tab; name: string }[] => [
  { id: 'guide', name: t('Guide') },
  { id: 'keys', name: t('Keys') },
  { id: 'credits', name: t('Credits') },
];

interface Topic {
  id: string;
  name: string;
  icon: string;
  lead?: string;
  entries: GuideStep[];
}

/** Everything the tour, the menu guides and the tips explain, to read again at any time. */
function topics(name: string): Topic[] {
  const feature = (id: string) => FEATURES.find((f) => f.id === id);
  const shown = (e: GuideStep) => ({ title: t(e.title), text: t(e.text) });
  return [
    { id: 'basics', name: t('The basics'), icon: 'menu_battle', entries: TUTORIAL.map((s) => ({ title: fill(t(s.title), name), text: fill(t(s.text), name) })) },
    ...Object.entries(GUIDES).flatMap(([id, entries]) => {
      const f = feature(id);
      return f ? [{ id, name: t(f.name), icon: f.icon, lead: t(f.desc), entries: entries.map(shown) }] : [];
    }),
    { id: 'more', name: t('Good to know'), icon: 'gl_star', entries: Object.values(TIPS).filter((tip) => !GUIDES[tip.id]).map(shown) },
  ];
}

const keys = (): [string, string][] => [
  [t('Space'), t('Pause the battle, or go on')],
  ['1  2  3', t('Battle speed, once it is unlocked')],
  ['A', t('Auto skills on or off')],
  ['R', t('Head out again after the squad was beaten')],
  ['M', t('Sound on or off')],
  ['F', t('Fullscreen')],
  ['H', t('This help')],
  [t('Esc'), t('Close a window or menu')],
];

const mouse = (): [string, string][] => [
  [t('Hover'), t('Anything in the game tells you what it does')],
  [t('Click an enemy'), t('The squad attacks it first')],
  [t('Click a skill'), t('With Auto skills off: the raider casts it on their next turn')],
  [t('Drag a champion'), t('Arrange the squad, or a raid formation')],
  [t('Shift + click'), t('Skill Tree: learn every rank of a star')],
  [t('Right-click'), t('Skill Tree: take a rank back. Raids: empty a place')],
];

function GuideTab() {
  const name = useGame((s) => s.player.name);
  const level = useGame((s) => s.player.level);
  const list = topics(name);
  const [id, setId] = useState(list[0].id);
  const topic = list.find((t) => t.id === id) ?? list[0];
  const lock = featureLock(topic.id, level);
  return (
    <div className="help-guide">
      <nav className="help-topics">
        {list.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`help-topic ${t.id === topic.id ? 'is-on' : ''}`}
            onMouseEnter={() => audio.ui('hover')}
            onClick={() => {
              audio.ui('click');
              setId(t.id);
            }}
          >
            <Icon name={t.icon} scale={2} />
            <span>{t.name}</span>
          </button>
        ))}
      </nav>
      <div className="help-page" key={topic.id}>
        {topic.lead && <p className="help-lead">{topic.lead}</p>}
        {lock && <p className="accent-text">{lockText(lock)}</p>}
        {topic.entries.map((e) => (
          <section key={e.title} className="help-entry">
            <h3>{e.title}</h3>
            <p>{e.text}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

function KeyList({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <section className="help-keys-col">
      <div className="mn-label">{title}</div>
      {rows.map(([key, what]) => (
        <div key={key} className="help-key">
          <kbd>{key}</kbd>
          <span>{what}</span>
        </div>
      ))}
    </section>
  );
}

/** Help (key H): the guide to every part of the game, the keys and the credits. */
export function HelpPanel() {
  const [tab, setTab] = useState<Tab>('guide');
  const started = useGame((s) => s.flags.started);
  const replayTour = useGame((s) => s.replayTour);
  return (
    <Modal title={t('Help')} width={1320}>
      <div className="help">
        <div className="mn-tabs">
          {tabs().map((t) => (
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
              {t.name}
            </button>
          ))}
          <span className="mn-gap" />
          {started && (
            <Tip tip={<p>{t('The guided tour of the battle screen, the Summoning Gate and the Raiders, again from its first step.')}</p>}>
              <Button
                small
                kind="iron"
                onClick={() => {
                  replayTour();
                  closeModal();
                }}
              >
                {t('Replay the tour')}
              </Button>
            </Tip>
          )}
          {TOOLS && (
            <Tip tip={<p>Shortcuts around the normal progression, for testing (key T).</p>}>
              <Button small kind="iron" onClick={() => openModal({ kind: 'tools' })}>
                Testing tools
              </Button>
            </Tip>
          )}
        </div>
        {tab === 'guide' && <GuideTab />}
        {tab === 'keys' && (
          <div className="help-keys">
            <KeyList title={t('Keys')} rows={TOOLS ? [...keys(), ['T', 'Testing tools']] : keys()} />
            <KeyList title={t('Mouse')} rows={mouse()} />
          </div>
        )}
        {tab === 'credits' && (
          <div className="help-credits">
            <Credits />
          </div>
        )}
      </div>
    </Modal>
  );
}
