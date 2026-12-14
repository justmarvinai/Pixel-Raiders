import { useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { AFFINITIES, AFFINITY_ORDER } from '@/data/affinities';
import { BALANCE } from '@/data/balance';
import { ARTIFACTS, ARTIFACT_RULES } from '@/data/artifacts';
import { ARTIFACT_SFX, GEAR_SFX } from '@/data/fx';
import { RAID_BY_ID, RAID_KEYS, RAID_SQUAD, type RaidChestDef, type RaidDef } from '@/data/raids';
import type { Affinity, GearRarity } from '@/data/types';
import { msUntil, type Clock } from '@/engine/calendar';
import { chestTier, raidAffinity, raidKeys, type RaidBlock, type RaidResult } from '@/engine/raids';
import { fmt, fmtUntil } from '@/game/format';
import { useGame } from '@/game/store';
import { ArtifactTile } from '../artifacts/parts';
import { GearTile } from '../gear/parts';
import { GEAR_RARITY_NAME, GEAR_RARITY_ORDER, plural } from '../heroes/text';
import { Button, Icon, asset } from '../kit';
import { Reward } from '../rewards';
import { Tip } from '../tooltip';

/** The 32x32 chest sprite, closed or open (the box is the same in both, so they swap in place). */
export function ChestArt({ tier, open = false, scale = 3, className = '' }: { tier: number; open?: boolean; scale?: number; className?: string }) {
  return <img className={`px ${className}`} src={asset(`ui/sprites/raid_chest_${tier}${open ? '_open' : ''}.png`)} width={32 * scale} height={32 * scale} alt="" draggable={false} />;
}

/** "250K damage", or "Kill" for the last chest. */
export const chestNeed = (raid: RaidDef, tier: number) => (tier > raid.thresholds.length ? 'Kill the boss' : `${fmt(raid.thresholds[tier - 1])} damage`);

/** The gear a chest holds, in words: "1-2 pieces, 4-5 stars". */
function gearLine(chest: RaidChestDef): string {
  const [a, b] = chest.gear;
  const stars = chest.stars.length > 1 ? `${chest.stars[0]}-${chest.stars[chest.stars.length - 1]}` : `${chest.stars[0]}`;
  return `${a === b ? plural(a, 'gear piece') : `${a}-${b} gear pieces`}, ${stars} stars`;
}

/** The chance, in whole percent, that a gear piece from this chest is Mythical. */
const mythicalOdds = (chest: RaidChestDef) => Math.round(((chest.rarity.mythical ?? 0) / Object.values(chest.rarity).reduce((a, b) => a + (b ?? 0), 0)) * 100);

/** A chest explained: what earns it, what it holds, the rarity odds of each gear piece. */
export function ChestTip({ raid, chest }: { raid: RaidDef; chest: RaidChestDef }) {
  const total = Object.values(chest.rarity).reduce((a, b) => a + (b ?? 0), 0);
  const odds = GEAR_RARITY_ORDER.filter((r) => chest.rarity[r]);
  return (
    <>
      <b>{chest.name}</b>
      <p className="dim">{chest.tier > raid.thresholds.length ? `For killing ${raid.boss.name} in one try.` : `For ${fmt(raid.thresholds[chest.tier - 1])} damage or more in one try.`}</p>
      <p>
        <Reward drops={chest.drops} />
      </p>
      <p>{gearLine(chest)}. Each piece is</p>
      <p>
        {odds.map((r, i) => (
          <span key={r} className={`rar-${r}`}>
            {i > 0 ? ' · ' : ''}
            {GEAR_RARITY_NAME[r]} {Math.round(((chest.rarity[r] ?? 0) / total) * 1000) / 10}%
          </span>
        ))}
      </p>
      <p className="accent-text">{Math.round((ARTIFACT_RULES.chance[chest.tier - 1] ?? 0) * 100)}% chance of an artifact.</p>
    </>
  );
}

/** The five chests in a row, with what earns each. The best try's chests are ticked. */
export function ChestLadder({ raid }: { raid: RaidDef }) {
  const best = useGame((s) => s.raids.best[raid.id] ?? 0);
  const reached = chestTier(raid, best, best >= raid.boss.stats.hp);
  return (
    <div className="rd-ladder">
      {raid.chests.map((chest) => (
        <Tip key={chest.tier} block tip={<ChestTip raid={raid} chest={chest} />}>
          <div className={`rd-chest ${chest.tier <= reached ? 'is-reached' : ''} ${chest.tier === raid.chests.length ? 'is-kill' : ''}`}>
            <ChestArt tier={chest.tier} scale={2} className="rd-chest-art" />
            <span className="rd-chest-name">{chest.name}</span>
            <span className="rd-chest-need">{chestNeed(raid, chest.tier)}</span>
            <span className="rd-chest-gear rar-mythical">{mythicalOdds(chest)}% Mythical</span>
            {chest.tier <= reached && <Icon name="check" scale={2} className="rd-chest-tick" />}
          </div>
        </Tip>
      ))}
    </div>
  );
}

/** Keys held, and when the next one comes. */
export function KeyRow({ clock }: { clock: Clock }) {
  const raids = useGame((s) => s.raids);
  const k = raidKeys(raids, clock.now);
  return (
    <Tip
      block
      tip={
        <>
          <b>Raid Keys</b>
          <p>
            Every try at a raid costs one. They come back by themselves, one every {RAID_KEYS.everyMs / 3_600_000} hours, up to {RAID_KEYS.max}: {RAID_KEYS.max} every {(RAID_KEYS.max * RAID_KEYS.everyMs) / 3_600_000} hours. Time spent full is lost, so spend one when all {RAID_KEYS.max} are in.
          </p>
        </>
      }
    >
      <div className="rd-keys">
        <span className="rd-key-icons">
          {Array.from({ length: RAID_KEYS.max }, (_, i) => (
            <Icon key={i} name="raid_key" scale={2} className={i < k.keys ? '' : 'is-spent'} />
          ))}
        </span>
        <span className="rd-key-count">
          {k.keys} / {RAID_KEYS.max}
        </span>
        <span className="rd-key-next dim">{k.next === null ? 'Full' : `Next in ${fmtUntil(k.next - clock.now)}`}</span>
      </div>
    </Tip>
  );
}

// ------------------------------------------------------------- affinity

/** Who has the upper and the lower hand against a boss of this affinity (none against Rift). */
export function affinitySides(affinity: Affinity): { strong?: Affinity; weak?: Affinity } {
  const beats = BALANCE.affinity.beats;
  return { strong: AFFINITY_ORDER.find((a) => beats[a] === affinity), weak: beats[affinity] };
}

/** The boss's affinity today, in one line for the Tactics list. */
export function affinityTactic(affinity: Affinity): string {
  const { strong, weak } = affinitySides(affinity);
  const name = AFFINITIES[affinity].name;
  if (!strong || !weak) return `${name} today: no champion has the upper hand, and none the lower.`;
  return `${name} today: ${AFFINITIES[strong].name} champions have the upper hand, ${AFFINITIES[weak].name} champions the lower.`;
}

const pctOf = (x: number) => `${Math.round(Math.abs(x - 1) * 100)}%`;

/** Tooltip body for a raid boss's affinity: today's, what it means, and (with a clock) when it changes and what comes next. */
export function RaidAffinityTip({ raid, affinity, clock }: { raid: RaidDef; affinity: Affinity; clock?: Clock }) {
  const a = AFFINITIES[affinity];
  const { strong, weak } = affinitySides(affinity);
  const b = BALANCE.affinity;
  const next = clock ? [1, 2, 3].map((d) => AFFINITIES[raidAffinity(raid, clock.berlinDay + d)].name) : [];
  return (
    <>
      <b style={{ color: a.color }}>{a.name} today</b>
      {strong && weak ? (
        <>
          <p>
            <span style={{ color: AFFINITIES[strong].color }}>{AFFINITIES[strong].name}</span> champions deal {pctOf(b.advantageDmg)} more damage to {raid.boss.name}, with +{b.advantageCrit}% crit chance, and take {pctOf(b.disadvantageDmg)} less from {raid.boss.name}.
          </p>
          <p>
            <span style={{ color: AFFINITIES[weak].color }}>{AFFINITIES[weak].name}</span> champions deal {pctOf(b.disadvantageDmg)} less and take {pctOf(b.advantageDmg)} more.
          </p>
        </>
      ) : (
        <p>Rift is neutral: every champion fights {raid.boss.name} on even terms.</p>
      )}
      <p className="dim">
        Raid bosses change affinity every day at midnight, German time{clock ? ` (in ${fmtUntil(msUntil(clock, 'berlinDay'))})` : ''}.{next.length > 0 && ` Next: ${next.join(', then ')}.`}
      </p>
    </>
  );
}

/** Why a try cannot start, in words. */
export function blockText(block: RaidBlock, raid: RaidDef, clock: Clock): string {
  const keys = raidKeys(useGame.getState().raids, clock.now);
  switch (block) {
    case 'level':
      return `Opens at Commander level ${raid.level}.`;
    case 'killed':
      return `${raid.boss.name} is beaten for today. It rises again at midnight, German time (in ${fmtUntil(msUntil(clock, 'berlinDay'))}).`;
    case 'keys':
      return `No Raid Key left. The next one comes in ${fmtUntil((keys.next ?? clock.now) - clock.now)}.`;
    case 'squad':
      return 'Place at least one champion in the formation.';
    case 'places':
      return `The formation fills more than its ${RAID_SQUAD} places: a Warlord's Banner bearer fills two. Take someone out.`;
  }
}

// ---------------------------------------------------------------- results

const BEST_RARITY = (gear: readonly { rarity: GearRarity }[]) => GEAR_RARITY_ORDER.find((r) => gear.some((g) => g.rarity === r));

/**
 * What a try earned: its damage, the chest (it bounces, then opens), the
 * currencies and the gear inside. Shown when a try ends, and when a try the
 * game closed on was finished at the next start.
 */
/** Seconds after the results open when the artifact appears: once the chest is open and the gear is out. */
const artifactAt = (result: RaidResult) => 0.9 + 0.35 + result.gear.length * 0.18 + 0.3;

export function RaidResults({ result, onDone, done = 'Back to the Raids', note }: { result: RaidResult; onDone: () => void; done?: string; note?: string }) {
  const raid = RAID_BY_ID[result.raid];
  const chest = result.tier > 0 ? raid.chests[result.tier - 1] : null;
  const [open, setOpen] = useState(false);
  const next = result.tier < raid.thresholds.length ? raid.chests[result.tier] : null;

  useEffect(() => {
    if (!chest) {
      audio.ui('defeat', 0.6);
      return;
    }
    const t = setTimeout(() => {
      setOpen(true);
      audio.sfx(GEAR_SFX.drop.mythical, { volume: 0.9 });
      const top = BEST_RARITY(result.gear);
      audio.ui(top === 'mythical' || top === 'legendary' ? 'victory' : 'levelUp', 0.7);
    }, 900);
    // An artifact rises after the gear, with a chime of its own.
    const a = result.artifact
      ? setTimeout(() => {
          audio.sfx(ARTIFACT_SFX.found, { volume: 0.9 });
          audio.ui('victory', 0.8);
        }, artifactAt(result) * 1000)
      : undefined;
    return () => {
      clearTimeout(t);
      clearTimeout(a);
    };
  }, [chest, result]);

  return (
    <div className="rr">
      <div className={`rr-title f-banner ${result.killed ? 'is-kill' : ''}`}>{result.killed ? `${raid.boss.name} falls!` : 'The try is over'}</div>
      <div className="rr-damage">
        <span className="dim">Damage dealt</span>
        <b>{Math.round(result.damage).toLocaleString('en-US')}</b>
        {result.best && <span className="rr-best">New best!</span>}
      </div>
      {chest ? (
        <>
          <div className={`rr-chest ${open ? 'is-open' : ''} is-tier-${chest.tier}`}>
            <span className="rr-rays" />
            <ChestArt tier={chest.tier} open={open} scale={6} />
          </div>
          <div className="rr-name">{chest.name}</div>
          <div className={`rr-loot ${open ? 'is-open' : ''}`}>
            <Reward drops={result.drops} big />
            {/* the gear, and beside it the artifact if the chest held one: one row, so the window keeps its height */}
            <div className="rr-drops">
              <div className="rr-gear">
                {result.gear.map((item, i) => (
                  <span key={item.id} className="rr-gear-item" style={{ animationDelay: `${0.25 + i * 0.18}s` }}>
                    <GearTile item={item} showOwner={false} />
                    <span className={`rar-${item.rarity}`}>{GEAR_RARITY_NAME[item.rarity]}</span>
                  </span>
                ))}
              </div>
              {result.artifact && (
                <div className={`rr-artifact is-${ARTIFACTS[result.artifact.def].rarity}`} style={{ animationDelay: `${artifactAt(result) - 0.9}s` }}>
                  <ArtifactTile item={{ ...result.artifact, fresh: false }} showOwner={false} />
                  <div className="rr-artifact-text">
                    <span className="rr-artifact-label">Artifact found!</span>
                    <b className={`rar-${ARTIFACTS[result.artifact.def].rarity}`}>{ARTIFACTS[result.artifact.def].name}</b>
                    <span className="dim">In the Inventory, under Artifacts</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="rr-none">
          <p>No chest this time: the {raid.chests[0].name} needs {fmt(raid.thresholds[0])} damage in one try.</p>
          <p className="dim">Try other champions, rows, gear sets or skills against its passive and affinity.</p>
        </div>
      )}
      {result.killed ? (
        <p className="rr-note">{raid.boss.name} is beaten for today and rises again at midnight, German time.</p>
      ) : (
        next && (
          <p className="rr-note dim">
            Next chest: {next.name} at {fmt(raid.thresholds[next.tier - 1])} damage.
          </p>
        )
      )}
      {note && <p className="rr-note dim">{note}</p>}
      <div className="rr-actions">
        <Button onClick={onDone}>{done}</Button>
      </div>
    </div>
  );
}
