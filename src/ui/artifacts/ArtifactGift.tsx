import { useEffect } from 'react';
import { audio } from '@/audio/audio';
import { ARTIFACTS, ARTIFACT_RULES } from '@/data/artifacts';
import { ARTIFACT_SFX } from '@/data/fx';
import { useGame } from '@/game/store';
import { t } from '@/game/text';
import { plateUrl } from '../heroes/parts';
import { GEAR_RARITY_NAME } from '../heroes/text';
import { Button, Icon } from '../kit';
import { Modal } from '../panels/Modal';
import { closeModal, openArtifacts } from '../uiStore';
import { ArtifactEffects } from './parts';

/** An artifact from the Path of the Raider: the reveal, what it does, and the way to the Inventory. */
export function ArtifactGiftPanel({ itemId }: { itemId: number }) {
  const item = useGame((s) => s.artifacts.find((a) => a.id === itemId));
  const def = item ? ARTIFACTS[item.def] : undefined;

  useEffect(() => {
    audio.sfx(ARTIFACT_SFX.found, { volume: 0.9 });
    audio.ui('victory');
  }, []);

  if (!item || !def) return null;
  return (
    <Modal title={t('An artifact for your banner')} width={980}>
      <div className="jn">
        <div className={`jn-plate ag-plate rar-${def.rarity}`} style={{ backgroundImage: `url(${plateUrl(def.rarity)})` }}>
          <Icon name={def.icon} scale={9} />
          <div className="jn-rays" />
        </div>
        <div className="jn-text">
          <div className={`jn-name rar-${def.rarity}`}>{t(def.name)}</div>
          <div className="jn-title">
            <span>{t('{rarity} artifact', { rarity: GEAR_RARITY_NAME[def.rarity] })}</span>
          </div>
          <p className="jn-lore">“{t(def.lore)}”</p>
          <ArtifactEffects def={def} className="ag-fx" />
          <p>
            <b>{t('Who wears it well:')}</b> {t(def.hint)}
          </p>
          <p className="dim">{t('Any champion with {n} blue stars can wear it: pick the artifact slot on its Gear tab in Raiders.', { n: ARTIFACT_RULES.awaken })}</p>
        </div>
      </div>
      <div className="modal-actions">
        <Button silent className="hz-go" onClick={() => openArtifacts(item.id)}>
          {t('See it in the Inventory')}
        </Button>
        <Button kind="iron" onClick={closeModal}>
          {t('Later')}
        </Button>
      </div>
    </Modal>
  );
}
