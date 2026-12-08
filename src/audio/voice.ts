import { useSyncExternalStore } from 'react';
import { PRESENTATION } from '../config/presentation';

/**
 * Plays the cut-in voice lines. One line at a time: a new one stops the last. Files stream from
 * Yatta on demand; `prefetchVoice` warms the browser cache as soon as the next line is known.
 *
 * Browsers block sound until the page has been clicked once. Whoever locks in has clicked, but a
 * spectator page that was only opened has not: `useVoiceBlocked` then tells the UI to ask for a
 * click, and the next line plays normally.
 */
let current: HTMLAudioElement | null = null;
let blocked = false;
const listeners = new Set<() => void>();
const setBlocked = (b: boolean) => {
  if (blocked === b) return;
  blocked = b;
  listeners.forEach((l) => l());
};

/** Returns the element, for callers that want to know when the line ends. `startS` skips into the clip. */
export function playVoice(url: string, volume: number, startS = 0): HTMLAudioElement {
  stopVoice();
  const a = new Audio(url);
  a.volume = Math.min(1, Math.max(0, volume)) * PRESENTATION.voice.maxGain;
  if (startS) a.currentTime = startS;
  current = a;
  a.play().then(
    () => setBlocked(false),
    (e: unknown) => {
      if (e instanceof DOMException && e.name === 'NotAllowedError') setBlocked(true);
      // anything else (offline, missing file): the cut-in just stays silent
    },
  );
  return a;
}

export function stopVoice(): void {
  if (!current) return;
  current.pause();
  current = null;
}

const warmed = new Set<string>();
export function prefetchVoice(url: string | null): void {
  if (!url || warmed.has(url)) return;
  warmed.add(url);
  const a = new Audio();
  a.preload = 'auto';
  a.src = url;
}

/**
 * A clip from a host that refuses other sites' Referer (the Genshin wiki), fetched without one and
 * kept in memory; an <audio> element can't drop its Referer. Resolves to null if it can't be had.
 */
const unreferred = new Map<string, Promise<string | null>>();
export function fetchUnreferred(url: string): Promise<string | null> {
  let p = unreferred.get(url);
  if (!p) {
    p = fetch(url, { referrerPolicy: 'no-referrer' })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((b) => URL.createObjectURL(b))
      .catch(() => {
        unreferred.delete(url); // try again next time
        return null;
      });
    unreferred.set(url, p);
  }
  return p;
}

/** Call from a click: the page may play sound from now on. */
export function unblockVoice(): void {
  setBlocked(false);
}

export function useVoiceBlocked(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => blocked,
  );
}
