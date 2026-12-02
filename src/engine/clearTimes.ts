import type { ClearTimesRules, Side } from '../config/ruleset';

/**
 * Phase 3: each player's run times and resets, and the result they add up to.
 * Pure functions over plain data; see docs/CLEAR_TIMES_PHASE.md.
 */

const SIDES: Side[] = ['T1', 'T2'];

// ---------- abyss snapshot (display only) ----------

export interface AbyssEnemy {
  name: string;
  /** Game icon name, e.g. UI_MonsterIcon_HerraFrost. */
  icon: string;
  count: number;
  hp: number;
}

export interface AbyssRoom {
  level: number;
  enemies: AbyssEnemy[];
}

/**
 * The part of one abyss rotation this match shows, copied into the match when Clear Times starts
 * so later data updates never change it.
 */
export interface AbyssSnapshot {
  source: 'alioth.wiki';
  /** alioth.wiki's id for the rotation. */
  phaseId: number;
  /** e.g. '7.2' */
  version: string;
  /** e.g. '2026/11/16 - 2026/12/16' */
  dates: string;
  floor: number;
  /** One line per chamber (P1 = first halves = Chamber 1, …). */
  disorder: string[];
  blessing: { name: string; description: string } | null;
  /** rooms[chamber][room] */
  rooms: AbyssRoom[][];
}

// ---------- state ----------

/** Times are whole seconds; null = not run yet. Indexed [side][chamber][room]. */
export interface ClearTimesState {
  abyss: AbyssSnapshot | null;
  times: Record<Side, (number | null)[][]>;
  /** Per chamber (= per player). */
  resets: Record<Side, number[]>;
  /** Keyed by runKey(); e.g. "Game crashed, rerun". */
  notes: Record<string, string>;
}

export const runKey = (side: Side, chamber: number, room: number) => `${side}-${chamber}-${room}`;

/** Floor-Chamber-Room, with Chamber = the app's chamber (the player): 12-1-1 … 12-2-3. */
export const runLabel = (rules: ClearTimesRules, chamber: number, room: number) => `${rules.floor}-${chamber + 1}-${room + 1}`;

/**
 * A fresh state for `chambers` chambers. With `prev`, everything that still fits the shape is kept
 * (e.g. coming back after a ruleset change).
 */
export function newClearTimes(rules: ClearTimesRules, chambers: number, prev: ClearTimesState | null = null): ClearTimesState {
  const times = (side: Side) =>
    Array.from({ length: chambers }, (_, c) =>
      Array.from({ length: rules.roomsPerChamber }, (_, r) => prev?.times[side]?.[c]?.[r] ?? null),
    );
  const resets = (side: Side) => Array.from({ length: chambers }, (_, c) => prev?.resets[side]?.[c] ?? 0);
  return {
    abyss: prev?.abyss ?? null,
    times: { T1: times('T1'), T2: times('T2') },
    resets: { T1: resets('T1'), T2: resets('T2') },
    notes: { ...(prev?.notes ?? {}) },
  };
}

// ---------- edits ----------

const inRange = (ct: ClearTimesState, side: Side, chamber: number, room?: number) => {
  const row = ct.times[side][chamber];
  return !!row && (room === undefined || (room >= 0 && room < row.length));
};

export function setRunTime(ct: ClearTimesState, side: Side, chamber: number, room: number, seconds: number | null): ClearTimesState {
  if (!inRange(ct, side, chamber, room)) return ct;
  if (seconds !== null && !(Number.isInteger(seconds) && seconds >= 0)) return ct;
  if (ct.times[side][chamber]![room] === seconds) return ct;
  const rows = ct.times[side].map((row, c) => (c === chamber ? row.map((v, r) => (r === room ? seconds : v)) : row));
  return { ...ct, times: { ...ct.times, [side]: rows } };
}

export function setResets(ct: ClearTimesState, side: Side, chamber: number, resets: number): ClearTimesState {
  if (!inRange(ct, side, chamber) || !(Number.isInteger(resets) && resets >= 0)) return ct;
  if (ct.resets[side][chamber] === resets) return ct;
  return { ...ct, resets: { ...ct.resets, [side]: ct.resets[side].map((n, c) => (c === chamber ? resets : n)) } };
}

export function setRunNote(ct: ClearTimesState, side: Side, chamber: number, room: number, note: string): ClearTimesState {
  if (!inRange(ct, side, chamber, room)) return ct;
  const key = runKey(side, chamber, room);
  const text = note.trim();
  if ((ct.notes[key] ?? '') === text) return ct;
  const notes = { ...ct.notes };
  if (text) notes[key] = text;
  else delete notes[key];
  return { ...ct, notes };
}

// ---------- scoring ----------

export function resetPenalty(rules: ClearTimesRules, resets: number): number {
  return Math.max(0, resets - rules.freeResetsPerPlayer) * rules.resetPenaltySeconds;
}

export interface ChamberScore {
  /** Sum of the entered times. */
  time: number;
  penalty: number;
  total: number;
  runsIn: number;
  runs: number;
}

export interface TeamScore {
  chambers: ChamberScore[];
  time: number;
  penalty: number;
  total: number;
  runsIn: number;
  runs: number;
  complete: boolean;
}

export function teamScore(rules: ClearTimesRules, ct: ClearTimesState, side: Side): TeamScore {
  const chambers = ct.times[side].map((row, c): ChamberScore => {
    const time = row.reduce<number>((s, v) => s + (v ?? 0), 0);
    const penalty = resetPenalty(rules, ct.resets[side][c] ?? 0);
    return { time, penalty, total: time + penalty, runsIn: row.filter((v) => v !== null).length, runs: row.length };
  });
  const sum = (f: (c: ChamberScore) => number) => chambers.reduce((s, c) => s + f(c), 0);
  const runs = sum((c) => c.runs);
  const runsIn = sum((c) => c.runsIn);
  return { chambers, time: sum((c) => c.time), penalty: sum((c) => c.penalty), total: sum((c) => c.total), runsIn, runs, complete: runsIn === runs };
}

export interface Lead {
  /** Totals over the runs both teams have finished, plus each team's penalties so far. */
  T1: number;
  T2: number;
  /** How many runs that comparison covers. */
  shared: number;
  leader: Side | null;
  by: number;
}

/** The fair "who's ahead" mid-match: a team with fewer times in never looks ahead because of it. */
export function lead(rules: ClearTimesRules, ct: ClearTimesState): Lead {
  const sums = { T1: 0, T2: 0 };
  let shared = 0;
  ct.times.T1.forEach((row, c) =>
    row.forEach((a, r) => {
      const b = ct.times.T2[c]?.[r] ?? null;
      if (a === null || b === null) return;
      sums.T1 += a;
      sums.T2 += b;
      shared++;
    }),
  );
  for (const side of SIDES) sums[side] += ct.resets[side].reduce((s, n) => s + resetPenalty(rules, n), 0);
  const leader = sums.T1 < sums.T2 ? 'T1' : sums.T2 < sums.T1 ? 'T2' : null;
  return { ...sums, shared, leader, by: Math.abs(sums.T1 - sums.T2) };
}

export interface MatchResult {
  scores: Record<Side, TeamScore>;
  /** null = a tie, which the host settles outside the app. */
  winner: Side | null;
  margin: number;
}

/** The final result, or null while any run is missing. Lower total wins. */
export function matchResult(rules: ClearTimesRules, ct: ClearTimesState): MatchResult | null {
  const scores = { T1: teamScore(rules, ct, 'T1'), T2: teamScore(rules, ct, 'T2') };
  if (!scores.T1.complete || !scores.T2.complete) return null;
  const a = scores.T1.total;
  const b = scores.T2.total;
  return { scores, winner: a < b ? 'T1' : b < a ? 'T2' : null, margin: Math.abs(a - b) };
}

// ---------- input ----------

/**
 * A typed time: `53` (seconds) or `1:05`. Empty = clear it (null). Anything else = undefined.
 */
export function parseTime(raw: string): number | null | undefined {
  const s = raw.trim();
  if (!s) return null;
  if (/^\d{1,4}$/.test(s)) return Number(s);
  const m = /^(\d{1,3}):([0-5]\d)$/.exec(s);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  return undefined;
}

/** Every run in entry order: each player's rooms in a row, Team 1 first. */
export function runOrder(ct: ClearTimesState): { side: Side; chamber: number; room: number }[] {
  return SIDES.flatMap((side) => ct.times[side].flatMap((row, chamber) => row.map((_, room) => ({ side, chamber, room }))));
}

/** The next run without a time after the given one (wrapping around), or null when all are in. */
export function nextEmptyRun(ct: ClearTimesState, after: { side: Side; chamber: number; room: number }) {
  const order = runOrder(ct);
  const at = order.findIndex((o) => o.side === after.side && o.chamber === after.chamber && o.room === after.room);
  const rotated = [...order.slice(at + 1), ...order.slice(0, at + 1)];
  return rotated.find((o) => ct.times[o.side][o.chamber]![o.room] === null) ?? null;
}
