import { describe, expect, it } from 'vitest';
import { defaultRuleset, type ClearTimesRules } from '../config/ruleset';
import {
  lead,
  matchResult,
  newClearTimes,
  nextEmptyRun,
  parseTime,
  resetPenalty,
  runLabel,
  setResets,
  setRunNote,
  setRunTime,
  teamScore,
  type ClearTimesState,
} from './clearTimes';

const rules = defaultRuleset.clearTimes;

/** Every run filled: times[side] = [[chamber 1 rooms], [chamber 2 rooms]]. */
function filled(t1: number[][], t2: number[][], resets = { T1: [0, 0], T2: [0, 0] }): ClearTimesState {
  return { ...newClearTimes(rules, 2), times: { T1: t1, T2: t2 }, resets };
}

describe('scoring', () => {
  it("adds the sheet's Chamber 1 times (60 + 53 + 46) with 2 resets and no penalty", () => {
    let ct = newClearTimes(rules, 2);
    ct = setRunTime(ct, 'T1', 0, 0, 60);
    ct = setRunTime(ct, 'T1', 0, 1, 53);
    ct = setRunTime(ct, 'T1', 0, 2, 46);
    ct = setResets(ct, 'T1', 0, 2);
    const s = teamScore(rules, ct, 'T1');
    expect(s.chambers[0]).toEqual({ time: 159, penalty: 0, total: 159, runsIn: 3, runs: 3 });
    expect(s.complete).toBe(false);
  });

  it('charges 10 s per reset past the free 3, per player', () => {
    expect([0, 3, 4, 5, 7].map((n) => resetPenalty(rules, n))).toEqual([0, 0, 10, 20, 40]);
    // 3 + 3 resets across two players is still free: they don't pool.
    const ct = filled([[1, 1, 1], [1, 1, 1]], [[1, 1, 1], [1, 1, 1]], { T1: [3, 3], T2: [4, 0] });
    expect(teamScore(rules, ct, 'T1').penalty).toBe(0);
    expect(teamScore(rules, ct, 'T2').penalty).toBe(10);
  });

  it('follows the ruleset with no code changes', () => {
    const strict: ClearTimesRules = { ...rules, freeResetsPerPlayer: 1, resetPenaltySeconds: 30 };
    const ct = filled([[1, 1, 1], [1, 1, 1]], [[1, 1, 1], [1, 1, 1]], { T1: [2, 0], T2: [0, 0] });
    expect(teamScore(strict, ct, 'T1').total).toBe(6 + 30);
    expect(matchResult(strict, ct)!.winner).toBe('T2');
  });

  it('lower total wins; equal totals are a tie', () => {
    const r = matchResult(rules, filled([[60, 53, 46], [71, 64, 58]], [[58, 61, 49], [75, 66, 52]], { T1: [2, 0], T2: [1, 4] }))!;
    expect(r.scores.T1.total).toBe(352);
    expect(r.scores.T2.total).toBe(361 + 10);
    expect(r).toMatchObject({ winner: 'T1', margin: 19 });
    expect(matchResult(rules, filled([[10, 10, 10], [10, 10, 10]], [[20, 10, 10], [10, 10, 0]]))!.winner).toBeNull();
  });

  it('has no result while any run is missing', () => {
    const ct = setRunTime(filled([[1, 1, 1], [1, 1, 1]], [[1, 1, 1], [1, 1, 1]]), 'T2', 1, 2, null);
    expect(matchResult(rules, ct)).toBeNull();
  });

  it('the lead compares only runs both teams have done, plus penalties so far', () => {
    let ct = newClearTimes(rules, 2);
    ct = setRunTime(ct, 'T1', 0, 0, 60);
    ct = setRunTime(ct, 'T1', 0, 1, 53);
    ct = setRunTime(ct, 'T1', 0, 2, 46);
    ct = setRunTime(ct, 'T2', 0, 0, 58);
    ct = setResets(ct, 'T2', 1, 5); // +20
    // T1 has three times in, T2 one: only 12-1-1 counts. 60 vs 58 + 20.
    expect(lead(rules, ct)).toEqual({ T1: 60, T2: 78, shared: 1, leader: 'T1', by: 18 });
  });
});

describe('edits', () => {
  it('ignores bad values and out-of-range runs', () => {
    const ct = newClearTimes(rules, 2);
    expect(setRunTime(ct, 'T1', 0, 0, -1)).toBe(ct);
    expect(setRunTime(ct, 'T1', 0, 0, 1.5)).toBe(ct);
    expect(setRunTime(ct, 'T1', 2, 0, 5)).toBe(ct);
    expect(setRunTime(ct, 'T1', 0, 3, 5)).toBe(ct);
    expect(setResets(ct, 'T1', 0, -1)).toBe(ct);
  });

  it('notes are trimmed, and an empty note removes it', () => {
    let ct = setRunNote(newClearTimes(rules, 2), 'T2', 1, 0, '  Game crashed  ');
    expect(ct.notes).toEqual({ 'T2-1-0': 'Game crashed' });
    ct = setRunNote(ct, 'T2', 1, 0, ' ');
    expect(ct.notes).toEqual({});
  });

  it('keeps what fits when the shape changes', () => {
    const ct = setRunTime(newClearTimes(rules, 2), 'T1', 1, 2, 40);
    expect(newClearTimes({ ...rules, roomsPerChamber: 2 }, 2, ct).times.T1).toEqual([[null, null], [null, null]]);
    expect(newClearTimes(rules, 2, ct).times.T1[1]![2]).toBe(40);
  });
});

describe('input and labels', () => {
  it('parses seconds and m:ss', () => {
    expect(parseTime('53')).toBe(53);
    expect(parseTime(' 1:05 ')).toBe(65);
    expect(parseTime('')).toBeNull();
    expect(parseTime('1:75')).toBeUndefined();
    expect(parseTime('abc')).toBeUndefined();
    expect(parseTime('-3')).toBeUndefined();
  });

  it('numbers runs Floor-Chamber-Room', () => {
    expect(runLabel(rules, 0, 0)).toBe('12-1-1');
    expect(runLabel(rules, 1, 2)).toBe('12-2-3');
  });

  it('jumps to the next empty run, Team 1 first, wrapping around', () => {
    let ct = newClearTimes(rules, 2);
    expect(nextEmptyRun(ct, { side: 'T1', chamber: 0, room: 0 })).toEqual({ side: 'T1', chamber: 0, room: 1 });
    expect(nextEmptyRun(ct, { side: 'T1', chamber: 1, room: 2 })).toEqual({ side: 'T2', chamber: 0, room: 0 });
    ct = setRunTime(ct, 'T1', 0, 0, 1);
    expect(nextEmptyRun(ct, { side: 'T2', chamber: 1, room: 2 })).toEqual({ side: 'T1', chamber: 0, room: 1 });
  });
});
