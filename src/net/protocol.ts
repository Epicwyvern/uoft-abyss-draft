import type { Side } from '../config/ruleset';
import type { TeamKey } from '../engine/bonus';
import type { Action, Match } from '../engine/match';
import type { Loadout } from '../engine/verification';
import { randomId } from './relay';

/** docs/MULTIPLAYER.md §3. Links name the team (A/B), never the side; sides come from the coin flip. */
export type Viewer = 'console' | 'broadcast' | TeamKey;

/** One online session = one room. The console keeps this; it never leaves the host's browser except as links. */
export interface RoomInfo {
  id: string;
  keys: Record<Viewer, string>;
}

export function newRoomInfo(): RoomInfo {
  return { id: randomId(8), keys: { console: randomId(20), broadcast: randomId(20), A: randomId(20), B: randomId(20) } };
}

// ---------- links ----------

export interface Route {
  room: string;
  viewer: Viewer;
  key: string;
}

/** `#room=…&role=console|broadcast&key=…` or `#room=…&team=A|B&key=…`. Null = plain local app. */
export function parseRoute(hash: string): Route | null {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const room = p.get('room');
  const key = p.get('key');
  if (!room || !key) return null;
  const team = p.get('team');
  const role = p.get('role');
  const viewer: Viewer | null = team === 'A' || team === 'B' ? team : role === 'console' || role === 'broadcast' ? role : null;
  return viewer ? { room, viewer, key } : null;
}

export function routeHash(room: RoomInfo, viewer: Viewer): string {
  const who = viewer === 'A' || viewer === 'B' ? `team=${viewer}` : `role=${viewer}`;
  return `#room=${room.id}&${who}&key=${room.keys[viewer]}`;
}

export function linkFor(room: RoomInfo, viewer: Viewer, base = location.href.split('#')[0]!): string {
  return base + routeHash(room, viewer);
}

// ---------- relay paths (docs/MULTIPLAYER.md §4.2) ----------

export const paths = {
  room: (room: string) => `rooms/${room}`,
  owner: (room: string) => `rooms/${room}/owner`,
  /** The full authoritative state. Console only. */
  state: (room: string, key: string) => `rooms/${room}/state/${key}`,
  /** One filtered copy per viewer, readable only by whoever holds that key. */
  view: (room: string, viewer: Exclude<Viewer, 'console'>, key: string) => `rooms/${room}/view/${viewer}/${key}`,
  requests: (room: string) => `rooms/${room}/requests`,
  request: (room: string, id: string) => `rooms/${room}/requests/${id}`,
  presence: (room: string, viewer: Viewer) => `rooms/${room}/presence/${viewer}`,
  /** Last activity per room, holding no secrets, so old rooms can be found and deleted (§4.2.1). */
  index: (room: string) => `roomIndex/${room}`,
  indexRoot: () => 'roomIndex',
};

// ---------- requests a team can send ----------

export type TeamRequest =
  | { type: 'ready'; ready: boolean }
  | { type: 'chooseSide'; winnerSide: Side }
  | { type: 'hover'; characterId: string | null }
  /** `step` = the log length the team saw; a stale click (e.g. after an undo) is refused. */
  | { type: 'lockIn'; characterId: string; step: number }
  /** Which Traveler twin one of the team's own picks shows in front. */
  | { type: 'setTwin'; step: number; twin: number }
  | { type: 'swapPicks'; a: number; b: number }
  | { type: 'swapChamberPlayers' }
  | { type: 'setLoadout'; pick: number; patch: Partial<Omit<Loadout, 'characterId'>> }
  | { type: 'submitLineup'; submitted: boolean };

export interface RequestEnvelope {
  from: TeamKey;
  key: string;
  req: TeamRequest;
  at: number;
}

/** Console-only controls on top of the match actions. */
export type ConsoleAction =
  | Action
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'setReady'; team: TeamKey; ready: boolean };

// ---------- audit log (§7) ----------

export interface AuditEntry {
  seq: number;
  at: number;
  by: 'console' | TeamKey | 'server';
  /** Short human-readable description, e.g. "lock in Furina (step 7)". */
  text: string;
}

// ---------- what each viewer receives ----------

export interface RoomView {
  viewer: Viewer;
  match: Match;
  /** Hovers this viewer may see; others are null. */
  hover: Record<TeamKey, string | null>;
  ready: Record<TeamKey, boolean>;
  connected: Record<TeamKey, boolean>;
  paused: boolean;
  /** Sides whose lineup is hidden from this viewer (shown as defaults with a "hidden" overlay). */
  hiddenLineups: Side[];
}
