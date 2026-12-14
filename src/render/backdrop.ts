import { Container, Texture, TilingSprite } from 'pixi.js';
import type { CycleLook } from '@/data/stages';
import { backdropMeta, loadBackdrop } from './assets';
import { ART, FIELD_AT, HORIZON_Y, SCREEN } from './config';

/** Rows of the ground mirrored back and forth below the art. */
const BAND_ROWS = 40;

/**
 * The ground's last rows, mirrored and then forward again, so the band tiles
 * downwards without a seam from the art's bottom edge.
 */
function groundBand(texture: Texture): Texture | null {
  const src = texture.source.resource as CanvasImageSource | undefined;
  if (!src || texture.height < BAND_ROWS) return null;
  const { width: w, height: h } = texture;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = BAND_ROWS * 2;
  const g = c.getContext('2d')!;
  for (let k = 0; k < BAND_ROWS; k++) {
    g.drawImage(src, 0, h - 1 - k, w, 1, 0, k, w, 1);
    g.drawImage(src, 0, h - BAND_ROWS + k, w, 1, 0, BAND_ROWS + k, w, 1);
  }
  return Texture.from(c);
}

/**
 * Parallax backdrop over the whole screen. Layers tile horizontally and scroll at
 * their own factor; below the art the ground's last rows carry on to the bottom
 * edge, and the foreground strip sits on that edge. Coordinates are the field's.
 * Art pixels are snapped to whole device pixels so nothing shimmers while moving.
 */
export class Backdrop {
  /** Everything behind the units. */
  readonly back = new Container();
  /** The foreground strip drawn over the units. */
  readonly fore = new Container();
  id = '';
  /** The light it is seen in (a stage cycle); null = as drawn. */
  look: CycleLook | null = null;
  scroll = 0;

  private layers: { sprite: TilingSprite; factor: number; fore: boolean; band?: boolean }[] = [];
  private k = 1;
  private horizon = 170;
  private height = 320;

  async set(id: string, look: CycleLook | null = null) {
    if (id === this.id) return this.light(look);
    const meta = backdropMeta(id);
    const textures: Texture[] = await loadBackdrop(id);
    for (const l of this.layers) {
      if (l.band) l.sprite.texture.destroy(true);
      l.sprite.destroy();
    }
    this.layers = [];
    this.id = id;
    if (!meta) return;
    this.horizon = meta.horizon;
    meta.layers.forEach((layer, i) => {
      const texture = textures[i];
      this.height = texture.height;
      const sprite = new TilingSprite({ texture, width: SCREEN.w, height: texture.height });
      const fore = layer.factor > 1;
      (fore ? this.fore : this.back).addChild(sprite);
      this.layers.push({ sprite, factor: layer.factor, fore });
      const band = layer.factor === 1 ? groundBand(texture) : null;
      if (band) {
        const ext = new TilingSprite({ texture: band, width: SCREEN.w, height: 1 });
        this.back.addChild(ext);
        this.layers.push({ sprite: ext, factor: 1, fore: false, band: true });
      }
    });
    this.light(look);
    this.layout(this.k);
  }

  /** Tints the sky and the land for the cycle's time of day. */
  private light(look: CycleLook | null) {
    this.look = look;
    for (const l of this.layers) l.sprite.tint = look ? (l.factor === 0 ? look.sky : look.land) : 0xffffff;
  }

  /** `k` = device pixels per logical pixel. */
  layout(k: number) {
    this.k = k;
    // Round up so the ground always reaches the bottom edge.
    const s = Math.max(1, Math.ceil(ART.backdrop * k - 1e-6)) / k;
    const bottom = SCREEN.h - FIELD_AT.y;
    const top = Math.round((HORIZON_Y - this.horizon * s) * k) / k;
    for (const l of this.layers) {
      l.sprite.tileScale.set(s);
      l.sprite.x = -FIELD_AT.x;
      if (l.band) {
        l.sprite.y = top + this.height * s;
        l.sprite.height = Math.max(1, bottom - l.sprite.y);
        continue;
      }
      l.sprite.height = this.height * s;
      l.sprite.y = l.fore ? bottom - this.height * s : top;
    }
    this.apply();
  }

  setScroll(x: number) {
    this.scroll = x;
    this.apply();
  }

  private apply() {
    // Tiles are anchored on the field's left edge, as before the backdrop reached the screen's.
    for (const l of this.layers) l.sprite.tilePosition.x = Math.round((FIELD_AT.x - this.scroll * l.factor) * this.k) / this.k;
  }
}
