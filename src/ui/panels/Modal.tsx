import type { ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { Icon } from '../kit';
import { closeModal } from '../uiStore';

export function Modal({ title, children, width = 900, onClose = closeModal }: { title: string; children: ReactNode; width?: number; onClose?: () => void }) {
  const close = () => {
    audio.ui('close');
    onClose();
  };
  return (
    <div className="modal-shade" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal f-panel" style={{ width }}>
        <div className="modal-head">
          <div className="modal-title fx-iron_18">{title}</div>
          <button type="button" className="icon-btn f-plate modal-close" onClick={close}>
            <Icon name="cross" scale={3} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
