/**
 * Every tournament rule lives here as plain data.
 * The engine only reads a Ruleset; nothing else in the app hardcodes a rule.
 * A match stores a copy of the ruleset it was played under.
 */

export type Side = 'T1' | 'T2';
export type BonusKind = 'joker' | 'extra';

export interface DraftStepDef {
  team: Side;
  kind: 'ban' | 'pick';
}

/** Tier applies when the point difference is >= minDiff (highest matching tier wins). */
export interface BonusTier {
  minDiff: number;
  joker: number;
  extra: number;
}

export interface Ruleset {
  id: string;
  name: string;
  /** The snake. Change order/length here; slot counts and labels are derived from it. */
  draftOrder: DraftStepDef[];
  bonusBanTable: BonusTier[];
  /** e.g. ['joker', 'extra'] = all joker bans first, then all extra bans. */
  bonusBanOrder: BonusKind[];
  timers: {
    /** Chess clock: each team's budget for the whole draft. */
    perTeamSeconds: number;
    prepEnabled: boolean;
    prepSeconds: number;
    /** Whether the bonus team's clock runs while it makes bonus bans. */
    runDuringBonusBans: boolean;
    /** What happens at 0:00. Only 'freezeRed' exists for now (draft continues). */
    overtime: 'freezeRed';
  };
  playersPerTeam: number;
  verification: VerificationRules;
  clearTimes: ClearTimesRules;
}

/** Phase 3 rules: runs, resets and which abyss is shown. See docs/CLEAR_TIMES_PHASE.md §3. */
export interface ClearTimesRules {
  /** Shown in run numbers (12-1-1) and used to pick the floor from the abyss data. */
  floor: number;
  /** Runs per chamber (= per player). Chamber c runs `${floor}-${c}-1` … `${floor}-${c}-${roomsPerChamber}`. */
  roomsPerChamber: number;
  freeResetsPerPlayer: number;
  /** Added to the team's total for each reset past the free ones. */
  resetPenaltySeconds: number;
  /** alioth.wiki phase label (its "Ver", e.g. '7.2'), or 'latest' for whatever is live. Display only. */
  abyssPhase: string;
}

/** Phase 2 rules: lineup shape, cost caps and weapon costs. See docs/VERIFICATION_PHASE.md §4. */
export interface VerificationRules {
  chambers: number;
  charactersPerChamber: number;
  costCapPerChamber: number;
  costCapPerTeam: number;
  /** Refinement never changes cost. */
  weaponCost: {
    /** 5-star weapons outside the standard banner. */
    exclusive5: number;
    standard5: number;
    /** 4-star and below. */
    lowerRarity: number;
  };
  /** Cost exceptions. No characterId = applies to everyone. Character-specific wins. */
  weaponCostOverrides: { weaponId: string; characterId?: string; cost: number }[];
  /** Display only; never affects cost. */
  levels: number[];
  defaultLevel: number;
}

const T1 = 'T1' as const;
const T2 = 'T2' as const;
const ban = (team: Side): DraftStepDef => ({ team, kind: 'ban' });
const pick = (team: Side): DraftStepDef => ({ team, kind: 'pick' });

/** 7.2a Abyss Tourney Rules. */
export const defaultRuleset: Ruleset = {
  id: '7.2a',
  name: '7.2a Abyss Tourney Rules',
  draftOrder: [
    ban(T1), ban(T2),
    pick(T1), pick(T2), pick(T2), pick(T1), pick(T1), pick(T2), pick(T2), pick(T1),
    ban(T2), ban(T1),
    pick(T2), pick(T1), pick(T1), pick(T2), pick(T2), pick(T1), pick(T1), pick(T2),
  ],
  bonusBanTable: [
    { minDiff: 50, joker: 0, extra: 1 },
    { minDiff: 100, joker: 0, extra: 2 },
    { minDiff: 180, joker: 1, extra: 1 },
    { minDiff: 280, joker: 1, extra: 2 },
    { minDiff: 360, joker: 1, extra: 3 },
    { minDiff: 440, joker: 2, extra: 3 },
    { minDiff: 520, joker: 3, extra: 3 },
    { minDiff: 620, joker: 3, extra: 4 },
    { minDiff: 720, joker: 3, extra: 5 },
    { minDiff: 820, joker: 4, extra: 6 },
  ],
  bonusBanOrder: ['joker', 'extra'],
  timers: {
    perTeamSeconds: 600,
    prepEnabled: true,
    prepSeconds: 300,
    runDuringBonusBans: false,
    overtime: 'freezeRed',
  },
  playersPerTeam: 2,
  verification: {
    chambers: 2,
    charactersPerChamber: 4,
    costCapPerChamber: 6,
    costCapPerTeam: 8,
    weaponCost: { exclusive5: 1, standard5: 0, lowerRarity: 0 },
    // Traveler's signature, free for everyone (every player gets it for free).
    weaponCostOverrides: [{ weaponId: 'exaiphanes-blade', cost: 0 }],
    levels: [1, 20, 40, 50, 60, 70, 80, 90, 95, 100],
    defaultLevel: 90,
  },
  clearTimes: {
    floor: 12,
    roomsPerChamber: 3,
    freeResetsPerPlayer: 3,
    resetPenaltySeconds: 10,
    abyssPhase: '7.2',
  },
};

export function cloneRuleset(r: Ruleset): Ruleset {
  return structuredClone(r);
}

/** Rulesets saved before a phase existed get that phase's default rules. */
export function withRulesetDefaults(r: Ruleset): Ruleset {
  let verification = r.verification ?? structuredClone(defaultRuleset.verification);
  // Rulesets saved with 0.1.4's level list (80 and up) get the full 1–100 breakpoints.
  if (verification.levels.join() === OLD_DEFAULT_LEVELS) {
    verification = { ...verification, levels: [...defaultRuleset.verification.levels] };
  }
  if (verification === r.verification && r.clearTimes) return r;
  return {
    ...r,
    verification,
    clearTimes: r.clearTimes ?? structuredClone(defaultRuleset.clearTimes),
  };
}

const OLD_DEFAULT_LEVELS = '80,90,95,100';

/** Levels a character can be set to. */
export const MIN_LEVEL = 1;
export const MAX_LEVEL = 100;
