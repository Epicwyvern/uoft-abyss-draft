import { describe, expect, it } from 'vitest';
import { clockRemaining } from '../engine/match';
import { RoomClient } from './client';
import { HostRoom, sweepOldRooms } from './host';
import { newRoomInfo, parseRoute, paths, routeHash, type RoomInfo, type Viewer } from './protocol';
import { MemoryHub, type MemoryRelay } from './relay';
import { deps, draftMatch, teamToMove } from './testkit';

/** A room over the in-memory relay: one console and three clients, each on its own connection. */
async function setup() {
  let t = 1000;
  const hub = new MemoryHub(() => t);
  const room = newRoomInfo();
  const consoleRelay = hub.connect('host-uid');
  const host = await HostRoom.open(consoleRelay, room, draftMatch(), deps);
  const join = async (viewer: Exclude<Viewer, 'console'>) => {
    const route = parseRoute(routeHash(room, viewer))!;
    const relay = hub.connect();
    const c = new RoomClient(relay, route);
    await c.start();
    return { c, relay };
  };
  const A = await join('A');
  const B = await join('B');
  const broadcast = await join('broadcast');
  return { hub, room, host, consoleRelay, A, B, broadcast, tick: (ms: number) => (t += ms), now: () => t };
}

describe('room over a relay', () => {
  it('links round-trip and carry the team, not the side', () => {
    const room: RoomInfo = newRoomInfo();
    expect(routeHash(room, 'A')).toMatch(/team=A/);
    expect(parseRoute(routeHash(room, 'B'))).toEqual({ room: room.id, viewer: 'B', key: room.keys.B });
    expect(parseRoute(routeHash(room, 'broadcast'))?.viewer).toBe('broadcast');
    expect(parseRoute('#nothing=here')).toBeNull();
  });

  it('a team locks in through the relay and everyone sees it', async () => {
    const r = await setup();
    const mover = teamToMove(r.host.getSnapshot().state.match)!;
    const client = mover === 'A' ? r.A.c : r.B.c;
    client.send({ type: 'lockIn', characterId: 'c5', step: 0 });
    expect(r.host.getSnapshot().state.match.log).toEqual(['c5']);
    for (const c of [r.A.c, r.B.c, r.broadcast.c]) expect(c.getSnapshot().view?.match.log).toEqual(['c5']);
    // Requests are consumed.
    expect(r.hub.children(paths.requests(r.room.id))).toEqual([]);
  });

  it('ignores requests with a wrong key', async () => {
    const r = await setup();
    const mover = teamToMove(r.host.getSnapshot().state.match)!;
    await r.A.relay.push(paths.requests(r.room.id), {
      from: mover,
      key: 'guessed',
      at: 0,
      req: JSON.stringify({ type: 'lockIn', characterId: 'c5', step: 0 }),
    });
    expect(r.host.getSnapshot().state.match.log).toEqual([]);
  });

  it('tells a team why a request was refused', async () => {
    const r = await setup();
    const mover = teamToMove(r.host.getSnapshot().state.match)!;
    const waiting = mover === 'A' ? r.B.c : r.A.c;
    waiting.send({ type: 'lockIn', characterId: 'c5', step: 0 });
    expect(waiting.getSnapshot().view?.notice?.text).toBe('Not your turn');
  });

  it('a hidden hover never reaches the enemy copy', async () => {
    const r = await setup();
    const mover = teamToMove(r.host.getSnapshot().state.match)!;
    const [own, enemy] = mover === 'A' ? [r.A.c, r.B.c] : [r.B.c, r.A.c];
    own.send({ type: 'hover', characterId: 'c7' });
    expect(own.getSnapshot().view?.hover[mover]).toBe('c7');
    expect(r.broadcast.c.getSnapshot().view?.hover[mover]).toBe('c7');
    expect(enemy.getSnapshot().view?.hover[mover]).toBeNull();
  });

  it('tracks which teams are connected', async () => {
    const r = await setup();
    expect(r.host.getSnapshot().connected).toEqual({ A: true, B: true });
    (r.B.relay as MemoryRelay).disconnect();
    expect(r.host.getSnapshot().connected).toEqual({ A: true, B: false });
    expect(r.A.c.getSnapshot().view?.connected.B).toBe(false);
  });

  it('host drop: teams see it, and on return the clocks get the gap back', async () => {
    const r = await setup();
    const full = draftMatch().ruleset.timers.perTeamSeconds * 1000;
    r.tick(9000); // t = 10s; T1 has used 10s
    r.consoleRelay.disconnect();
    expect(r.A.c.getSnapshot().host).toMatchObject({ online: false, at: 10_000 });
    r.tick(60_000); // away for a minute
    const again = await HostRoom.open(r.hub.connect('host-uid'), r.room, draftMatch(), deps);
    const m = again.getSnapshot().state.match;
    expect(clockRemaining(m.clock, 'T1', r.now())).toBe(full - 10_000);
    expect(r.A.c.getSnapshot().host?.online).toBe(true);
  });

  it('only the browser that opened a room can run its console', async () => {
    const r = await setup();
    await expect(HostRoom.open(r.hub.connect('someone-else'), r.room, draftMatch(), deps)).rejects.toThrow(/another browser/);
  });

  it('ending the session deletes the room; old rooms are swept', async () => {
    const r = await setup();
    await r.host.end();
    expect(r.hub.read(paths.state(r.room.id, r.room.keys.console))).toBeNull();
    expect(r.B.c.getSnapshot().status).toBe('missing');

    const old = newRoomInfo();
    const relay = r.hub.connect('x');
    await HostRoom.open(relay, old, draftMatch(), deps);
    expect(r.hub.read(paths.index(old.id))).not.toBeNull();
    r.tick(49 * 3600_000);
    expect(await sweepOldRooms(relay)).toBe(1);
    expect(r.hub.read(paths.owner(old.id))).toBeNull();
  });
});
