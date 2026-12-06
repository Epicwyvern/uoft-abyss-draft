import { teamLabel } from '../engine/match';
import { useEffect, useRef, useState } from 'react';
import type { TeamKey } from '../engine/bonus';
import type { HostRoom, HostSnapshot } from './host';
import { linkFor, type RoomInfo } from './protocol';
import { relayMode } from './createRelay';
import { GIcon } from '../components/GIcon';

interface Props {
  host: HostRoom;
  snap: HostSnapshot;
  onRoomChange: (room: RoomInfo) => void;
  onEnd: () => void;
}

type Panel = 'links' | 'log' | null;

/** The host's online controls, floating over every screen (docs/MULTIPLAYER.md §3, §6.4, §7). */
export function ConsoleBar({ host, snap, onRoomChange, onEnd }: Props) {
  // Closed at first: at Match Setup the links are on the Connection Check's cards.
  const [panel, setPanel] = useState<Panel>(null);
  const [ending, setEnding] = useState(false);
  const { state, connected, broadcastConnected } = snap;
  const settings = state.match.settings;
  const toggle = (p: Panel) => setPanel((cur) => (cur === p ? null : p));

  // Reserve exactly the bar's height under the page, so an open panel never covers a button.
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const set = () => document.body.style.setProperty('--console-bar-h', `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.body.style.removeProperty('--console-bar-h');
    };
  }, []);

  return (
    <div className="console-bar" ref={barRef}>
      {panel === 'links' && <LinksPanel host={host} names={(k) => teamLabel(settings, k)} onRoomChange={onRoomChange} />}
      {panel === 'log' && <LogPanel snap={snap} />}
      <div className="console-row">
        <span className="console-title" title={`Room ${host.room.id}`}>
          <GIcon name="sparkle" /> Online{relayMode === 'local' ? ' (test mode)' : ''}
        </span>
        {(['A', 'B'] as TeamKey[]).map((k) => (
          <span key={k} className="conn" title={connected[k] ? 'Connected' : 'Not connected'}>
            <span className={`dot ${connected[k] ? 'on' : ''}`} /> {teamLabel(settings, k)}
          </span>
        ))}
        <span className="conn" title={broadcastConnected ? 'Open' : 'Not open'}>
          <span className={`dot ${broadcastConnected ? 'on' : ''}`} /> Broadcast
        </span>
        <span className="sep" />
        {state.paused ? (
          <button className="primary" onClick={() => host.dispatch({ type: 'resume' })}>Resume</button>
        ) : (
          <button onClick={() => host.dispatch({ type: 'pause' })} title="Stops the clocks and team input"><GIcon name="pause" /> Pause</button>
        )}
        <button className={panel === 'links' ? 'active' : ''} onClick={() => toggle('links')}><GIcon name="link" /> Links</button>
        <button className={panel === 'log' ? 'active' : ''} onClick={() => toggle('log')}><GIcon name="log" /> Log</button>
        {ending ? (
          <>
            <span className="problem">End and delete the room?</span>
            <button className="danger" onClick={onEnd}>Yes</button>
            <button onClick={() => setEnding(false)}>No</button>
          </>
        ) : (
          <button onClick={() => setEnding(true)} title="Delete the room; the match stays in this browser"><GIcon name="power" /> End online</button>
        )}
      </div>
    </div>
  );
}

function LinksPanel({ host, names, onRoomChange }: { host: HostRoom; names: (k: TeamKey) => string; onRoomChange: (r: RoomInfo) => void }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [, bump] = useState(0);
  const rows: { viewer: 'A' | 'B' | 'broadcast'; label: string; hint: string }[] = [
    { viewer: 'A', label: names('A'), hint: "Post in Team A's own Discord text channel" },
    { viewer: 'B', label: names('B'), hint: "Post in Team B's own Discord text channel" },
    { viewer: 'broadcast', label: 'Broadcast', hint: 'Open on this machine and share it in the main call' },
  ];
  const copy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      // clipboard blocked: the field is selectable
    }
  };
  return (
    <div className="console-panel">
      {relayMode === 'local' && (
        <p className="problem small">
          Test mode: no Firebase project is configured, so these links only work in other tabs of this browser.
        </p>
      )}
      {rows.map((r) => {
        const url = linkFor(host.room, r.viewer);
        return (
          <div key={r.viewer} className="link-row">
            <div className="link-label">
              <b>{r.label}</b>
              <span className="muted small">{r.hint}</span>
            </div>
            <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
            <button onClick={() => copy(url, r.viewer)}>{copied === r.viewer ? <><GIcon name="check" /> Copied</> : 'Copy'}</button>
            {r.viewer === 'broadcast' ? (
              <button onClick={() => window.open(url, 'abyss-broadcast', 'popup,width=1600,height=900')}>Open</button>
            ) : (
              <button
                title="Make a new link; the old one stops working"
                onClick={() => {
                  onRoomChange(host.reissue(r.viewer));
                  bump((n) => n + 1);
                }}
              >
                New link
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function LogPanel({ snap }: { snap: HostSnapshot }) {
  const entries = [...snap.state.audit].reverse();
  const who = (by: string) => (by === 'console' ? 'Host' : by === 'server' ? 'Server' : `Team ${by}`);
  const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return (
    <div className="console-panel log">
      {entries.length === 0 ? (
        <p className="muted small">Nothing yet. Every accepted action is listed here with who did it and when.</p>
      ) : (
        <ol>
          {entries.map((e) => (
            <li key={e.seq}>
              <span className="muted">{time(e.at)}</span> · <b>{who(e.by)}</b> · {e.text}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** A message that shows for a few seconds whenever `id` changes. */
export function Toast({ notice, tone = 'warn' }: { notice: { id: number; text: string } | null | undefined; tone?: 'warn' | 'info' }) {
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (!notice) return;
    setShown(notice.id);
    const t = setTimeout(() => setShown(null), 4000);
    return () => clearTimeout(t);
  }, [notice?.id]);
  if (!notice || shown !== notice.id) return null;
  return <div className={`net-toast ${tone}`}>{notice.text}</div>;
}
