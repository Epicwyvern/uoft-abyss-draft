/**
 * The one clock every client agrees on (docs/MULTIPLAYER.md §6.3).
 * Offline it's just Date.now(). Online, the relay reports how far this machine's clock is from the
 * server's, and every timestamp and countdown goes through serverNow().
 */

let offsetMs = 0;

export function serverNow(): number {
  return Date.now() + offsetMs;
}

export function setServerOffset(ms: number): void {
  offsetMs = Number.isFinite(ms) ? ms : 0;
}
