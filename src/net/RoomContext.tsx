import { createContext, useContext } from 'react';
import type { Side } from '../config/ruleset';
import type { TeamKey } from '../engine/bonus';
import type { TeamRequest } from './protocol';

/**
 * Who is looking at the screens, and the online state that isn't part of the Match.
 * Offline (the plain app) everything is the default: the host does everything on one board.
 */
export interface RoomCtx {
  mode: 'local' | 'console' | 'broadcast' | 'team';
  /** In team mode: which team this client is. */
  team: TeamKey | null;
  hover: Record<TeamKey, string | null>;
  ready: Record<TeamKey, boolean>;
  connected: Record<TeamKey, boolean>;
  paused: boolean;
  /** Sides whose lineup this viewer can't see yet. */
  hiddenLineups: Side[];
  /** Server time at which clocks stop on screen (the host dropped); null while all is well. */
  frozenAt: number | null;
  /** Team mode: send a request to the host. */
  send: (req: TeamRequest) => void;
  /** Console only: whether the broadcast window is open. */
  broadcastConnected: boolean;
  /** Console only: the room's links, for the Connection Check. */
  links: RoomLinks | null;
}

export interface RoomLinks {
  url: (viewer: LinkViewer) => string;
  /** A new link for that viewer; the old one stops working. */
  reissue: (viewer: LinkViewer) => void;
}
export type LinkViewer = TeamKey | 'broadcast';

export const LOCAL_ROOM: RoomCtx = {
  mode: 'local',
  team: null,
  hover: { A: null, B: null },
  ready: { A: false, B: false },
  connected: { A: false, B: false },
  paused: false,
  hiddenLineups: [],
  frozenAt: null,
  send: () => {},
  broadcastConnected: false,
  links: null,
};

export const RoomContext = createContext<RoomCtx>(LOCAL_ROOM);

export function useRoom(): RoomCtx {
  return useContext(RoomContext);
}

/** The host runs the match (offline app or online console). */
export const isHost = (r: RoomCtx) => r.mode === 'local' || r.mode === 'console';
