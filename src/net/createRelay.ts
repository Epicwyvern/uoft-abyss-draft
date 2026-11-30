import { firebaseConfig } from './firebaseConfig';
import type { Relay } from './relay';

/** 'firebase' once a project is configured; until then, same-browser test mode. */
export const relayMode: 'firebase' | 'local' = firebaseConfig ? 'firebase' : 'local';

let relay: Promise<Relay> | null = null;

/** One relay per page. The Firebase SDK is only downloaded here, when a match goes online. */
export function getRelay(): Promise<Relay> {
  relay ??= (async () => {
    if (firebaseConfig) {
      const { createFirebaseRelay } = await import('./firebaseRelay');
      return createFirebaseRelay(firebaseConfig);
    }
    const { LocalRelay } = await import('./localRelay');
    return new LocalRelay();
  })();
  return relay;
}
