import { Container, TilingSprite, type Texture } from 'pixi.js';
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
  scroll = 0;

  private layers: { sprite: TilingSprite; factor: number; fore: boolean }[] = [];
  private k = 1;
  private horizon = 170;
  private height = 320;

  async set(id: string) {
    if (id === this.id) return;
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
    this.layout(this.k);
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
