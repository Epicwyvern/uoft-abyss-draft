import { defaultRuleset } from '../config/ruleset';
import type { TeamKey } from '../engine/bonus';
import type { CharacterRules } from '../engine/draft';
import { createReducer, matchDraft, newMatch, newSettings, type Action, type Match, type Visibility } from '../engine/match';
import type { Catalog } from '../engine/verification';
import type { Deps } from './authority';

/** Fake characters and a reducer for net tests (same shape as the engine tests use). */
const fake: Record<string, CharacterRules> = {};
for (let i = 0; i < 40; i++) fake[`c${i}`] = { id: `c${i}`, bannable: true, maxPerTeam: 1 };

export const catalog: Catalog = {
  character: (id) => (fake[id] ? { id, name: id.toUpperCase(), costByCons: [0], weaponType: 'Sword', element: 'Cryo', elementSelectable: false } : undefined),
  weapon: (id) => (id === 'w' ? { id, name: 'W', type: 'Sword', rarity: 4 } : undefined),
};
export const reducer = createReducer((id) => fake[id], catalog);
export const deps: Deps = { reducer, catalog, lookup: (id) => fake[id] };
export const run = (m: Match, ...actions: Action[]) => actions.reduce(reducer, m);

/** Coin flip done (team A won and took T2, so B is T1 and moves first), draft started at t=0. */
export function draftMatch(visibility: Partial<Visibility> = {}): Match {
  const settings = newSettings();
  settings.visibility = { ...settings.visibility, ...visibility };
  const ruleset = { ...defaultRuleset, timers: { ...defaultRuleset.timers, prepEnabled: false } };
  return run(
    newMatch(settings, ruleset),
    { type: 'startCoinFlip', teamAHeads: true },
    { type: 'flipCoin', result: 'heads' },
    { type: 'chooseSide', winnerSide: 'T2' },
    { type: 'beginDraft', now: 0 },
  );
}

/** Which team (A/B) is on the clock. */
export function teamToMove(m: Match): TeamKey | null {
  const cur = matchDraft(m).current;
  return cur && m.sides ? m.sides[cur.side] : null;
}

export const WEAPON = { weaponId: 'w', refinement: 1 as const };
