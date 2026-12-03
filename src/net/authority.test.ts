import { describe, expect, it } from 'vitest';
import { clockRemaining, matchSteps, sideOf, twinLead } from '../engine/match';
import { applyConsole, applyTeam, creditOutage, newRoomState, viewFor, type Result, type RoomState } from './authority';
import type { ConsoleAction, TeamRequest } from './protocol';
import { deps, draftMatch, teamToMove, WEAPON } from './testkit';
import type { TeamKey } from '../engine/bonus';

const connected = { A: true, B: true };

function ok(r: Result): RoomState {
  if (!r.ok) throw new Error(`refused: ${r.reason}`);
  return r.state;
}
const team = (s: RoomState, t: TeamKey, req: TeamRequest, now = 1000) => applyTeam(s, t, req, now, deps);
const host = (s: RoomState, a: ConsoleAction, now = 1000) => applyConsole(s, a, now, deps);

/** Plays the whole draft through team requests: each step, whoever is on the clock locks in c0, c1, … */
function completeDraft(s: RoomState): RoomState {
  for (let i = 0; i < 20; i++) {
    s = ok(team(s, teamToMove(s.match)!, { type: 'lockIn', characterId: `c${i}`, step: s.match.log.length }, 1000 + i));
  }
  return s;
}

/** Into Team Verification, with both lineups valid (a weapon on everyone). */
function verifying(visibility: Parameters<typeof draftMatch>[0] = {}): RoomState {
  let s = ok(host(completeDraft(newRoomState(draftMatch(visibility))), { type: 'startVerification' }));
  for (const t of ['A', 'B'] as TeamKey[]) {
    for (let pick = 0; pick < 8; pick++) s = ok(team(s, t, { type: 'setLoadout', pick, patch: { weapon: WEAPON } }));
  }
  return s;
}

describe('draft turns', () => {
  it('only the team on the clock can hover and lock in', () => {
    const s = newRoomState(draftMatch());
    const mover = teamToMove(s.match)!; // B (T1)
    const other: TeamKey = mover === 'A' ? 'B' : 'A';
    expect(team(s, other, { type: 'lockIn', characterId: 'c0', step: 0 })).toMatchObject({ ok: false, reason: 'Not your turn' });
    expect(team(s, other, { type: 'hover', characterId: 'c0' }).ok).toBe(false);
    const after = ok(team(s, mover, { type: 'lockIn', characterId: 'c0', step: 0 }));
    expect(after.match.log).toEqual(['c0']);
    expect(after.audit.at(-1)).toMatchObject({ by: mover, text: 'lock in C0 (step 1)' });
  });

  it('refuses a stale lock-in (host undid before the click arrived)', () => {
    let s = newRoomState(draftMatch());
    s = ok(team(s, teamToMove(s.match)!, { type: 'lockIn', characterId: 'c0', step: 0 }));
    s = ok(host(s, { type: 'undo', now: 2000 }));
    // The team clicked while the log was 1 long; it's 0 again now.
    const r = team(s, teamToMove(s.match)!, { type: 'lockIn', characterId: 'c1', step: 1 });
    expect(r).toMatchObject({ ok: false, reason: expect.stringMatching(/Out of date/) });
  });

  it('refuses unavailable characters', () => {
    let s = newRoomState(draftMatch());
    s = ok(team(s, teamToMove(s.match)!, { type: 'lockIn', characterId: 'c0', step: 0 }));
    const mover = teamToMove(s.match)!;
    expect(team(s, mover, { type: 'hover', characterId: 'c0' }).ok).toBe(false);
    expect(team(s, mover, { type: 'lockIn', characterId: 'c0', step: 1 }).ok).toBe(false);
    expect(team(s, mover, { type: 'lockIn', characterId: 'nope', step: 1 }).ok).toBe(false);
  });

  it('hovers are not logged and clear when the step moves', () => {
    let s = newRoomState(draftMatch());
    const mover = teamToMove(s.match)!;
    s = ok(team(s, mover, { type: 'hover', characterId: 'c3' }));
    expect(s.hover[mover]).toBe('c3');
    expect(s.audit).toHaveLength(0);
    s = ok(team(s, mover, { type: 'lockIn', characterId: 'c3', step: 0 }));
    expect(s.hover).toEqual({ A: null, B: null });
  });

  it('only the coin-flip winner chooses the side', () => {
    let m = draftMatch();
    m = { ...m, stage: 'coinflip', sides: null }; // A won the flip (heads)
    const s = newRoomState(m);
    expect(team(s, 'B', { type: 'chooseSide', winnerSide: 'T1' }).ok).toBe(false);
    expect(ok(team(s, 'A', { type: 'chooseSide', winnerSide: 'T1' })).match.sides).toEqual({ T1: 'A', T2: 'B' });
  });
});

describe('pause', () => {
  it('stops the clock and blocks team input until resumed', () => {
    let s = newRoomState(draftMatch()); // clock running since t=0
    s = ok(host(s, { type: 'pause' }, 5000));
    expect(s.match.clock.runningSide).toBeNull();
    const mover = teamToMove(s.match)!;
    expect(team(s, mover, { type: 'lockIn', characterId: 'c0', step: 0 }, 6000)).toMatchObject({ ok: false, reason: 'Paused by host' });
    expect(team(s, mover, { type: 'ready', ready: true }, 6000).ok).toBe(true); // ready is still fine
    s = ok(host(s, { type: 'resume' }, 9000));
    expect(s.match.clock.runningSide).not.toBeNull();
    // 5s used before the pause; the 4s paused don't count.
    const full = s.match.ruleset.timers.perTeamSeconds * 1000;
    expect(clockRemaining(s.match.clock, 'T1', 10_000)).toBe(full - 5000 - 1000);
  });
});

describe('host outage', () => {
  it('gives running clocks back the time the host was away', () => {
    const s = newRoomState(draftMatch()); // T1 running since t=0
    const full = s.match.ruleset.timers.perTeamSeconds * 1000;
    // Host dropped at t=10s and came back at t=70s.
    const back = ok(creditOutage(s, 10_000, 70_000));
    expect(clockRemaining(back.match.clock, 'T1', 70_000)).toBe(full - 10_000);
    expect(back.audit.at(-1)).toMatchObject({ by: 'server' });
  });
});

describe('visibility', () => {
  it('hides a hover from the enemy unless the match allows it', () => {
    let s = newRoomState(draftMatch());
    const mover = teamToMove(s.match)!;
    const enemy: TeamKey = mover === 'A' ? 'B' : 'A';
    s = ok(team(s, mover, { type: 'hover', characterId: 'c3' }));
    expect(viewFor(s, mover, connected, deps).hover[mover]).toBe('c3');
    expect(viewFor(s, 'console', connected, deps).hover[mover]).toBe('c3');
    expect(viewFor(s, 'broadcast', connected, deps).hover[mover]).toBe('c3');
    expect(viewFor(s, enemy, connected, deps).hover[mover]).toBeNull();

    let open = newRoomState(draftMatch({ hoverToEnemy: 'visible' }));
    open = ok(team(open, mover, { type: 'hover', characterId: 'c3' }));
    expect(viewFor(open, enemy, connected, deps).hover[mover]).toBe('c3');
  });

  it('"on submit" hides a lineup from everyone but its team, including the host, until it is submitted', () => {
    let s = verifying();
    // A is T2. Make a recognisable change to A's lineup.
    s = ok(team(s, 'A', { type: 'setLoadout', pick: 0, patch: { level: 95 } }));
    const leaks = (v: ReturnType<typeof viewFor>) => JSON.stringify(v).includes('"level":95');
    expect(leaks(viewFor(s, 'A', connected, deps))).toBe(true);
    for (const viewer of ['B', 'console', 'broadcast'] as const) {
      const v = viewFor(s, viewer, connected, deps);
      expect(v.hiddenLineups).toContain('T2');
      expect(leaks(v)).toBe(false);
    }
    s = ok(team(s, 'A', { type: 'submitLineup', submitted: true }));
    for (const viewer of ['B', 'console', 'broadcast'] as const) {
      expect(leaks(viewFor(s, viewer, connected, deps))).toBe(true);
      expect(viewFor(s, viewer, connected, deps).hiddenLineups).not.toContain('T2');
    }
  });

  it('"live" shows lineups to everyone while they are entered', () => {
    let s = verifying({ lineupVisibility: 'live' });
    s = ok(team(s, 'A', { type: 'setLoadout', pick: 0, patch: { level: 95 } }));
    expect(viewFor(s, 'B', connected, deps).hiddenLineups).toEqual([]);
    expect(JSON.stringify(viewFor(s, 'B', connected, deps))).toContain('"level":95');
  });
});

describe('team verification', () => {
  it('submit → host confirm; teams edit only their own side and only before submitting', () => {
    let s = verifying();
    expect(host(s, { type: 'confirmTeam', side: 'T2', confirmed: true })).toMatchObject({ ok: false }); // not submitted
    expect(host(s, { type: 'setLoadout', side: 'T2', pick: 0, patch: { level: 80 } })).toMatchObject({ ok: false }); // hidden from host
    s = ok(team(s, 'A', { type: 'submitLineup', submitted: true }));
    expect(team(s, 'A', { type: 'setLoadout', pick: 0, patch: { level: 80 } })).toMatchObject({ ok: false });
    s = ok(host(s, { type: 'confirmTeam', side: 'T2', confirmed: true }));
    expect(s.match.verification!.teams.T2).toMatchObject({ submitted: true, confirmed: true });
    expect(team(s, 'A', { type: 'submitLineup', submitted: false })).toMatchObject({ ok: false }); // confirmed: too late
    // Team B's requests always land on B's own side (T1).
    s = ok(team(s, 'B', { type: 'swapPicks', a: 0, b: 7 }));
    expect(s.match.verification!.teams.T1.order[0]).toBe(7);
    expect(s.match.verification!.teams.T2.order[0]).toBe(0);
  });

  it('a lineup with problems cannot be submitted; the host can force it', () => {
    let s = ok(host(completeDraft(newRoomState(draftMatch())), { type: 'startVerification' })); // no weapons yet
    expect(team(s, 'B', { type: 'submitLineup', submitted: true })).toMatchObject({ ok: false });
    s = ok(host(s, { type: 'setSubmitted', side: 'T1', submitted: true }));
    expect(s.match.verification!.teams.T1.submitted).toBe(true);
    expect(s.audit.at(-1)!.text).toMatch(/force submit/);
    // Send back: unsubmits and unconfirms.
    s = ok(host(s, { type: 'setSubmitted', side: 'T1', submitted: false }));
    expect(s.match.verification!.teams.T1).toMatchObject({ submitted: false, confirmed: false });
  });

  it('settings are frozen once the match has started', () => {
    const s = newRoomState(draftMatch());
    expect(host(s, { type: 'updateSettings', settings: s.match.settings })).toMatchObject({ ok: false });
  });
});

describe('Traveler twin in front (setTwin)', () => {
  it('a team flips only its own picks, quietly; undo forgets the flip', () => {
    let s = newRoomState(draftMatch());
    s = completeDraft(s);
    const steps = matchSteps(s.match);
    const aSide = sideOf(s.match, 'A')!;
    const aPick = steps.find((st) => st.kind === 'pick' && st.side === aSide)!;
    const ban = steps.find((st) => st.kind === 'ban')!;
    expect(twinLead(s.match, aPick)).toBe(aSide === 'T1' ? 0 : 1);

    const audit = s.audit.length;
    s = ok(team(s, 'A', { type: 'setTwin', step: aPick.index, twin: aSide === 'T1' ? 1 : 0 }));
    expect(twinLead(s.match, aPick)).toBe(aSide === 'T1' ? 1 : 0);
    expect(s.audit.length).toBe(audit); // display only: not logged

    expect(team(s, 'B', { type: 'setTwin', step: aPick.index, twin: 0 })).toMatchObject({ ok: false, reason: 'Not your pick' });
    const banSide = ban.side === aSide ? 'A' : 'B';
    expect(team(s, banSide, { type: 'setTwin', step: ban.index, twin: 1 }).ok).toBe(false);
  });

  it('undo drops the flip for the step it removes', () => {
    let s = newRoomState(draftMatch());
    s = completeDraft(s);
    const last = s.match.log.length - 1;
    const step = matchSteps(s.match)[last]!;
    expect(step.kind).toBe('pick'); // the test ruleset's snake ends on a pick
    s = ok(host(s, { type: 'setTwin', step: last, twin: step.side === 'T1' ? 1 : 0 }));
    expect(s.match.twins?.[last]).toBeDefined();
    s = ok(host(s, { type: 'undo', now: 5000 }));
    expect(s.match.twins?.[last]).toBeUndefined();
  });
});
