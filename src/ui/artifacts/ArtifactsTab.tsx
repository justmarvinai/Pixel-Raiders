import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { ARTIFACTS, ARTIFACT_ORDER, ARTIFACT_RARITIES, ARTIFACT_RULES, type ArtifactId, type ArtifactRarity } from '@/data/artifacts';
import { CHAMPIONS, CHAMPION_BY_ID } from '@/data/champions';
import { ARTIFACT_SFX } from '@/data/fx';
import { artifactSellValue, wearArtifactCheck } from '@/engine/account';
import type { ArtifactItem } from '@/engine/artifacts';
import { championPower } from '@/engine/stats';
import { fmt, pct } from '@/game/format';
import { useGame } from '@/game/store';
import { say, t } from '@/game/text';
import { Button, ChampionSprite, Icon } from '../kit';
import { Tip } from '../tooltip';
import { refuse, useAccount, useTreeTotals } from '../heroes/parts';
import { GEAR_RARITY_NAME } from '../heroes/text';
import { BackLink } from '../menu/Menu';
import { Select, Toggle, type Option } from '../menu/Select';
import { T } from '../text';
import { LinkButton } from '../gear/HeroGear';
import type { Notice } from '../gear/ItemPanel';
import { Compare, Delta, useWornBy } from '../gear/parts';
import { wearSound } from './ArtifactPicker';
import { ArtifactEffects, ArtifactTile, ArtifactTip, useArtifactBy, useArtifactSource } from './parts';

type SortKey = 'newest' | 'rarity' | 'name';
// The option lists are built when shown, so their names are in the player's language.
const sortOptions = (): Option<SortKey>[] => [
  { id: 'newest', name: t('Newest') },
  { id: 'rarity', name: t('Rarity') },
  { id: 'name', name: t('Name') },
];
const rarityOptions = (): Option<ArtifactRarity | 'all'>[] => [{ id: 'all', name: t('All') }, ...[...ARTIFACT_RARITIES].reverse().map((r) => ({ id: r, name: GEAR_RARITY_NAME[r], icon: <span className={`hz-gem is-${r}`} /> }))];
const rank = (id: ArtifactId) => ARTIFACT_RARITIES.indexOf(ARTIFACTS[id].rarity);
/** Worth a second click before selling. */
const precious = (a: ArtifactItem) => ARTIFACTS[a.def].rarity !== 'rare';

/** Nothing selected: what artifacts are, where they come from, and every kind there is. */
function Codex() {
  const artifacts = useGame((s) => s.artifacts);
  const source = useArtifactSource();
  const found = new Set(artifacts.map((a) => a.def));
  const chance = ARTIFACT_RULES.chance;
  return (
    <div className="ip ip-guide mn-pane ac">
      <h3>{t('Artifacts')}</h3>
      <p>
        {t('A champion with {n} blue stars can wear one artifact beside its gear. Each gives one or two strong boons and takes something back with one or two banes, so the right one depends on the champion, its gear and the rest of the squad. Artifacts never level up.', { n: ARTIFACT_RULES.awaken })}
      </p>
      <p>
        {source} {t('From {low} in the smallest chest to {high} in the chest of a kill.', { low: pct(chance[0]), high: pct(chance[chance.length - 1]) })}
      </p>
      <p className="accent-text">{t('Pick an artifact on the left to look after it.')}</p>
      <h3>
        {t('Codex')} <span className="dim ac-count">{t('{found} / {total} found', { found: found.size, total: ARTIFACT_ORDER.length })}</span>
      </h3>
      <div className="ac-grid">
        {ARTIFACT_ORDER.map((id) => {
          const def = ARTIFACTS[id];
          const have = found.has(id);
          return (
            <Tip key={id} tip={<ArtifactTip id={id} note={<p className={have ? 'accent-text' : 'dim'}>{have ? t('In your collection.') : t('Not found yet.')}</p>} />}>
              <span className={`ac-cell is-${def.rarity} ${have ? '' : 'is-missing'}`} onMouseEnter={() => audio.ui('hover')}>
                <Icon name={def.icon} scale={3} />
              </span>
            </Tip>
          );
        })}
      </div>
    </div>
  );
}

/** Who could wear it: champions with enough blue stars, the squad first, with what it would do to their power. */
function ChooseWearer({ item, onDone }: { item: ArtifactItem; onDone: () => void }) {
  const heroes = useGame((s) => s.heroes);
  const team = useGame((s) => s.team);
  const acc = useAccount();
  const worn = useWornBy();
  const arts = useArtifactBy();
  const tree = useTreeTotals();
  const ready = CHAMPIONS.filter((c) => heroes[c.id] && c.id !== item.owner && heroes[c.id].awaken >= ARTIFACT_RULES.awaken);
  const rows = ready
    .map((def) => {
      const p = heroes[def.id];
      const mine = worn[def.id] ?? [];
      const now = championPower(def, p, mine, tree, arts[def.id]);
      return { def, p, mine, now, gain: championPower(def, p, mine, tree, item.def) - now, slot: team.indexOf(def.id), check: wearArtifactCheck(acc, item.id, def.id) };
    })
    .sort((a, b) => Number(b.slot >= 0) - Number(a.slot >= 0) || (a.slot >= 0 && b.slot >= 0 ? a.slot - b.slot : b.gain - a.gain));

  const wear = (heroId: string, el: HTMLElement) => {
    if (!useGame.getState().wearArtifact(item.id, heroId)) return refuse(el);
    wearSound();
    onDone();
  };

  return (
    <div className="ip-choose">
      <div className="ip-choose-head">
        <BackLink onClick={onDone}>{t('Back')}</BackLink>
        <span>{item.owner ? t('Move to…') : t('Wear on…')}</span>
        <span className="dim">{t('Power change if they wear it')}</span>
      </div>
      <div className="ip-choose-list">
        {rows.map(({ def, p, mine, now, gain, slot, check }) => (
          <Tip
            key={def.id}
            block
            tip={
              check.ok ? (
                <Compare def={def} p={p} before={mine} after={mine} artifact={arts[def.id]} to={item.def} title={t('{name} with {item}', { name: t(def.name), item: t(ARTIFACTS[item.def].name) })} />
              ) : (
                <>
                  <b>{t(def.name)}</b>
                  <p className="hz-reason">{say(check.reason)}</p>
                </>
              )
            }
          >
            <button type="button" className={`ip-choose-row ${check.ok ? '' : 'is-off'}`} onMouseEnter={() => audio.ui('hover')} onClick={(e) => wear(def.id, e.currentTarget)}>
              <ChampionSprite def={def} scale={2} />
              <span className={`ip-choose-name rar-${def.rarity}`}>{t(def.name)}</span>
              <span className="dim">{t('Lv {level}', { level: p.level })}</span>
              {slot >= 0 ? <span className="ip-squad-tag">{t('Squad {n}', { n: slot + 1 })}</span> : <span />}
              <span className="ip-choose-power">
                <Icon name="power" scale={2} />
                {fmt(now)}
              </span>
              <Delta v={gain} />
            </button>
          </Tip>
        ))}
        {rows.length === 0 && <p className="dim ip-choose-none">{item.owner ? t('No other champion has {n} blue stars yet. Awaken one on its Overview tab in Raiders.', { n: ARTIFACT_RULES.awaken }) : t('No champion has {n} blue stars yet. Awaken one on its Overview tab in Raiders.', { n: ARTIFACT_RULES.awaken })}</p>}
      </div>
    </div>
  );
}

/** One artifact in full: what it does, who wears it, locking and selling. */
function ArtifactPanel({ item, onNotice }: { item: ArtifactItem; onNotice: (n: Notice) => void }) {
  const g = useGame.getState;
  const [choosing, setChoosing] = useState(false);
  const [armed, setArmed] = useState(false);
  const def = ARTIFACTS[item.def];
  const owner = item.owner ? CHAMPION_BY_ID[item.owner] : null;
  const gold = artifactSellValue(item.def);
  const blocked = item.locked ? t('Locked artifacts cannot be sold. Unlock it first.') : owner ? t('{name} is wearing it. Take it off first.', { name: t(owner.name) }) : null;

  useEffect(() => {
    setChoosing(false);
    setArmed(false);
    if (item.fresh) g().seeArtifacts([item.id]);
  }, [item.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 3000);
    return () => window.clearTimeout(t);
  }, [armed]);

  const doLock = () => {
    g().lockArtifact(item.id, !item.locked);
    audio.sfx(ARTIFACT_SFX.lock, { volume: 0.8 });
    audio.ui('tick');
  };
  const doRemove = () => {
    if (!g().removeArtifact(item.id)) return;
    audio.sfx(ARTIFACT_SFX.remove, { volume: 0.8 });
    audio.ui('close', 0.6);
  };
  const sell = (el: HTMLElement) => {
    if (blocked) return refuse(el);
    if (precious(item) && !armed) {
      audio.ui('mark');
      setArmed(true);
      return;
    }
    const got = g().sellArtifacts([item.id]);
    audio.sfx(ARTIFACT_SFX.sell, { volume: 0.8 });
    audio.ui('coin');
    onNotice({ icon: 'gold', text: t('Sold {item} for {gold} Gold', { item: t(def.name), gold: fmt(got) }) });
  };

  return (
    <div className="ip mn-pane">
      <div className="ip-head">
        <div className={`ip-art ap-art is-${def.rarity}`}>
          <Icon name={def.icon} scale={9} />
        </div>
        <div className="ip-id">
          <div className={`ip-name rar-${def.rarity}`}>{t(def.name)}</div>
          <div className="ip-kind">
            {t('{rarity} artifact', { rarity: GEAR_RARITY_NAME[def.rarity] })}{def.places && def.places > 1 ? ` · ${t('fills {n} places', { n: def.places })}` : ''}
          </div>
          <p className="ar-lore ap-lore">“{t(def.lore)}”</p>
        </div>
        <Tip
          tip={
            <>
              <b>{item.locked ? t('Unlock') : t('Lock')}</b>
              <p>{t('Locked artifacts cannot be sold.')}</p>
            </>
          }
        >
          <button type="button" className={`icon-btn f-plate ip-lock ${item.locked ? 'is-on' : ''}`} onMouseEnter={() => audio.ui('hover')} onClick={doLock}>
            <Icon name="lock" scale={2} />
          </button>
        </Tip>
      </div>

      <div className="ip-owner">
        {owner ? (
          <>
            <ChampionSprite def={owner} scale={2} />
            <span>
              <T text="Worn by {name}" values={{ name: <span className={`rar-${owner.rarity}`}>{t(owner.name)}</span> }} />
            </span>
          </>
        ) : (
          <span className="dim">{t('In the collection: nobody wears it.')}</span>
        )}
        <span className="mn-gap" />
        {owner && (
          <LinkButton tip={t('Take it off: it goes back to the collection.')} onClick={doRemove}>
            {t('Remove')}
          </LinkButton>
        )}
        {!choosing && (
          <Button small kind="iron" onClick={() => setChoosing(true)}>
            {owner ? t('Move to…') : t('Wear on…')}
          </Button>
        )}
      </div>

      {choosing ? (
        <ChooseWearer item={item} onDone={() => setChoosing(false)} />
      ) : (
        <div className="ap-body">
          <h3>{t('What it does')}</h3>
          <ArtifactEffects def={def} className="ap-fx" />
          <h3>{t('Who wears it well')}</h3>
          <p className="ap-hint">{t(def.hint)}</p>
        </div>
      )}

      <div className="ip-foot">
        <span className="ip-hint dim">{blocked ?? t('Artifact changes reach the battle from the next wave.')}</span>
        <Tip
          tip={
            <>
              <b>{t('Sell')}</b>
              <p>{t('Turn the artifact into gold for good.')}</p>
              {blocked && <p className="hz-reason">{blocked}</p>}
            </>
          }
        >
          <Button small silent kind={armed ? 'red' : 'ember'} className={blocked ? 'is-off' : ''} onClick={(e) => sell(e.currentTarget)}>
            {armed ? t('Sure? Sell') : t('Sell')} <Icon name="gold" scale={2} /> {fmt(gold)}
          </Button>
        </Tip>
      </div>
    </div>
  );
}

/**
 * The Artifacts tab of the Inventory: the collection on the left (worn ones
 * included), one artifact or the codex on the right. `tabs` is the menu's tab
 * row, shown above the collection.
 */
export function ArtifactsTab({ tabs, focus, onNotice }: { tabs: ReactNode; focus: number | null; onNotice: (n: Notice) => void }) {
  const artifacts = useGame((s) => s.artifacts);
  const [selected, setSelected] = useState<number | null>(focus);
  const [seen, setSeen] = useState(focus);
  const [rarity, setRarity] = useState<ArtifactRarity | 'all'>('all');
  const [sort, setSort] = useState<SortKey>('newest');
  const [hideWorn, setHideWorn] = useState(false);

  // Asked for another artifact while open.
  if (focus !== seen) {
    setSeen(focus);
    if (focus != null) setSelected(focus);
  }

  useEffect(
    () => () => {
      // Everything shown counts as seen once the tab closes.
      const g = useGame.getState();
      g.seeArtifacts(g.artifacts.filter((x) => x.fresh).map((x) => x.id));
    },
    [],
  );

  const list = useMemo(() => {
    const by: Record<SortKey, (a: ArtifactItem, b: ArtifactItem) => number> = {
      newest: (a, b) => b.id - a.id,
      rarity: (a, b) => rank(b.def) - rank(a.def) || ARTIFACT_ORDER.indexOf(a.def) - ARTIFACT_ORDER.indexOf(b.def),
      name: (a, b) => ARTIFACTS[a.def].name.localeCompare(ARTIFACTS[b.def].name),
    };
    return artifacts.filter((a) => (rarity === 'all' || ARTIFACTS[a.def].rarity === rarity) && !(hideWorn && a.owner)).sort((a, b) => by[sort](a, b) || b.id - a.id);
  }, [artifacts, rarity, sort, hideWorn]);

  const item = selected != null ? artifacts.find((a) => a.id === selected) : undefined;
  const worn = artifacts.filter((a) => a.owner).length;
  const filtered = rarity !== 'all' || hideWorn;

  return (
    <>
      <div className="inv-bag">
        {tabs}
        <div className="mn-toolbar">
          <Select label={t('Rarity')} all="all" value={rarity} options={rarityOptions()} onChange={setRarity} />
          <span className="mn-gap" />
          <Toggle on={hideWorn} onChange={setHideWorn} tip={t('Hide the artifacts champions are wearing.')}>
            {t('Hide worn')}
          </Toggle>
          <Select label={t('Sort')} value={sort} options={sortOptions()} onChange={setSort} right />
        </div>

        <div className="inv-scroll">
          <div className="inv-grid">
            {list.map((a) => (
              <ArtifactTile
                key={a.id}
                item={a}
                selected={a.id === selected}
                onClick={() => {
                  audio.ui('click');
                  setSelected(a.id);
                }}
              />
            ))}
          </div>
          {list.length === 0 && (
            <div className="mn-empty">
              <p>{artifacts.length === 0 ? t('No artifacts yet. Raid chests hold them.') : t('No artifacts match these filters.')}</p>
              {filtered && (
                <button
                  type="button"
                  className="mn-link"
                  onClick={() => {
                    setRarity('all');
                    setHideWorn(false);
                  }}
                >
                  {t('Clear the filters')}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="inv-foot">
          <Tip
            tip={
              <>
                <b>{t('Collection')}</b>
                <p>{t('Every artifact you own. There is no limit: artifacts never fill the bag.')}</p>
              </>
            }
          >
            <span className="mn-label">
              {t('Artifacts')}{' '}
              <span className="num">
                <b>{artifacts.length}</b>
              </span>
              <span className="dim"> · {t('{n} worn', { n: worn })}</span>
            </span>
          </Tip>
          <span className="mn-gap" />
          {item && (
            <LinkButton
              tip={t('Back to the codex of every artifact.')}
              onClick={() => {
                audio.ui('tick');
                setSelected(null);
              }}
            >
              {t('Codex')}
            </LinkButton>
          )}
        </div>
      </div>

      <div className="inv-side">{item ? <ArtifactPanel item={item} onNotice={onNotice} /> : <Codex />}</div>
    </>
  );
}
