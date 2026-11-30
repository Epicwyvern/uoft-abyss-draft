import { useEffect, useReducer } from 'react';
import { CHARACTER_BY_ID } from '../data/characters';
import { WEAPON_BY_ID } from '../data/equipment';
import { createReducer, migrateMatch, newMatch, type Action, type Match } from '../engine/match';
import type { Catalog } from '../engine/verification';

const STORAGE_KEY = 'abyss-draft.match.v1';

export const catalog: Catalog = {
  character: (id) => CHARACTER_BY_ID.get(id),
  weapon: (id) => WEAPON_BY_ID.get(id),
};

export const reducer = createReducer((id) => CHARACTER_BY_ID.get(id), catalog);

function load(): Match {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const m = JSON.parse(raw) as Match;
      if (m && m.version === 1 && m.stage && Array.isArray(m.log)) return migrateMatch(m);
    }
  } catch {
    // corrupt or unavailable storage → start fresh
  }
  return newMatch();
}

/** The whole match in one reducer, autosaved to localStorage after every change. */
export function useMatch(): [Match, (a: Action) => void] {
  const [match, dispatch] = useReducer(reducer, undefined, load);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(match));
    } catch {
      // storage full / disabled: the app still works, it just won't survive a refresh
    }
  }, [match]);
  return [match, dispatch];
}

export function exportMatchJson(match: Match): string {
  return JSON.stringify(match, null, 2);
}
