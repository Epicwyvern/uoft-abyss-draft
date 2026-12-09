import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { playVoice } from '../audio/voice';
import { getVoicePrefs, PRESENTATION } from '../config/presentation';
import istaroth from '../assets/emotes/istaroth.webp';
import './prep-egg.css';

/**
 * Prep time's easter egg: now and then, Istaroth rises up beside the clock, chin on her hands, and
 * says "I had to find some way to pass the time, did I not?", then sinks away. Her halo bobs while
 * she's there. Settings are PRESENTATION.easterEggs.prep.
 */
const cfg = () => PRESENTATION.easterEggs.prep;

/**
 * The host's roll when the timer first starts: the time left when she shows, or null for none. In
 * development, `?egg` or `?egg=istaroth` in the address always has her, 3 s after the start.
 */
export function rollPrepEgg(totalMs: number, leftMs: number): number | null {
  if (import.meta.env.DEV) {
    const want = new URLSearchParams(location.search).get('egg');
    if (want === '' || want === 'istaroth') return Math.max(0, leftMs - 3000);
  }
  if (Math.random() >= cfg().chance) return null;
  const { from, to } = cfg();
  const at = totalMs * (1 - (from + Math.random() * (to - from)));
  // A timer started part-way (after a reset to a shorter time, say) still gets her while it runs.
  return Math.min(at, leftMs - 3000);
}

/** Shows her once `left` passes `eggAt` while the timer runs. Someone who arrives after she's gone doesn't see her. */
export function PrepEgg({ eggAt, left, running }: { eggAt: number | null | undefined; left: number; running: boolean }) {
  const [on, setOn] = useState(false);
  const [played, setPlayed] = useState<number | null>(null);
  const due = running && eggAt != null && eggAt > 0 && left <= eggAt && left > eggAt - cfg().showMs;

  // A reset clears the roll, so the next one can show her again (even at the same moment).
  useEffect(() => {
    if (eggAt === undefined) setPlayed(null);
  }, [eggAt]);

  // She comes due once per roll.
  useEffect(() => {
    if (!due || played === eggAt) return;
    setPlayed(eggAt!);
    setOn(true);
  }, [due, played, eggAt]);

  // While she's up: her line, and a timer to send her off. Leaving the screen or pausing ends her early.
  useEffect(() => {
    if (!on) return;
    const prefs = getVoicePrefs();
    const voice = !prefs.muted && prefs.volume > 0 ? playVoice(cfg().line, prefs.volume) : null;
    const off = window.setTimeout(() => setOn(false), cfg().showMs);
    return () => {
      clearTimeout(off);
      voice?.pause();
    };
  }, [on]);

  useEffect(() => {
    if (!running) setOn(false);
  }, [running]);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <div className="pe" aria-hidden="true">
      <AnimatePresence>
        {on && (
          <motion.div
            className="pe-rise"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: '55%' }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, y: '0%' }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: '55%' }}
            // She drifts up and settles, and sinks back the same way: slow, like the clock.
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          >
            <img className={`pe-img ${reduced ? '' : 'bob'}`} src={istaroth} alt="" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
