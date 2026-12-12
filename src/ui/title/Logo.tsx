import type { CSSProperties } from 'react';
import { asset } from '../kit';
import { TITLE, titleAsset } from './art';

/** Stage pixels per logo pixel. */
const S = 4;
const [W, H] = TITLE.logo.size;

/**
 * The logo arrives in three pieces: "PIXEL" drops, "RAIDERS" rises, the sword is driven between
 * them. Timing lives in title.css; this only places the pieces.
 */
export function Logo() {
  const piece = (name: string, top: number) => (
    <img className={`px tt-logo-piece tt-logo-${name}`} src={titleAsset(`logo_${name}`)} width={W * S} style={{ top: top * S }} alt="" draggable={false} />
  );
  return (
    <div className="tt-logo" style={{ width: W * S, height: H * S, '--logo': `url(${asset('ui/sprites/logo.png')})` } as CSSProperties} role="img" aria-label="Pixel Raiders">
      <div className="tt-logo-float">
        <div className="tt-logo-burst" />
        {piece('top', TITLE.logo.top)}
        {piece('bottom', TITLE.logo.bottom)}
        {piece('sword', TITLE.logo.sword)}
        <div className="tt-logo-gleam" />
        <div className="tt-logo-spark tt-logo-spark-a" />
        <div className="tt-logo-spark tt-logo-spark-b" />
      </div>
    </div>
  );
}
