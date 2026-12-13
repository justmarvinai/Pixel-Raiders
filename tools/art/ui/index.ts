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
import { buildSprites } from './sprites.ts';
import { buildGlyphIcons, buildSkillTiles, composedPreview } from './icons-glyphs.ts';

const OUT = path.resolve(import.meta.dirname, '../../../public/assets/ui');

export default function ui() {
  fs.mkdirSync(path.join(OUT, 'frames'), { recursive: true });

  // ---- frames
  const frames = buildFrames();
  const frameIndex: Record<string, { w: number; h: number; slice: number | number[] }> = {};
  for (const f of frames) {
    f.canvas.save(path.join(OUT, 'frames', `${f.name}.png`));
    frameIndex[f.name] = { w: f.canvas.w, h: f.canvas.h, slice: f.slice };
  }
  fs.writeFileSync(path.join(OUT, 'frames.json'), JSON.stringify(frameIndex, null, 1));
  frameSheet('frames.png', frames, {
    panel: [[200, 134], [90, 60]],
    panel_plain: [[120, 80], [60, 30]],
    hud: [[120, 40]],
    inset: [[100, 60], [40, 20]],
    chip: [[80, 20]],
    well: [[60, 40]],
    button: [[80, 22], [40, 20]],
    button_hover: [[80, 22]],
    button_down: [[80, 22]],
    button_disabled: [[80, 22]],
    button_blue: [[60, 22]],
    button_blue_hover: [[60, 22]],
    button_blue_down: [[60, 22]],
    button_red: [[60, 22]],
    button_red_hover: [[60, 22]],
    button_red_down: [[60, 22]],
    tab: [[68, 24]],
    tab_active: [[68, 24]],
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
  });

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
