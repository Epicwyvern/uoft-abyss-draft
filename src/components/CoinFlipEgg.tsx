import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { fetchUnreferred, playVoice } from '../audio/voice';
import { getVoicePrefs, PRESENTATION } from '../config/presentation';
import childe from '../assets/emotes/childe.webp';
import dori from '../assets/emotes/dori.webp';
import kaveh from '../assets/emotes/kaveh-shocked.webp';
import mona from '../assets/emotes/mona.webp';
import zhongliTab from '../assets/emotes/zhongli-tab.webp';
import zhongli from '../assets/emotes/zhongli.webp';
import './coinflip-egg.css';

/**
 * The coin flip's easter egg, played while the coin spins: a character's emote pops up at one of a
 * few spots round the coin while they say a line about Mora. Zhongli: "Do you have any Mora on
 * you?" (his "It's a shame that I forgot..." sticker), or "Just put it on Wangsheng Funeral Parlor's tab."; Mona: "R—Rent?
 * ...I... I mean..." (fumbling for Mora); Kaveh: "One Mora"; Dori: "Help! I'm being robbed!";
 * Childe: "Oh, by the way, take this money."
 */

const cfg = () => PRESENTATION.easterEggs.coinFlip;
export type CoinFlipEggId = keyof typeof PRESENTATION.easterEggs.coinFlip.eggs;
export const EGG_IDS = Object.keys(PRESENTATION.easterEggs.coinFlip.eggs) as CoinFlipEggId[];
const isEgg = (id: string): id is CoinFlipEggId => (EGG_IDS as string[]).includes(id);

const EMOTES: Record<CoinFlipEggId, { src: string; width: string }> = {
  zhongli: { src: zhongli, width: '15rem' },
  zhongliTab: { src: zhongliTab, width: '18rem' },
  mona: { src: mona, width: '20rem' },
  kaveh: { src: kaveh, width: '18rem' },
  dori: { src: dori, width: '18rem' },
  childe: { src: childe, width: '16rem' },
};

/** Where the emote can appear: its centre, as a share of the screen. One is picked each time. */
const SPOTS = [
  { x: '22%', y: '50%' },
  { x: '78%', y: '50%' },
  { x: '20%', y: '26%' },
  { x: '80%', y: '26%' },
  { x: '24%', y: '72%' },
  { x: '76%', y: '72%' },
];

/**
 * The host's roll for a flip: an egg, or none. In development, `?egg` in the address always shows
 * one and `?egg=mona` that one.
 */
export function rollEgg(): CoinFlipEggId | undefined {
  const pick = () => EGG_IDS[Math.floor(Math.random() * EGG_IDS.length)];
  if (import.meta.env.DEV) {
    const want = new URLSearchParams(location.search).get('egg');
    if (want !== null && want !== 'istaroth') return isEgg(want) ? want : pick();
  }
  return Math.random() < cfg().chance ? pick() : undefined;
}

/** When the coin should land on a flip with this egg (from the start of the spin). */
export const eggLandMs = (id: string | undefined) =>
  id && isEgg(id) ? cfg().delayMs + cfg().eggs[id].showMs + cfg().landAfterMs : undefined;

/** Warm every line before a flip. */
export const prefetchEggs = () => {
  for (const id of EGG_IDS) for (const l of cfg().eggs[id].lines) void fetchUnreferred(l.url);
};

export function CoinFlipEgg({ id }: { id: string }) {
  const [on, setOn] = useState(false);
  const [spot] = useState(() => SPOTS[Math.floor(Math.random() * SPOTS.length)]!);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const egg = isEgg(id) ? cfg().eggs[id] : null;

  useEffect(() => {
    if (!egg) return;
    const { delayMs } = cfg();
    const prefs = getVoicePrefs();
    let voice: HTMLAudioElement | null = null;
    let live = true;
    const timers: number[] = [];
    /** Plays the lines one after another, each after its gap. */
    const say = (i: number) => {
      const line = egg.lines[i];
      if (!line || !live) return;
      void fetchUnreferred(line.url).then((url) => {
        if (!url || !live) return;
        const a = playVoice(url, prefs.volume, line.startS);
        voice = a;
        let done = false;
        const next = () => {
          if (done) return;
          done = true;
          timers.push(window.setTimeout(() => say(i + 1), egg.lines[i + 1]?.gapMs ?? 0));
        };
        a.addEventListener('ended', next, { once: true });
        // A line that stops short of the clip's end. `timeupdate` comes only every quarter second or
        // so, too late to cut between words, so a timer stops it: it waits out what's left and checks
        // again, since the audio can start a moment after it says it is playing.
        if (line.endS) {
          const stop = () => {
            if (done) return;
            const left = line.endS - a.currentTime;
            if (left > 0.01) {
              timers.push(window.setTimeout(stop, left * 1000));
              return;
            }
            a.pause();
            next();
          };
          a.addEventListener('playing', stop, { once: true });
        }
      });
    };
    timers.push(
      window.setTimeout(() => {
        setOn(true);
        if (!prefs.muted && prefs.volume > 0) say(0);
      }, delayMs),
      window.setTimeout(() => setOn(false), delayMs + egg.showMs),
    );
    return () => {
      live = false;
      timers.forEach(clearTimeout);
      (voice as HTMLAudioElement | null)?.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isEgg(id)) return null;
  const emote = EMOTES[id];
  const hidden = reduced ? { opacity: 0 } : { opacity: 0, scale: 0.3, rotate: -14 };
  return (
    <div className="cf-egg" aria-hidden="true">
      <motion.img
        className="cf-emote"
        src={emote.src}
        alt=""
        style={{ left: spot.x, top: spot.y, x: '-50%', y: '-50%', width: emote.width }}
        initial={hidden}
        animate={on ? { opacity: 1, scale: 1, rotate: reduced ? 0 : -4 } : hidden}
        // It pops in with a bounce, like a sticker landing, and shrinks away.
        transition={on && !reduced ? { type: 'spring', stiffness: 420, damping: 14 } : { duration: 0.22, ease: 'easeIn' }}
      />
    </div>
  );
}
