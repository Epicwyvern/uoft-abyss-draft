import { assemble, MemoryRelay, pathsRelated, type PresenceInfo, type Store, type Unsubscribe } from './relay';

/**
 * Same-browser relay: tabs of one browser profile share a room through localStorage, and
 * BroadcastChannel tells the other tabs when something changed. Used when no Firebase project is
 * configured: good for trying the console, broadcast and both team links on one machine, and
 * nothing leaves the browser. (Separate browser profiles and private windows don't share it.)
 */

const PREFIX = 'abyss-relay:';
const CHANNEL = 'abyss-relay';
const HEARTBEAT_MS = 2000;
/** A tab that hasn't beaten its heart for this long is treated as gone (e.g. it crashed). */
const STALE_MS = 6000;

class LocalStore implements Store {
  now = () => Date.now();
  private channel = new BroadcastChannel(CHANNEL);
  private listeners = new Set<{ path: string; cb: () => void }>();

  constructor() {
    this.channel.onmessage = (e: MessageEvent<{ path: string }>) => this.emit(e.data.path);
    // Belt and braces: other tabs also get a 'storage' event for every localStorage change.
    // Watchers ignore repeats, so hearing about a change twice is harmless.
    addEventListener('storage', (e) => {
      if (e.key?.startsWith(PREFIX)) this.emit(e.key.slice(PREFIX.length));
    });
  }

  read(path: string): unknown {
    try {
      const raw = localStorage.getItem(PREFIX + path);
      if (raw !== null) return JSON.parse(raw);
      const entries: [string, unknown][] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k?.startsWith(PREFIX + path + '/')) entries.push([k.slice(PREFIX.length), JSON.parse(localStorage.getItem(k)!)]);
      }
      return assemble(path, entries);
    } catch {
      return null;
    }
  }

  children(path: string): [string, unknown][] {
    const prefix = PREFIX + path + '/';
    const out: [string, unknown][] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k?.startsWith(prefix)) continue;
      const rest = k.slice(prefix.length);
      if (!rest.includes('/')) out.push([rest, this.read(path + '/' + rest)]);
    }
    return out.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  }

  write(path: string, value: unknown): void {
    try {
      if (value === null || value === undefined) {
        const doomed: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && (k === PREFIX + path || k.startsWith(PREFIX + path + '/'))) doomed.push(k);
        }
        doomed.forEach((k) => localStorage.removeItem(k));
      } else {
        localStorage.setItem(PREFIX + path, JSON.stringify(value));
      }
    } catch {
      // storage full or blocked: the change stays in this tab only
    }
    this.emit(path);
    this.channel.postMessage({ path });
  }

  subscribe(path: string, cb: () => void): Unsubscribe {
    const l = { path, cb };
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  private emit(changed: string): void {
    for (const l of [...this.listeners]) if (pathsRelated(changed, l.path)) l.cb();
  }
}

export class LocalRelay extends MemoryRelay {
  override readonly kind = 'local' as const;

  constructor() {
    super(new LocalStore(), localUid());
  }

  override announce(path: string, clientId: string): Unsubscribe {
    const beat = () => this.hub.write(path, { online: true, at: this.hub.now(), clientId } satisfies PresenceInfo);
    beat();
    const timer = setInterval(beat, HEARTBEAT_MS);
    const leave = () => {
      clearInterval(timer);
      this.hub.write(path, { online: false, at: this.hub.now(), clientId } satisfies PresenceInfo);
    };
    addEventListener('pagehide', leave);
    return () => {
      removeEventListener('pagehide', leave);
      leave();
    };
  }

  override watchPresence(path: string, cb: (p: PresenceInfo | null) => void): Unsubscribe {
    let last: PresenceInfo | null = null;
    let reported = '';
    const report = () => {
      const p = last && last.online && this.hub.now() - last.at > STALE_MS ? { ...last, online: false } : last;
      const s = JSON.stringify(p);
      if (s !== reported) {
        reported = s;
        cb(p);
      }
    };
    const off = this.watch(path, (v) => {
      last = (v as PresenceInfo | null) ?? null;
      report();
    });
    const timer = setInterval(report, 1000);
    return () => {
      clearInterval(timer);
      off();
    };
  }
}

/** A stable id for this browser, like Firebase's anonymous uid. */
function localUid(): string {
  const KEY = 'abyss-relay-uid';
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return Math.random().toString(36).slice(2);
  }
}
