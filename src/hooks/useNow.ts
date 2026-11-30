import { useEffect, useState } from 'react';
import { useRoom } from '../net/RoomContext';
import { serverNow } from '../net/time';

/**
 * Current (server) time, re-rendering every `intervalMs` while `active`. Online, clocks freeze
 * on screen while the host is disconnected (docs/MULTIPLAYER.md §6.4).
 */
export function useNow(active: boolean, intervalMs = 200): number {
  const { frozenAt } = useRoom();
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    if (!active) return;
    setNow(serverNow());
    const id = setInterval(() => setNow(serverNow()), intervalMs);
    return () => clearInterval(id);
  }, [active, intervalMs]);
  const t = active ? now : serverNow();
  return frozenAt !== null ? Math.min(t, frozenAt) : t;
}

/** m:ss, rounding up so a clock reads 0:00 only when time is truly gone. */
export function formatClock(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
