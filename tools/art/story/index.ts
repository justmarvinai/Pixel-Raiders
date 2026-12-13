/**
 * Prologue story panels: six illustrated paintings in parallax layers.
 *   npm run art -- story
 * Every layer is 528x270. The game shows a 480x270 window at 4x and slides it
 * right over a panel, each layer by 48 x factor pixels. Writes the layers and
 * story.json to public/assets/story/, and a review image per panel (start and
 * end of the slide, 2x, one above the other) to .shots/story/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Canvas, FACTOR, H, LAYERS, type Panel, SCALE, VIEW, W, flatten, hex } from './kit.ts';
import gate from './gate.ts';
import shatter from './shatter.ts';
import raiders from './raiders.ts';
import vault from './vault.ts';
import skies from './skies.ts';
import banner from './banner.ts';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const OUT = path.join(ROOT, 'public/assets/story');
const SHOTS = path.join(ROOT, '.shots/story');

/** Panels in the order the prologue tells them. */
const PANELS: Record<string, () => Panel> = {
  gate,
  shatter,
  raiders,
  vault,
  skies,
  banner,
};

/** Start and end of the slide, 2x, one above the other. */
function review(p: Panel): Canvas {
  const a = flatten(p, 0).scaled(2);
  const b = flatten(p, 1).scaled(2);
  const sheet = new Canvas(a.w, a.h * 2 + 4).fill(hex('#05070c'));
  return sheet.blit(a, 0, 0).blit(b, 0, a.h + 4);
}

export default function story() {
  const only = process.env.PANEL;
  const manifest: { size: number[]; view: number[]; scale: number; panels: Record<string, { layers: { file: string; factor: number; blend?: string }[] }> } = {
    size: [W, H],
    view: [VIEW, H],
    scale: SCALE,
    panels: {},
  };
  for (const [name, paint] of Object.entries(PANELS)) {
    if (only && only !== name) continue;
    const p = paint();
    const layers = [];
    for (const id of LAYERS) {
      const c = p[id];
      if (!c) continue;
      c.save(path.join(OUT, name, `${id}.png`));
      layers.push({ file: `${name}/${id}.png`, factor: p.still ? 0 : FACTOR[id], ...(id === 'glow' ? { blend: 'screen' } : {}) });
    }
    manifest.panels[name] = { layers };
    review(p).save(path.join(SHOTS, `${name}.png`));
  }
  if (!only) fs.writeFileSync(path.join(OUT, 'story.json'), JSON.stringify(manifest, null, 1) + '\n');
  console.log(`story: ${Object.keys(manifest.panels).join(', ')}`);
}
