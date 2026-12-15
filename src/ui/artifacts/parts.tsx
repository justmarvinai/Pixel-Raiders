import { useMemo, type ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { ARTIFACTS, ARTIFACT_RULES, type ArtifactDef, type ArtifactId } from '@/data/artifacts';
import { CHAMPION_BY_ID } from '@/data/champions';
import { featureOpen } from '@/data/features';
import { artifactOf, type ArtifactItem } from '@/engine/artifacts';
import { useGame } from '@/game/store';
import { t } from '@/game/text';
import { ChampionSprite, Icon } from '../kit';
import { Tip } from '../tooltip';
import { GEAR_RARITY_NAME } from '../heroes/text';

/** The artifact a champion wears, if any. */
export const useArtifact = (heroId: string): ArtifactId | undefined => useGame((s) => artifactOf(s, heroId));

/** Every worn artifact, by champion id. */
export function useArtifactBy(): Record<string, ArtifactId> {
  const artifacts = useGame((s) => s.artifacts);
  return useMemo(() => {
    const out: Record<string, ArtifactId> = {};
    for (const a of artifacts) if (a.owner) out[a.owner] = a.def;
    return out;
  }, [artifacts]);
}

/** Where artifacts come from, for empty slots and lists. */
export function useArtifactSource(): string {
  const raids = useGame((s) => featureOpen('raids', s.player.level));
  return raids ? t('Raid chests hold them: the bigger the chest, the likelier and the rarer.') : t('Raid chests hold them, once the Raids open.');
}

/** What it gives in green, what it takes in red. */
export function ArtifactEffects({ def, className = '' }: { def: ArtifactDef; className?: string }) {
  return (
    <ul className={`ar-fx ${className}`}>
      {def.boons.map((b) => (
        <li key={b} className="is-boon">
          <i>+</i>
          <span>{t(b)}</span>
        </li>
      ))}
      {def.banes.map((b) => (
        <li key={b} className="is-bane">
          <i>−</i>
          <span>{t(b)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Name, rarity, boons, banes and lore; with an item, who wears it and whether it is locked. */
export function ArtifactTip({ id, item, note }: { id: ArtifactId; item?: ArtifactItem; note?: ReactNode }) {
  const def = ARTIFACTS[id];
  const owner = item?.owner ? CHAMPION_BY_ID[item.owner] : null;
  return (
    <div className="artip">
      <div className="artip-head">
        <Icon name={def.icon} scale={3} />
        <div>
          <b className={`rar-${def.rarity}`}>{t(def.name)}</b>
          <p className="dim">{t('{rarity} artifact', { rarity: GEAR_RARITY_NAME[def.rarity] })}</p>
        </div>
      </div>
      <ArtifactEffects def={def} />
      <p className="ar-lore">“{t(def.lore)}”</p>
      {owner && <p className="dim">{t('Worn by {name}', { name: t(owner.name) })}</p>}
      {item?.locked && <p className="dim">{t('Locked: cannot be sold.')}</p>}
      {note}
    </div>
  );
}

/** An artifact as a reward (on the Path): its icon and name, with its tooltip. */
export function ArtifactReward({ id }: { id: ArtifactId }) {
  const def = ARTIFACTS[id];
  return (
    <Tip tip={<ArtifactTip id={id} note={<p className="dim">{t('Comes with the reward, into the Inventory.')}</p>} />}>
      <span className={`rw-champ rar-${def.rarity}`}>
        <Icon name={def.icon} scale={2} />
        <span>{t(def.name)}</span>
      </span>
    </Tip>
  );
}

/** An artifact square: its icon in a frame of its rarity, with badges. */
export function ArtifactTile({
  item,
  selected = false,
  showOwner = true,
  count = 0,
  tip,
  onClick,
  className = '',
}: {
  item: ArtifactItem;
  selected?: boolean;
  showOwner?: boolean;
  /** More than one alike: shows "×n". */
  count?: number;
  /** Tooltip; defaults to the artifact's own. Pass null for none. */
  tip?: ReactNode | null;
  onClick?: (el: HTMLElement) => void;
  className?: string;
}) {
  const def = ARTIFACTS[item.def];
  const owner = showOwner && item.owner ? CHAMPION_BY_ID[item.owner] : null;
  const tile = (
    <button
      type="button"
      className={`gt at is-${def.rarity} ${selected ? 'is-selected' : ''} ${className}`}
      onMouseEnter={() => audio.ui('hover')}
      onClick={(e) => onClick?.(e.currentTarget)}
    >
      <span className="gt-box at-box">
        <Icon name={def.icon} scale={5} className="at-art" />
        {item.locked && <Icon name="lock" scale={2} className="gt-lock" />}
        {count > 1 && <span className="at-count">×{count}</span>}
        {owner && (
          <span className="gt-owner">
            <ChampionSprite def={owner} scale={1} />
          </span>
        )}
      </span>
      <span className={`at-rar rar-${def.rarity}`}>{GEAR_RARITY_NAME[def.rarity]}</span>
      {item.fresh && <span className="gt-new">{t('New')}</span>}
    </button>
  );
  if (tip === null) return tile;
  return <Tip tip={tip ?? <ArtifactTip id={item.def} item={item} />}>{tile}</Tip>;
}

/** The empty artifact slot of a champion; `locked` while it has too few blue stars. */
export function ArtifactSlotEmpty({ locked, selected = false, onClick }: { locked: boolean; selected?: boolean; onClick?: (el: HTMLElement) => void }) {
  return (
    <button type="button" className={`gt is-empty at-empty ${locked ? 'is-locked' : ''} ${selected ? 'is-selected' : ''}`} onMouseEnter={() => audio.ui('hover')} onClick={(e) => onClick?.(e.currentTarget)}>
      <span className="gt-box">
        <Icon name="slot_artifact" scale={4} className="gt-glyph" />
        {locked && <Icon name="lock" scale={2} className="at-lock" />}
      </span>
      <span className="gt-slot-name">{locked ? t('{n} blue stars', { n: ARTIFACT_RULES.awaken }) : t('Artifact')}</span>
    </button>
  );
}
