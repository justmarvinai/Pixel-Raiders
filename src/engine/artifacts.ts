/**
 * Artifact items: what one adds to its wearer, where its effects apply, and the
 * raid roll. Pure. The rules for owning them (wearing, selling...) are in
 * account.ts; the definitions in src/data/artifacts.ts.
 */
import { ARTIFACTS, ARTIFACT_ORDER, ARTIFACT_RULES, type ArtifactId } from '@/data/artifacts';
import type { GearStat, PassiveDef } from '@/data/types';
import { weighted } from './gear';
import type { Rng } from './rng';

export interface ArtifactItem {
  /** Shared with gear ids (`gearSeq`). */
  id: number;
  def: ArtifactId;
  /** Champion id wearing it. */
  owner?: string;
  /** Protected from selling. */
  locked?: boolean;
  /** Not looked at yet. */
  fresh?: boolean;
}

/** Where a fight happens: some artifacts only work on the march or only in raids. */
export type Front = 'march' | 'raid';

/** The artifact a champion wears, if any. */
export const artifactOf = (acc: { artifacts: readonly ArtifactItem[] }, heroId: string): ArtifactId | undefined => acc.artifacts.find((a) => a.owner === heroId)?.def;

/** Places a champion wearing `artifact` fills in the squad and in raid formations. */
export const placesOf = (artifact: ArtifactId | undefined) => (artifact ? (ARTIFACTS[artifact].places ?? 1) : 1);

/** Places the champions fill together, each with the artifact it wears. */
export const placesFilled = (acc: { artifacts: readonly ArtifactItem[] }, ids: readonly (string | null)[]) =>
  ids.reduce((n, id) => n + (id ? placesOf(artifactOf(acc, id)) : 0), 0);

/** What the artifact adds to its wearer's stats (added to gear totals). */
export const artifactStats = (artifact: ArtifactId | undefined): Partial<Record<GearStat, number>> => (artifact ? (ARTIFACTS[artifact].stats ?? {}) : {});

/** The artifact's battle effects on this front. */
export function artifactPassives(artifact: ArtifactId | undefined, front: Front): PassiveDef[] {
  if (!artifact) return [];
  const def = ARTIFACTS[artifact];
  const own = front === 'raid' ? def.raid : def.march;
  return [def.passive, own].filter((p): p is PassiveDef => !!p);
}

/** Power bonus (fraction) for what the artifact does beyond its stats. */
export const artifactPower = (artifact: ArtifactId | undefined) => (artifact ? ARTIFACTS[artifact].power : 0);

/** Extra wave gold (fraction) from the artifacts the squad wears. */
export const squadGold = (acc: { artifacts: readonly ArtifactItem[]; team: readonly string[] }) =>
  acc.team.reduce((sum, id) => {
    const a = artifactOf(acc, id);
    return sum + (a ? (ARTIFACTS[a].gold ?? 0) : 0);
  }, 0);

/** XP multiplier for a champion from the artifact it wears. */
export const xpMult = (acc: { artifacts: readonly ArtifactItem[] }, heroId: string) => {
  const a = artifactOf(acc, heroId);
  return a ? (ARTIFACTS[a].xp ?? 1) : 1;
};

/** A new artifact into the collection, not looked at yet (from a raid chest or the Path). */
export function gainArtifact(acc: { artifacts: ArtifactItem[]; gearSeq: number }, def: ArtifactId): ArtifactItem {
  const item: ArtifactItem = { id: ++acc.gearSeq, def, fresh: true };
  acc.artifacts.push(item);
  return item;
}

/** The artifact a raid chest of `tier` (1..5) holds, or null: first the chance, then the rarity, then any one of that rarity. */
export function rollArtifact(rng: Rng, tier: number): ArtifactId | null {
  const chance = ARTIFACT_RULES.chance[tier - 1] ?? 0;
  if (!rng.chance(chance)) return null;
  const rarity = weighted(rng, ARTIFACT_RULES.rarity[tier - 1]);
  return rng.pick(ARTIFACT_ORDER.filter((id) => ARTIFACTS[id].rarity === rarity));
}
