import metaJson from '../../../public/assets/title/title.json';
import { asset } from '../kit';

type P2 = [number, number];
type Blade = [x: number, y: number, h: number];

/** Layout written next to the layers by `npm run art -- title`. All positions are in layer pixels. */
export interface TitleMeta {
  size: P2;
  /** The nominal window into the layers: x, y, w, h. */
  view: [number, number, number, number];
  horizon: number;
  gate: { x: number; y: number; R: number; r: number };
  runes: P2[];
  shards: { x: number; y: number; sx: number; sy: number; w: number; h: number }[];
  lights: P2[];
  motes: P2[];
  shimmer: [number, number, number, number];
  fire: { x: number; y: number };
  pole: { x: number; y: number };
  banner: { w: number; h: number };
  lantern: { x: number; y: number; len: number };
  grass: { cliff: Blade[]; fore: Blade[] };
  logo: { size: P2; top: number; sword: number; bottom: number };
  files: string[];
}

export const TITLE = metaJson as unknown as TitleMeta;
export const titleAsset = (name: string) => asset(`title/${name}.png`);

export type TitleArt = Record<string, HTMLImageElement>;

function load(name: string): Promise<[string, HTMLImageElement]> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve([name, img]);
    img.onerror = () => reject(new Error(`title art missing: ${name}`));
    img.src = titleAsset(name);
  });
}

let loading: Promise<TitleArt> | null = null;

/** Loads the scene's layers once; later calls share the same promise. */
export function loadTitleArt(): Promise<TitleArt> {
  loading ??= Promise.all(TITLE.files.map(load)).then(Object.fromEntries as (e: [string, HTMLImageElement][]) => TitleArt);
  loading.catch(() => (loading = null));
  return loading;
}
