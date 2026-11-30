import type { TeamKey } from '../engine/bonus';
import type { Match } from '../engine/match';
import { useRoom } from '../net/RoomContext';
import { teamLabel } from './SettingsScreen';

/** Teams and the broadcast before the match starts (docs/MULTIPLAYER.md §6.1). */
export function LobbyScreen({ match }: { match: Match }) {
  const room = useRoom();
  const { settings } = match;
  const me = room.team;

  return (
    <div className="screen lobby">
      <header className="screen-head">
        <h1>{settings.matchLabel || 'Spiral Abyss Draft'}</h1>
        <span className="muted">{me ? `You are ${teamLabel(settings, me)}` : 'Broadcast'}</span>
      </header>

      <div className="lobby-teams">
        {(['A', 'B'] as TeamKey[]).map((k) => (
          <section key={k} className={`card lobby-team ${me === k ? 'mine' : ''}`}>
            <h2>
              {teamLabel(settings, k)}
              {me === k && <span className="you-tag">you</span>}
            </h2>
            <ul>
              {settings.teams[k].players
                .filter((p) => p.trim())
                .map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
            </ul>
            <div className={`ready-pill ${room.ready[k] ? 'on' : ''}`}>
              <span className={`dot ${room.connected[k] ? 'on' : ''}`} />
              {!room.connected[k] ? 'Not connected' : room.ready[k] ? 'Ready' : 'Not ready'}
            </div>
          </section>
        ))}
      </div>

      {me ? (
        <div className="row center">
          <button className={room.ready[me] ? '' : 'primary big'} onClick={() => room.send({ type: 'ready', ready: !room.ready[me] })}>
            {room.ready[me] ? 'Not ready after all' : 'Ready'}
          </button>
        </div>
      ) : null}
      <p className="muted center-text">
        {me
          ? 'Press Ready when your team is set. The host starts with the coin flip; if your team wins it, you choose the side here.'
          : 'Waiting for the host to start the match.'}
      </p>
    </div>
  );
}
