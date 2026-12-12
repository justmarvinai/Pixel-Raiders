/**
 * Champions whose id changed, old id -> new id.
 *
 * When a placeholder champion is turned into a newly drawn one (new art, new name), its record
 * gets the new id and the old id is listed here. Saves that own the old champion keep it, with
 * all its levels, stars and skills, under the new name. Never remove an entry: an old save may
 * still hold the old id.
 */
export const RENAMED_CHAMPIONS: Record<string, string> = {};

/** The current id for a champion id from any version of the game (follows renames in a chain). */
export function currentChampionId(id: string): string {
  for (let i = 0; i < 16 && RENAMED_CHAMPIONS[id]; i++) id = RENAMED_CHAMPIONS[id];
  return id;
}
