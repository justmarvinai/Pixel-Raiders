import { BALANCE } from '@/data/balance';
import { BRANCH_BY_ID, TREE_BONUS, type TreeBonus, type TreeBonusId, type TreeNodeDef } from '@/data/skilltree';

/** Up to two decimals, no trailing zeros: 0.8, 1.5, 12. */
const num = (v: number) => String(Math.round(v * 100) / 100);

/** A bonus in words, for a value of it: "+6% ATK", "Immune to Stun and Freeze". */
export function bonusText(id: TreeBonusId, value: number): string {
  const def = TREE_BONUS[id];
  const size = Math.abs(value);
  const shown =
    def.fmt === 'pct' ? `${num(size * 100)}%` : def.fmt === 'pp' || def.fmt === 'meter' ? `${num(size)}%` : def.fmt === 'hours' ? `${num(size)} hour${size === 1 ? '' : 's'}` : def.fmt === 'flag' ? '' : num(size);
  const sign = def.unsigned || def.fmt === 'flag' || def.fmt === 'hours' ? '' : value < 0 ? '-' : '+';
  return def.text.replace('#', sign + shown).replace('{execute}', `${Math.round(BALANCE.combat.executeBelow * 100)}%`);
}

/** Whether a bonus works against the player (more damage taken, less speed). */
export const isDownside = (id: TreeBonusId, value: number) => (id === 'dmgTakenPct' ? value > 0 : value < 0);

/** What a node gives for `ranks` ranks, one line per bonus. */
export function bonusLines(bonus: TreeBonus, ranks = 1): { id: TreeBonusId; value: number; text: string; bad: boolean }[] {
  return (Object.entries(bonus) as [TreeBonusId, number][]).map(([id, v]) => {
    const value = Math.round(v * ranks * 1e6) / 1e6;
    return { id, value, text: bonusText(id, value), bad: isDownside(id, value) };
  });
}

export const KIND_NAME = { root: 'The centre', minor: 'Minor star', notable: 'Notable', keystone: 'Keystone' } as const;

/** "Minor star of Might", "Keystone of Tempo", a bridge: "Minor star between Might and Aegis". */
export function nodeKind(n: TreeNodeDef): string {
  if (!n.branch) return KIND_NAME.root;
  if (n.bridgeTo) return `${KIND_NAME[n.kind]} between ${BRANCH_BY_ID[n.branch].name} and ${BRANCH_BY_ID[n.bridgeTo].name}`;
  return `${KIND_NAME[n.kind]} of ${BRANCH_BY_ID[n.branch].name}`;
}
