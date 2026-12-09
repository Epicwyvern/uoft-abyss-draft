import { useSyncExternalStore } from 'react';
// Pierro's two lines from the Archon Quest "Black Feathers Scattered at Parting", for Settings'
// "Test a line". Bundled: the wiki refuses hotlinks from other sites. Sources in docs/ASSET_SOURCES.md.
import awakenChs from '../assets/voice/awaken-chs.ogg';
import awakenEn from '../assets/voice/awaken-en.ogg';
import awakenJp from '../assets/voice/awaken-jp.ogg';
import awakenKr from '../assets/voice/awaken-kr.ogg';
// Two coin flip easter egg lines edited from the wiki's clips, so bundled, not streamed: Childe's
// "Oh, by the way, take this money." and Kaveh's "One Mora". How they were cut is in
// docs/ASSET_SOURCES.md.
import childeTakeThisMoney from '../assets/voice/childe-take-this-money.ogg';
import istarothPassTheTime from '../assets/voice/istaroth-pass-the-time.ogg';
import kavehOneMora from '../assets/voice/kaveh-one-mora.ogg';
import ronovaChs from '../assets/voice/ronova-chs.ogg';
import ronovaEn from '../assets/voice/ronova-en.ogg';
import ronovaJp from '../assets/voice/ronova-jp.ogg';
import ronovaKr from '../assets/voice/ronova-kr.ogg';

/** A group in Settings' "Credits and thanks" dialog (PRESENTATION.app.credits). */
export interface CreditGroup {
  group: string;
  items: { what: string; by: string; url?: string; note?: string }[];
}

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
    /**
     * Settings' "Credits and thanks" dialog, beyond the About card's one-line sources. A group
     * with no entries isn't shown. `url` links the name of who made it.
     */
    credits: [
      { group: 'Fan art', items: [{ what: 'Istaroth sticker (prep time easter egg)', by: 'magentadayo' }] },
      { group: 'Special thanks', items: [{ what: 'UofT Gacha Game Club', by: '' }] },
    ] as CreditGroup[],
  },
  /** The coin flip's spin (components/MoraCoin.tsx): it spins on its edge, slows, and drops flat. */
  coinFlip: {
    /** The whole spin, wobble included. */
    spinMs: 2600,
    /** Full turns before it lands (more, at the same speed, when the spin is longer). */
    turns: 9,
    /** When it lands flat, as a fraction of spinMs; the result shows from here. */
    landAt: 0.8,
    /** How far it leans back while spinning, in degrees, so the edge shows. */
    tiltDeg: 18,
  },
  /** Easter eggs (docs/EASTER_EGGS.md). */
  easterEggs: {
    /**
     * The coin flip's (components/CoinFlipEgg.tsx): while the coin spins, a character's emote pops up
     * beside it and they say a line about Mora. The coin spins longer on that flip and lands after
     * the emote goes. The host rolls it, and which character. Lines are English only for now,
     * streamed from the Genshin wiki, which serves them only to requests without a Referer. Each
     * line plays from `startS` to `endS` (0: to its end), then waits `gapMs` before the next.
     */
    coinFlip: {
      /** The chance a flip shows one, 0 to 1; each egg is as likely as the others. */
      chance: 0.4,
      /** After the coin starts spinning. Each egg's `showMs` is its line plus about 0.3 s. */
      delayMs: 300,
      /** The coin lands this long after the emote goes. */
      landAfterMs: 200,
      eggs: {
        zhongli: {
          /** "Do you have any Mora on you?", from the Archon Quest "Three Poignant Perfumes". The clip opens with "Now that's settled, a question... Ahem.", so it starts at 5.6 s. */
          lines: [{ url: 'https://static.wikia.nocookie.net/gensin-impact/images/1/1e/Vo_lyaq103_1_zhongli_14.ogg/revision/latest?cb=20260116180311', startS: 5.6, endS: 0, gapMs: 0 }],
          /** How long the emote stays: the line is 3 s. */
          showMs: 3400,
        },
        zhongliTab: {
          /** "Just put it on Wangsheng Funeral Parlor's tab.", from the event quest "Surrounded by the Aroma of Tea". The clip is "Ah yes, the bill... Just put it on Wangsheng Funeral Parlor's tab, as usual.", so it plays from 3.45 s to 7.15 s. */
          lines: [{ url: 'https://static.wikia.nocookie.net/gensin-impact/images/6/6f/Vo_eqtj005_2_zhongli_18.ogg/revision/latest?cb=20220310212807', startS: 3.45, endS: 7.15, gapMs: 0 }],
          /** How long the emote stays: the line is 3.7 s. */
          showMs: 4000,
        },
        mona: {
          /** "R—Rent?" then "I... I mean...", from her Story Quest "A Bewildering Fate" (Goth asks for rent). */
          lines: [
            { url: 'https://static.wikia.nocookie.net/gensin-impact/images/1/10/Vo_mnlq003_10_mona_07.ogg/revision/latest?cb=20260114032951', startS: 0, endS: 0, gapMs: 0 },
            { url: 'https://static.wikia.nocookie.net/gensin-impact/images/b/bb/Vo_mnlq003_10_mona_09.ogg/revision/latest?cb=20260114032955', startS: 0, endS: 0, gapMs: 250 },
          ],
          /** The two lines are 0.8 s and 3 s. */
          showMs: 4300,
        },
        kaveh: {
          /** "One Mora", cut from his "1 million Mora for a card!?" in the event quest "The Arc of Intellect". */
          lines: [{ url: kavehOneMora, startS: 0, endS: 0, gapMs: 0 }],
          /** The line is 1.1 s. The flip is no longer than one without an egg. */
          showMs: 1450,
        },
        dori: {
          /** "Help! I'm being robbed!", one of her low HP lines in combat. */
          lines: [{ url: 'https://static.wikia.nocookie.net/gensin-impact/images/f/f8/VO_Dori_Low_HP_02.ogg/revision/latest?cb=20221112200541', startS: 0, endS: 0, gapMs: 0 }],
          /** The line is 2.7 s. */
          showMs: 3000,
        },
        childe: {
          /** "Oh, by the way, take this money.", cut from his "Oh, by the way, take this bag of money." in the Archon Quest "Downtown", where he funds the shopping for Zhongli. */
          lines: [{ url: childeTakeThisMoney, startS: 0, endS: 0, gapMs: 0 }],
          /** The line is 2 s. */
          showMs: 2300,
        },
      },
    },
    /**
     * Prep time's (components/PrepEgg.tsx): once in a while, Istaroth rises beside the clock while it
     * runs and says "I had to find some way to pass the time, did I not?". The host rolls it when the
     * timer first starts, and when in the countdown she shows.
     */
    prep: {
      /** The chance a prep timer has her, 0 to 1. */
      chance: 0.4,
      /** She shows somewhere in this stretch of the countdown, as fractions of the whole (0 is the start). */
      from: 0.15,
      to: 0.85,
      /** From the Archon Quest, her answer to "Why did you bestow history upon them?". Bundled: cut from a video of the scene. */
      line: istarothPassTheTime,
      /** How long she stays: the line is 3.5 s, plus her rise and the moment after. */
      showMs: 5200,
    },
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
    events: ['click', 'confirm', 'lock', 'invalid', 'open', 'toggle', 'clock', 'clockConfirm', 'clockClose', 'clockDusk', 'clockNight', 'clockMorning'] as const,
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
