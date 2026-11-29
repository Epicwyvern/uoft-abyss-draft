import { useEffect, useRef, useState } from 'react';
import type { TeamKey } from '../engine/bonus';
import type { Action, Coin, Match } from '../engine/match';
import { teamLabel } from './SettingsScreen';

interface Props {
  match: Match;
  dispatch: (a: Action) => void;
}

const FLIP_MS = 1400;

export function CoinFlipScreen({ match, dispatch }: Props) {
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

  return (
    <div className="screen coinflip">
      <header className="screen-head">
        <h1>Coin Flip</h1>
        <span className="muted">{settings.matchLabel}</span>
      </header>

      <div className="calls">
        {(['A', 'B'] as TeamKey[]).map((k) => (
          <div className={`call ${winner === k ? 'won' : ''} ${winner && winner !== k ? 'lost' : ''}`} key={k}>
            <div className="call-team">{name(k)}</div>
            <div className="call-side">{flip.calls[k] === 'heads' ? 'Heads' : 'Tails'}</div>
          </div>
        ))}
      </div>

      <div className={`coin ${flipping ? 'flipping' : ''} ${flip.result ?? ''}`}>
        <div className="coin-face heads">H</div>
        <div className="coin-face tails">T</div>
      </div>

      {!flip.result && (
        <button className="primary big" disabled={flipping} onClick={doFlip}>
          {flipping ? 'Flipping…' : 'Flip coin'}
        </button>
      )}

      {flip.result && winner && !sides && (
        <div className="choose">
          <h2>
            {flip.result === 'heads' ? 'Heads' : 'Tails'}! {name(winner)} wins the flip and chooses a side:
          </h2>
          <div className="row center">
            <button className="primary big" onClick={() => dispatch({ type: 'chooseSide', winnerSide: 'T1' })}>
              Team 1 <small>(left · bans first)</small>
            </button>
            <button className="primary big" onClick={() => dispatch({ type: 'chooseSide', winnerSide: 'T2' })}>
              Team 2 <small>(right)</small>
            </button>
          </div>
        </div>
      )}

      {sides && (
        <div className="choose">
          <h2>
            Team 1: {name(sides.T1)} · Team 2: {name(sides.T2)}
          </h2>
          <button className="primary big" onClick={() => dispatch({ type: 'beginDraft', now: Date.now() })}>
            {match.ruleset.timers.prepEnabled ? 'Continue → Prep time' : 'Continue → Draft'}
          </button>
        </div>
      )}

      <footer className="row center secondary-actions">
        <button onClick={() => dispatch({ type: 'reflip', teamAHeads: Math.random() < 0.5 })} disabled={flipping}>
          Re-flip
        </button>
        <button onClick={() => setManual((m) => !m)}>Set sides manually</button>
        <button onClick={() => dispatch({ type: 'backToSettings' })}>← Back to setup</button>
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
    </div>
  );
}
