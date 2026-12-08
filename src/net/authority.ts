import type { Side } from '../config/ruleset';
import type { TeamKey } from '../engine/bonus';
import { unavailableReason, type RulesLookup } from '../engine/draft';
import { matchDraft, matchSteps, sideOf, type Action, type Match } from '../engine/match';
import { blankTeam, deriveTeam, type Catalog } from '../engine/verification';
import { runLabel } from '../engine/clearTimes';
import type { AuditEntry, ConsoleAction, RoomView, TeamRequest, Viewer } from './protocol';

/**
 * The rules of online play (docs/MULTIPLAYER.md §4.1, §5, §9). Pure functions: the host's console
 * runs them on every request, and tests run them directly.
 */

export interface RoomState {
  match: Match;
  hover: Record<TeamKey, string | null>;
  ready: Record<TeamKey, boolean>;
  /** Host pause: clocks stop and team input is refused (§6.4). */
  paused: boolean;
  /** Whether the prep timer was running when the host paused, so resume restarts it. */
  prepWasRunning: boolean;
  audit: AuditEntry[];
  /** Bumped on every accepted change. */
  seq: number;
}

export interface Deps {
  reducer: (m: Match, a: Action) => Match;
  catalog: Catalog;
  lookup: RulesLookup;
}

export type Result = { ok: true; state: RoomState } | { ok: false; state: RoomState; reason: string };

const NO_HOVER: Record<TeamKey, string | null> = { A: null, B: null };
const MAX_AUDIT = 2000;

export function newRoomState(match: Match): RoomState {
  return { match, hover: { ...NO_HOVER }, ready: { A: false, B: false }, paused: false, prepWasRunning: false, audit: [], seq: 0 };
}

const refuse = (state: RoomState, reason: string): Result => ({ ok: false, state, reason });

/** Records an accepted change: bump seq, append to the audit log (when there's text), tidy hovers. */
function commit(prev: RoomState, next: RoomState, by: AuditEntry['by'], at: number, text: string | null): Result {
  const seq = prev.seq + 1;
  let audit = next.audit;
  if (text) {
    audit = [...audit, { seq, at, by, text }];
    if (audit.length > MAX_AUDIT) audit = audit.slice(-MAX_AUDIT);
  }
  // Hovers belong to one step: any change to the draft log or stage clears them.
  const stepMoved = next.match.log !== prev.match.log || next.match.stage !== prev.match.stage;
  const hover = stepMoved ? { ...NO_HOVER } : next.hover;
  return { ok: true, state: { ...next, hover, audit, seq } };
}

function charName(deps: Deps, id: string | null | undefined): string {
  return (id && deps.catalog.character(id)?.name) || id || '—';
}

function sideName(match: Match, side: Side): string {
  const team = match.sides?.[side];
  return team ? `team ${team}` : side;
}

// ---------- console ----------

/** Actions the host types fast (settings fields): accepted, but not worth an audit line each. */
const QUIET: ReadonlySet<string> = new Set(['updateSettings', 'updateRuleset', 'setAbyss', 'setTwin']);

export function applyConsole(s: RoomState, action: ConsoleAction, now: number, deps: Deps): Result {
  const m = s.match;
  switch (action.type) {
    case 'pause': {
      if (s.paused) return refuse(s, 'Already paused');
      let match = m.stage === 'draft' ? deps.reducer(m, { type: 'clockPause', now }) : m;
      const prepRunning = match.stage === 'prep' && match.prep.since !== null;
      if (prepRunning) match = deps.reducer(match, { type: 'prepToggle', now });
      return commit(s, { ...s, match, paused: true, prepWasRunning: prepRunning }, 'console', now, 'pause');
    }
    case 'resume': {
      if (!s.paused) return refuse(s, 'Not paused');
      let match = m.stage === 'draft' ? deps.reducer(m, { type: 'clockResume', now }) : m;
      if (s.prepWasRunning && match.stage === 'prep' && match.prep.since === null) match = deps.reducer(match, { type: 'prepToggle', now });
      return commit(s, { ...s, match, paused: false, prepWasRunning: false }, 'console', now, 'resume');
    }
    case 'setReady':
      return commit(s, { ...s, ready: { ...s.ready, [action.team]: action.ready } }, 'console', now, `mark team ${action.team} ${action.ready ? 'ready' : 'not ready'}`);
  }

  // Match actions, with the online-only rules on top.
  switch (action.type) {
    case 'updateSettings':
    case 'updateRuleset':
      // Rules never change mid-match (§9): only before the coin flip.
      if (m.stage !== 'settings') return refuse(s, 'Settings are frozen once the match starts');
      break;
    case 'confirmTeam':
      if (action.confirmed && !m.verification?.teams[action.side].submitted) return refuse(s, 'The team has not submitted yet');
      break;
    case 'swapPicks':
    case 'swapChamberPlayers':
    case 'setLoadout':
      if (lineupHiddenFromHost(m, action.side)) return refuse(s, 'That lineup is hidden until the team submits');
      break;
  }

  const match = deps.reducer(m, action);
  if (match === m) return refuse(s, 'No change');
  let next: RoomState = { ...s, match };
  // A new match starts a fresh lobby.
  if (action.type === 'newMatch') next = { ...next, ready: { A: false, B: false }, paused: false, prepWasRunning: false };
  return commit(s, next, 'console', now, QUIET.has(action.type) ? null : describe(action, m, deps));
}

function lineupHiddenFromHost(m: Match, side: Side): boolean {
  return m.settings.visibility.lineupVisibility === 'onSubmit' && !m.verification?.teams[side].submitted;
}

function describe(a: Action, before: Match, deps: Deps): string {
  switch (a.type) {
    case 'lockIn':
      return `lock in ${charName(deps, a.characterId)} (step ${before.log.length + 1})`;
    case 'undo':
      return `undo ${charName(deps, before.log[before.log.length - 1])} (step ${before.log.length})`;
    case 'flipCoin':
      return `coin flip: ${a.result}${a.egg ? ` (${a.egg})` : ''}`;
    case 'swapCalls':
      return 'swap heads and tails';
    case 'chooseSide':
      return `side choice: coin-flip winner takes ${a.winnerSide}`;
    case 'clockAdjust':
      return `clock ${a.side} ${a.deltaMs > 0 ? '+' : ''}${Math.round(a.deltaMs / 1000)}s`;
    case 'confirmTeam':
      return `${a.confirmed ? 'confirm' : 'unconfirm'} ${sideName(before, a.side)}`;
    case 'setSubmitted':
      return a.submitted ? `force submit ${sideName(before, a.side)}` : `send back ${sideName(before, a.side)}'s lineup`;
    case 'lockLineups':
      return a.locked ? 'lock lineups' : 'unlock lineups';
    case 'swapPicks':
    case 'swapChamberPlayers':
    case 'setLoadout':
      return `edit ${sideName(before, a.side)}'s lineup (${a.type})`;
    case 'setRunTime':
      return `${sideName(before, a.side)} ${runLabel(before.ruleset.clearTimes, a.chamber, a.room)}: ${a.seconds === null ? 'cleared' : `${a.seconds}s`}`;
    case 'setResets':
      return `${sideName(before, a.side)} chamber ${a.chamber + 1} resets: ${a.resets}`;
    case 'setRunNote':
      return `${sideName(before, a.side)} ${runLabel(before.ruleset.clearTimes, a.chamber, a.room)} note: ${a.note.trim() || '(removed)'}`;
    case 'announceWinner':
      return 'announce winner';
    default:
      return a.type;
  }
}

// ---------- teams ----------

export function applyTeam(s: RoomState, team: TeamKey, req: TeamRequest, now: number, deps: Deps): Result {
  const m = s.match;
  if (s.paused && req.type !== 'ready') return refuse(s, 'Paused by host');
  const side = sideOf(m, team);
  const by = team;

  switch (req.type) {
    case 'ready':
      if (s.ready[team] === req.ready) return refuse(s, 'No change');
      return commit(s, { ...s, ready: { ...s.ready, [team]: req.ready } }, by, now, req.ready ? 'ready' : 'not ready');

    case 'chooseSide': {
      const flip = m.coinFlip;
      if (m.stage !== 'coinflip' || !flip?.result || m.sides) return refuse(s, 'No side to choose right now');
      const winner: TeamKey = flip.calls.A === flip.result ? 'A' : 'B';
      if (winner !== team) return refuse(s, 'Only the coin-flip winner chooses');
      return commit(s, { ...s, match: deps.reducer(m, { type: 'chooseSide', winnerSide: req.winnerSide }) }, by, now, `choose ${req.winnerSide}`);
    }

    case 'hover': {
      const cur = matchDraft(m).current;
      if (m.stage !== 'draft' || !cur || cur.side !== side) return refuse(s, 'Not your turn');
      if (req.characterId !== null) {
        const c = deps.lookup(req.characterId);
        if (!c || unavailableReason(c, cur, matchDraft(m).entries)) return refuse(s, 'Not available');
      }
      if (s.hover[team] === req.characterId) return refuse(s, 'No change');
      // Hovers are never logged (§5.1).
      return commit(s, { ...s, hover: { ...s.hover, [team]: req.characterId } }, by, now, null);
    }

    case 'lockIn': {
      const cur = matchDraft(m).current;
      if (m.stage !== 'draft' || !cur || cur.side !== side) return refuse(s, 'Not your turn');
      if (req.step !== m.log.length) return refuse(s, 'Out of date: the draft changed before your click arrived');
      const match = deps.reducer(m, { type: 'lockIn', characterId: req.characterId, now });
      if (match === m || match.log === m.log) return refuse(s, 'Not available');
      return commit(s, { ...s, match }, by, now, `lock in ${charName(deps, req.characterId)} (step ${m.log.length + 1})`);
    }

    case 'setTwin': {
      const step = matchSteps(m)[req.step];
      if (!step || step.side !== side) return refuse(s, 'Not your pick');
      const match = deps.reducer(m, { type: 'setTwin', step: req.step, twin: req.twin });
      if (match === m) return refuse(s, 'No change');
      // Display only: not worth a line in the audit log.
      return commit(s, { ...s, match }, by, now, null);
    }

    case 'swapPicks':
    case 'swapChamberPlayers':
    case 'setLoadout': {
      if (!side) return refuse(s, 'No side yet');
      const t = m.verification?.teams[side];
      if (m.stage !== 'verification' || !t || m.verification!.locked) return refuse(s, 'Lineups are not editable now');
      if (t.submitted) return refuse(s, 'Take your lineup back before editing');
      const action: Action =
        req.type === 'swapPicks'
          ? { type: 'swapPicks', side, a: req.a, b: req.b }
          : req.type === 'swapChamberPlayers'
            ? { type: 'swapChamberPlayers', side }
            : { type: 'setLoadout', side, pick: req.pick, patch: req.patch };
      const match = deps.reducer(m, action);
      if (match === m) return refuse(s, 'No change');
      return commit(s, { ...s, match }, by, now, `edit lineup (${req.type})`);
    }

    case 'submitLineup': {
      if (!side) return refuse(s, 'No side yet');
      const t = m.verification?.teams[side];
      if (m.stage !== 'verification' || !t || m.verification!.locked) return refuse(s, 'Lineups are not editable now');
      if (req.submitted) {
        if (t.submitted) return refuse(s, 'Already submitted');
        if (!deriveTeam(m.ruleset.verification, t, deps.catalog).canConfirm) return refuse(s, 'The lineup has problems to fix first');
      } else {
        if (!t.submitted) return refuse(s, 'Not submitted');
        if (t.confirmed) return refuse(s, 'The host has already confirmed it');
      }
      const match = deps.reducer(m, { type: 'setSubmitted', side, submitted: req.submitted });
      return commit(s, { ...s, match }, by, now, req.submitted ? 'submit lineup' : 'take lineup back');
    }
  }
}

// ---------- host outage (§6.4) ----------

/**
 * The console was gone from `since` until `now`. Nobody could act meanwhile, so running clocks
 * get that time back, as if the match had been paused for the gap.
 */
export function creditOutage(s: RoomState, since: number, now: number): Result {
  const gap = now - since;
  if (!(gap > 0)) return refuse(s, 'No gap');
  const m = s.match;
  const clockRunning = m.clock.runningSide !== null && m.clock.since !== null;
  const prepRunning = m.prep.since !== null;
  if (!clockRunning && !prepRunning) return refuse(s, 'No clock was running');
  const match: Match = {
    ...m,
    clock: clockRunning ? { ...m.clock, since: m.clock.since! + gap } : m.clock,
    prep: prepRunning ? { ...m.prep, since: m.prep.since! + gap } : m.prep,
  };
  return commit(s, { ...s, match }, 'server', now, `host reconnected after ${Math.round(gap / 1000)}s; clocks paused for the gap`);
}

// ---------- per-viewer copies (§5) ----------

export function viewFor(s: RoomState, viewer: Viewer, connected: Record<TeamKey, boolean>, deps: Deps): RoomView {
  const m = s.match;
  const vis = m.settings.visibility;
  const isTeam = viewer === 'A' || viewer === 'B';

  const hoverVisible = (team: TeamKey) => !isTeam || viewer === team || vis.hoverToEnemy === 'visible';
  const hover = { A: hoverVisible('A') ? s.hover.A : null, B: hoverVisible('B') ? s.hover.B : null };

  const hiddenLineups: Side[] = [];
  let match = m;
  const v = m.verification;
  if (v && m.sides && vis.lineupVisibility === 'onSubmit') {
    const teams = { ...v.teams };
    for (const side of ['T1', 'T2'] as Side[]) {
      if (!v.teams[side].submitted && viewer !== m.sides[side]) {
        hiddenLineups.push(side);
        teams[side] = blankTeam(m.ruleset.verification, v.teams[side], deps.catalog);
      }
    }
    if (hiddenLineups.length) match = { ...m, verification: { ...v, teams } };
  }

  return { viewer, match, hover, ready: s.ready, connected, paused: s.paused, hiddenLineups };
}
