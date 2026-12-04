import { useSyncExternalStore } from 'react';
// Pierro's two lines from the Archon Quest "Black Feathers Scattered at Parting", for Settings'
// "Test a line". Bundled: the wiki refuses hotlinks from other sites. Sources in docs/ASSET_SOURCES.md.
import awakenChs from '../assets/voice/awaken-chs.ogg';
import awakenEn from '../assets/voice/awaken-en.ogg';
import awakenJp from '../assets/voice/awaken-jp.ogg';
import awakenKr from '../assets/voice/awaken-kr.ogg';
import ronovaChs from '../assets/voice/ronova-chs.ogg';
import ronovaEn from '../assets/voice/ronova-en.ogg';
import ronovaJp from '../assets/voice/ronova-jp.ogg';
import ronovaKr from '../assets/voice/ronova-kr.ogg';

/**
 * How the screens look, move and sound. Presentation only: nothing here changes the tournament
 * rules (those are in ruleset.ts), so it isn't saved with the match.
 */
export const PRESENTATION = {
  /** The title, credits and links on the main menu and in Settings. */
  app: {
    /** The main menu's title and the browser tab. */
    name: 'Spiral Abyss Draft',
    /** The gold line above the title. */
    kicker: 'Genshin Impact',
    repo: 'https://github.com/Epicwyvern/uoft-abyss-draft',
    author: { name: 'Epicwyvern', url: 'https://github.com/Epicwyvern' },
  },
  cutIn: {
    /** How long a pick cut-in stays on screen. */
    pickMs: 2900,
    /** Bans (normal, joker, extra). */
    banMs: 2500,
  },
  voice: {
    /** The voice line starts this long after the cut-in, as the name lands. */
    delayMs: 350,
    /** The loudness at 100 on the volume slider (0 to 1). */
    maxGain: 0.7,
    /** Voice-over languages Yatta hosts (folder names under assets/Audio/). */
    languages: [
      { code: 'EN', label: 'English' },
      { code: 'JP', label: '日本語' },
      { code: 'CHS', label: '中文' },
      { code: 'KR', label: '한국어' },
    ],
    /**
     * Settings' "Test a line" takes these in turn: a clip per language code (English when one is
     * missing) and the caption that shakes beside the button while it plays.
     */
    testLines: [
      { caption: 'RONOVA!!!!', clips: { EN: ronovaEn, JP: ronovaJp, CHS: ronovaChs, KR: ronovaKr } as Record<string, string> },
      { caption: 'AWAKEN!', clips: { EN: awakenEn, JP: awakenJp, CHS: awakenChs, KR: awakenKr } as Record<string, string> },
    ],
  },
  /**
   * Interface sounds (audio/sfx.ts): the game's own, one Ogg per event in src/assets/sfx, built by
   * scripts/build-sfx.py from a local install (which sound is which, and their levels, live there).
   */
  sfx: {
    /** `invalid` is the one "no": an unavailable choice, a file that won't open. */
    events: ['click', 'confirm', 'lock', 'invalid', 'open', 'toggle', 'clock'] as const,
    /** The loudness at 100 on the volume slider (0 to 1): the files are mastered hot. */
    maxGain: 0.5,
    /** The draft clock's warning plays when the running team's time bank drops to this. */
    clockWarnSeconds: 10,
  },
};
export type SfxEvent = (typeof PRESENTATION.sfx.events)[number];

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

/** Interface sounds, per device. */
export interface SfxPrefs {
  /** 0 to 1. */
  volume: number;
  muted: boolean;
}
const sfx = pref<SfxPrefs>(
  'abyss-draft.sfx',
  { volume: 0.6, muted: false },
  (v): v is SfxPrefs =>
    typeof v === 'object' &&
    v !== null &&
    typeof (v as SfxPrefs).volume === 'number' &&
    typeof (v as SfxPrefs).muted === 'boolean',
);
export const getSfxPrefs = sfx.get;
export const useSfxPrefs = sfx.use;
export const setSfxPrefs = (patch: Partial<SfxPrefs>) => sfx.set({ ...sfx.get(), ...patch });
