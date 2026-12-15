import { useMemo, useState } from 'react';
import { audio } from '@/audio/audio';
import { ARTIFACTS, ARTIFACT_RARITIES, type ArtifactId } from '@/data/artifacts';
import { CHAMPION_BY_ID } from '@/data/champions';
import { ARTIFACT_SFX } from '@/data/fx';
import { wearArtifactCheck } from '@/engine/account';
import type { ArtifactItem } from '@/engine/artifacts';
import { championPower } from '@/engine/stats';
import { useGame } from '@/game/store';
import { say, t } from '@/game/text';
import { openArtifacts } from '../uiStore';
import { Button, Icon } from '../kit';
import { Tip } from '../tooltip';
import { refuse, useAccount, useTreeTotals } from '../heroes/parts';
import { BackLink } from '../menu/Menu';
import { Select, Toggle } from '../menu/Select';
import { T } from '../text';
import { LinkButton } from '../gear/HeroGear';
import { Compare, Delta, useWorn } from '../gear/parts';
import { ArtifactEffects, ArtifactTile, useArtifactSource } from './parts';

type PickSort = 'power' | 'rarity';
/** Built when shown, so the names are in the player's language. */
const pickSorts = (): { id: PickSort; name: string }[] => [
  { id: 'power', name: t('Power gain') },
  { id: 'rarity', name: t('Rarity') },
];
const rank = (id: ArtifactId) => ARTIFACT_RARITIES.indexOf(ARTIFACTS[id].rarity);

/** Put an artifact on: a flare of magic, and the squad's places may change. */
export function wearSound() {
  audio.sfx(ARTIFACT_SFX.wear, { volume: 0.7 });
  audio.ui('mark', 0.6);
}

/**
 * The artifacts a champion could wear, one row per kind (copies in the
 * collection count as one), with what each would change and why one cannot be
 * worn right now.
 */
export function ArtifactPicker({ heroId, onClose }: { heroId: string; onClose: () => void }) {
  const def = CHAMPION_BY_ID[heroId];
  const p = useGame((s) => s.heroes[heroId]);
  const artifacts = useGame((s) => s.artifacts);
  const acc = useAccount();
  const worn = useWorn(heroId);
  const tree = useTreeTotals();
  const source = useArtifactSource();
  const [withOthers, setWithOthers] = useState(false);
  const [sort, setSort] = useState<PickSort>('power');
  const current = artifacts.find((a) => a.owner === heroId);

  const rows = useMemo(() => {
    if (!def || !p) return [];
    const now = championPower(def, p, worn, tree, current?.def);
    const kinds = new Map<ArtifactId, { item: ArtifactItem; count: number }>();
    const others: { item: ArtifactItem; count: number }[] = [];
    for (const a of artifacts) {
      if (a.owner === heroId) continue;
      if (a.owner) {
        if (withOthers) others.push({ item: a, count: 1 });
        continue;
      }
      const kind = kinds.get(a.def);
      if (kind) kind.count++;
      else kinds.set(a.def, { item: a, count: 1 });
    }
    const list = [...kinds.values(), ...others].map((r) => ({ ...r, gain: championPower(def, p, worn, tree, r.item.def) - now }));
    const by: Record<PickSort, (a: (typeof list)[number], b: (typeof list)[number]) => number> = {
      power: (a, b) => b.gain - a.gain,
      rarity: (a, b) => rank(b.item.def) - rank(a.item.def) || b.gain - a.gain,
    };
    return list.sort((a, b) => by[sort](a, b) || Number(!!a.item.owner) - Number(!!b.item.owner));
  }, [artifacts, heroId, withOthers, def, p, worn, tree, current, sort]);

  if (!def || !p) return null;

  const wear = (item: ArtifactItem, el: HTMLElement) => {
    if (!useGame.getState().wearArtifact(item.id, heroId)) return refuse(el);
    wearSound();
  };
  const remove = () => {
    if (!current || !useGame.getState().removeArtifact(current.id)) return;
    audio.sfx(ARTIFACT_SFX.remove, { volume: 0.8 });
  };

  return (
    <div className="hc-tab gp ap">
      <div className="mn-toolbar">
        <BackLink onClick={onClose}>{t('All gear')}</BackLink>
        <span className="gp-title">
          <Icon name="slot_artifact" scale={2} />
          <span>
            <T text="Artifact for {name}" values={{ name: <b className={`rar-${def.rarity}`}>{t(def.name)}</b> }} />
          </span>
        </span>
        <span className="mn-gap" />
        <Toggle on={withOthers} onChange={setWithOthers} tip={t('Also list artifacts other champions wear. Taking one moves it over.')}>
          {t('Worn by others')}
        </Toggle>
        <Select label={t('Sort')} value={sort} options={pickSorts()} onChange={setSort} right />
      </div>

      {current && (
        <div className="gp-row is-current mn-pane">
          <ArtifactTile item={current} showOwner={false} />
          <div className="ap-text">
            <b className={`ap-name rar-${ARTIFACTS[current.def].rarity}`}>{t(ARTIFACTS[current.def].name)}</b>
            <ArtifactEffects def={ARTIFACTS[current.def]} />
          </div>
          <div className="gp-side">
            <span className="accent-text">{t('Wearing now')}</span>
            <span className="gp-btns">
              <LinkButton
                tip={t('Open it among the Artifacts in the Inventory: lock or sell it there.')}
                onClick={() => {
                  audio.ui('open');
                  openArtifacts(current.id);
                }}
              >
                {t('Inventory')}
              </LinkButton>
              <Button small kind="red" silent onClick={remove}>
                {t('Remove')}
              </Button>
            </span>
          </div>
        </div>
      )}

      <div className="gp-list">
        {rows.map(({ item, count, gain }) => {
          const art = ARTIFACTS[item.def];
          const owner = item.owner ? CHAMPION_BY_ID[item.owner] : null;
          const check = wearArtifactCheck(acc, item.id, heroId);
          return (
            <div key={item.id} className="gp-row">
              <ArtifactTile
                item={item}
                count={count}
                tip={<Compare def={def} p={p} before={worn} after={worn} artifact={current?.def} to={item.def} title={t('{name} with {item}', { name: t(def.name), item: t(art.name) })} />}
                onClick={(el) => wear(item, el)}
              />
              <div className="ap-text">
                <b className={`ap-name rar-${art.rarity}`}>
                  {t(art.name)}
                  {count > 1 && <span className="dim"> ×{count}</span>}
                </b>
                <ArtifactEffects def={art} />
              </div>
              <div className="gp-side">
                <Tip
                  tip={
                    <>
                      <b>{t('Power')}</b>
                      <p>{t('How the champion\'s Power rating changes with it. Some artifacts pay off in ways Power cannot show: gold, XP, or the rest of the squad.')}</p>
                    </>
                  }
                >
                  <span className="gp-gain">
                    <Icon name="power" scale={2} /> <Delta v={gain} />
                  </span>
                </Tip>
                {owner && <span className="dim gp-note">{t('Worn by {name}', { name: t(owner.name) })}</span>}
                {!check.ok && <span className="hz-reason gp-note ap-reason">{say(check.reason)}</span>}
                <Button small kind={check.ok && gain > 0 ? 'ember' : 'iron'} silent className={check.ok ? '' : 'is-off'} onClick={(e) => wear(item, e.currentTarget)}>
                  {owner ? t('Take') : t('Wear')}
                </Button>
              </div>
            </div>
          );
        })}
        {rows.length === 0 && (
          <div className="mn-empty">
            {withOthers ? t('No artifacts anywhere yet.') : current ? t('No artifacts left in the collection yet.') : t('No artifacts in the collection yet.')}
            <br />
            <span className="dim">{source}</span>
          </div>
        )}
      </div>
    </div>
  );
}
