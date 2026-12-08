import { describe, expect, it } from 'vitest';
import { defaultRuleset } from '../config/ruleset';
import { bonusForDiff, suggestBonus } from './bonus';
import {
  buildSteps,
  deriveDraft,
  draftRounds,
  entriesFor,
  tryLockIn,
  unavailableReason,
  type CharacterRules,
  type Step,
} from './draft';
import { CHARACTERS } from '../data/characters';

// Fake roster: plain characters c0..c39 plus a Traveler-like unbannable, max-2 character.
const fake: Record<string, CharacterRules> = { trav: { id: 'trav', bannable: false, maxPerTeam: 2 } };
for (let i = 0; i < 40; i++) fake[`c${i}`] = { id: `c${i}`, bannable: true, maxPerTeam: 1 };
const lookup = (id: string) => fake[id];

const noBonus = { side: null, joker: 0, extra: 0 } as const;

function play(steps: Step[], ids: string[]): string[] {
  let log: string[] = [];
  for (const id of ids) {
    const next = tryLockIn(steps, log, id, lookup);
    if (!next) throw new Error(`illegal lock-in: ${id} at step ${log.length}`);
    log = next;
  }
  return log;
}
const reasonAt = (steps: Step[], log: string[], id: string) =>
  unavailableReason(fake[id]!, steps[log.length]!, entriesFor(steps, log));

describe('snake order (7.2a)', () => {
  const steps = buildSteps(defaultRuleset, noBonus);
  const sig = steps.map((s) => `${s.side} ${s.kind}`);

  it('matches the rules doc exactly', () => {
    expect(sig).toEqual([
      'T1 ban', 'T2 ban',
      'T1 pick', 'T2 pick', 'T2 pick', 'T1 pick', 'T1 pick', 'T2 pick', 'T2 pick', 'T1 pick',
      'T2 ban', 'T1 ban',
      'T2 pick', 'T1 pick', 'T1 pick', 'T2 pick', 'T2 pick', 'T1 pick', 'T1 pick', 'T2 pick',
    ]);
  });

  it('gives each team 2 bans and 8 picks', () => {
    for (const side of ['T1', 'T2'] as const) {
      expect(steps.filter((s) => s.side === side && s.kind === 'ban')).toHaveLength(2);
      expect(steps.filter((s) => s.side === side && s.kind === 'pick')).toHaveLength(8);
    }
  });

  it('numbers steps per team and groups double turns', () => {
    expect(steps[13]).toMatchObject({ side: 'T1', kind: 'pick', number: 5, turnPos: 1, turnSize: 2 });
    expect(steps[14]).toMatchObject({ side: 'T1', kind: 'pick', number: 6, turnPos: 2, turnSize: 2 });
    expect(steps[2]).toMatchObject({ side: 'T1', kind: 'pick', number: 1, turnPos: 1, turnSize: 1 });
    expect(steps[11]).toMatchObject({ side: 'T1', kind: 'ban', number: 2 });
  });

  it('completes after 20 lock-ins', () => {
    const log = play(steps, Array.from({ length: 20 }, (_, i) => `c${i}`));
    const view = deriveDraft(steps, log);
    expect(view.complete).toBe(true);
    expect(view.current).toBeNull();
    expect(tryLockIn(steps, log, 'c30', lookup)).toBeNull();
  });
});

describe('draft rounds', () => {
  it('7.2: Team 1 bans and picks first in round 1, Team 2 in round 2', () => {
    expect(draftRounds(defaultRuleset.draftOrder)).toEqual([
      { round: 1, firstBan: 'T1', firstPick: 'T1' },
      { round: 2, firstBan: 'T2', firstPick: 'T2' },
    ]);
  });

  it('a round starts at each ban after a pick, and the first ban and pick can differ', () => {
    const s = (team: 'T1' | 'T2', kind: 'ban' | 'pick') => ({ team, kind });
    expect(draftRounds([s('T1', 'ban'), s('T2', 'pick'), s('T1', 'pick')])).toEqual([{ round: 1, firstBan: 'T1', firstPick: 'T2' }]);
  });
});

describe('bonus bans', () => {
  it('come first, all jokers then all extras, for the bonus side', () => {
    const steps = buildSteps(defaultRuleset, { side: 'T2', joker: 1, extra: 3 });
    expect(steps.slice(0, 5).map((s) => `${s.side} ${s.kind} ${s.number}`)).toEqual([
      'T2 joker 1', 'T2 extra 1', 'T2 extra 2', 'T2 extra 3', 'T1 ban 1',
    ]);
    expect(steps).toHaveLength(24);
    expect(deriveDraft(steps, []).inBonusBans).toBe(true);
    expect(deriveDraft(steps, ['c0', 'c1', 'c2', 'c3']).inBonusBans).toBe(false);
  });

  it('follow ruleset.bonusBanOrder when it changes', () => {
    const r = { ...defaultRuleset, bonusBanOrder: ['extra', 'joker'] as ('extra' | 'joker')[] };
    const steps = buildSteps(r, { side: 'T1', joker: 1, extra: 1 });
    expect(steps.slice(0, 2).map((s) => s.kind)).toEqual(['extra', 'joker']);
  });

  it('extra ban removes the character for both teams', () => {
    const steps = buildSteps(defaultRuleset, { side: 'T1', joker: 0, extra: 1 });
    const log = play(steps, ['c0']); // T1 extra-bans c0
    expect(reasonAt(steps, log, 'c0')).toBe('Already banned'); // T1 ban step
    const log2 = play(steps, ['c0', 'c1', 'c2']); // → step 3 = T1 pick
    expect(reasonAt(steps, log2, 'c0')).toBe('Banned');
    const log3 = play(steps, ['c0', 'c1', 'c2', 'c3']); // → T2 pick
    expect(reasonAt(steps, log3, 'c0')).toBe('Banned');
  });

  it('joker ban blocks only the opponent; the owner can still pick it', () => {
    const steps = buildSteps(defaultRuleset, { side: 'T1', joker: 1, extra: 0 });
    // T1 joker c0, T1 ban c1, T2 ban c2 → step 3 = T1 pick
    const log = play(steps, ['c0', 'c1', 'c2']);
    expect(reasonAt(steps, log, 'c0')).toBeNull(); // T1 (owner) may pick
    const log2 = play(steps, ['c0', 'c1', 'c2', 'c3']); // → step 4 = T2 pick
    expect(reasonAt(steps, log2, 'c0')).toBe('Joker-banned for this team');
  });

  it('opponent may normal-ban a joker-banned character (deny); owner may not', () => {
    const steps = buildSteps(defaultRuleset, { side: 'T2', joker: 1, extra: 0 });
    // T2 joker c0 → step 1 = T1 ban (opponent)
    let log = play(steps, ['c0']);
    expect(reasonAt(steps, log, 'c0')).toBeNull();
    // T1 bans c1 instead → step 2 = T2 ban (owner)
    log = play(steps, ['c0', 'c1']);
    expect(reasonAt(steps, log, 'c0')).toBe('Already joker-banned');
    // After T1 deny-bans it, nobody can pick it.
    const denied = play(steps, ['c0', 'c0', 'c2', 'c3']); // T1 bans c0; step 4 = T2 pick? (index 4: T2 pick)
    expect(reasonAt(steps, denied, 'c0')).toBe('Banned');
  });

  it('a second joker/extra ban cannot reuse a joker-banned character', () => {
    const steps = buildSteps(defaultRuleset, { side: 'T1', joker: 1, extra: 1 });
    const log = play(steps, ['c0']);
    expect(reasonAt(steps, log, 'c0')).toBe('Already joker-banned');
  });
});

describe('availability', () => {
  const steps = buildSteps(defaultRuleset, noBonus);

  it('a picked character is gone for both teams', () => {
    const log = play(steps, ['c0', 'c1', 'c2']); // T1 picks c2 → T2 pick
    expect(reasonAt(steps, log, 'c2')).toBe('Already picked');
  });

  it('a banned character cannot be picked or banned again', () => {
    const log = play(steps, ['c0']); // T1 bans c0 → T2 ban
    expect(reasonAt(steps, log, 'c0')).toBe('Already banned');
    expect(reasonAt(steps, play(steps, ['c0', 'c1']), 'c0')).toBe('Banned');
  });

  it('Traveler: unbannable, up to 2 per team, both teams', () => {
    expect(reasonAt(steps, [], 'trav')).toBe('Cannot be banned');
    // T1: c0 ban, T2: c1 ban, T1 pick trav, T2 pick trav, T2 pick trav
    const log = play(steps, ['c0', 'c1', 'trav', 'trav', 'trav']);
    // step 5 = T1 pick: T1 has 1 → can pick a 2nd
    expect(reasonAt(steps, log, 'trav')).toBeNull();
    const log2 = play(steps, ['c0', 'c1', 'trav', 'trav', 'trav', 'trav']);
    // step 6 = T1 pick: T1 has 2 → limit
    expect(reasonAt(steps, log2, 'trav')).toBe('Limit 2 per team reached');
    // step 7 = T2 pick … T2 already has 2
    const log3 = play(steps, ['c0', 'c1', 'trav', 'trav', 'trav', 'trav', 'c2']);
    expect(reasonAt(steps, log3, 'trav')).toBe('Limit 2 per team reached');
  });

  it('rejects unknown characters and illegal lock-ins', () => {
    expect(tryLockIn(steps, [], 'nope', lookup)).toBeNull();
    expect(tryLockIn(steps, [], 'trav', lookup)).toBeNull();
  });
});

describe('bonus allocation table', () => {
  const t = defaultRuleset.bonusBanTable;
  it.each([
    [0, 0, 0], [49, 0, 0], [50, 0, 1], [99, 0, 1], [100, 0, 2], [179, 0, 2], [180, 1, 1],
    [279, 1, 1], [280, 1, 2], [359, 1, 2], [360, 1, 3], [440, 2, 3], [520, 3, 3],
    [620, 3, 4], [720, 3, 5], [819, 3, 5], [820, 4, 6], [5000, 4, 6],
  ])('diff %i → %i joker, %i extra', (diff, joker, extra) => {
    expect(bonusForDiff(diff, t)).toEqual({ joker, extra });
  });

  it('gives bonus bans to the weaker team (sheet example 295 vs 460)', () => {
    expect(suggestBonus(295, 460, t)).toEqual({ team: 'A', joker: 0, extra: 2, diff: 165 });
    expect(suggestBonus(460, 295, t)).toMatchObject({ team: 'B' });
  });

  it('tie or small diff → no bonus team', () => {
    expect(suggestBonus(200, 200, t)).toMatchObject({ team: null, joker: 0, extra: 0 });
    expect(suggestBonus(200, 240, t)).toMatchObject({ team: null });
  });
});

describe('real character data', () => {
  it('is consistent with the rules engine', () => {
    expect(CHARACTERS).toHaveLength(123);
    const ids = new Set(CHARACTERS.map((c) => c.id));
    expect(ids.size).toBe(CHARACTERS.length);
    const trav = CHARACTERS.find((c) => c.id === 'traveler')!;
    expect(trav).toMatchObject({ bannable: false, maxPerTeam: 2, element: 'Omni', elementSelectable: true });
    expect(trav.assetNames).toEqual(['PlayerGirl', 'PlayerBoy']);
    for (const c of CHARACTERS) {
      expect(c.assetNames.length).toBeGreaterThan(0);
      expect(['Pyro', 'Hydro', 'Anemo', 'Electro', 'Dendro', 'Cryo', 'Geo', ...(c.elementSelectable ? ['Omni'] : [])]).toContain(c.element);
    }
  });
});
