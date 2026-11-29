import type { BonusTier } from '../config/ruleset';

export type TeamKey = 'A' | 'B';

export interface BonusAllocation {
  team: TeamKey | null;
  joker: number;
  extra: number;
}

/** Highest tier whose minDiff <= diff. Below the first tier: no bonus bans. */
export function bonusForDiff(diff: number, table: BonusTier[]): { joker: number; extra: number } {
  let result = { joker: 0, extra: 0 };
  for (const tier of [...table].sort((a, b) => a.minDiff - b.minDiff)) {
    if (diff >= tier.minDiff) result = { joker: tier.joker, extra: tier.extra };
  }
  return result;
}

/** The weaker (lower-points) team receives the bonus bans. Tie → none. */
export function suggestBonus(
  pointsA: number,
  pointsB: number,
  table: BonusTier[],
): BonusAllocation & { diff: number } {
  const diff = Math.abs(pointsA - pointsB);
  const { joker, extra } = bonusForDiff(diff, table);
  if (diff === 0 || joker + extra === 0) return { team: null, joker: 0, extra: 0, diff };
  return { team: pointsA < pointsB ? 'A' : 'B', joker, extra, diff };
}
