import { useEffect, useReducer } from 'react';
import { CHARACTER_BY_ID } from '../data/characters';
import { WEAPON_BY_ID } from '../data/equipment';
import { createReducer, migrateMatch, newMatch, type Action, type Match } from '../engine/match';
import type { Catalog } from '../engine/verification';
import type { Deps } from '../net/authority';
import type { RoomInfo } from '../net/protocol';

const STORAGE_KEY = 'abyss-draft.match.v1';
const ROOMS_KEY = 'abyss-draft.rooms';

export const catalog: Catalog = {
  character: (id) => CHARACTER_BY_ID.get(id),
  weapon: (id) => WEAPON_BY_ID.get(id),
};

export const reducer = createReducer((id) => CHARACTER_BY_ID.get(id), catalog);

/** What the online authority needs (src/net/authority.ts). */
export const appDeps: Deps = { reducer, catalog, lookup: (id) => CHARACTER_BY_ID.get(id) };

export function loadSavedMatch(): Match {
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

export function saveMatch(match: Match): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(match));
  } catch {
    // storage full / disabled: the app still works, it just won't survive a refresh
  }
}

/** The whole match in one reducer, autosaved to localStorage after every change. */
export function useMatch(): [Match, (a: Action) => void] {
  const [match, dispatch] = useReducer(reducer, undefined, loadSavedMatch);
  useEffect(() => saveMatch(match), [match]);
  return [match, dispatch];
}

export function exportMatchJson(match: Match): string {
  return JSON.stringify(match, null, 2);
}

// ---------- online rooms this browser hosts (their keys never leave this browser) ----------

function readRooms(): Record<string, RoomInfo> {
  try {
    return JSON.parse(localStorage.getItem(ROOMS_KEY) ?? '{}') as Record<string, RoomInfo>;
  } catch {
    return {};
  }
}

export function loadRoom(id: string): RoomInfo | null {
  return readRooms()[id] ?? null;
}

export function saveRoom(room: RoomInfo): void {
  try {
    localStorage.setItem(ROOMS_KEY, JSON.stringify({ ...readRooms(), [room.id]: room }));
  } catch {
    // without storage, a reload loses the console link; the room itself lives on the relay
  }
}

export function forgetRoom(id: string): void {
  const rooms = readRooms();
  delete rooms[id];
  try {
    localStorage.setItem(ROOMS_KEY, JSON.stringify(rooms));
  } catch {
    // ignore
  }
}
