import type { BonusKind, Ruleset, Side } from '../config/ruleset';

export type StepKind = 'ban' | 'pick' | BonusKind;

export interface Step {
  index: number;
  side: Side;
  kind: StepKind;
  /** 1-based count of this kind for this side ("Pick 3", "Joker Ban 1"). */
  number: number;
  /** Position inside a run of consecutive same-side, same-kind steps ("Pick 1 of 2"). */
  turnPos: number;
  turnSize: number;
}

/** Only the per-character fields the rules need, so tests can use fake characters. */
export interface CharacterRules {
  id: string;
  bannable: boolean;
  maxPerTeam: number;
}
export type RulesLookup = (id: string) => CharacterRules | undefined;

export interface BonusSetup {
  side: Side | null;
  joker: number;
  extra: number;
}

export interface Entry {
  step: Step;
  characterId: string;
}

export const otherSide = (s: Side): Side => (s === 'T1' ? 'T2' : 'T1');

/** One round of the draft order: a run of bans and the picks after it. */
export interface DraftRound {
  /** 1-based. */
  round: number;
  firstBan: Side | null;
  firstPick: Side | null;
}

/**
 * The draft order cut into rounds (a round starts at each ban that follows a pick), with who bans
 * and who picks first in each. What the coin flip's side cards say a side gets.
 */
export function draftRounds(order: Ruleset['draftOrder']): DraftRound[] {
  const rounds: DraftRound[] = [];
  let r: DraftRound | null = null;
  let prev: Ruleset['draftOrder'][number] | null = null;
  for (const step of order) {
    if (!r || (step.kind === 'ban' && prev?.kind === 'pick')) {
      r = { round: rounds.length + 1, firstBan: null, firstPick: null };
      rounds.push(r);
    }
    if (step.kind === 'ban') r.firstBan ??= step.team;
    else r.firstPick ??= step.team;
    prev = step;
  }
  return rounds;
}

/** Full step list: bonus bans (in ruleset order) followed by the snake. */
export function buildSteps(ruleset: Ruleset, bonus: BonusSetup): Step[] {
  const raw: { side: Side; kind: StepKind }[] = [];
  if (bonus.side) {
    for (const kind of ruleset.bonusBanOrder) {
      const count = kind === 'joker' ? bonus.joker : bonus.extra;
      for (let i = 0; i < count; i++) raw.push({ side: bonus.side, kind });
    }
  }
  for (const d of ruleset.draftOrder) raw.push({ side: d.team, kind: d.kind });

  const counters = new Map<string, number>();
  const steps: Step[] = raw.map((r, index) => {
    const key = `${r.side}:${r.kind}`;
    const number = (counters.get(key) ?? 0) + 1;
    counters.set(key, number);
    return { index, side: r.side, kind: r.kind, number, turnPos: 1, turnSize: 1 };
  });

  // Group consecutive same-side, same-kind steps into turns.
  let start = 0;
  for (let i = 1; i <= steps.length; i++) {
    const prev = steps[i - 1]!;
    const cur = steps[i];
    if (!cur || cur.side !== prev.side || cur.kind !== prev.kind) {
      const size = i - start;
      for (let j = start; j < i; j++) {
        steps[j]!.turnPos = j - start + 1;
        steps[j]!.turnSize = size;
      }
      start = i;
    }
  }
  return steps;
}

export function entriesFor(steps: Step[], log: string[]): Entry[] {
  return log.slice(0, steps.length).map((characterId, i) => ({ step: steps[i]!, characterId }));
}

export const isBanKind = (k: StepKind) => k !== 'pick';

/**
 * Why `char` can't fill `step` given what's already happened, or null if it can.
 * This is the core rule of the draft — see docs/DRAFT_PHASE.md §4.2.
 */
export function unavailableReason(
  char: CharacterRules,
  step: Step,
  entries: Entry[],
): string | null {
  const mine = entries.filter((e) => e.characterId === char.id);

  if (isBanKind(step.kind)) {
    if (!char.bannable) return 'Cannot be banned';
    for (const e of mine) {
      if (e.step.kind === 'pick') return 'Already picked';
      if (e.step.kind === 'ban' || e.step.kind === 'extra') return 'Already banned';
      // A joker ban only blocks the opponent's picks. The opponent may still
      // normal-ban it (to deny it to the joker owner); the owner may not re-ban it.
      if (e.step.kind === 'joker' && (e.step.side === step.side || step.kind !== 'ban')) {
        return 'Already joker-banned';
      }
    }
    return null;
  }

  // Picks
  for (const e of mine) {
    if (e.step.kind === 'ban' || e.step.kind === 'extra') return 'Banned';
    if (e.step.kind === 'joker' && e.step.side !== step.side) return 'Joker-banned for this team';
  }
  const picks = mine.filter((e) => e.step.kind === 'pick');
  if (char.maxPerTeam > 1) {
    const own = picks.filter((e) => e.step.side === step.side).length;
    return own >= char.maxPerTeam ? `Limit ${char.maxPerTeam} per team reached` : null;
  }
  return picks.length > 0 ? 'Already picked' : null;
}

export interface SideView {
  picks: Step[];
  bans: Step[];
  jokers: Step[];
  extras: Step[];
}

export interface DraftView {
  steps: Step[];
  entries: Entry[];
  /** The step waiting to be filled, or null when complete. */
  current: Step | null;
  complete: boolean;
  /** True while bonus bans are still being made. */
  inBonusBans: boolean;
  /** character id filling a step index, if filled */
  filled: (stepIndex: number) => string | undefined;
  bySide: Record<Side, SideView>;
}

export function deriveDraft(steps: Step[], log: string[]): DraftView {
  const entries = entriesFor(steps, log);
  const current = steps[entries.length] ?? null;
  const bySide = (side: Side): SideView => {
    const of = (kind: StepKind) => steps.filter((s) => s.side === side && s.kind === kind);
    return { picks: of('pick'), bans: of('ban'), jokers: of('joker'), extras: of('extra') };
  };
  return {
    steps,
    entries,
    current,
    complete: current === null,
    inBonusBans: current !== null && (current.kind === 'joker' || current.kind === 'extra'),
    filled: (i) => log[i],
    bySide: { T1: bySide('T1'), T2: bySide('T2') },
  };
}

/** Validates and returns the new log, or null if the selection is illegal. */
export function tryLockIn(
  steps: Step[],
  log: string[],
  characterId: string,
  lookup: RulesLookup,
): string[] | null {
  const step = steps[log.length];
  const char = lookup(characterId);
  if (!step || !char) return null;
  if (unavailableReason(char, step, entriesFor(steps, log)) !== null) return null;
  return [...log, characterId];
}
