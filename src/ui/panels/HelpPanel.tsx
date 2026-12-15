import { useState } from 'react';
import { audio } from '@/audio/audio';
import { FEATURES, featureLock } from '@/data/features';
import { GUIDES, TIPS, TUTORIAL, type GuideStep } from '@/data/tutorial';
import { useGame } from '@/game/store';
import { Button, Icon } from '../kit';
import { lockText } from '../SideMenu';
import { Credits } from '../title/panels';
import { Tip } from '../tooltip';
import { fill } from '../tutorial/Tutorial';
import { TOOLS, closeModal, openModal } from '../uiStore';
import { Modal } from './Modal';

type Tab = 'guide' | 'keys' | 'credits';

const TABS: { id: Tab; name: string }[] = [
  { id: 'guide', name: 'Guide' },
  { id: 'keys', name: 'Keys' },
  { id: 'credits', name: 'Credits' },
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
  return [
    { id: 'basics', name: 'The basics', icon: 'menu_battle', entries: TUTORIAL.map((s) => ({ title: fill(s.title, name), text: fill(s.text, name) })) },
    ...Object.entries(GUIDES).flatMap(([id, entries]) => {
      const f = feature(id);
      return f ? [{ id, name: f.name, icon: f.icon, lead: f.desc, entries }] : [];
    }),
    { id: 'more', name: 'Good to know', icon: 'gl_star', entries: Object.values(TIPS).filter((t) => !GUIDES[t.id]) },
  ];
}

const KEYS: [string, string][] = [
  ['Space', 'Pause the battle, or go on'],
  ['1  2  3', 'Battle speed, once it is unlocked'],
  ['A', 'Auto skills on or off'],
  ['R', 'Head out again after the squad was beaten'],
  ['M', 'Sound on or off'],
  ['F', 'Fullscreen'],
  ['H', 'This help'],
  ['Esc', 'Close a window or menu'],
];

const MOUSE: [string, string][] = [
  ['Hover', 'Anything in the game tells you what it does'],
  ['Click an enemy', 'The squad attacks it first'],
  ['Click a skill', 'With Auto skills off: the raider casts it on their next turn'],
  ['Drag a champion', 'Arrange the squad, or a raid formation'],
  ['Shift + click', 'Skill Tree: learn every rank of a star'],
  ['Right-click', 'Skill Tree: take a rank back. Raids: empty a place'],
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
    <Modal title="Help" width={1320}>
      <div className="help">
        <div className="mn-tabs">
          {TABS.map((t) => (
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
            <Tip tip={<p>The guided tour of the battle screen, the Summoning Gate and the Raiders, again from its first step.</p>}>
              <Button
                small
                kind="iron"
                onClick={() => {
                  replayTour();
                  closeModal();
                }}
              >
                Replay the tour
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
            <KeyList title="Keys" rows={TOOLS ? [...KEYS, ['T', 'Testing tools']] : KEYS} />
            <KeyList title="Mouse" rows={MOUSE} />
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
