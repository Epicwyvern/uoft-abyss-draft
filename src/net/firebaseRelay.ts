import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  get,
  getDatabase,
  onChildAdded,
  onDisconnect,
  onValue,
  push,
  ref,
  remove,
  serverTimestamp,
  set,
} from 'firebase/database';
import type { PresenceInfo, Relay, Unsubscribe } from './relay';
import { setServerOffset } from './time';

/**
 * The relay over Firebase Realtime Database (docs/MULTIPLAYER.md §4.2). Loaded only when a match
 * goes online, so the offline app never downloads the Firebase SDK.
 */
export function createFirebaseRelay(config: FirebaseOptions): Relay {
  const app = initializeApp(config, 'abyss-draft');
  const auth = getAuth(app);
  const db = getDatabase(app);
  const subs = new Set<Unsubscribe>();
  let offset = 0;

  const track = (off: Unsubscribe): Unsubscribe => {
    subs.add(off);
    return () => {
      off();
      subs.delete(off);
    };
  };

  track(
    onValue(ref(db, '.info/serverTimeOffset'), (snap) => {
      offset = Number(snap.val()) || 0;
      setServerOffset(offset);
    }),
  );

  const signedIn = signInAnonymously(auth).then(() => undefined);

  return {
    kind: 'firebase',
    ready: () => signedIn,
    uid: () => auth.currentUser?.uid ?? '',
    serverNow: () => Date.now() + offset,
    get: async (path) => (await get(ref(db, path))).val(),
    set: (path, value) => set(ref(db, path), value),
    remove: (path) => remove(ref(db, path)),
    push: async (path, value) => {
      await push(ref(db, path), value);
    },
    watch: (path, cb) => track(onValue(ref(db, path), (snap) => cb(snap.val()))),
    onAdded: (path, cb) => track(onChildAdded(ref(db, path), (snap) => cb(snap.key!, snap.val()))),
    watchPresence: (path, cb) => track(onValue(ref(db, path), (snap) => cb((snap.val() as PresenceInfo | null) ?? null))),

    announce(path, clientId) {
      const node = ref(db, path);
      // Re-announce after every reconnect; Firebase marks us offline when the connection drops.
      const off = onValue(ref(db, '.info/connected'), (snap) => {
        if (snap.val() !== true) return;
        void onDisconnect(node)
          .set({ online: false, at: serverTimestamp(), clientId })
          .then(() => set(node, { online: true, at: serverTimestamp(), clientId }));
      });
      return track(() => {
        off();
        void onDisconnect(node).cancel();
        void set(node, { online: false, at: serverTimestamp(), clientId });
      });
    },

    close() {
      for (const off of [...subs]) off();
      subs.clear();
    },
  };
}
