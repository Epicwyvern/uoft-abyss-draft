import { cloneRuleset, defaultRuleset, withRulesetDefaults, type Ruleset, type Side } from '../config/ruleset';
import { DEFAULT_FORMAT_ID, formatById, LEGACY_FORMAT_ID } from '../formats';
import { suggestBonus, type BonusAllocation, type TeamKey } from './bonus';
import { buildSteps, deriveDraft, tryLockIn, type DraftView, type RulesLookup, type Step } from './draft';
import {
  buildVerification,
  deriveTeam,
  patchLoadout,
  swapChamberPlayers,
  swapPositions,
  type Catalog,
  type Loadout,
  type TeamVerification,
  type VerificationState,
} from './verification';
import {
  matchResult,
  newClearTimes,
  setResets,
  setRunNote,
  setRunTime,
  type AbyssSnapshot,
  type ClearTimesState,
} from './clearTimes';

export type Stage = 'settings' | 'coinflip' | 'prep' | 'draft' | 'verification' | 'clearTimes' | 'result';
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
  /** Online play only: who sees what before it's final (docs/MULTIPLAYER.md §5). */
  visibility: Visibility;
}

export interface Visibility {
  /** Can the opposing team see a team's hover? (The team itself, console and broadcast always do.) */
  hoverToEnemy: 'hidden' | 'visible';
  /** 'onSubmit': a lineup is hidden from everyone but its team until that team submits. */
  lineupVisibility: 'onSubmit' | 'live';
}

export const defaultVisibility: Visibility = { hoverToEnemy: 'hidden', lineupVisibility: 'onSubmit' };

export interface CoinFlipState {
  calls: Record<TeamKey, Coin>;
  result: Coin | null;
  /** How many times the coin has been flipped, so a re-flip that lands the same way still plays. */
  flips?: number;
  /** The easter egg this flip plays while it spins (a key of PRESENTATION.easterEggs.coinFlip.eggs), if any. The host rolls it, so every screen agrees. */
  egg?: string;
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
  /**
   * The prep easter egg (components/PrepEgg.tsx): the time left when Istaroth shows, or null for none
   * this time. The host rolls it when the timer first starts, so every screen agrees; a reset rolls again.
   */
  eggAt?: number | null;
}

export interface Match {
  version: 1;
  /** The format this match is played under (src/formats). Decides the flow and the screens. */
  format: string;
  stage: Stage;
  ruleset: Ruleset;
  settings: MatchSettings;
  coinFlip: CoinFlipState | null;
  sides: Record<Side, TeamKey> | null;
  prep: PrepState;
  clock: ClockState;
  /** Character ids filling steps in order (bonus bans first, then the snake). Undo pops. */
  log: string[];
  /** Created when leaving the completed draft; kept (and reconciled) if the host goes back. */
  verification: VerificationState | null;
  /** Created when the locked lineups move on to Clear Times; kept if the host goes back. */
  clearTimes: ClearTimesState | null;
  /**
   * Which twin a Traveler pick shows in front, by pick step index (0 = Lumine, 1 = Aether, the
   * character's assetNames order). Missing = the side's default (twinLead). Display only.
   */
  twins?: Record<string, number>;
}

/** The twin a pick shows in front: as set on that pick, else Lumine for Team 1 and Aether for Team 2. */
export function twinLead(match: Match, step: Step): number {
  return match.twins?.[step.index] ?? (step.side === 'T1' ? 0 : 1);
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
    visibility: { ...defaultVisibility },
  };
}

function freshClock(r: Ruleset): ClockState {
  const ms = r.timers.perTeamSeconds * 1000;
  return { remainingMs: { T1: ms, T2: ms }, runningSide: null, since: null, paused: false };
}

export function newMatch(
  settings: MatchSettings = newSettings(),
  ruleset: Ruleset = defaultRuleset,
  format: string = DEFAULT_FORMAT_ID,
): Match {
  return {
    version: 1,
    format,
    stage: 'settings',
    ruleset: cloneRuleset(ruleset),
    settings,
    coinFlip: null,
    sides: null,
    prep: { remainingMs: ruleset.timers.prepSeconds * 1000, since: null },
    clock: freshClock(ruleset),
    log: [],
    verification: null,
    clearTimes: null,
  };
}

/** A team's name, or "Team A" before it has one. */
export function teamLabel(settings: MatchSettings, key: TeamKey): string {
  return settings.teams[key].name.trim() || `Team ${key}`;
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

/** Each side's picked character ids, in that team's pick order. */
export function matchPicks(match: Match): Record<Side, string[]> {
  const view = matchDraft(match);
  const of = (side: Side) => view.bySide[side].picks.map((s) => view.filled(s.index)).filter((id): id is string => !!id);
  return { T1: of('T1'), T2: of('T2') };
}

/** Saved matches from before a field existed. */
export function migrateMatch(m: Match): Match {
  const v = m.verification;
  const team = (t: TeamVerification): TeamVerification => ({ ...t, submitted: t.submitted ?? false });
  return {
    ...m,
    format: m.format ?? LEGACY_FORMAT_ID,
    ruleset: withRulesetDefaults(m.ruleset),
    settings: { ...m.settings, visibility: { ...defaultVisibility, ...m.settings.visibility } },
    verification: v ? { ...v, teams: { T1: team(v.teams.T1), T2: team(v.teams.T2) } } : null,
    clearTimes: m.clearTimes ?? null,
  };
}

const STAGES: readonly Stage[] = ['settings', 'coinflip', 'prep', 'draft', 'verification', 'clearTimes', 'result'];

export type LoadResult = { ok: true; match: Match } | { ok: false; reason: string };

/**
 * Reads a downloaded match file. Checks it's really a match this app can open, upgrades it like a
 * saved match, and stops any clock or prep timer: they'd otherwise count the time since the download.
 * `knownCharacter` catches files that name characters this version doesn't have.
 */
export function parseMatchFile(text: string, knownCharacter: (id: string) => boolean): LoadResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: "This isn't a match file (it isn't valid JSON)." };
  }
  const m = raw as Partial<Match> | null;
  if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.version !== 'number') return { ok: false, reason: "This isn't a match file." };
  if (m.version !== 1) return { ok: false, reason: `This match file is version ${String(m.version)}; this app reads version 1.` };
  if (m.format !== undefined && typeof m.format !== 'string') return { ok: false, reason: "This isn't a match file (its format isn't a name)." };
  // Files from before formats existed were all the first format.
  const format = formatById(m.format ?? LEGACY_FORMAT_ID);
  if (!format) return { ok: false, reason: `This match is for the format "${m.format}", which this version of the app doesn't have. It may come from a newer version.` };
  if (!m.stage || !STAGES.includes(m.stage)) return { ok: false, reason: "This isn't a match file (it has no known stage)." };
  if (!format.stages.includes(m.stage)) return { ok: false, reason: `The match is at a stage (${m.stage}) that ${format.name} doesn't have.` };
  if (!m.settings?.teams?.A || !m.settings.teams.B) return { ok: false, reason: 'The match file has no teams.' };
  if (!m.ruleset || !Array.isArray(m.ruleset.draftOrder)) return { ok: false, reason: 'The match file has no ruleset.' };
  if (!Array.isArray(m.log) || !m.log.every((id) => typeof id === 'string')) return { ok: false, reason: 'The match file has no draft log.' };
  if (!m.clock?.remainingMs || !m.prep) return { ok: false, reason: 'The match file has no clocks.' };

  const after = (stage: Stage) => STAGES.indexOf(m.stage!) >= STAGES.indexOf(stage);
  if (after('prep') && !m.sides) return { ok: false, reason: 'The match file is past the coin flip but has no sides.' };
  if (after('verification') && !m.verification) return { ok: false, reason: 'The match file is past the draft but has no lineups.' };
  if (after('clearTimes') && !m.clearTimes) return { ok: false, reason: 'The match file is at Clear Times but has no times.' };

  const ids = [...m.log, ...(m.verification ? [...m.verification.teams.T1.loadouts, ...m.verification.teams.T2.loadouts].map((l) => l.characterId) : [])];
  const unknown = ids.find((id) => !knownCharacter(id));
  if (unknown) return { ok: false, reason: `The match uses a character this version doesn't know ("${unknown}"). It may come from a newer version.` };

  const match = migrateMatch(m as Match);
  return {
    ok: true,
    match: {
      ...match,
      clock: { ...match.clock, paused: match.stage === 'draft' ? true : match.clock.paused, runningSide: null, since: null },
      prep: { ...match.prep, since: null },
    },
  };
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
  /** Flips the coin; flipping again (a re-flip) keeps the faces and clears any side choice. */
  | { type: 'flipCoin'; result: Coin; egg?: string }
  /** The teams trade faces; the result and any side choice are cleared, so the coin is flipped again. */
  | { type: 'swapCalls' }
  | { type: 'chooseSide'; winnerSide: Side }
  | { type: 'backToSettings' }
  /** From prep time back to the coin flip, keeping the flip and the sides. */
  | { type: 'backToCoinFlip' }
  | { type: 'beginDraft'; now: number }
  | { type: 'prepToggle'; now: number; egg?: number | null }
  | { type: 'prepReset' }
  | { type: 'prepSkip'; now: number }
  | { type: 'lockIn'; characterId: string; now: number }
  | { type: 'undo'; now: number }
  /** Which twin a filled Traveler pick shows in front (display only). */
  | { type: 'setTwin'; step: number; twin: number }
  | { type: 'clockPause'; now: number }
  | { type: 'clockResume'; now: number }
  | { type: 'clockAdjust'; side: Side; deltaMs: number; now: number }
  | { type: 'resetDraft' } // clock comes back paused, so no timestamp is needed
  /** ruleset: the rules to start from (the format's own, for a fresh match); without it the match's are kept. */
  | { type: 'newMatch'; keepSettings: boolean; ruleset?: Ruleset }
  | { type: 'startVerification' }
  | { type: 'backToDraft' }
  | { type: 'swapPicks'; side: Side; a: number; b: number }
  | { type: 'swapChamberPlayers'; side: Side }
  | { type: 'setLoadout'; side: Side; pick: number; patch: Partial<Omit<Loadout, 'characterId'>> }
  | { type: 'confirmTeam'; side: Side; confirmed: boolean }
  /** Online play: a team hands its lineup in (or takes it back / is sent back, which also unconfirms). */
  | { type: 'setSubmitted'; side: Side; submitted: boolean }
  | { type: 'lockLineups'; locked: boolean }
  | { type: 'startClearTimes' }
  | { type: 'backToVerification' }
  /** The abyss shown during Clear Times (fetched by the host). null clears it. */
  | { type: 'setAbyss'; abyss: AbyssSnapshot | null }
  | { type: 'setRunTime'; side: Side; chamber: number; room: number; seconds: number | null }
  | { type: 'setResets'; side: Side; chamber: number; resets: number }
  | { type: 'setRunNote'; side: Side; chamber: number; room: number; note: string }
  | { type: 'announceWinner' }
  | { type: 'backToClearTimes' }
  | { type: 'load'; match: Match };

export function createReducer(lookup: RulesLookup, catalog: Catalog) {
  /** Applies a change to one team's lineup unless the lineups are locked. */
  const editTeam = (match: Match, side: Side, f: (t: TeamVerification) => TeamVerification): Match => {
    const v = match.verification;
    if (match.stage !== 'verification' || !v || v.locked) return match;
    return { ...match, verification: { ...v, teams: { ...v.teams, [side]: f(v.teams[side]) } } };
  };

  /** Applies a change to the clear times while they're being entered. */
  const editTimes = (match: Match, f: (ct: ClearTimesState) => ClearTimesState): Match => {
    const ct = match.clearTimes;
    if (match.stage !== 'clearTimes' || !ct) return match;
    const next = f(ct);
    return next === ct ? match : { ...match, clearTimes: next };
  };

  return function reducer(match: Match, action: Action): Match {
    switch (action.type) {
      case 'updateSettings':
        return { ...match, settings: withAutoBonus(action.settings, match.ruleset) };

      case 'updateRuleset': {
        const r = withRulesetDefaults(cloneRuleset(action.ruleset));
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
        return { ...match, sides: null, coinFlip: { ...match.coinFlip, result: action.result, flips: (match.coinFlip.flips ?? 0) + 1, egg: action.egg } };

      case 'swapCalls': {
        const flip = match.coinFlip;
        if (!flip) return match;
        return { ...match, sides: null, coinFlip: { ...flip, calls: { A: flip.calls.B, B: flip.calls.A }, result: null, egg: undefined } };
      }

      case 'chooseSide': {
        const flip = match.coinFlip;
        if (!flip?.result) return match;
        const winner: TeamKey = flip.calls.A === flip.result ? 'A' : 'B';
        const loser: TeamKey = winner === 'A' ? 'B' : 'A';
        const sides = action.winnerSide === 'T1' ? { T1: winner, T2: loser } : { T1: loser, T2: winner };
        return { ...match, sides };
      }

      case 'backToSettings':
        return { ...match, stage: 'settings', coinFlip: null, sides: null };

      case 'backToCoinFlip':
        if (match.stage !== 'prep') return match;
        return { ...match, stage: 'coinflip', prep: { remainingMs: match.ruleset.timers.prepSeconds * 1000, since: null } };

      case 'beginDraft': {
        if (!match.sides) return match;
        const r = match.ruleset;
        const base: Match = {
          ...match,
          log: [],
          twins: {},
          verification: null,
          clearTimes: null,
          clock: freshClock(r),
          prep: { remainingMs: r.timers.prepSeconds * 1000, since: null },
        };
        if (r.timers.prepEnabled) return { ...base, stage: 'prep' };
        return syncClock({ ...base, stage: 'draft' }, action.now);
      }

      case 'prepToggle': {
        const p = match.prep;
        if (p.since === null) return { ...match, prep: { ...p, since: action.now, eggAt: p.eggAt !== undefined ? p.eggAt : action.egg } };
        return { ...match, prep: { ...p, remainingMs: prepRemaining(p, action.now), since: null } };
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

      case 'undo': {
        if (match.stage !== 'draft' || match.log.length === 0) return match;
        const last = match.log.length - 1;
        const { [last]: _gone, ...twins } = match.twins ?? {};
        return syncClock({ ...match, log: match.log.slice(0, -1), twins }, action.now);
      }

      case 'setTwin': {
        const step = matchSteps(match)[action.step];
        if (!step || step.kind !== 'pick' || action.step >= match.log.length) return match;
        if (!Number.isInteger(action.twin) || action.twin < 0 || action.twin > 7) return match;
        if (twinLead(match, step) === action.twin) return match;
        return { ...match, twins: { ...match.twins, [action.step]: action.twin } };
      }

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
        return { ...match, log: [], twins: {}, verification: null, clearTimes: null, clock: pausedClock(freshClock(match.ruleset)) };

      case 'newMatch':
        return newMatch(action.keepSettings ? match.settings : newSettings(), action.ruleset ?? match.ruleset, match.format);

      case 'load':
        return migrateMatch(action.match);

      case 'startVerification': {
        if (match.stage !== 'draft' || !matchDraft(match).complete) return match;
        const verification = buildVerification(match.ruleset.verification, matchPicks(match), catalog, match.verification);
        // The clock already stopped when the last pick locked in.
        return { ...match, stage: 'verification', verification };
      }

      case 'backToDraft':
        if (match.stage !== 'verification' || match.verification?.locked) return match;
        return { ...match, stage: 'draft' };

      case 'swapPicks':
        return editTeam(match, action.side, (t) => swapPositions(t, action.a, action.b));

      case 'swapChamberPlayers':
        return editTeam(match, action.side, swapChamberPlayers);

      case 'setLoadout':
        return editTeam(match, action.side, (t) => patchLoadout(t, action.pick, action.patch));

      case 'confirmTeam':
        return editTeam(match, action.side, (t) => {
          if (!action.confirmed) return { ...t, confirmed: false };
          const ok = deriveTeam(match.ruleset.verification, t, catalog).canConfirm;
          return ok ? { ...t, confirmed: true } : t;
        });

      case 'setSubmitted':
        return editTeam(match, action.side, (t) =>
          action.submitted ? { ...t, submitted: true } : { ...t, submitted: false, confirmed: false },
        );

      case 'lockLineups': {
        const v = match.verification;
        if (match.stage !== 'verification' || !v) return match;
        if (action.locked && !(v.teams.T1.confirmed && v.teams.T2.confirmed)) return match;
        return { ...match, verification: { ...v, locked: action.locked } };
      }

      case 'startClearTimes': {
        const v = match.verification;
        if (match.stage !== 'verification' || !v?.locked) return match;
        const clearTimes = newClearTimes(match.ruleset.clearTimes, match.ruleset.verification.chambers, match.clearTimes);
        return { ...match, stage: 'clearTimes', clearTimes };
      }

      case 'backToVerification':
        if (match.stage !== 'clearTimes') return match;
        return { ...match, stage: 'verification' };

      case 'setAbyss': {
        const ct = match.clearTimes;
        if ((match.stage !== 'clearTimes' && match.stage !== 'result') || !ct) return match;
        return { ...match, clearTimes: { ...ct, abyss: action.abyss } };
      }

      case 'setRunTime':
        return editTimes(match, (ct) => setRunTime(ct, action.side, action.chamber, action.room, action.seconds));

      case 'setResets':
        return editTimes(match, (ct) => setResets(ct, action.side, action.chamber, action.resets));

      case 'setRunNote':
        return editTimes(match, (ct) => setRunNote(ct, action.side, action.chamber, action.room, action.note));

      case 'announceWinner':
        if (match.stage !== 'clearTimes' || !match.clearTimes) return match;
        if (!matchResult(match.ruleset.clearTimes, match.clearTimes)) return match;
        return { ...match, stage: 'result' };

      case 'backToClearTimes':
        if (match.stage !== 'result') return match;
        return { ...match, stage: 'clearTimes' };
    }
  };
}

function pausedClock(c: ClockState): ClockState {
  return { ...c, paused: true, runningSide: null, since: null };
}
