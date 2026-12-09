import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { playSfx } from '../audio/sfx';
import ornamentUrl from '../assets/clock/ornament.webp';
import { Glyph } from '../components/Glyph';
import { PaimonClock, type ClockMark } from '../components/PaimonClock';
import type { SfxEvent } from '../config/presentation';
import { PrepEgg, rollPrepEgg } from '../components/PrepEgg';
import { Waiting } from '../components/Waiting';
import { formatClock } from '../hooks/useNow';
import { teamLabel, prepRemaining, type Action, type Match } from '../engine/match';
import { isHost, useRoom } from '../net/RoomContext';
import { serverNow } from '../net/time';
import './prep.css';

interface Props {
  match: Match;
  dispatch: (a: Action) => void;
}

/** Server time on every animation frame while `active`, held where the host dropped out (useNow, per frame). */
function useFrameNow(active: boolean): number {
  const { frozenAt } = useRoom();
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    if (!active) return;
    let id = 0;
    const tick = () => {
      setNow(serverNow());
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(id);
  }, [active]);
  const t = active ? now : serverNow();
  return frozenAt !== null ? Math.min(t, frozenAt) : t;
}

/** The hand reaching each mark plays the game's Confirm for that time of day; the sun, at time's up, the day one. */
const MARK_SFX: Record<ClockMark, SfxEvent> = { dusk: 'clockDusk', night: 'clockNight', morning: 'clockMorning', noon: 'clockConfirm' };

/** m:ss with the colon spaced out, as the game's clock panel sets its times. */
function Clock({ ms }: { ms: number }) {
  const [m, sec] = formatClock(ms).split(':');
  return (
    <>
      {m}
      <span className="colon">:</span>
      {sec}
    </>
  );
}

/**
 * Prep time: the game's clock (Paimon Menu → Time) as a countdown, with its time panel beside it.
 * The clock opens and closes with the game's sounds, starting or resuming plays its Confirm, and the
 * hand reaching each time-of-day mark plays that time's, on every screen that shows it.
 */
export function PrepScreen({ match, dispatch }: Props) {
  const room = useRoom();
  const host = isHost(room);
  const since = match.prep.since;
  const running = since !== null;
  // Frames stop once the time is up (the timer stays "running" at 0:00 until the host acts).
  const now = useFrameNow(running && prepRemaining(match.prep, serverNow()) > 0);
  const total = match.ruleset.timers.prepSeconds * 1000;
  const left = prepRemaining(match.prep, now);
  const started = running || left < total;
  const sides = match.sides!;

  // The clock opens with its sound, and closes with one when the screen goes. (Timed, so React's
  // development double-mount doesn't play them twice.)
  useEffect(() => {
    const opened = setTimeout(() => playSfx('clock'), 0);
    const at = Date.now();
    return () => {
      clearTimeout(opened);
      if (Date.now() - at > 100) playSfx('clockClose');
    };
  }, []);

  // Starting or resuming is the game's Confirm.
  const wasRunning = useRef(running);
  useEffect(() => {
    if (running && !wasRunning.current) playSfx('clockConfirm');
    wasRunning.current = running;
  }, [running]);

  // The ornament sprite as a mask, so it's drawn in the app's gold.
  const orn = { '--orn': `url("${ornamentUrl}")` } as CSSProperties;
  // Starting rolls the easter egg (kept from the first start until a reset).
  const toggle = () => dispatch({ type: 'prepToggle', now: serverNow(), egg: running ? undefined : rollPrepEgg(total, left) });

  return (
    <div className="pt">
      <header className="screen-head">
        <span className="kicker">
          <span className="T1" style={{ color: 'var(--team)' }}>{teamLabel(match.settings, sides.T1)}</span>
          {'  vs  '}
          <span className="T2" style={{ color: 'var(--team)' }}>{teamLabel(match.settings, sides.T2)}</span>
        </span>
        <h1>Prep Time</h1>
        <div className="g-rule" />
      </header>

      <div className="pt-stage">
        <div className="pt-panel">
          <i className="pt-orn top" style={orn} aria-hidden />
          <span className="pt-label r1">Prep Time</span>
          <b className="pt-time r2"><Clock ms={total} /></b>
          <span className="pt-label r4">Time Left</span>
          <b className={`pt-time r6 ${left === 0 ? 'out' : ''}`}><Clock ms={left} /></b>
          <i className="pt-orn bottom" style={orn} aria-hidden />
        </div>
        <PaimonClock className="pt-clock" left={total > 0 ? left / total : 0} onMark={(m) => playSfx(MARK_SFX[m])} />
      </div>
      <PrepEgg eggAt={match.prep.eggAt} left={left} running={running} />

      {host ? (
        <footer className="pt-ft">
          <div className="ft-l">
            <button className="action big" onClick={() => dispatch({ type: 'backToCoinFlip' })}>
              <Glyph name="back" tone="cancel" />
              Back to coin flip
            </button>
          </div>
          <div className="ft-r">
            <button className="action big" disabled={!started} onClick={() => dispatch({ type: 'prepReset' })}>
              <Glyph name="refresh" />
              Reset
            </button>
            {!started ? (
              <>
                <button className="action big" onClick={() => dispatch({ type: 'prepSkip', now: serverNow() })} data-sfx="none">
                  <Glyph name="spark" tone="forward" />
                  Skip to the draft
                </button>
                <button className="primary big" onClick={toggle} data-sfx="none">
                  Start prep time
                </button>
              </>
            ) : (
              <>
                {left === 0 ? null : running ? (
                  <button className="action big" onClick={toggle}>
                    <Glyph name="pause" />
                    Pause
                  </button>
                ) : (
                  <button className="action big" onClick={toggle} data-sfx="none">
                    <Glyph name="hourglass" tone="forward" />
                    Resume
                  </button>
                )}
                <button className="primary big" onClick={() => dispatch({ type: 'prepSkip', now: serverNow() })} data-sfx="none">
                  Start the draft
                </button>
              </>
            )}
          </div>
        </footer>
      ) : (
        room.mode === 'team' && left === 0 && <p className="pt-wait"><Waiting>Waiting for the host to start the draft</Waiting></p>
      )}
    </div>
  );
}
