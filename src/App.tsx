import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { Action, Match } from './engine/match';
import { RoomClient, type ClientSnapshot } from './net/client';
import { ConsoleBar, Toast } from './net/ConsoleBar';
import { getRelay } from './net/createRelay';
import { HostRoom, sweepOldRooms } from './net/host';
import { newRoomInfo, parseRoute, routeHash, type Route } from './net/protocol';
import { LOCAL_ROOM, RoomContext, useRoom, type RoomCtx } from './net/RoomContext';
import { appDeps, forgetRoom, loadRoom, loadSavedMatch, saveMatch, saveRoom, useMatch } from './state/useMatch';
import { CoinFlipScreen } from './screens/CoinFlipScreen';
import { DraftScreen } from './screens/DraftScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { PrepScreen } from './screens/PrepScreen';
import { SettingsScreen, teamLabel } from './screens/SettingsScreen';
import { VerificationScreen } from './screens/VerificationScreen';
import { ClearTimesScreen } from './screens/ClearTimesScreen';
import { WinnerScreen } from './screens/WinnerScreen';

/**
 * The link decides the role (docs/MULTIPLAYER.md §3):
 *   no link        → the offline app, exactly as before
 *   role=console   → the host's console for an online room
 *   team=A / B     → that team's client
 *   role=broadcast → the read-only board the host streams
 */
export default function App() {
  const [route, setRoute] = useState<Route | null>(() => parseRoute(location.hash));
  useEffect(() => {
    const onHash = () => setRoute(parseRoute(location.hash));
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  if (!route) return <LocalApp />;
  if (route.viewer === 'console') return <ConsoleApp key={route.room} route={route} />;
  return <ClientApp key={`${route.room}/${route.viewer}/${route.key}`} route={route} />;
}

function MatchScreens({ match, dispatch, onGoOnline }: { match: Match; dispatch: (a: Action) => void; onGoOnline?: () => void }) {
  const room = useRoom().mode;
  switch (match.stage) {
    case 'settings':
      return room === 'team' || room === 'broadcast' ? (
        <LobbyScreen match={match} />
      ) : (
        <SettingsScreen match={match} dispatch={dispatch} onGoOnline={onGoOnline} />
      );
    case 'coinflip':
      return <CoinFlipScreen match={match} dispatch={dispatch} />;
    case 'prep':
      return <PrepScreen match={match} dispatch={dispatch} />;
    case 'draft':
      return <DraftScreen match={match} dispatch={dispatch} />;
    case 'verification':
      // A saved match from before the lineups existed falls back to the draft screen.
      return match.verification ? (
        <VerificationScreen match={match} dispatch={dispatch} />
      ) : (
        <DraftScreen match={match} dispatch={dispatch} />
      );
    case 'clearTimes':
      return match.clearTimes && match.verification ? (
        <ClearTimesScreen match={match} dispatch={dispatch} />
      ) : (
        <DraftScreen match={match} dispatch={dispatch} />
      );
    case 'result':
      return match.clearTimes && match.verification ? (
        <WinnerScreen match={match} dispatch={dispatch} />
      ) : (
        <DraftScreen match={match} dispatch={dispatch} />
      );
  }
}


// ---------- offline ----------

function LocalApp() {
  const [match, dispatch] = useMatch();
  const goOnline = () => {
    const room = newRoomInfo();
    saveRoom(room);
    saveMatch(match);
    location.hash = routeHash(room, 'console');
  };
  return (
    <RoomContext.Provider value={LOCAL_ROOM}>
      <MatchScreens match={match} dispatch={dispatch} onGoOnline={goOnline} />
    </RoomContext.Provider>
  );
}

// ---------- host console ----------

function ConsoleApp({ route }: { route: Route }) {
  const [host, setHost] = useState<HostRoom | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let opened: HostRoom | null = null;
    (async () => {
      const room = loadRoom(route.room);
      if (!room || room.keys.console !== route.key) {
        throw new Error('This console link only works in the browser that started the room.');
      }
      const relay = await getRelay();
      opened = await HostRoom.open(relay, room, loadSavedMatch(), appDeps);
      if (cancelled) return opened.close();
      setHost(opened);
      void sweepOldRooms(relay).catch(() => {});
    })().catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      cancelled = true;
      opened?.close();
    };
  }, [route.room, route.key]);

  if (error) return <Notice title="Can't open the console" text={error} leave="Back to the offline app" />;
  if (!host) return <Notice title="Connecting…" text="Opening the online room." />;
  return <ConsoleView host={host} />;
}

function ConsoleView({ host }: { host: HostRoom }) {
  const snap = useSyncExternalStore(host.subscribe, host.getSnapshot);
  const { view, state, connected } = snap;

  // Keep a copy in this browser, so "End online" (or an outage) never loses the match.
  useEffect(() => saveMatch(state.match), [state.match]);

  const ctx: RoomCtx = useMemo(
    () => ({
      mode: 'console',
      team: null,
      hover: view.hover,
      ready: state.ready,
      connected,
      paused: state.paused,
      hiddenLineups: view.hiddenLineups,
      frozenAt: null,
      send: () => {},
    }),
    [view, state.ready, state.paused, connected],
  );

  // Room at the bottom of every screen for the console bar.
  useEffect(() => {
    document.body.classList.add('has-console-bar');
    return () => document.body.classList.remove('has-console-bar');
  }, []);

  const end = async () => {
    const match = await host.end();
    saveMatch(match);
    forgetRoom(host.room.id);
    location.hash = '';
  };

  return (
    <RoomContext.Provider value={ctx}>
      {state.paused && <div className="net-banner">⏸ Paused: clocks and team input are stopped</div>}
      <MatchScreens match={view.match} dispatch={(a) => host.dispatch(a)} />
      <Toast notice={snap.refusal} />
      <ConsoleBar host={host} snap={snap} onRoomChange={saveRoom} onEnd={end} />
    </RoomContext.Provider>
  );
}

// ---------- team / broadcast ----------

function ClientApp({ route }: { route: Route }) {
  const [client, setClient] = useState<RoomClient | null>(null);
  useEffect(() => {
    let cancelled = false;
    let c: RoomClient | null = null;
    void getRelay().then((relay) => {
      if (cancelled) return;
      c = new RoomClient(relay, route);
      setClient(c);
      void c.start();
    });
    return () => {
      cancelled = true;
      c?.close();
    };
  }, [route]);
  if (!client) return <Notice title="Connecting…" text="Joining the match." />;
  return <ClientView client={client} />;
}

function ClientView({ client }: { client: RoomClient }) {
  const snap: ClientSnapshot = useSyncExternalStore(client.subscribe, client.getSnapshot);
  const { view, host } = snap;
  const viewer = client.route.viewer;
  const team = viewer === 'A' || viewer === 'B' ? viewer : null;
  const hostDown = !!host && !host.online;

  const ctx: RoomCtx | null = useMemo(
    () =>
      view
        ? {
            mode: team ? 'team' : 'broadcast',
            team,
            hover: view.hover,
            ready: view.ready,
            connected: view.connected,
            paused: view.paused || hostDown,
            hiddenLineups: view.hiddenLineups,
            frozenAt: hostDown ? host!.at : null,
            send: (req) => client.send(req),
          }
        : null,
    [view, team, hostDown, host, client],
  );

  useEffect(() => {
    if (view) document.title = `${team ? teamLabel(view.match.settings, team) : 'Broadcast'} · Abyss Draft`;
  }, [view, team]);

  if (snap.status === 'error') return <Notice title="Can't connect" text={snap.error ?? 'Unknown error'} />;
  if (snap.status === 'missing')
    return (
      <Notice
        title="This link isn't active"
        text="The match may have ended, or the host replaced this link. Ask the host for the current one."
      />
    );
  if (!view || !ctx) return <Notice title="Connecting…" text="Joining the match." />;

  return (
    <RoomContext.Provider value={ctx}>
      {hostDown ? (
        <div className="net-banner warn">The host disconnected. Clocks are stopped until they're back.</div>
      ) : (
        view.paused && <div className="net-banner">⏸ Paused by the host</div>
      )}
      <MatchScreens match={view.match} dispatch={() => {}} />
      {team && <Toast notice={view.notice} />}
    </RoomContext.Provider>
  );
}

function Notice({ title, text, leave }: { title: string; text: string; leave?: string }) {
  return (
    <div className="screen notice">
      <h1>{title}</h1>
      <p>{text}</p>
      {leave && (
        <button onClick={() => (location.hash = '')} className="primary">
          {leave}
        </button>
      )}
    </div>
  );
}
