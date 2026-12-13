import { Container, TilingSprite, type Texture } from 'pixi.js';
import type { CycleLook } from '@/data/stages';
import { backdropMeta, loadBackdrop } from './assets';
import { ART, HORIZON_Y, VIEW } from './config';

/**
 * Parallax backdrop. Layers tile horizontally and scroll at their own factor.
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

  private layers: { sprite: TilingSprite; factor: number; fore: boolean }[] = [];
  private k = 1;
  private horizon = 170;
  private height = 320;

  async set(id: string, look: CycleLook | null = null) {
    if (id === this.id) return this.light(look);
    const meta = backdropMeta(id);
    const textures: Texture[] = await loadBackdrop(id);
    for (const l of this.layers) l.sprite.destroy();
    this.layers = [];
    this.id = id;
    if (!meta) return;
    this.horizon = meta.horizon;
    meta.layers.forEach((layer, i) => {
      const texture = textures[i];
      this.height = texture.height;
      const sprite = new TilingSprite({ texture, width: VIEW.w, height: texture.height });
      const fore = layer.factor > 1;
      (fore ? this.fore : this.back).addChild(sprite);
      this.layers.push({ sprite, factor: layer.factor, fore });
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
    for (const l of this.layers) {
      l.sprite.tileScale.set(s);
      l.sprite.height = this.height * s;
      l.sprite.y = l.fore ? VIEW.h - this.height * s : Math.round((HORIZON_Y - this.horizon * s) * k) / k;
    }
    this.apply();
  }

  setScroll(x: number) {
    this.scroll = x;
    this.apply();
  }

  private apply() {
    for (const l of this.layers) l.sprite.tilePosition.x = Math.round(-this.scroll * l.factor * this.k) / this.k;
  }
}
