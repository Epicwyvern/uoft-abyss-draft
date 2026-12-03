import { formatClock, useNow } from '../hooks/useNow';
import { prepRemaining, type Action, type Match } from '../engine/match';
import { isHost, useRoom } from '../net/RoomContext';
import { serverNow } from '../net/time';
import { teamLabel } from './SettingsScreen';

interface Props {
  match: Match;
  dispatch: (a: Action) => void;
}

const R = 46;
const C = 2 * Math.PI * R;

export function PrepScreen({ match, dispatch }: Props) {
  const room = useRoom();
  const running = match.prep.since !== null;
  const now = useNow(running);
  const left = prepRemaining(match.prep, now);
  const total = match.ruleset.timers.prepSeconds * 1000;
  const sides = match.sides!;
  const fraction = total > 0 ? Math.min(1, left / total) : 0;

  return (
    <div className="screen prep">
      <header className="screen-head">
        <span className="kicker">
          <span className="T1" style={{ color: 'var(--team)' }}>{teamLabel(match.settings, sides.T1)}</span>
          {'  vs  '}
          <span className="T2" style={{ color: 'var(--team)' }}>{teamLabel(match.settings, sides.T2)}</span>
        </span>
        <h1>Prep Time</h1>
        <div className="g-rule" />
      </header>
      <div className="prep-ring">
        <svg viewBox="0 0 100 100" aria-hidden>
          <circle className="track" cx="50" cy="50" r={R} fill="none" strokeWidth="1.2" />
          <circle
            className="fill"
            cx="50"
            cy="50"
            r={R}
            fill="none"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - fraction)}
          />
        </svg>
        <div className={`big-clock ${left === 0 ? 'expired' : ''}`}>{formatClock(left)}</div>
        <span className="prep-sub">{running ? 'Preparing' : left === 0 ? 'Time' : 'Ready'}</span>
      </div>
      {isHost(room) ? (
        <>
          <div className="row center">
            <button className="primary big" onClick={() => dispatch({ type: 'prepToggle', now: serverNow() })}>
              {running ? 'Pause' : left === total ? 'Start prep' : 'Resume'}
            </button>
            <button onClick={() => dispatch({ type: 'prepReset' })}>Reset</button>
          </div>
          <button onClick={() => dispatch({ type: 'prepSkip', now: serverNow() })}>Start the draft now</button>
        </>
      ) : (
        <p className="muted center-text">The host starts the draft when prep is over.</p>
      )}
    </div>
  );
}
