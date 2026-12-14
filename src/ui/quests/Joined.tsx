import { useEffect } from 'react';
import { audio } from '@/audio/audio';
import { BALANCE } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { REWARD_SFX } from '@/data/fx';
import { fmt } from '@/game/format';
import { useGame } from '@/game/store';
import { placesFilled } from '@/engine/artifacts';
import { plateUrl, refuse } from '../heroes/parts';
import { RARITY_INFO, ROLE_INFO } from '../heroes/text';
import { AffinityIcon, Button, ChampionSprite, Icon } from '../kit';
import { Modal } from '../panels/Modal';
import { closeModal, live, openWindow } from '../uiStore';

/**
 * A champion joins from the Path of the Raider: the reveal, and the way to put
 * them to work (into a free squad slot, or to their page in Raiders).
 */
export function JoinedPanel({ id, soulfire }: { id: string; soulfire: number }) {
  const def = CHAMPION_BY_ID[id];
  const inSquad = useGame((s) => s.team.includes(id));
  // A new champion wears no artifact: it needs one free place.
  const full = useGame((s) => placesFilled(s, s.team) >= BALANCE.team.max);

  useEffect(() => {
    audio.sfx(REWARD_SFX.joined, { volume: 0.9 });
    audio.ui('victory');
  }, []);

  if (!def) return null;
  const duplicate = soulfire > 0;

  const add = (el: HTMLElement) => {
    if (!useGame.getState().toggleTeam(id)) return refuse(el);
    audio.ui('open');
    live.director?.restart();
    closeModal();
  };

  return (
    <Modal title={duplicate ? 'An old friend returns' : `A ${RARITY_INFO[def.rarity].name} joins`} width={980}>
      <div className="jn">
        <div className={`jn-plate rar-${def.rarity}`} style={{ backgroundImage: `url(${plateUrl(def.rarity)})` }}>
          <ChampionSprite def={def} dir="south" scale={6} />
          <div className="jn-rays" />
        </div>
        <div className="jn-text">
          <div className={`jn-name rar-${def.rarity}`}>{def.name}</div>
          <div className="jn-title">
            <AffinityIcon affinity={def.affinity} />
            <span>
              {def.title} · {RARITY_INFO[def.rarity].name} {ROLE_INFO[def.role].name}
            </span>
          </div>
          <p className="jn-lore">“{def.lore}”</p>
          {duplicate ? (
            <p>
              {def.name} already fights under your banner, so the call turns into <Icon name="soulfire" scale={2} /> <b>{fmt(soulfire)} Soulfire</b> for awakening.
            </p>
          ) : (
            <p>The first chapter of the Path of the Raider is done, and {def.name} answers. No shard can call this champion.</p>
          )}
          {!duplicate && !inSquad && full && <p className="dim">The squad is full: swap someone out in Raiders to bring {def.name} along.</p>}
        </div>
      </div>
      <div className="modal-actions">
        {!duplicate && !inSquad && !full && (
          <Button silent className="hz-go" onClick={(e) => add(e.currentTarget)}>
            Add to squad
          </Button>
        )}
        <Button kind="iron" onClick={() => openWindow('heroes', id)}>
          See in Raiders
        </Button>
        <Button kind="iron" onClick={closeModal}>
          Later
        </Button>
      </div>
    </Modal>
  );
}
