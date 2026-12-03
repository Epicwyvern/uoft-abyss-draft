import { useSyncExternalStore } from 'react';

/**
 * How the screens look, move and sound. Presentation only: nothing here changes the tournament
 * rules (those are in ruleset.ts), so it isn't saved with the match.
 */
export const PRESENTATION = {
  cutIn: {
    /** How long a pick cut-in stays on screen. */
    pickMs: 2900,
    /** Bans (normal, joker, extra). */
    banMs: 2500,
  },
  voice: {
    /** The voice line starts this long after the cut-in, as the name lands. */
    delayMs: 350,
    /** Voice-over languages Yatta hosts (folder names under assets/Audio/). */
    languages: [
      { code: 'EN', label: 'English' },
      { code: 'JP', label: '日本語' },
      { code: 'CHS', label: '中文' },
      { code: 'KR', label: '한국어' },
    ],
  },
};

// ---------- per-device preferences (localStorage), shared by every component ----------

function pref<T>(key: string, fallback: T, valid: (v: unknown) => v is T) {
  const listeners = new Set<() => void>();
  let current: T = fallback;
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      let v: unknown = raw; // older saves are bare strings ('full'), not JSON
      try {
        v = JSON.parse(raw);
      } catch {
        // keep the bare string
      }
      if (valid(v)) current = v;
    }
  } catch {
    // storage unavailable: use the default
  }
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  };
  return {
    get: () => current,
    set(v: T) {
      current = v;
      try {
        localStorage.setItem(key, JSON.stringify(v));
      } catch {
        // not saved, but still applies for this page
      }
      listeners.forEach((l) => l());
    },
    use: () => useSyncExternalStore(subscribe, () => current),
  };
}

/** Per device: a team may turn cut-ins down while the broadcast keeps them. */
export type CutInMode = 'full' | 'compact' | 'off';
export const CUT_IN_MODES: { mode: CutInMode; label: string; hint: string }[] = [
  { mode: 'full', label: 'Full', hint: 'Splash art, name and voice line' },
  { mode: 'compact', label: 'Compact', hint: 'A short banner over the grid' },
  { mode: 'off', label: 'Off', hint: 'Slots fill without a cut-in (and no voice)' },
];
const cutIns = pref<CutInMode>('abyss-draft.cutins', 'full', (v): v is CutInMode => v === 'full' || v === 'compact' || v === 'off');
export const setCutInMode = cutIns.set;
export const useCutInMode = cutIns.use;

/** Voice lines in the cut-ins, per device (the venue PC plays them; a team laptop may mute). */
export interface VoicePrefs {
  /** A code from PRESENTATION.voice.languages. */
  lang: string;
  /** 0 to 1. */
  volume: number;
  muted: boolean;
}
const voice = pref<VoicePrefs>(
  'abyss-draft.voice',
  { lang: 'EN', volume: 0.8, muted: false },
  (v): v is VoicePrefs =>
    typeof v === 'object' && v !== null && typeof (v as VoicePrefs).lang === 'string' && typeof (v as VoicePrefs).volume === 'number' && typeof (v as VoicePrefs).muted === 'boolean',
);
export const getVoicePrefs = voice.get;
export const useVoicePrefs = voice.use;
export const setVoicePrefs = (patch: Partial<VoicePrefs>) => voice.set({ ...voice.get(), ...patch });
