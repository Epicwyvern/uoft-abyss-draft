import { useEffect, useReducer, useRef } from 'react';
import { CHARACTER_BY_ID } from '../data/characters';
import { WEAPON_BY_ID } from '../data/equipment';
import { formatById } from '../formats';
import { createReducer, migrateMatch, newMatch, type Action, type Match } from '../engine/match';
import type { Catalog } from '../engine/verification';
import type { Deps } from '../net/authority';
import type { RoomInfo } from '../net/protocol';

const STORAGE_KEY = 'abyss-draft.match.v1';
const ROOMS_KEY = 'abyss-draft.rooms';
/** Per tab: whether this tab was in a match or at the main menu, so a refresh stays put. */
const VIEW_KEY = 'abyss-draft.view';

export const catalog: Catalog = {
  character: (id) => CHARACTER_BY_ID.get(id),
  weapon: (id) => WEAPON_BY_ID.get(id),
};

export const reducer = createReducer((id) => CHARACTER_BY_ID.get(id), catalog);

/** What the online authority needs (src/net/authority.ts). */
export const appDeps: Deps = { reducer, catalog, lookup: (id) => CHARACTER_BY_ID.get(id) };

/** The match this browser last had open, if any (and if this version knows its format). */
export function loadSavedMatch(): Match | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const m = JSON.parse(raw) as Match;
      if (m && m.version === 1 && m.stage && Array.isArray(m.log)) {
        const match = migrateMatch(m);
        if (formatById(match.format)?.stages.includes(match.stage)) return match;
      }
    }
  } catch {
    // corrupt or unavailable storage → nothing to continue
  }
  return null;
}

export function saveMatch(match: Match): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(match));
  } catch {
    // storage full / disabled: the app still works, it just won't survive a refresh
  }
}

/**
 * The whole match in one reducer, autosaved to localStorage after every change. Starts from the
 * saved match, else a fresh one that isn't saved until something changes it.
 */
export function useMatch(): [Match, (a: Action) => void] {
  const [match, dispatch] = useReducer(reducer, undefined, () => loadSavedMatch() ?? newMatch());
  const first = useRef(match);
  useEffect(() => {
    if (match !== first.current) saveMatch(match);
  }, [match]);
  return [match, dispatch];
}

export type LocalView = 'menu' | 'match';

export function loadLocalView(): LocalView {
  try {
    return sessionStorage.getItem(VIEW_KEY) === 'match' ? 'match' : 'menu';
  } catch {
    return 'menu';
  }
}

export function saveLocalView(view: LocalView): void {
  try {
    sessionStorage.setItem(VIEW_KEY, view);
  } catch {
    // a refresh then opens the menu, which is fine
  }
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
