import { migrateMatch } from '../engine/match';
import { decode } from './host';
import { paths, type RequestEnvelope, type RoomView, type Route, type TeamRequest } from './protocol';
import { randomId, type PresenceInfo, type Relay, type Unsubscribe } from './relay';

/**
 * A team's or the broadcast's side of a room: watches its own filtered copy and the console's
 * presence, and (teams only) sends requests. It never writes match state.
 */

export interface ClientSnapshot {
  status: 'connecting' | 'live' | 'missing' | 'error';
  error?: string;
  view: (RoomView & { notice?: { id: number; text: string } }) | null;
  /** The console's connection; when it drops, clocks freeze at `at` (docs/MULTIPLAYER.md §6.4). */
  host: PresenceInfo | null;
}

export class RoomClient {
  private offs: Unsubscribe[] = [];
  private listeners = new Set<() => void>();
  private snap: ClientSnapshot = { status: 'connecting', view: null, host: null };

  constructor(
    private relay: Relay,
    readonly route: Route,
  ) {}

  async start(): Promise<void> {
    const { relay, route } = this;
    try {
      await relay.ready();
    } catch (e) {
      this.set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
      return;
    }
    if (route.viewer === 'console') return;
    this.offs.push(relay.announce(paths.presence(route.room, route.viewer), randomId(8)));
    this.offs.push(
      relay.watch(paths.view(route.room, route.viewer, route.key), (raw) => {
        const view = decode<ClientSnapshot['view']>(raw);
        if (!view) return this.set({ status: 'missing', view: null });
        this.set({ status: 'live', view: { ...view, match: migrateMatch(view.match) } });
      }),
    );
    this.offs.push(relay.watchPresence(paths.presence(route.room, 'console'), (host) => this.set({ host })));
  }

  send(req: TeamRequest): void {
    const { route } = this;
    if (route.viewer !== 'A' && route.viewer !== 'B') return;
    const env: Omit<RequestEnvelope, 'req'> & { req: string } = {
      from: route.viewer,
      key: route.key,
      at: this.relay.serverNow(),
      req: JSON.stringify(req),
    };
    void this.relay.push(paths.requests(route.room), env);
  }

  private set(patch: Partial<ClientSnapshot>): void {
    this.snap = { ...this.snap, ...patch };
    for (const l of [...this.listeners]) l();
  }

  subscribe = (l: () => void): Unsubscribe => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  getSnapshot = (): ClientSnapshot => this.snap;

  close(): void {
    for (const off of this.offs) off();
    this.offs = [];
  }
}
