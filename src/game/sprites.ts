/**
 * Where a unit's still lives under public/assets: one image per facing in
 * `units/<sprite>/`, except the training dummy, which is code-drawn UI art.
 * Shared by the battle renderer and the menus so both find the same file.
 */
export const unitSpritePath = (sprite: string, facing: string) => (sprite === 'dummy' ? 'ui/sprites/dummy.png' : `units/${sprite}/${facing}.png`);
