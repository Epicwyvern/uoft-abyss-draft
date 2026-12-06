import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Waiting } from './components/Waiting';
import { teamLabel, newMatch, newSettings, type Match } from './engine/match';
import type { FormatDef } from './formats';
import { FORMAT_SCREENS, type StageScreensProps } from './formats/screens';
import { RoomClient, type ClientSnapshot } from './net/client';
import { ConsoleBar, Toast } from './net/ConsoleBar';
import { getRelay } from './net/createRelay';
import { HostRoom, sweepOldRooms } from './net/host';
import { linkFor, newRoomInfo, parseRoute, routeHash, type Route, type RoomInfo } from './net/protocol';
import { LOCAL_ROOM, RoomContext, type RoomCtx, type RoomLinks } from './net/RoomContext';
import {
  appDeps,
  forgetRoom,
  loadLocalView,
  loadRoom,
  loadSavedMatch,
  saveLocalView,
  saveMatch,
  saveRoom,
  useMatch,
} from './state/useMatch';
import { FormatSelect, MainMenu } from './screens/MainMenu';
import { GIcon } from './components/GIcon';
import { PRESENTATION } from './config/presentation';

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

/** The match's format draws the screen for its stage (src/formats/screens.ts). */
function MatchScreens(props: StageScreensProps) {
  const Screens = FORMAT_SCREENS[props.match.format];
  if (!Screens) {
    return (
      <Notice
        title="Unknown format"
        text={`This match is played under "${props.match.format}", which this version of the app doesn't have. Reload to get the latest version.`}
      />
    );
  }
  return <Screens {...props} />;
}


// ---------- offline ----------

type LocalScreen = 'menu' | 'formats' | 'match';

/** Main menu → format → Match Setup → the match. The match itself autosaves; a refresh stays put. */
function LocalApp() {
  const [match, dispatch] = useMatch();
  const [screen, setScreenState] = useState<LocalScreen>(() => (loadLocalView() === 'match' && loadSavedMatch() ? 'match' : 'menu'));
  const setScreen = (s: LocalScreen) => {
    setScreenState(s);
    saveLocalView(s === 'match' ? 'match' : 'menu');
    scrollTo(0, 0);
  };
  // Read when a menu opens, after the autosave has run.
  const saved = useMemo(() => (screen === 'match' ? null : loadSavedMatch()), [screen]);

  const goOnline = () => {
    const room = newRoomInfo();
    saveRoom(room);
    saveMatch(match);
    location.hash = routeHash(room, 'console');
  };
  const open = (m: Match) => {
    dispatch({ type: 'load', match: m });
    setScreen('match');
  };
  const start = (f: FormatDef) => open(newMatch(newSettings(), f.ruleset, f.id));

  return (
    <RoomContext.Provider value={LOCAL_ROOM}>
      {screen === 'menu' ? (
        <MainMenu saved={saved} onContinue={() => setScreen('match')} onStart={() => setScreen('formats')} onLoad={open} />
      ) : screen === 'formats' ? (
        <FormatSelect saved={saved} onPick={start} onBack={() => setScreen('menu')} />
      ) : (
        <MatchScreens match={match} dispatch={dispatch} onGoOnline={goOnline} onMenu={() => setScreen('menu')} />
      )}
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
      opened = await HostRoom.open(relay, room, loadSavedMatch() ?? newMatch(), appDeps);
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
  if (!host) return <Notice title="Connecting" waiting text="Opening the online room." />;
  return <ConsoleView host={host} />;
}

function ConsoleView({ host }: { host: HostRoom }) {
  const snap = useSyncExternalStore(host.subscribe, host.getSnapshot);
  const { view, state, connected, broadcastConnected } = snap;
  // Bumped when a link is replaced (here or in the console bar), so the screens read the new one.
  const [linkGen, setLinkGen] = useState(0);
  const onRoomChange = (room: RoomInfo) => {
    saveRoom(room);
    setLinkGen((n) => n + 1);
  };
  const links: RoomLinks = useMemo(
    () => ({
      url: (v) => linkFor(host.room, v),
      reissue: (v) => onRoomChange(host.reissue(v)),
    }),
    [host, linkGen],
  );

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
      broadcastConnected,
      links,
    }),
    [view, state.ready, state.paused, connected, broadcastConnected, links],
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
      {state.paused && <div className="net-banner"><GIcon name="pause" /> Paused: clocks and team input are stopped</div>}
      <MatchScreens match={view.match} dispatch={(a) => host.dispatch(a)} onEndOnline={end} />
      <Toast notice={snap.refusal} />
      <ConsoleBar host={host} snap={snap} onRoomChange={onRoomChange} onEnd={end} />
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
  if (!client) return <Notice title="Connecting" waiting text="Joining the match." />;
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
            broadcastConnected: false,
            links: null,
          }
        : null,
    [view, team, hostDown, host, client],
  );

  useEffect(() => {
    if (view) document.title = `${team ? teamLabel(view.match.settings, team) : 'Broadcast'} · ${PRESENTATION.app.name}`;
  }, [view, team]);

  if (snap.status === 'error') return <Notice title="Can't connect" text={snap.error ?? 'Unknown error'} />;
  if (snap.status === 'missing')
    return (
      <Notice
        title="This link isn't active"
        text="The match may have ended, or the host replaced this link. Ask the host for the current one."
      />
    );
  if (!view || !ctx) return <Notice title="Connecting" waiting text="Joining the match." />;

  return (
    <RoomContext.Provider value={ctx}>
      {hostDown ? (
        <div className="net-banner warn">The host disconnected. Clocks are stopped until they're back.</div>
      ) : (
        view.paused && <div className="net-banner"><GIcon name="pause" /> Paused by the host</div>
      )}
      <MatchScreens match={view.match} dispatch={() => {}} />
      {team && <Toast notice={view.notice} />}
    </RoomContext.Provider>
  );
}

function Notice({ title, text, leave, waiting = false }: { title: string; text: string; leave?: string; waiting?: boolean }) {
  return (
    <div className="screen notice">
      <header className="screen-head">
        <h1>{waiting ? <Waiting>{title}</Waiting> : title}</h1>
        <div className="g-rule" />
      </header>
      <p>{text}</p>
      {leave && (
        <button onClick={() => (location.hash = '')} className="primary">
          {leave}
        </button>
      )}
    </div>
  );
}
