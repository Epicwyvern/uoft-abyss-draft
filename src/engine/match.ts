import { cloneRuleset, defaultRuleset, type Ruleset, type Side } from '../config/ruleset';
import { suggestBonus, type BonusAllocation, type TeamKey } from './bonus';
import { buildSteps, deriveDraft, tryLockIn, type DraftView, type RulesLookup, type Step } from './draft';

export type Stage = 'settings' | 'coinflip' | 'prep' | 'draft';
export type Coin = 'heads' | 'tails';

export interface TeamSettings {
  name: string;
  players: string[];
  /** Per-player points; team total is their sum. null = not entered. */
  points: (number | null)[];
}

export interface MatchSettings {
  matchLabel: string;
  teams: Record<TeamKey, TeamSettings>;
  /** 'auto' = bonus follows the points via the ruleset table; 'manual' = host-set. */
  bonusMode: 'auto' | 'manual';
  bonus: BonusAllocation;
  travelerDisplay: 'both' | 'byTeam';
}

export interface CoinFlipState {
  calls: Record<TeamKey, Coin>;
  result: Coin | null;
}

/**
 * Chess clock. Time is committed into `remainingMs` whenever the running side changes;
 * `runningSide` has been ticking since `since`.
 */
export interface ClockState {
  remainingMs: Record<Side, number>;
  runningSide: Side | null;
  since: number | null;
  paused: boolean;
}

export interface PrepState {
  remainingMs: number;
  since: number | null; // running when non-null
}

export interface Match {
  version: 1;
  stage: Stage;
  ruleset: Ruleset;
  settings: MatchSettings;
  coinFlip: CoinFlipState | null;
  sides: Record<Side, TeamKey> | null;
  prep: PrepState;
  clock: ClockState;
  /** Character ids filling steps in order (bonus bans first, then the snake). Undo pops. */
  log: string[];
}

export function newSettings(): MatchSettings {
  return {
    matchLabel: '',
    teams: {
      A: { name: '', players: ['', ''], points: [null, null] },
      B: { name: '', players: ['', ''], points: [null, null] },
    },
    bonusMode: 'auto',
    bonus: { team: null, joker: 0, extra: 0 },
    travelerDisplay: 'both',
  };
}

function freshClock(r: Ruleset): ClockState {
  const ms = r.timers.perTeamSeconds * 1000;
  return { remainingMs: { T1: ms, T2: ms }, runningSide: null, since: null, paused: false };
}

export function newMatch(settings: MatchSettings = newSettings(), ruleset: Ruleset = defaultRuleset): Match {
  return {
    version: 1,
    stage: 'settings',
    ruleset: cloneRuleset(ruleset),
    settings,
    coinFlip: null,
    sides: null,
    prep: { remainingMs: ruleset.timers.prepSeconds * 1000, since: null },
    clock: freshClock(ruleset),
    log: [],
  };
}

export function teamTotal(t: TeamSettings): number | null {
  if (t.points.every((p) => p === null)) return null;
  return t.points.reduce<number>((sum, p) => sum + (p ?? 0), 0);
}

/** In 'auto' mode, recompute the bonus allocation from the entered points. */
export function withAutoBonus(settings: MatchSettings, ruleset: Ruleset): MatchSettings {
  if (settings.bonusMode !== 'auto') return settings;
  const a = teamTotal(settings.teams.A);
  const b = teamTotal(settings.teams.B);
  if (a === null || b === null) return { ...settings, bonus: { team: null, joker: 0, extra: 0 } };
  const { team, joker, extra } = suggestBonus(a, b, ruleset.bonusBanTable);
  return { ...settings, bonus: { team, joker, extra } };
}

export function sideOf(match: Match, team: TeamKey): Side | null {
  if (!match.sides) return null;
  return match.sides.T1 === team ? 'T1' : 'T2';
}

export function matchSteps(match: Match): Step[] {
  const { bonus } = match.settings;
  const side = bonus.team ? sideOf(match, bonus.team) : null;
  return buildSteps(match.ruleset, { side, joker: bonus.joker, extra: bonus.extra });
}

export function matchDraft(match: Match): DraftView {
  return deriveDraft(matchSteps(match), match.log);
}

// ---------- clocks ----------

export function clockRemaining(clock: ClockState, side: Side, now: number): number {
  const live = clock.runningSide === side && clock.since !== null ? now - clock.since : 0;
  return Math.max(0, clock.remainingMs[side] - live);
}

export function prepRemaining(prep: PrepState, now: number): number {
  const live = prep.since !== null ? now - prep.since : 0;
  return Math.max(0, prep.remainingMs - live);
}

/** Which side's clock should be running given the draft position (ignoring pause). */
function activeClockSide(match: Match): Side | null {
  if (match.stage !== 'draft') return null;
  const view = matchDraft(match);
  if (!view.current) return null;
  if (view.inBonusBans && !match.ruleset.timers.runDuringBonusBans) return null;
  return view.current.side;
}

/** Commit elapsed time, then point the clock at whoever should be running now. */
function syncClock(match: Match, now: number): Match {
  const c = match.clock;
  const remainingMs = { ...c.remainingMs };
  if (c.runningSide && c.since !== null) {
    remainingMs[c.runningSide] = Math.max(0, remainingMs[c.runningSide] - (now - c.since));
  }
  const next = c.paused ? null : activeClockSide(match);
  return { ...match, clock: { ...c, remainingMs, runningSide: next, since: next ? now : null } };
}

// ---------- actions ----------

export type Action =
  | { type: 'updateSettings'; settings: MatchSettings }
  | { type: 'updateRuleset'; ruleset: Ruleset }
  | { type: 'startCoinFlip'; teamAHeads: boolean }
  | { type: 'flipCoin'; result: Coin }
  | { type: 'reflip'; teamAHeads: boolean }
  | { type: 'chooseSide'; winnerSide: Side }
  | { type: 'setSides'; t1: TeamKey }
  | { type: 'backToSettings' }
  | { type: 'beginDraft'; now: number }
  | { type: 'prepToggle'; now: number }
  | { type: 'prepReset' }
  | { type: 'prepSkip'; now: number }
  | { type: 'lockIn'; characterId: string; now: number }
  | { type: 'undo'; now: number }
  | { type: 'clockPause'; now: number }
  | { type: 'clockResume'; now: number }
  | { type: 'clockAdjust'; side: Side; deltaMs: number; now: number }
  | { type: 'resetDraft' } // clock comes back paused, so no timestamp is needed
  | { type: 'newMatch'; keepSettings: boolean }
  | { type: 'load'; match: Match };

export function createReducer(lookup: RulesLookup) {
  return function reducer(match: Match, action: Action): Match {
    switch (action.type) {
      case 'updateSettings':
        return { ...match, settings: withAutoBonus(action.settings, match.ruleset) };

      case 'updateRuleset': {
        const r = cloneRuleset(action.ruleset);
        // Timers follow the ruleset until the draft begins.
        return {
          ...match,
          ruleset: r,
          settings: withAutoBonus(match.settings, r),
          prep: { remainingMs: r.timers.prepSeconds * 1000, since: null },
          clock: freshClock(r),
        };
      }

      case 'startCoinFlip':
      case 'reflip':
        return {
          ...match,
          stage: 'coinflip',
          sides: null,
          coinFlip: {
            calls: action.teamAHeads ? { A: 'heads', B: 'tails' } : { A: 'tails', B: 'heads' },
            result: null,
          },
        };

      case 'flipCoin':
        if (!match.coinFlip) return match;
        return { ...match, coinFlip: { ...match.coinFlip, result: action.result } };

      case 'chooseSide': {
        const flip = match.coinFlip;
        if (!flip?.result) return match;
        const winner: TeamKey = flip.calls.A === flip.result ? 'A' : 'B';
        const loser: TeamKey = winner === 'A' ? 'B' : 'A';
        const sides = action.winnerSide === 'T1' ? { T1: winner, T2: loser } : { T1: loser, T2: winner };
        return { ...match, sides };
      }

      case 'setSides':
        return { ...match, sides: { T1: action.t1, T2: action.t1 === 'A' ? 'B' : 'A' } };

      case 'backToSettings':
        return { ...match, stage: 'settings', coinFlip: null, sides: null };

      case 'beginDraft': {
        if (!match.sides) return match;
        const r = match.ruleset;
        const base: Match = {
          ...match,
          log: [],
          clock: freshClock(r),
          prep: { remainingMs: r.timers.prepSeconds * 1000, since: null },
        };
        if (r.timers.prepEnabled) return { ...base, stage: 'prep' };
        return syncClock({ ...base, stage: 'draft' }, action.now);
      }

      case 'prepToggle': {
        const p = match.prep;
        if (p.since === null) return { ...match, prep: { ...p, since: action.now } };
        return { ...match, prep: { remainingMs: prepRemaining(p, action.now), since: null } };
      }

      case 'prepReset':
        return { ...match, prep: { remainingMs: match.ruleset.timers.prepSeconds * 1000, since: null } };

      case 'prepSkip':
        if (match.stage !== 'prep') return match;
        return syncClock({ ...match, stage: 'draft', prep: { ...match.prep, since: null } }, action.now);

      case 'lockIn': {
        if (match.stage !== 'draft') return match;
        const log = tryLockIn(matchSteps(match), match.log, action.characterId, lookup);
        if (!log) return match;
        return syncClock({ ...match, log }, action.now);
      }

      case 'undo':
        if (match.stage !== 'draft' || match.log.length === 0) return match;
        return syncClock({ ...match, log: match.log.slice(0, -1) }, action.now);

      case 'clockPause': {
        const synced = syncClock(match, action.now);
        return { ...synced, clock: pausedClock(synced.clock) };
      }

      case 'clockResume':
        return syncClock({ ...match, clock: { ...match.clock, paused: false } }, action.now);

      case 'clockAdjust': {
        const synced = syncClock(match, action.now);
        const remainingMs = { ...synced.clock.remainingMs };
        remainingMs[action.side] = Math.max(0, remainingMs[action.side] + action.deltaMs);
        return { ...synced, clock: { ...synced.clock, remainingMs } };
      }

      case 'resetDraft':
        // Back to step 1 with full clocks, paused so the host restarts deliberately.
        if (match.stage !== 'draft') return match;
        return { ...match, log: [], clock: pausedClock(freshClock(match.ruleset)) };

      case 'newMatch':
        return newMatch(action.keepSettings ? match.settings : newSettings(), match.ruleset);

      case 'load':
        return action.match;
    }
  };
}

function pausedClock(c: ClockState): ClockState {
  return { ...c, paused: true, runningSide: null, since: null };
}
