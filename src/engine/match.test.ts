import { describe, expect, it } from 'vitest';
import { defaultRuleset } from '../config/ruleset';
import type { CharacterRules } from './draft';
import {
  clockRemaining,
  createReducer,
  matchDraft,
  newMatch,
  newSettings,
  parseMatchFile,
  prepRemaining,
  type Action,
  type Match,
} from './match';

const fake: Record<string, CharacterRules> = {};
for (let i = 0; i < 40; i++) fake[`c${i}`] = { id: `c${i}`, bannable: true, maxPerTeam: 1 };
const reducer = createReducer((id) => fake[id], {
  character: (id) => (fake[id] ? { id, name: id, costByCons: [0], weaponType: 'Sword', element: 'Cryo', elementSelectable: false } : undefined),
  weapon: (id) => (id === 'w' ? { id, name: 'W', type: 'Sword', rarity: 4 } : undefined),
});
const run = (m: Match, ...actions: Action[]) => actions.reduce(reducer, m);

function toDraft(opts: { bonusTeam?: 'A' | 'B' | null; joker?: number; extra?: number; prep?: boolean } = {}) {
  const settings = newSettings();
  settings.bonus = { team: opts.bonusTeam ?? null, joker: opts.joker ?? 0, extra: opts.extra ?? 0 };
  // A 5:00 bank, whatever the default, so the clock arithmetic below stays readable.
  const ruleset = { ...defaultRuleset, timers: { ...defaultRuleset.timers, perTeamSeconds: 300, prepEnabled: opts.prep ?? false } };
  return run(
    newMatch(settings, ruleset),
    { type: 'startCoinFlip', teamAHeads: true }, // A = heads
    { type: 'flipCoin', result: 'heads' }, // A wins
    { type: 'chooseSide', winnerSide: 'T2' }, // A chooses T2
    { type: 'beginDraft', now: 0 },
  );
}

describe('coin flip', () => {
  it('winner chooses a side', () => {
    const m = toDraft();
    expect(m.sides).toEqual({ T1: 'B', T2: 'A' });
  });

  it('tails winner', () => {
    const m = run(
      newMatch(),
      { type: 'startCoinFlip', teamAHeads: true },
      { type: 'flipCoin', result: 'tails' }, // B (tails) wins
      { type: 'chooseSide', winnerSide: 'T1' },
    );
    expect(m.sides).toEqual({ T1: 'B', T2: 'A' });
  });

  it('a re-flip keeps the faces, counts the flip and clears the side choice', () => {
    let m = run(newMatch(), { type: 'startCoinFlip', teamAHeads: true }, { type: 'flipCoin', result: 'heads' }, { type: 'chooseSide', winnerSide: 'T1' });
    expect(m.coinFlip?.flips).toBe(1);
    m = run(m, { type: 'flipCoin', result: 'heads' });
    expect(m.coinFlip).toMatchObject({ calls: { A: 'heads', B: 'tails' }, result: 'heads', flips: 2 });
    expect(m.sides).toBeNull();
  });

  it('an easter egg belongs to one flip', () => {
    let m = run(newMatch(), { type: 'startCoinFlip', teamAHeads: true }, { type: 'flipCoin', result: 'heads', egg: 'zhongli' });
    expect(m.coinFlip?.egg).toBe('zhongli');
    m = run(m, { type: 'flipCoin', result: 'tails' });
    expect(m.coinFlip?.egg).toBeUndefined();
    m = run(m, { type: 'flipCoin', result: 'tails', egg: 'mona' }, { type: 'swapCalls' });
    expect(m.coinFlip?.egg).toBeUndefined();
  });

  it('swapping trades the faces and clears the result and sides', () => {
    let m = run(newMatch(), { type: 'startCoinFlip', teamAHeads: true }, { type: 'flipCoin', result: 'tails' }, { type: 'chooseSide', winnerSide: 'T2' });
    m = run(m, { type: 'swapCalls' });
    expect(m.coinFlip).toMatchObject({ calls: { A: 'tails', B: 'heads' }, result: null, flips: 1 });
    expect(m.sides).toBeNull();
    m = run(m, { type: 'flipCoin', result: 'tails' }, { type: 'chooseSide', winnerSide: 'T1' });
    expect(m.sides).toEqual({ T1: 'A', T2: 'B' }); // A holds tails now
  });

  it('cannot begin the draft before sides are set', () => {
    let m = run(newMatch(), { type: 'startCoinFlip', teamAHeads: false }, { type: 'beginDraft', now: 0 });
    expect(m.stage).toBe('coinflip');
    m = run(m, { type: 'flipCoin', result: 'tails' }, { type: 'chooseSide', winnerSide: 'T1' }, { type: 'beginDraft', now: 0 });
    expect(m.sides).toEqual({ T1: 'A', T2: 'B' });
    expect(m.stage).not.toBe('coinflip');
  });

  it('bonus bans follow the team, not the side', () => {
    const m = toDraft({ bonusTeam: 'A', extra: 2 }); // A is T2
    const v = matchDraft(m);
    expect(v.current).toMatchObject({ side: 'T2', kind: 'extra' });
    expect(v.bySide.T2.extras).toHaveLength(2);
    expect(v.bySide.T1.extras).toHaveLength(0);
  });
});

describe('settings', () => {
  it('auto mode derives bonus bans from per-player points', () => {
    const s = newSettings();
    s.teams.A.points = [175, 120]; // 295
    s.teams.B.points = [290, 170]; // 460
    const m = run(newMatch(), { type: 'updateSettings', settings: s });
    expect(m.settings.bonus).toEqual({ team: 'A', joker: 0, extra: 2 });
  });

  it('manual mode keeps host values; ruleset table edits re-derive auto mode', () => {
    const s = newSettings();
    s.teams.A.points = [100, 100];
    s.teams.B.points = [100, 160]; // diff 60
    let m = run(newMatch(), { type: 'updateSettings', settings: s });
    expect(m.settings.bonus).toEqual({ team: 'A', joker: 0, extra: 1 });
    m = run(m, { type: 'updateRuleset', ruleset: { ...m.ruleset, bonusBanTable: [{ minDiff: 10, joker: 2, extra: 0 }] } });
    expect(m.settings.bonus).toEqual({ team: 'A', joker: 2, extra: 0 });
    m = run(m, { type: 'updateSettings', settings: { ...m.settings, bonusMode: 'manual', bonus: { team: 'B', joker: 0, extra: 5 } } });
    expect(m.settings.bonus).toEqual({ team: 'B', joker: 0, extra: 5 });
  });
});

describe('prep', () => {
  it('runs, pauses and skips into the draft', () => {
    let m = toDraft({ prep: true });
    expect(m.stage).toBe('prep');
    m = run(m, { type: 'prepToggle', now: 1000 });
    expect(prepRemaining(m.prep, 61_000)).toBe(240_000);
    m = run(m, { type: 'prepToggle', now: 61_000 }); // pause
    expect(prepRemaining(m.prep, 999_999)).toBe(240_000);
    m = run(m, { type: 'prepSkip', now: 70_000 });
    expect(m.stage).toBe('draft');
    expect(m.clock.runningSide).toBe('T1');
  });

  it('goes back to the coin flip with the flip and sides kept, and the prep timer reset', () => {
    let m = toDraft({ prep: true });
    m = run(m, { type: 'prepToggle', now: 1000 }, { type: 'backToCoinFlip' });
    expect(m.stage).toBe('coinflip');
    expect(m.sides).toEqual({ T1: 'B', T2: 'A' });
    expect(m.coinFlip?.result).toBe('heads');
    expect(m.prep).toEqual({ remainingMs: m.ruleset.timers.prepSeconds * 1000, since: null });
  });

  it('keeps the easter egg rolled on the first start until a reset', () => {
    let m = toDraft({ prep: true });
    m = run(m, { type: 'prepToggle', now: 1000, egg: 120_000 });
    expect(m.prep.eggAt).toBe(120_000);
    m = run(m, { type: 'prepToggle', now: 2000 }, { type: 'prepToggle', now: 3000, egg: null }); // pause, resume
    expect(m.prep.eggAt).toBe(120_000);
    m = run(m, { type: 'prepReset' }, { type: 'prepToggle', now: 4000, egg: null });
    expect(m.prep.eggAt).toBeNull();
  });
});

describe('chess clock', () => {
  it('runs only for the active team and switches on lock-in', () => {
    let m = toDraft();
    expect(m.clock.runningSide).toBe('T1');
    m = run(m, { type: 'lockIn', characterId: 'c0', now: 10_000 }); // T1 used 10s
    expect(m.clock.runningSide).toBe('T2');
    expect(clockRemaining(m.clock, 'T1', 50_000)).toBe(290_000);
    expect(clockRemaining(m.clock, 'T2', 50_000)).toBe(260_000);
  });

  it('freezes at 0 and the draft continues', () => {
    let m = toDraft();
    expect(clockRemaining(m.clock, 'T1', 400_000)).toBe(0);
    m = run(m, { type: 'lockIn', characterId: 'c0', now: 400_000 });
    expect(m.log).toEqual(['c0']);
    expect(m.clock.remainingMs.T1).toBe(0);
  });

  it('does not run during bonus bans by default', () => {
    let m = toDraft({ bonusTeam: 'B', joker: 1, extra: 1 });
    expect(m.clock.runningSide).toBeNull();
    m = run(m, { type: 'lockIn', characterId: 'c0', now: 5000 }, { type: 'lockIn', characterId: 'c1', now: 9000 });
    expect(m.clock.runningSide).toBe('T1');
    expect(m.clock.remainingMs).toEqual({ T1: 300_000, T2: 300_000 });
  });

  it('pause / resume / adjust', () => {
    let m = toDraft();
    m = run(m, { type: 'clockPause', now: 20_000 });
    expect(m.clock.runningSide).toBeNull();
    expect(clockRemaining(m.clock, 'T1', 90_000)).toBe(280_000);
    m = run(m, { type: 'lockIn', characterId: 'c0', now: 25_000 }); // stays paused
    expect(m.clock.runningSide).toBeNull();
    m = run(m, { type: 'clockResume', now: 30_000 });
    expect(m.clock.runningSide).toBe('T2');
    m = run(m, { type: 'clockAdjust', side: 'T1', deltaMs: 15_000, now: 31_000 });
    expect(m.clock.remainingMs.T1).toBe(295_000);
  });
});

describe('lock-in / undo / reset', () => {
  it('ignores illegal lock-ins', () => {
    let m = toDraft();
    m = run(m, { type: 'lockIn', characterId: 'c0', now: 1 }, { type: 'lockIn', characterId: 'c0', now: 2 });
    expect(m.log).toEqual(['c0']);
  });

  it('undo pops the last step and hands the clock back', () => {
    let m = toDraft();
    m = run(m, { type: 'lockIn', characterId: 'c0', now: 1000 });
    expect(m.clock.runningSide).toBe('T2');
    m = run(m, { type: 'undo', now: 2000 });
    expect(m.log).toEqual([]);
    expect(m.clock.runningSide).toBe('T1');
    expect(m.clock.remainingMs.T2).toBe(299_000); // time spent is not refunded
  });

  it('reset clears picks and restores clocks, paused', () => {
    let m = toDraft();
    m = run(m, { type: 'lockIn', characterId: 'c0', now: 50_000 }, { type: 'resetDraft' });
    expect(m.log).toEqual([]);
    expect(m.clock.remainingMs).toEqual({ T1: 300_000, T2: 300_000 });
    expect(m.clock.paused).toBe(true);
  });

  it('new match keeps settings if asked', () => {
    let m = toDraft();
    m = { ...m, settings: { ...m.settings, matchLabel: 'Semis' } };
    expect(run(m, { type: 'newMatch', keepSettings: true }).settings.matchLabel).toBe('Semis');
    expect(run(m, { type: 'newMatch', keepSettings: false }).settings.matchLabel).toBe('');
  });

  it('new match keeps the rules unless given fresh ones', () => {
    const m = toDraft(); // a 5:00 clock
    expect(run(m, { type: 'newMatch', keepSettings: true }).ruleset.timers.perTeamSeconds).toBe(300);
    expect(run(m, { type: 'newMatch', keepSettings: false, ruleset: defaultRuleset }).ruleset.timers.perTeamSeconds).toBe(600);
  });
});

describe('verification stage', () => {
  /** A finished draft: 4 bans + 16 picks with distinct fake characters. */
  function complete() {
    let m = toDraft();
    for (let i = 0; i < 20; i++) m = run(m, { type: 'lockIn', characterId: `c${i}`, now: i });
    return m;
  }
  const armAll = (m: Match) =>
    (['T1', 'T2'] as const).reduce(
      (acc, side) =>
        [0, 1, 2, 3, 4, 5, 6, 7].reduce(
          (a, pick) => run(a, { type: 'setLoadout', side, pick, patch: { weapon: { weaponId: 'w', refinement: 1 } } }),
          acc,
        ),
      m,
    );

  it('starts only from a complete draft, with picks in team pick order', () => {
    expect(run(toDraft(), { type: 'startVerification' }).stage).toBe('draft');
    const m = run(complete(), { type: 'startVerification' });
    expect(m.stage).toBe('verification');
    expect(m.clock.runningSide).toBeNull();
    // snake: T1 picks steps 3, 6, 7, 10, ... (log indices 2, 5, 6, 9, ...)
    expect(m.verification!.teams.T1.loadouts.map((l) => l.characterId).slice(0, 4)).toEqual(['c2', 'c5', 'c6', 'c9']);
    expect(m.verification!.teams.T1.order).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('confirm needs a valid team; locking needs both confirmed and freezes edits', () => {
    let m = run(complete(), { type: 'startVerification' });
    m = run(m, { type: 'confirmTeam', side: 'T1', confirmed: true });
    expect(m.verification!.teams.T1.confirmed).toBe(false); // no weapons yet
    m = armAll(m);
    m = run(m, { type: 'confirmTeam', side: 'T1', confirmed: true }, { type: 'lockLineups', locked: true });
    expect(m.verification!.teams.T1.confirmed).toBe(true);
    expect(m.verification!.locked).toBe(false);
    m = run(m, { type: 'confirmTeam', side: 'T2', confirmed: true }, { type: 'lockLineups', locked: true });
    expect(m.verification!.locked).toBe(true);
    const locked = run(m, { type: 'swapPicks', side: 'T1', a: 0, b: 7 }, { type: 'backToDraft' });
    expect(locked).toEqual(m);
  });

  it('any edit unconfirms; going back to the draft and undoing resets only that pick', () => {
    let m = armAll(run(complete(), { type: 'startVerification' }));
    m = run(m, { type: 'confirmTeam', side: 'T2', confirmed: true }, { type: 'swapPicks', side: 'T2', a: 0, b: 5 });
    expect(m.verification!.teams.T2.confirmed).toBe(false);
    m = run(m, { type: 'backToDraft' }, { type: 'undo', now: 0 }, { type: 'lockIn', characterId: 'c30', now: 0 });
    m = run(m, { type: 'startVerification' });
    const t2 = m.verification!.teams.T2;
    expect(t2.order[0]).toBe(5); // arrangement kept
    expect(t2.loadouts[7]).toMatchObject({ characterId: 'c30', weapon: null });
    expect(t2.loadouts[6]!.weapon).not.toBeNull();
  });
});

describe('clear times and result stages', () => {
  function locked() {
    let m = toDraft();
    for (let i = 0; i < 20; i++) m = run(m, { type: 'lockIn', characterId: `c${i}`, now: i });
    m = run(m, { type: 'startVerification' });
    for (const side of ['T1', 'T2'] as const)
      for (let pick = 0; pick < 8; pick++) m = run(m, { type: 'setLoadout', side, pick, patch: { weapon: { weaponId: 'w', refinement: 1 } } });
    return run(
      m,
      { type: 'confirmTeam', side: 'T1', confirmed: true },
      { type: 'confirmTeam', side: 'T2', confirmed: true },
      { type: 'lockLineups', locked: true },
    );
  }
  const allTimes = (m: Match, t1: number, t2: number) => {
    for (const side of ['T1', 'T2'] as const)
      for (const chamber of [0, 1])
        for (const room of [0, 1, 2]) m = run(m, { type: 'setRunTime', side, chamber, room, seconds: side === 'T1' ? t1 : t2 });
    return m;
  };

  it('starts only from locked lineups, with an empty 2 × 3 board per team', () => {
    let m = locked();
    expect(run({ ...m, verification: { ...m.verification!, locked: false } }, { type: 'startClearTimes' }).stage).toBe('verification');
    m = run(m, { type: 'startClearTimes' });
    expect(m.stage).toBe('clearTimes');
    expect(m.clearTimes!.times.T1).toEqual([[null, null, null], [null, null, null]]);
    expect(m.clearTimes!.resets).toEqual({ T1: [0, 0], T2: [0, 0] });
  });

  it('keeps times when going back to verification and returning', () => {
    let m = run(locked(), { type: 'startClearTimes' }, { type: 'setRunTime', side: 'T1', chamber: 0, room: 0, seconds: 60 });
    m = run(m, { type: 'backToVerification' });
    expect(m.stage).toBe('verification');
    m = run(m, { type: 'startClearTimes' });
    expect(m.clearTimes!.times.T1[0]![0]).toBe(60);
  });

  it('announces only when all 12 runs are in, and edits are frozen on the result screen', () => {
    let m = allTimes(run(locked(), { type: 'startClearTimes' }), 50, 60);
    m = run(m, { type: 'setRunTime', side: 'T2', chamber: 1, room: 2, seconds: null });
    expect(run(m, { type: 'announceWinner' }).stage).toBe('clearTimes');
    m = run(m, { type: 'setRunTime', side: 'T2', chamber: 1, room: 2, seconds: 60 }, { type: 'announceWinner' });
    expect(m.stage).toBe('result');
    expect(run(m, { type: 'setRunTime', side: 'T1', chamber: 0, room: 0, seconds: 1 })).toBe(m);
    expect(run(m, { type: 'backToClearTimes' }).stage).toBe('clearTimes');
  });

  it('a new match drops the clear times; saves from before this phase still load', () => {
    const m = run(locked(), { type: 'startClearTimes' });
    expect(run(m, { type: 'newMatch', keepSettings: true }).clearTimes).toBeNull();
    const { clearTimes: _drop, ...old } = m;
    const ruleset = { ...old.ruleset } as Partial<Match['ruleset']>;
    delete ruleset.clearTimes;
    const loaded = run(newMatch(), { type: 'load', match: { ...old, ruleset } as Match });
    expect(loaded.clearTimes).toBeNull();
    expect(loaded.ruleset.clearTimes.resetPenaltySeconds).toBe(10);
  });

  describe('match files', () => {
    const known = (id: string) => !!fake[id];

    it('names its format; files from before formats are the 7.2 tourney', () => {
      const m = run(toDraft(), { type: 'lockIn', characterId: 'c0', now: 1000 });
      expect(m.format).toBe('abyss-7.2');
      expect(run(m, { type: 'newMatch', keepSettings: false }).format).toBe('abyss-7.2');
      const { format: _drop, ...old } = m;
      const r = parseMatchFile(JSON.stringify(old), known);
      expect(r.ok && r.match.format).toBe('abyss-7.2');
    });

    it("refuses a format this version doesn't have, or a stage outside the format", () => {
      const r = parseMatchFile(JSON.stringify({ ...newMatch(), format: 'abyss-9.9' }), known);
      expect(r.ok).toBe(false);
      expect(!r.ok && r.reason).toContain('abyss-9.9');
      const bad = parseMatchFile(JSON.stringify({ ...newMatch(), format: 42 }), known);
      expect(bad.ok).toBe(false);
    });

    it('a downloaded match loads back exactly, at the same stage', () => {
      let m = allTimes(run(locked(), { type: 'startClearTimes' }), 50, 60);
      m = run(m, { type: 'announceWinner' });
      const r = parseMatchFile(JSON.stringify(m), known);
      expect(r.ok).toBe(true);
      const loaded = run(newMatch(), { type: 'load', match: r.ok ? r.match : newMatch() });
      expect(loaded.stage).toBe('result');
      expect(loaded.clearTimes).toEqual(m.clearTimes);
      expect(loaded.verification).toEqual(m.verification);
    });

    it('a match saved mid-draft comes back with its clock paused', () => {
      const m = run(toDraft(), { type: 'lockIn', characterId: 'c0', now: 1000 });
      expect(m.clock.runningSide).toBe('T2');
      const r = parseMatchFile(JSON.stringify(m), known);
      if (!r.ok) throw new Error(r.reason);
      expect(r.match.clock).toMatchObject({ paused: true, runningSide: null, since: null });
      expect(r.match.clock.remainingMs).toEqual(m.clock.remainingMs);
      expect(r.match.log).toEqual(['c0']);
    });

    it('refuses files that are not matches this version can open', () => {
      const m = run(toDraft(), { type: 'lockIn', characterId: 'c0', now: 1000 });
      const reason = (text: string) => {
        const r = parseMatchFile(text, known);
        return r.ok ? null : r.reason;
      };
      expect(reason('not json')).toMatch(/valid JSON/);
      expect(reason('[1, 2]')).toMatch(/isn't a match/);
      expect(reason('{"hello": 1}')).toMatch(/isn't a match/);
      expect(reason(JSON.stringify({ ...m, version: 2 }))).toMatch(/version 2/);
      expect(reason(JSON.stringify({ ...m, stage: 'bracket' }))).toMatch(/stage/);
      expect(reason(JSON.stringify({ ...m, sides: null }))).toMatch(/no sides/);
      expect(reason(JSON.stringify({ ...m, log: ['c0', 'someone-new'] }))).toMatch(/someone-new/);
      expect(reason(JSON.stringify({ ...m, stage: 'clearTimes', verification: null }))).toMatch(/no lineups/);
    });
  });
});
