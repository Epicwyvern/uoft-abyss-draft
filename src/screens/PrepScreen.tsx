import { formatClock, useNow } from '../hooks/useNow';
import { prepRemaining, type Action, type Match } from '../engine/match';
import { isHost, useRoom } from '../net/RoomContext';
import { serverNow } from '../net/time';
import { teamLabel } from './SettingsScreen';

interface Props {
  match: Match;
  dispatch: (a: Action) => void;
}

export function PrepScreen({ match, dispatch }: Props) {
  const room = useRoom();
  const running = match.prep.since !== null;
  const now = useNow(running);
  const left = prepRemaining(match.prep, now);
  const sides = match.sides!;

  return (
    <div className="screen prep">
      <header className="screen-head">
        <h1>Prep Time</h1>
        <span className="muted">
          {teamLabel(match.settings, sides.T1)} vs {teamLabel(match.settings, sides.T2)}
        </span>
      </header>
      <div className={`big-clock ${left === 0 ? 'expired' : ''}`}>{formatClock(left)}</div>
      {isHost(room) ? (
        <>
          <div className="row center">
            <button className="primary big" onClick={() => dispatch({ type: 'prepToggle', now: serverNow() })}>
              {running ? 'Pause' : left === match.ruleset.timers.prepSeconds * 1000 ? 'Start prep' : 'Resume'}
            </button>
            <button onClick={() => dispatch({ type: 'prepReset' })}>Reset</button>
          </div>
          <button className="primary big" onClick={() => dispatch({ type: 'prepSkip', now: serverNow() })}>
            Start the draft →
          </button>
        </>
      ) : (
        <p className="muted center-text">The host starts the draft when prep is over.</p>
      )}
    </div>
  );
}
