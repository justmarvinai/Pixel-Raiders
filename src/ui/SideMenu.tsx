import { audio } from '@/audio/audio';
import { FEATURES, featureLock, featureOpen, type FeatureDef } from '@/data/features';
import { RAID_KEYS } from '@/data/raids';
import { EVENT_SHARDS, SHARDS } from '@/data/summon';
import { GUIDES, GUIDE_SEEN, TUTORIAL_DONE } from '@/data/tutorial';
import { challengesReady, eventTiersReady, questsReady } from '@/engine/quests';
import { raidKeys } from '@/engine/raids';
import { useGame } from '@/game/store';
import { useAccount } from './heroes/parts';
import { Icon } from './kit';
import { useClock } from './rewards';
import { Tip } from './tooltip';
import { openFeature, openModal } from './uiStore';

type Lock = ReturnType<typeof featureLock>;

/** What a badge on a menu counts, in words. */
const BADGE_TEXT: Record<string, (n: number) => string> = {
  inventory: (n) => `${n} new item${n > 1 ? 's' : ''}`,
  quests: (n) => `${n} reward${n > 1 ? 's' : ''} to claim`,
  challenges: (n) => `${n} challenge${n > 1 ? 's' : ''} to claim`,
  events: (n) => `${n} event reward${n > 1 ? 's' : ''} to claim`,
  skilltree: (n) => `${n} Skill Point${n > 1 ? 's' : ''} to spend`,
  summon: (n) => `${n} gift shard${n > 1 ? 's' : ''} to break`,
  raids: (n) => `Raid Keys full (${n}/${RAID_KEYS.max}): spend one so the next starts coming`,
};

/** Badges: new gear and artifacts in the Inventory, rewards waiting in Quests, Challenges and Events, Skill Points to spend and gift shards to break. */
function useBadges(): Record<string, number> {
  const acc = useAccount();
  const raids = useGame((s) => s.raids);
  const clock = useClock();
  const keys = raidKeys(raids, clock.now).keys;
  const fresh = acc.gear.reduce((n, g) => n + (g.fresh ? 1 : 0), 0) + acc.artifacts.reduce((n, a) => n + (a.fresh ? 1 : 0), 0);
  return {
    inventory: fresh,
    quests: questsReady(acc, featureOpen('quests', acc.player.level)),
    challenges: challengesReady(acc),
    events: eventTiersReady(acc),
    skilltree: featureOpen('skilltree', acc.player.level) ? acc.currencies.skill_point : 0,
    summon: EVENT_SHARDS.reduce((n, id) => n + (acc.currencies[SHARDS[id].currency] ?? 0), 0),
    // Only when full: that is when waiting starts to waste keys.
    raids: featureOpen('raids', acc.player.level) && keys >= RAID_KEYS.max ? keys : 0,
  };
}

/** Why a feature is closed, in words. */
export function lockText(lock: Lock): string {
  if (!lock) return '';
  return 'level' in lock ? `Unlocks at Commander level ${lock.level}.` : `Arrives with Milestone ${lock.milestone}.`;
}

/** Open menus with a first-visit guide still to read: marked New until then (and not while tips are off). */
function useFresh(): (id: string) => boolean {
  const seen = useGame((s) => s.flags.tips);
  const on = useGame((s) => s.settings.tips && s.flags.tutorial === TUTORIAL_DONE);
  return (id) => on && !!GUIDES[id] && !seen.includes(GUIDE_SEEN(id));
}

function Entry({ f, lock, badge = 0, fresh = false }: { f: FeatureDef; lock: Lock; badge?: number; fresh?: boolean }) {
  const frame = lock ? 'menu_locked' : badge > 0 ? 'menu_badge' : 'menu';
  return (
    <Tip
      block
      tip={
        <>
          <b>{f.name}</b>
          <p>{f.desc}</p>
          {lock && <p className="dim">{lockText(lock)}</p>}
          {badge > 0 && <p className="accent-text">{BADGE_TEXT[f.id]?.(badge) ?? `${badge} new`}</p>}
          {fresh && <p className="accent-text">New: a short guide shows you around the first time you open it.</p>}
        </>
      }
    >
      <button
        type="button"
        data-tut={`menu-${f.id}`}
        className={`menu-item fx-${frame} ${lock ? 'is-locked' : ''}`}
        onMouseEnter={() => audio.ui('hover')}
        onClick={() => {
          audio.ui(lock ? 'error' : 'click');
          if (lock) openModal({ kind: 'locked', feature: f.id });
          else openFeature(f.id);
        }}
      >
        <span className="menu-icon">
          <Icon name={f.icon} scale={2} />
          {lock && (
            <span className="menu-lock">
              <Icon name="lock" scale={2} />
            </span>
          )}
        </span>
        <span className="menu-text">
          <span className="menu-label">{f.name}</span>
          {lock && <span className="menu-when">{'level' in lock ? `Opens at Lv ${lock.level}` : `Milestone ${lock.milestone}`}</span>}
          {fresh && <span className="menu-when is-new">New</span>}
        </span>
        {badge > 0 && (
          <span className="menu-badge fx-badge">
            <span className="num">{badge > 99 ? '99+' : badge}</span>
          </span>
        )}
      </button>
    </Tip>
  );
}

/** The side menu's groups, top to bottom: the squad, the daily goals, the trader and the raids. */
const GROUPS: string[][] = [
  ['heroes', 'summon', 'inventory', 'skilltree'],
  ['quests', 'challenges', 'events'],
  ['merchant', 'raids'],
];

/**
 * Every menu on a forged blade along the left edge, in three groups. What is still
 * locked stays in its place, hatched, with the level that opens it; a round badge
 * on a blade's tip counts what waits inside.
 */
export function SideMenu() {
  const level = useGame((s) => s.player.level);
  const badges = useBadges();
  const fresh = useFresh();
  const byId = new Map(FEATURES.map((f) => [f.id, f]));
  const listed = new Set(GROUPS.flat());
  // anything not placed in a group goes at the end, so a new feature is never lost
  const groups = [...GROUPS, FEATURES.filter((f) => !listed.has(f.id)).map((f) => f.id)].filter((g) => g.length);
  return (
    <nav className="sidemenu">
      {groups.map((g, i) => (
        <div key={i} className="sidemenu-group">
          {g.map((id) => {
            const f = byId.get(id);
            if (!f) return null;
            const lock = featureLock(f.id, level);
            return <Entry key={f.id} f={f} lock={lock} badge={lock ? 0 : (badges[f.id] ?? 0)} fresh={!lock && fresh(f.id)} />;
          })}
        </div>
      ))}
    </nav>
  );
}
