/**
 * The relay: a tiny realtime key-value store, shaped after Firebase Realtime Database so the
 * Firebase version is a thin wrapper. Paths are '/'-separated. The room logic (host.ts, client.ts)
 * is written once against this interface; the same code runs over Firebase, over browser tabs
 * (localRelay.ts) and in tests (MemoryHub below).
 */

export type Unsubscribe = () => void;

export interface PresenceInfo {
  online: boolean;
  /** Server time this presence last changed (went online, or dropped). */
  at: number;
  /** Which client instance announced it. */
  clientId: string;
}

export interface Relay {
  readonly kind: 'firebase' | 'local' | 'memory';
  /** Resolves once signed in and connected. */
  ready(): Promise<void>;
  /** Identity of this browser (Firebase anonymous uid; random elsewhere). */
  uid(): string;
  get(path: string): Promise<unknown>;
  set(path: string, value: unknown): Promise<void>;
  remove(path: string): Promise<void>;
  /** Calls back now with the current value (null if missing) and on every change. */
  watch(path: string, cb: (value: unknown) => void): Unsubscribe;
  /** Appends a child with a generated, time-ordered key. */
  push(path: string, value: unknown): Promise<void>;
  /** Calls back for every existing child, then for each new one. */
  onAdded(path: string, cb: (key: string, value: unknown) => void): Unsubscribe;
  /** Marks this client online at `path`; the relay marks it offline when the client goes away. */
  announce(path: string, clientId: string): Unsubscribe;
  watchPresence(path: string, cb: (p: PresenceInfo | null) => void): Unsubscribe;
  /** Server time, with this machine's offset applied. */
  serverNow(): number;
  close(): void;
}

let counter = 0;
/** Push keys sort by creation time, like Firebase's. */
export function pushKey(now: number): string {
  counter = (counter + 1) % 1_000_000;
  return `${now.toString(36).padStart(9, '0')}-${counter.toString(36).padStart(4, '0')}-${Math.random().toString(36).slice(2, 6)}`;
}

export function randomId(length: number): string {
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789'; // no look-alikes (l/1, o/0)
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

const clone = <T>(v: T): T => (v === undefined || v === null ? v : (JSON.parse(JSON.stringify(v)) as T));

// ---------- in-memory relay (tests, and the base of the same-browser relay) ----------

type Listener = { path: string; cb: () => void };

/** Values live at exact paths; removing a path removes everything under it. */
export interface Store {
  now: () => number;
  read(path: string): unknown;
  children(path: string): [string, unknown][];
  write(path: string, value: unknown): void;
  subscribe(path: string, cb: () => void): Unsubscribe;
}

export function pathsRelated(a: string, b: string): boolean {
  return a === b || a.startsWith(b + '/') || b.startsWith(a + '/');
}

/**
 * Reading a "folder" returns its descendants as a nested object, as Firebase does.
 * `entries` are all stored (path, value) pairs.
 */
export function assemble(path: string, entries: Iterable<[string, unknown]>): unknown {
  const prefix = path + '/';
  let out: Record<string, unknown> | null = null;
  for (const [k, v] of entries) {
    if (!k.startsWith(prefix)) continue;
    const parts = k.slice(prefix.length).split('/');
    out ??= {};
    let node = out;
    parts.forEach((p, i) => {
      if (i === parts.length - 1) node[p] = v;
      else node = (node[p] ??= {}) as Record<string, unknown>;
    });
  }
  return out;
}

/**
 * One shared store with any number of connected clients. `connect()` gives each client its own
 * Relay; `disconnect()` on it simulates a dropped connection (its presence goes offline).
 */
export class MemoryHub implements Store {
  private data = new Map<string, unknown>();
  private listeners = new Set<Listener>();
  now: () => number;

  constructor(now: () => number = () => Date.now()) {
    this.now = now;
  }

  read(path: string): unknown {
    return this.data.has(path) ? clone(this.data.get(path)) : clone(assemble(path, this.data));
  }

  children(path: string): [string, unknown][] {
    const prefix = path + '/';
    const out: [string, unknown][] = [];
    for (const [k, v] of this.data) {
      if (k.startsWith(prefix) && !k.slice(prefix.length).includes('/')) out.push([k.slice(prefix.length), clone(v)]);
    }
    return out.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  }

  write(path: string, value: unknown): void {
    if (value === null || value === undefined) {
      for (const k of [...this.data.keys()]) if (k === path || k.startsWith(path + '/')) this.data.delete(k);
    } else {
      this.data.set(path, clone(value));
    }
    this.emit(path);
  }

  subscribe(path: string, cb: () => void): Unsubscribe {
    const l = { path, cb };
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  private emit(changed: string): void {
    // A watcher fires when its path, a parent of it, or a child of it changes.
    for (const l of [...this.listeners]) if (pathsRelated(changed, l.path)) l.cb();
  }

  connect(uid = Math.random().toString(36).slice(2)): MemoryRelay {
    return new MemoryRelay(this, uid);
  }
}

export class MemoryRelay implements Relay {
  readonly kind: Relay['kind'] = 'memory';
  protected subs = new Set<Unsubscribe>();
  protected presence = new Map<string, string>(); // path → clientId
  private connected = true;

  constructor(
    protected hub: Store,
    private id: string,
  ) {}

  ready() {
    return Promise.resolve();
  }
  uid() {
    return this.id;
  }
  serverNow() {
    return this.hub.now();
  }
  get(path: string) {
    return Promise.resolve(this.hub.read(path));
  }
  set(path: string, value: unknown) {
    if (this.connected) this.hub.write(path, value);
    return Promise.resolve();
  }
  remove(path: string) {
    return this.set(path, null);
  }
  push(path: string, value: unknown) {
    return this.set(`${path}/${pushKey(this.hub.now())}`, value);
  }

  watch(path: string, cb: (value: unknown) => void): Unsubscribe {
    let last = JSON.stringify(this.hub.read(path));
    cb(this.hub.read(path));
    const off = this.hub.subscribe(path, () => {
      const v = this.hub.read(path);
      const s = JSON.stringify(v);
      if (s !== last) {
        last = s;
        cb(v);
      }
    });
    this.subs.add(off);
    return () => {
      off();
      this.subs.delete(off);
    };
  }

  onAdded(path: string, cb: (key: string, value: unknown) => void): Unsubscribe {
    const seen = new Set<string>();
    const scan = () => {
      for (const [k, v] of this.hub.children(path)) {
        if (!seen.has(k)) {
          seen.add(k);
          cb(k, v);
        }
      }
    };
    scan();
    const off = this.hub.subscribe(path, scan);
    this.subs.add(off);
    return () => {
      off();
      this.subs.delete(off);
    };
  }

  announce(path: string, clientId: string): Unsubscribe {
    this.presence.set(path, clientId);
    this.hub.write(path, { online: true, at: this.hub.now(), clientId } satisfies PresenceInfo);
    return () => {
      this.presence.delete(path);
      this.hub.write(path, { online: false, at: this.hub.now(), clientId } satisfies PresenceInfo);
    };
  }

  watchPresence(path: string, cb: (p: PresenceInfo | null) => void): Unsubscribe {
    return this.watch(path, (v) => cb((v as PresenceInfo | null) ?? null));
  }

  /** Test helper: the connection drops (like closing the tab). */
  disconnect(): void {
    for (const [path, clientId] of this.presence) {
      this.hub.write(path, { online: false, at: this.hub.now(), clientId } satisfies PresenceInfo);
    }
    this.presence.clear();
    this.close();
    this.connected = false;
  }

  close(): void {
    for (const off of this.subs) off();
    this.subs.clear();
  }
}
