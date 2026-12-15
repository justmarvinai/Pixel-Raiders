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
import { t, tn } from '@/game/text';
import { ArtifactTile } from '../artifacts/parts';
import { GearTile } from '../gear/parts';
import { GEAR_RARITY_NAME, GEAR_RARITY_ORDER } from '../heroes/text';
import { Button, Icon, asset } from '../kit';
import { Reward } from '../rewards';
import { T } from '../text';
import { Tip } from '../tooltip';

/** The 32x32 chest sprite, closed or open (the box is the same in both, so they swap in place). */
export function ChestArt({ tier, open = false, scale = 3, className = '' }: { tier: number; open?: boolean; scale?: number; className?: string }) {
  return <img className={`px ${className}`} src={asset(`ui/sprites/raid_chest_${tier}${open ? '_open' : ''}.png`)} width={32 * scale} height={32 * scale} alt="" draggable={false} />;
}

/** "250K damage", or "Kill" for the last chest. */
export const chestNeed = (raid: RaidDef, tier: number) => (tier > raid.thresholds.length ? t('Kill the boss') : t('{damage} damage', { damage: fmt(raid.thresholds[tier - 1]) }));

/** The gear a chest holds, in words: "1-2 pieces, 4-5 stars". */
function gearLine(chest: RaidChestDef): string {
  const [a, b] = chest.gear;
  const stars = chest.stars.length > 1 ? `${chest.stars[0]}-${chest.stars[chest.stars.length - 1]}` : `${chest.stars[0]}`;
  return a === b ? tn(a, '{n} gear piece, {stars} stars', '{n} gear pieces, {stars} stars', { stars }) : t('{from}-{to} gear pieces, {stars} stars', { from: a, to: b, stars });
}

/** The chance, in whole percent, that a gear piece from this chest is Mythical. */
const mythicalOdds = (chest: RaidChestDef) => Math.round(((chest.rarity.mythical ?? 0) / Object.values(chest.rarity).reduce((a, b) => a + (b ?? 0), 0)) * 100);

/** A chest explained: what earns it, what it holds, the rarity odds of each gear piece. */
export function ChestTip({ raid, chest }: { raid: RaidDef; chest: RaidChestDef }) {
  const total = Object.values(chest.rarity).reduce((a, b) => a + (b ?? 0), 0);
  const odds = GEAR_RARITY_ORDER.filter((r) => chest.rarity[r]);
  return (
    <>
      <b>{t(chest.name)}</b>
      <p className="dim">{chest.tier > raid.thresholds.length ? t('For killing {boss} in one try.', { boss: t(raid.boss.name) }) : t('For {damage} damage or more in one try.', { damage: fmt(raid.thresholds[chest.tier - 1]) })}</p>
      <p>
        <Reward drops={chest.drops} />
      </p>
      <p>{t('{gear}. Each piece is', { gear: gearLine(chest) })}</p>
      <p>
        {odds.map((r, i) => (
          <span key={r} className={`rar-${r}`}>
            {i > 0 ? ' · ' : ''}
            {GEAR_RARITY_NAME[r]} {Math.round(((chest.rarity[r] ?? 0) / total) * 1000) / 10}%
          </span>
        ))}
      </p>
      <p className="accent-text">{t('{pct}% chance of an artifact.', { pct: Math.round((ARTIFACT_RULES.chance[chest.tier - 1] ?? 0) * 100) })}</p>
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
            <span className="rd-chest-name">{t(chest.name)}</span>
            <span className="rd-chest-need">{chestNeed(raid, chest.tier)}</span>
            <span className="rd-chest-gear rar-mythical">{t('{pct}% Mythical', { pct: mythicalOdds(chest) })}</span>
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
          <b>{t('Raid Keys')}</b>
          <p>
            {t('Every try at a raid costs one. They come back by themselves, one every {hours} hours, up to {max}: {max} every {total} hours. Time spent full is lost, so spend one when all {max} are in.', { hours: RAID_KEYS.everyMs / 3_600_000, max: RAID_KEYS.max, total: (RAID_KEYS.max * RAID_KEYS.everyMs) / 3_600_000 })}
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
        <span className="rd-key-next dim">{k.next === null ? t('Full') : t('Next in {time}', { time: fmtUntil(k.next - clock.now) })}</span>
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
  const name = t(AFFINITIES[affinity].name);
  if (!strong || !weak) return t('{affinity} today: no champion has the upper hand, and none the lower.', { affinity: name });
  return t('{affinity} today: {strong} champions have the upper hand, {weak} champions the lower.', { affinity: name, strong: t(AFFINITIES[strong].name), weak: t(AFFINITIES[weak].name) });
}

const pctOf = (x: number) => `${Math.round(Math.abs(x - 1) * 100)}%`;

/** Tooltip body for a raid boss's affinity: today's, what it means, and (with a clock) when it changes and what comes next. */
export function RaidAffinityTip({ raid, affinity, clock }: { raid: RaidDef; affinity: Affinity; clock?: Clock }) {
  const a = AFFINITIES[affinity];
  const { strong, weak } = affinitySides(affinity);
  const b = BALANCE.affinity;
  const next = clock ? [1, 2, 3].map((d) => t(AFFINITIES[raidAffinity(raid, clock.berlinDay + d)].name)) : [];
  return (
    <>
      <b style={{ color: a.color }}>{t('{affinity} today', { affinity: t(a.name) })}</b>
      {strong && weak ? (
        <>
          <p>
            <T
              text="{strong} champions deal {more} more damage to {boss}, with +{crit}% crit chance, and take {less} less from {boss}."
              values={{ strong: <span style={{ color: AFFINITIES[strong].color }}>{t(AFFINITIES[strong].name)}</span>, more: pctOf(b.advantageDmg), boss: t(raid.boss.name), crit: b.advantageCrit, less: pctOf(b.disadvantageDmg) }}
            />
          </p>
          <p>
            <T text="{weak} champions deal {less} less and take {more} more." values={{ weak: <span style={{ color: AFFINITIES[weak].color }}>{t(AFFINITIES[weak].name)}</span>, less: pctOf(b.disadvantageDmg), more: pctOf(b.advantageDmg) }} />
          </p>
        </>
      ) : (
        <p>{t('Rift is neutral: every champion fights {boss} on even terms.', { boss: t(raid.boss.name) })}</p>
      )}
      <p className="dim">
        {clock ? t('Raid bosses change affinity every day at midnight, German time (in {time}).', { time: fmtUntil(msUntil(clock, 'berlinDay')) }) : t('Raid bosses change affinity every day at midnight, German time.')}
        {next.length > 0 && ` ${t('Next: {affinities}.', { affinities: next.join(t(', then ')) })}`}
      </p>
    </>
  );
}

/** Why a try cannot start, in words. */
export function blockText(block: RaidBlock, raid: RaidDef, clock: Clock): string {
  const keys = raidKeys(useGame.getState().raids, clock.now);
  switch (block) {
    case 'level':
      return t('Opens at Commander level {level}.', { level: raid.level });
    case 'killed':
      return t('{boss} is beaten for today. It rises again at midnight, German time (in {time}).', { boss: t(raid.boss.name), time: fmtUntil(msUntil(clock, 'berlinDay')) });
    case 'keys':
      return t('No Raid Key left. The next one comes in {time}.', { time: fmtUntil((keys.next ?? clock.now) - clock.now) });
    case 'squad':
      return t('Place at least one champion in the formation.');
    case 'places':
      return t('The formation fills more than its {n} places: a Warlord\'s Banner bearer fills two. Take someone out.', { n: RAID_SQUAD });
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

export function RaidResults({ result, onDone, done = t('Back to the Raids'), note }: { result: RaidResult; onDone: () => void; done?: string; note?: string }) {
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
      <div className={`rr-title f-banner ${result.killed ? 'is-kill' : ''}`}>{result.killed ? t('{boss} falls!', { boss: t(raid.boss.name) }) : t('The try is over')}</div>
      <div className="rr-damage">
        <span className="dim">{t('Damage dealt')}</span>
        <b>{Math.round(result.damage).toLocaleString('en-US')}</b>
        {result.best && <span className="rr-best">{t('New best!')}</span>}
      </div>
      {chest ? (
        <>
          <div className={`rr-chest ${open ? 'is-open' : ''} is-tier-${chest.tier}`}>
            <span className="rr-rays" />
            <ChestArt tier={chest.tier} open={open} scale={6} />
          </div>
          <div className="rr-name">{t(chest.name)}</div>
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
                    <span className="rr-artifact-label">{t('Artifact found!')}</span>
                    <b className={`rar-${ARTIFACTS[result.artifact.def].rarity}`}>{t(ARTIFACTS[result.artifact.def].name)}</b>
                    <span className="dim">{t('In the Inventory, under Artifacts')}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="rr-none">
          <p>{t('No chest this time: the {chest} needs {damage} damage in one try.', { chest: t(raid.chests[0].name), damage: fmt(raid.thresholds[0]) })}</p>
          <p className="dim">{t('Try other champions, rows, gear sets or skills against its passive and affinity.')}</p>
        </div>
      )}
      {result.killed ? (
        <p className="rr-note">{t('{boss} is beaten for today and rises again at midnight, German time.', { boss: t(raid.boss.name) })}</p>
      ) : (
        next && (
          <p className="rr-note dim">
            {t('Next chest: {chest} at {damage} damage.', { chest: t(next.name), damage: fmt(raid.thresholds[next.tier - 1]) })}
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
