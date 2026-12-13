/**
 * Champions that were replaced by new art under a new id, listed under the save
 * version that made the change: old id -> new id. Loading an older save moves
 * each champion's progress and squad slot to its replacement.
 *
 * Steps are applied one version at a time, never chained within a version, so
 * an id can be reused by a different champion in a later version (Elowen: the
 * Epic placeholder became Isolde in version 3, and the name went to a Rare).
 */
export const RENAMED_CHAMPIONS: Record<number, Record<string, string>> = {
  // Milestone 3: the owner's first batch of champion art.
  3: {
    brakka: 'bronzebark',
    halvard: 'seraphine',
    elowen: 'isolde',
    morwen: 'grimswick',
    zephyra: 'azhara',
    tobin: 'rikkit',
    sahir: 'kaida',
    fenn: 'fenrik',
    orla: 'myrr',
    pim: 'elowen',
    alden: 'darius',
    garrick: 'flint',
    wren: 'runa',
    odo: 'nemi',
    hobb: 'borik',
    lysa: 'aldric',
    nib: 'tink',
  },
  // Before Milestone 5: the owner's second batch, which replaced the last placeholders.
  6: {
    orvane: 'ilyr',
    ysolde: 'morpheth',
    pyrrhax: 'vhaless',
    cindra: 'malviora',
    mirelle: 'lyrabelle',
    thornwick: 'inkara',
    voltrik: 'rhaegor',
    auriel: 'garron',
    malrek: 'kheprakk',
    rilka: 'corvin',
    vex: 'sashira',
  },
};

/** The id a champion saved at `savedVersion` has today. */
export function currentChampionId(id: string, savedVersion: number): string {
  for (const [version, renames] of Object.entries(RENAMED_CHAMPIONS)) {
    if (Number(version) > savedVersion && renames[id]) id = renames[id];
  }
  return id;
}
