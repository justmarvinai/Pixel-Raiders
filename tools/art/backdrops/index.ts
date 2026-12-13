/**
 * Parallax stage backdrops. Contract: tools/art/README.md.
 *   npm run art -- backdrops
 * Also writes review composites to .shots/backdrops/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { HORIZON } from './lib.ts';
import { preview, seamScore } from './preview.ts';
import { LAYERS, type Theme } from './theme.ts';
import { plains } from './themes/plains.ts';
import { forest } from './themes/forest.ts';
import { desert } from './themes/desert.ts';
import { cave } from './themes/cave.ts';
import { swamp } from './themes/swamp.ts';
import { tundra } from './themes/tundra.ts';
import { volcano } from './themes/volcano.ts';
import { coast } from './themes/coast.ts';
import { graveyard } from './themes/graveyard.ts';
import { citadel } from './themes/citadel.ts';
import { training } from './themes/training.ts';
import { vault } from './themes/vault.ts';
import { vaultGate } from './themes/vault_gate.ts';
import { vaultDeep } from './themes/vault_deep.ts';
import { raidForge } from './themes/raid_forge.ts';
import { raidSoul } from './themes/raid_soul.ts';

export const THEMES: Theme[] = [plains, forest, desert, cave, swamp, tundra, volcano, coast, graveyard, citadel, training, vault, vaultGate, vaultDeep, raidForge, raidSoul];

const ROOT = path.resolve(import.meta.dirname, '../../..');
const OUT = path.join(ROOT, 'public/assets/backdrops');
const SHOTS = path.join(ROOT, '.shots/backdrops');

export default function backdrops() {
  const only = process.env.BACKDROP?.split(',');
  const manifestFile = path.join(OUT, 'backdrops.json');
  const manifest: Record<string, unknown> = only && fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {};
  for (const theme of THEMES) {
    if (only && !only.includes(theme.id)) continue;
    const layers = theme.build();
    for (const [name] of LAYERS) {
      layers[name].save(path.join(OUT, theme.id, `${name}.png`));
      const s = seamScore(layers[name]);
      if (s.seam > s.interior * 1.05 + 1) console.warn(`  ! ${theme.id}/${name}: visible seam (${s.seam.toFixed(1)} vs ${s.interior.toFixed(1)})`);
    }
    manifest[theme.id] = {
      name: theme.name,
      layers: LAYERS.map(([name, factor]) => ({ file: `${theme.id}/${name}.png`, factor })),
      horizon: HORIZON,
      ambient: theme.ambient,
      shadow: theme.shadow,
      ...(theme.particles ? { particles: theme.particles } : {}),
    };
    preview(theme, layers, 0).save(path.join(SHOTS, `${theme.id}.png`));
    preview(theme, layers, 480).save(path.join(SHOTS, `${theme.id}_scroll.png`));
    console.log(`backdrops: ${theme.id}`);
  }
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2));
}
