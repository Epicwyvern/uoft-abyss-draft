import { useEffect, useRef, useState } from 'react';
import { Waiting } from '../components/Waiting';
import type { Side } from '../config/ruleset';
import type { TeamKey } from '../engine/bonus';
import type { Action, Coin, Match } from '../engine/match';
import { isHost, useRoom } from '../net/RoomContext';
import { serverNow } from '../net/time';
import { teamLabel } from './SettingsScreen';

interface Props {
  match: Match;
  dispatch: (a: Action) => void;
}

const FLIP_MS = 1400;

export function CoinFlipScreen({ match, dispatch }: Props) {
  const room = useRoom();
  const host = isHost(room);
  const flip = match.coinFlip;
  const { settings } = match;
  const [flipping, setFlipping] = useState(false);
  const [manual, setManual] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  if (!flip) return null;
  const name = (k: TeamKey) => teamLabel(settings, k);
  const winner: TeamKey | null = flip.result ? (flip.calls.A === flip.result ? 'A' : 'B') : null;

  const doFlip = () => {
    setFlipping(true);
    const result: Coin = Math.random() < 0.5 ? 'heads' : 'tails';
    timer.current = setTimeout(() => {
      dispatch({ type: 'flipCoin', result });
      setFlipping(false);
    }, FLIP_MS);
  };

  const sides = match.sides;
  // Online, the winning team chooses on its own client; the console can still choose as an override.
  const canChoose = host || (room.mode === 'team' && room.team === winner);
  const choose = (winnerSide: Side) =>
    host ? dispatch({ type: 'chooseSide', winnerSide }) : room.send({ type: 'chooseSide', winnerSide });

  return (
    <div className="screen coinflip">
      <header className="screen-head">
        {settings.matchLabel && <span className="kicker">{settings.matchLabel}</span>}
        <h1>Coin Flip</h1>
        <div className="g-rule" />
      </header>

      <div className="calls">
        {(['A', 'B'] as TeamKey[]).flatMap((k, i) => [
          ...(i === 1 ? [<span key="vs" className="vs">VS</span>] : []),
          <div className={`call ${winner === k ? 'won' : ''} ${winner && winner !== k ? 'lost' : ''}`} key={k}>
            <div className="call-team">
              {name(k)}
              {room.team === k && <span className="you-tag">you</span>}
            </div>
            <div className="call-side">calls {flip.calls[k] === 'heads' ? 'Heads' : 'Tails'}</div>
          </div>,
        ])}
      </div>

      <div className={`coin ${flipping ? 'flipping' : ''} ${flip.result ?? ''}`}>
        <div className="coin-face heads"><span>Heads</span></div>
        <div className="coin-face tails"><span>Tails</span></div>
      </div>

      {!flip.result &&
        (host ? (
          <button className="primary big" disabled={flipping} onClick={doFlip}>
            {flipping ? <Waiting>Flipping</Waiting> : 'Flip coin'}
          </button>
        ) : (
          <p className="muted"><Waiting>Waiting for the host to flip</Waiting></p>
        ))}

      {flip.result && winner && !sides && (
        <div className="choose">
          <h2>
            {flip.result === 'heads' ? 'Heads' : 'Tails'}! <b>{name(winner)}</b> wins the flip
            {canChoose ? ' and chooses a side' : ''}
          </h2>
          {canChoose ? (
            <div className="row center">
              <button className="primary big" onClick={() => choose('T1')}>
                <span>
                  Team 1<small>Left side · bans first</small>
                </span>
              </button>
              <button className="primary big" onClick={() => choose('T2')}>
                <span>
                  Team 2<small>Right side</small>
                </span>
              </button>
            </div>
          ) : (
            <p className="muted"><Waiting>Waiting for {name(winner)} to choose a side</Waiting></p>
          )}
          {room.mode === 'console' && <p className="muted small">The winning team chooses on its own link. Choosing here overrides it.</p>}
        </div>
      )}

      {sides && (
        <div className="choose">
          <h2 className="sides-chosen">
            <span className="T1">Team 1 · {name(sides.T1)}</span>
            <span className="T2">Team 2 · {name(sides.T2)}</span>
          </h2>
          {host ? (
            <button className="primary big" onClick={() => dispatch({ type: 'beginDraft', now: serverNow() })}>
              {match.ruleset.timers.prepEnabled ? 'Continue to prep time' : 'Continue to the draft'}
            </button>
          ) : (
            <p className="muted"><Waiting>Waiting for the host to start</Waiting></p>
          )}
        </div>
      )}

      {host && (
        <>
          <footer className="row center secondary-actions">
            <button onClick={() => dispatch({ type: 'reflip', teamAHeads: Math.random() < 0.5 })} disabled={flipping}>
              Re-flip
            </button>
            <button onClick={() => setManual((m) => !m)}>Set sides manually</button>
            <button onClick={() => dispatch({ type: 'backToSettings' })}>Back to setup</button>
          </footer>
          {manual && (
            <div className="row center">
              {(['A', 'B'] as TeamKey[]).map((k) => (
                <button key={k} onClick={() => { dispatch({ type: 'setSides', t1: k }); setManual(false); }}>
                  {name(k)} is Team 1
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
