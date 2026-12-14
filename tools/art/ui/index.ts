/**
 * UI kit generator: 9-slice frames, icon atlas and loose sprites.
 *   npm run art -- ui
 * Output: public/assets/ui/ (shipped) and .shots/ui/ (review sheets).
 */
import fs from 'node:fs';
import path from 'node:path';
import { buildFrames } from './frames.ts';
import { frameSheet, iconSheet, iconSheetActual, spriteSheet } from './preview.ts';
import { pack, type AtlasEntry } from './atlas.ts';
import { buildItemIcons } from './icons-items.ts';
import { buildStatusIcons } from './icons-status.ts';
import { buildMiscIcons } from './icons-misc.ts';
import { buildMenuIcons } from './icons-menu.ts';
import { buildTreeIcons } from './icons-tree.ts';
import { buildRaidIcons } from './icons-raids.ts';
import { buildArtifactIcons } from './icons-artifacts.ts';
import { buildSprites } from './sprites.ts';
import { buildGlyphIcons, buildSkillTiles, composedPreview } from './icons-glyphs.ts';

const OUT = path.resolve(import.meta.dirname, '../../../public/assets/ui');

export default function ui() {
  fs.mkdirSync(path.join(OUT, 'frames'), { recursive: true });

  // ---- frames
  const frames = buildFrames();
  const frameIndex: Record<string, { w: number; h: number; slice: number | number[]; repeat?: boolean }> = {};
  // frames that are gone stay gone
  for (const f of fs.readdirSync(path.join(OUT, 'frames'))) fs.rmSync(path.join(OUT, 'frames', f));
  for (const f of frames) {
    f.canvas.save(path.join(OUT, 'frames', `${f.name}.png`));
    frameIndex[f.name] = { w: f.canvas.w, h: f.canvas.h, slice: f.slice, ...(f.repeat ? { repeat: true } : {}) };
  }
  fs.writeFileSync(path.join(OUT, 'frames.json'), JSON.stringify(frameIndex, null, 1));
  // review sizes (art pixels): blades at their own height, plates at a few sizes
  const sizes: Record<string, [number, number][]> = {
    panel: [[200, 134], [90, 60]],
    panel_plain: [[120, 80], [60, 30]],
    hud: [[120, 40]],
    inset: [[100, 60], [40, 20]],
    chip: [[80, 20]],
    well: [[60, 40]],
    card_common: [[66, 92]],
    card_rare: [[66, 92]],
    card_epic: [[66, 92]],
    card_legendary: [[66, 92], [34, 34]],
    bar: [[100, 8], [60, 6]],
    tooltip: [[90, 40]],
    banner: [[150, 22], [90, 22]],
    topbar: [[200, 22]],
    rail: [[60, 120]],
    tray: [[200, 60]],
  };
  for (const f of frames) {
    if (sizes[f.name]) continue;
    const h = f.canvas.h;
    if (f.name.startsWith('squad')) sizes[f.name] = [[100, h]];
    else if (f.name.startsWith('plate')) sizes[f.name] = [[18, 18], [40, 18]];
    else if (f.name.startsWith('menu')) sizes[f.name] = [[94, h]];
    else sizes[f.name] = [[h * 3, h]];
  }
  frameSheet('frames.png', frames, sizes);

  // ---- icons
  const groups: Record<string, AtlasEntry[]> = {
    items: buildItemIcons(),
    status: buildStatusIcons(),
    misc: buildMiscIcons(),
    menu: buildMenuIcons(),
    glyphs: buildGlyphIcons(),
    tiles: buildSkillTiles(),
    tree: buildTreeIcons(),
    raids: buildRaidIcons(),
    artifacts: buildArtifactIcons(),
  };
  const icons = Object.values(groups).flat();
  const { atlas, index } = pack(icons);
  atlas.save(path.join(OUT, 'icons.png'));
  fs.writeFileSync(path.join(OUT, 'icons.json'), JSON.stringify(index));
  for (const [name, list] of Object.entries(groups)) {
    iconSheet(`icons_${name}.png`, list, 6, 10);
    iconSheetActual(`icons_${name}_3x.png`, list, 20);
  }

  iconSheet('icons_skills_composed.png', composedPreview(), 4, 11);

  // ---- sprites
  fs.mkdirSync(path.join(OUT, 'sprites'), { recursive: true });
  const sprites = buildSprites();
  for (const s of sprites) s.canvas.save(path.join(OUT, 'sprites', `${s.name}.png`));
  const chests = sprites.filter((s) => s.name.startsWith('raid_chest'));
  spriteSheet(
    'sprites.png',
    sprites.filter((s) => s.name !== 'logo' && !chests.includes(s)),
    8,
  );
  // closed and open side by side, tier by tier; then at the real 3x
  spriteSheet('raid_chests.png', chests, 6);
  spriteSheet('raid_chests_3x.png', chests, 3);
  spriteSheet(
    'logo.png',
    sprites.filter((s) => s.name === 'logo'),
    4,
  );

  console.log(`ui: ${frames.length} frames, ${icons.length} icons, ${sprites.length} sprites`);
}
