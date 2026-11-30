import type { TeamKey } from '../engine/bonus';
import { migrateMatch, type Match } from '../engine/match';
import { applyConsole, applyTeam, creditOutage, newRoomState, viewFor, type Deps, type Result, type RoomState } from './authority';
import { paths, type ConsoleAction, type RequestEnvelope, type RoomInfo, type RoomView, type TeamRequest } from './protocol';
import { randomId, type PresenceInfo, type Relay, type Unsubscribe } from './relay';

/**
 * The host's side of a room (docs/MULTIPLAYER.md §4.1, Option A). Runs in the console tab: it
 * reads team requests from the relay, checks and applies them with the authority, and publishes
 * each viewer's filtered copy. Values go to the relay as JSON strings, because Firebase drops
 * empty arrays and nulls, which would change a Match's shape.
 */

export interface HostSnapshot {
  state: RoomState;
  /** What the console itself displays (lineups hidden until submitted, when that's the setting). */
  view: RoomView;
  connected: Record<TeamKey, boolean>;
  broadcastConnected: boolean;
  /** The last thing the host tried that the rules refused. */
  refusal: { id: number; text: string } | null;
}

const INDEX_EVERY_MS = 60_000;

export class HostRoom {
  private state: RoomState;
  private connected: Record<TeamKey, boolean> = { A: false, B: false };
  private broadcastConnected = false;
  private refusal: HostSnapshot['refusal'] = null;
  private notices: Partial<Record<TeamKey, { id: number; text: string }>> = {};
  private written = new Map<string, string>();
  private offs: Unsubscribe[] = [];
  private listeners = new Set<() => void>();
  private snap!: HostSnapshot;
  private lastIndexed = -Infinity;
  private closed = false;

  private constructor(
    private relay: Relay,
    readonly room: RoomInfo,
    private deps: Deps,
    state: RoomState,
  ) {
    this.state = state;
    this.refreshSnapshot();
  }

  /**
   * Opens (or reopens, after a reload) the room. A new room starts from `initial`; an existing
   * one carries on from what the relay holds, with clocks credited for the time the host was away.
   */
  static async open(relay: Relay, room: RoomInfo, initial: Match, deps: Deps): Promise<HostRoom> {
    await relay.ready();
    const owner = await relay.get(paths.owner(room.id));
    if (owner === null) await relay.set(paths.owner(room.id), relay.uid());
    else if (owner !== relay.uid()) throw new Error('This room was opened from another browser. Only that browser can run its console.');

    const saved = decode<RoomState>(await relay.get(paths.state(room.id, room.keys.console)));
    const last = (await relay.get(paths.presence(room.id, 'console'))) as PresenceInfo | null;
    let state = saved ? { ...saved, match: migrateMatch(saved.match) } : newRoomState(initial);
    if (saved && last) {
      const r = creditOutage(state, last.at, relay.serverNow());
      if (r.ok) state = r.state;
    }

    const host = new HostRoom(relay, room, deps, state);
    host.start();
    return host;
  }

  private start(): void {
    const { relay, room } = this;
    this.offs.push(relay.announce(paths.presence(room.id, 'console'), randomId(8)));
    for (const team of ['A', 'B'] as TeamKey[]) {
      this.offs.push(
        relay.watchPresence(paths.presence(room.id, team), (p) => {
          const online = !!p?.online;
          if (this.connected[team] === online) return;
          this.connected = { ...this.connected, [team]: online };
          this.publish();
        }),
      );
    }
    this.offs.push(
      relay.watchPresence(paths.presence(room.id, 'broadcast'), (p) => {
        this.broadcastConnected = !!p?.online;
        this.refreshSnapshot();
      }),
    );
    this.offs.push(relay.onAdded(paths.requests(room.id), (id, raw) => this.onRequest(id, raw)));
    this.publish();
  }

  private onRequest(id: string, raw: unknown): void {
    if (this.closed) return;
    void this.relay.remove(paths.request(this.room.id, id));
    const env = raw as Partial<RequestEnvelope> & { req?: unknown };
    const from = env?.from;
    if ((from !== 'A' && from !== 'B') || env.key !== this.room.keys[from]) return; // not a valid (or a replaced) team link
    const req = typeof env.req === 'string' ? decode<TeamRequest>(env.req) : null;
    if (!req) return;
    const r = applyTeam(this.state, from, req, this.relay.serverNow(), this.deps);
    if (r.ok) {
      this.state = r.state;
      delete this.notices[from];
    } else if (r.reason !== 'No change') {
      this.notices[from] = { id: (this.notices[from]?.id ?? 0) + 1, text: r.reason };
    } else {
      return;
    }
    this.publish();
  }

  /** The console's own input. Returns the refusal reason, if any. */
  dispatch(action: ConsoleAction): Result {
    const r = applyConsole(this.state, action, this.relay.serverNow(), this.deps);
    if (r.ok) {
      this.state = r.state;
      this.publish();
    } else if (r.reason !== 'No change') {
      this.refusal = { id: (this.refusal?.id ?? 0) + 1, text: r.reason };
      this.refreshSnapshot();
    }
    return r;
  }

  private publish(): void {
    if (this.closed) return;
    const { relay, room } = this;
    this.write(paths.state(room.id, room.keys.console), this.state);
    for (const viewer of ['broadcast', 'A', 'B'] as const) {
      const view = viewFor(this.state, viewer, this.connected, this.deps);
      const notice = viewer === 'A' || viewer === 'B' ? this.notices[viewer] : undefined;
      this.write(paths.view(room.id, viewer, room.keys[viewer]), notice ? { ...view, notice } : view);
    }
    const now = relay.serverNow();
    if (now - this.lastIndexed > INDEX_EVERY_MS) {
      this.lastIndexed = now;
      void relay.set(paths.index(room.id), now);
    }
    this.refreshSnapshot();
  }

  /** Writes only what changed, so a hover hidden from the enemy doesn't touch the enemy's copy. */
  private write(path: string, value: unknown): void {
    const s = JSON.stringify(value);
    if (this.written.get(path) === s) return;
    this.written.set(path, s);
    void this.relay.set(path, s);
  }

  private refreshSnapshot(): void {
    this.snap = {
      state: this.state,
      view: viewFor(this.state, 'console', this.connected, this.deps),
      connected: this.connected,
      broadcastConnected: this.broadcastConnected,
      refusal: this.refusal,
    };
    for (const l of [...this.listeners]) l();
  }

  // For React's useSyncExternalStore.
  subscribe = (l: () => void): Unsubscribe => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  getSnapshot = (): HostSnapshot => this.snap;

  /**
   * Replaces a viewer's secret key (e.g. a team link was posted in the wrong channel). The old
   * link stops working at once. Returns the updated room info for the caller to save.
   */
  reissue(viewer: 'broadcast' | TeamKey): RoomInfo {
    const old = this.room.keys[viewer];
    void this.relay.remove(paths.view(this.room.id, viewer, old));
    this.written.delete(paths.view(this.room.id, viewer, old));
    this.room.keys[viewer] = randomId(20);
    this.publish();
    return this.room;
  }

  /** Leaves the room running on the relay (e.g. this tab is closing). */
  close(): void {
    this.closed = true;
    for (const off of this.offs) off();
    this.offs = [];
  }

  /** Ends the session: deletes the room from the relay (docs/MULTIPLAYER.md §4.2.1 retention). */
  async end(): Promise<Match> {
    const match = this.state.match;
    this.close();
    await this.relay.remove(paths.index(this.room.id));
    await this.relay.remove(paths.room(this.room.id));
    return match;
  }
}

/** Deletes rooms idle for longer than `maxIdleMs` (any signed-in console may; see database.rules.json). */
export async function sweepOldRooms(relay: Relay, maxIdleMs = 48 * 3600_000): Promise<number> {
  const index = (await relay.get(paths.indexRoot())) as Record<string, number> | null;
  if (!index) return 0;
  const cutoff = relay.serverNow() - maxIdleMs;
  let removed = 0;
  for (const [room, last] of Object.entries(index)) {
    if (typeof last === 'number' && last < cutoff) {
      try {
        await relay.remove(paths.room(room));
        await relay.remove(paths.index(room));
        removed++;
      } catch {
        // not allowed (e.g. it became active again): leave it
      }
    }
  }
  return removed;
}

export function decode<T>(raw: unknown): T | null {
  if (typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
