import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Waiting } from '../components/Waiting';
import type { Side } from '../config/ruleset';
import { monsterIconUrl, twinArt } from '../assets';
import { CharacterArt } from '../components/CharacterArt';
import { ElementIcon } from '../components/ElementIcon';
import { CHARACTER_BY_ID } from '../data/characters';
import { loadAbyss } from '../data/abyss';
import {
  lead,
  matchResult,
  nextEmptyRun,
  parseTime,
  resetPenalty,
  runKey,
  runLabel,
  teamScore,
  type AbyssRoom,
  type ClearTimesState,
} from '../engine/clearTimes';
import type { Action, Match } from '../engine/match';
import { deriveTeam } from '../engine/verification';
import { useImageRetry } from '../hooks/useImageRetry';
import { isHost, useRoom } from '../net/RoomContext';
import { catalog } from '../state/useMatch';
import { GIcon } from '../components/GIcon';
import { teamLabel } from './SettingsScreen';
import './clearTimes.css';

interface Props {
  match: Match;
  dispatch: (a: Action) => void;
}

interface Run {
  side: Side;
  chamber: number;
  room: number;
}

const SIDES: Side[] = ['T1', 'T2'];
const other = (s: Side): Side => (s === 'T1' ? 'T2' : 'T1');

/** '2026/11/16 - 2026/12/16' → '16 Nov – 16 Dec 2026' */
export function formatAbyssDates(time: string): string {
  const parts = time.split('-').map((p) => /^(\d{4})\/(\d{2})\/(\d{2})$/.exec(p.trim()));
  if (parts.length !== 2 || !parts[0] || !parts[1]) return time;
  const fmt = (m: RegExpExecArray, year: boolean) =>
    new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: year ? 'numeric' : undefined, timeZone: 'UTC' });
  return `${fmt(parts[0], parts[0][1] !== parts[1][1])} – ${fmt(parts[1], true)}`;
}

/** Who plays a chamber and with which characters; shared with the winner screen. */
export function chamberLineup(match: Match, side: Side, chamber: number) {
  const v = match.verification!;
  const team = v.teams[side];
  const players = match.settings.teams[match.sides![side]].players;
  const pi = team.chamberPlayers[chamber] ?? chamber;
  const view = deriveTeam(match.ruleset.verification, team, catalog);
  const picks = view.chambers[chamber]?.picks ?? [];
  return {
    player: players[pi]?.trim() || `Player ${pi + 1}`,
    members: picks.flatMap((pick) => {
      const l = team.loadouts[pick]!;
      const char = CHARACTER_BY_ID.get(l.characterId);
      return char ? [{ char, element: l.element ?? char.element }] : [];
    }),
  };
}

export function ClearTimesScreen({ match, dispatch }: Props) {
  const room = useRoom();
  const host = isHost(room);
  const ct = match.clearTimes!;
  const rules = match.ruleset.clearTimes;
  const chambers = ct.times.T1.length;
  const teamName = (side: Side) => teamLabel(match.settings, match.sides![side]);
  // Traveler: the side's default twin in front (Lumine for Team 1, Aether for Team 2).
  const artFor = (side: Side) => twinArt(match.settings.travelerDisplay, side === 'T1' ? 0 : 1);

  const scores = useMemo(() => ({ T1: teamScore(rules, ct, 'T1'), T2: teamScore(rules, ct, 'T2') }), [rules, ct]);
  const ahead = useMemo(() => lead(rules, ct), [rules, ct]);
  const done = matchResult(rules, ct) !== null;
  const lineups = useMemo(
    () => Object.fromEntries(SIDES.map((s) => [s, Array.from({ length: chambers }, (_, c) => chamberLineup(match, s, c))])) as Record<Side, ReturnType<typeof chamberLineup>[]>,
    [match, chambers],
  );

  // ---------- abyss data: the host fetches it once and stores a copy in the match ----------
  const [abyssState, setAbyssState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [abyssError, setAbyssError] = useState('');
  const fetchAbyss = useCallback(() => {
    setAbyssState('loading');
    loadAbyss(rules.abyssPhase, rules.floor, chambers, rules.roomsPerChamber)
      .then((abyss) => {
        dispatch({ type: 'setAbyss', abyss });
        setAbyssState('idle');
      })
      .catch((e: unknown) => {
        setAbyssError(e instanceof Error ? e.message : String(e));
        setAbyssState('error');
      });
  }, [rules.abyssPhase, rules.floor, rules.roomsPerChamber, chambers, dispatch]);
  const asked = useRef(false);
  useEffect(() => {
    if (!host || ct.abyss || asked.current) return;
    asked.current = true;
    fetchAbyss();
  }, [host, ct.abyss, fetchAbyss]);

  // ---------- entry ----------
  const [editing, setEditingState] = useState<Run | null>(null);
  const editingRef = useRef<Run | null>(null);
  const setEditing = (r: Run | null) => {
    editingRef.current = r;
    setEditingState(r);
  };
  const [noteFor, setNoteFor] = useState<Run | null>(null);
  const same = (a: Run | null, b: Run) => !!a && a.side === b.side && a.chamber === b.chamber && a.room === b.room;

  /** Saves a typed time. Returns false (and keeps the box open) when it can't be read. */
  const commit = (run: Run, raw: string, advance: boolean): boolean => {
    const seconds = parseTime(raw);
    if (seconds === undefined) return false;
    dispatch({ type: 'setRunTime', ...run, seconds });
    if (advance) {
      const after: ClearTimesState = {
        ...ct,
        times: { ...ct.times, [run.side]: ct.times[run.side].map((row, c) => (c === run.chamber ? row.map((v, r) => (r === run.room ? seconds : v)) : row)) },
      };
      setEditing(nextEmptyRun(after, run));
    } else setEditing(null);
    return true;
  };

  const roomOf = (chamber: number, r: number): AbyssRoom | undefined => ct.abyss?.rooms[chamber]?.[r];
  const abyss = ct.abyss;

  return (
    <div className={`ct mode-${room.mode}`}>
      <header className="ct-top">
        <h1>Clear Times</h1>
        <div className="ct-chips">
          {match.settings.matchLabel && <span className="ct-chip">{match.settings.matchLabel}</span>}
          <span className="ct-chip">
            Floor {rules.floor}
            {abyss && (
              <>
                {' · '}
                <b>{abyss.version}</b> · {formatAbyssDates(abyss.dates)}
              </>
            )}
          </span>
          {abyss && <span className="ct-chip">Enemies: alioth.wiki</span>}
          {!abyss && host && abyssState === 'loading' && <span className="ct-chip"><Waiting>Loading the {rules.abyssPhase} abyss</Waiting></span>}
          {!abyss && host && abyssState === 'error' && (
            <span className="ct-chip warn" title={abyssError}>
              Couldn't load the abyss from alioth.wiki · <button className="link" onClick={fetchAbyss}>Retry</button>
            </span>
          )}
        </div>
      </header>

      <div className="ct-score">
        {SIDES.map((side) => {
          const s = scores[side];
          const name = (
            <div className="ct-score-name">
              <div className={`ct-team-name ${side}`}>{teamName(side)}</div>
              <div className="muted">{match.settings.teams[match.sides![side]].players.filter((p) => p.trim()).join(' & ')}</div>
            </div>
          );
          const total = (
            <div className={`ct-score-total ${s.complete ? '' : 'partial'}`}>
              {s.total}
              <small>s</small>
              {!s.complete && <span className="ct-sub">so far · {s.runsIn}/{s.runs} runs</span>}
              {s.penalty > 0 && <span className="ct-pen">incl. +{s.penalty} s resets</span>}
            </div>
          );
          const block = (
            <div key={side} className={`ct-score-team ${side}`}>
              {name}
              {total}
            </div>
          );
          return side === 'T1' ? (
            [
              block,
              <div key="lead" className="ct-lead">
                <div className="ct-lead-big">
                  {ahead.leader ? (
                    <>
                      <span className={`ct-arrow ${ahead.leader}`}>{ahead.leader === 'T1' ? '◀' : '▶'}</span> {ahead.by} s
                    </>
                  ) : ahead.shared ? (
                    'Level'
                  ) : (
                    '—'
                  )}
                </div>
                <div className="muted small">
                  {ahead.shared === 0
                    ? 'No run finished by both teams yet'
                    : `${ahead.leader ? `${teamName(ahead.leader)} ahead` : 'Dead even'} on the ${ahead.shared} run${ahead.shared === 1 ? '' : 's'} both teams have done`}
                </div>
                <div className="muted small">
                  {scores.T1.runsIn + scores.T2.runsIn}/{scores.T1.runs + scores.T2.runs} runs in
                </div>
              </div>,
            ]
          ) : (
            block
          );
        })}
      </div>

      {Array.from({ length: chambers }, (_, c) => (
        <section key={c} className="ct-lane">
          <div className="ct-lane-head">
            <b>Chamber {c + 1}</b>
            <span className="ct-rule" />
            {abyss?.disorder[c] && (
              <span className="ct-disorder">
                <em>✦ Ley line disorder</em>
                {abyss.disorder[c]}
              </span>
            )}
          </div>
          <PlayerCard
            side="T1"
            lineup={lineups.T1[c]!}
            resets={ct.resets.T1[c] ?? 0}
            free={rules.freeResetsPerPlayer}
            penalty={resetPenalty(rules, ct.resets.T1[c] ?? 0)}
            total={scores.T1.chambers[c]!.total}
            art={artFor('T1')}
            editable={host}
            onResets={(n) => dispatch({ type: 'setResets', side: 'T1', chamber: c, resets: n })}
          />
          <div className="ct-rooms" style={{ gridTemplateColumns: `repeat(${rules.roomsPerChamber}, 1fr)` }}>
            {Array.from({ length: rules.roomsPerChamber }, (_, r) => {
              const info = roomOf(c, r);
              return (
                <div key={r} className="ct-room">
                  <div className="ct-room-head">
                    <b>{runLabel(rules, c, r)}</b>
                    {!!info?.level && <span>Lv {info.level}</span>}
                  </div>
                  <div className="ct-enemies">
                    {info?.enemies.map((e) => (
                      <div key={e.icon + e.name} className="ct-enemy" title={e.name}>
                        <EnemyIcon icon={e.icon} name={e.name} />
                        {info.enemies.length <= 2 && (
                          <div className="ct-enemy-name">
                            {e.name}
                            {e.count > 1 && ` ×${e.count}`}
                            <small>{(e.hp / 1e6).toFixed(1)}M HP</small>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="ct-times">
                    {SIDES.map((side) => {
                      const run = { side, chamber: c, room: r };
                      const v = ct.times[side][c]![r] ?? null;
                      const o = ct.times[other(side)][c]![r] ?? null;
                      return (
                        <TimeBox
                          key={side}
                          side={side}
                          value={v}
                          faster={v !== null && o !== null && v < o ? o - v : null}
                          player={lineups[side][c]!.player}
                          note={ct.notes[runKey(side, c, r)]}
                          editable={host}
                          editing={same(editing, run)}
                          noting={same(noteFor, run)}
                          onEdit={() => setEditing(run)}
                          onCommit={(raw, advance) => commit(run, raw, advance)}
                          onBlur={(raw) => {
                            if (same(editingRef.current, run) && !commit(run, raw, false)) setEditing(null);
                          }}
                          onCancel={() => setEditing(null)}
                          onNote={() => setNoteFor(run)}
                          onNoteDone={(text) => {
                            if (text !== null) dispatch({ type: 'setRunNote', ...run, note: text });
                            setNoteFor(null);
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <PlayerCard
            side="T2"
            lineup={lineups.T2[c]!}
            resets={ct.resets.T2[c] ?? 0}
            free={rules.freeResetsPerPlayer}
            penalty={resetPenalty(rules, ct.resets.T2[c] ?? 0)}
            total={scores.T2.chambers[c]!.total}
            art={artFor('T2')}
            editable={host}
            onResets={(n) => dispatch({ type: 'setResets', side: 'T2', chamber: c, resets: n })}
          />
        </section>
      ))}

      <div className="ct-floor">
        {abyss?.blessing && (
          <div className="ct-moon">
            <div className="ct-moon-glyph"><GIcon name="moon" /></div>
            <div>
              <div className="ct-moon-kicker">Blessing of the Abyss Moon</div>
              <div className="ct-moon-name">{abyss.blessing.name}</div>
              <div>{abyss.blessing.description}</div>
            </div>
          </div>
        )}
        <div className="ct-pens">
          <div className="ct-moon-kicker">Penalties</div>
          {rules.freeResetsPerPlayer} free resets per player. Each reset after that adds {rules.resetPenaltySeconds} s to that player's half. Technical errors
          aren't counted.
        </div>
      </div>

      {host && (
        <footer className="ct-foot">
          <button onClick={() => dispatch({ type: 'backToVerification' })}><GIcon name="arrowLeft" /> Verification</button>
          <span className="muted small">
            Click a time to type it (<b>53</b> or <b>1:05</b>). Enter saves and jumps to the next run, Esc cancels. Hover a time and press ⚑ to add a note.
          </span>
          <button
            className="primary big"
            disabled={!done}
            title={done ? '' : 'Enter all the times first'}
            onClick={() => dispatch({ type: 'announceWinner' })}
          >
            Announce winner
          </button>
        </footer>
      )}
    </div>
  );
}

// ---------- pieces ----------

function EnemyIcon({ icon, name }: { icon: string; name: string }) {
  const url = monsterIconUrl(icon);
  const { attempt, failed, onError } = useImageRetry(url);
  if (!icon || failed) return <div className="ct-enemy-icon ct-enemy-fallback">{name.slice(0, 1)}</div>;
  return <img key={attempt} className="ct-enemy-icon" src={url} alt={name} draggable={false} onError={onError} />;
}

function PlayerCard(props: {
  side: Side;
  lineup: ReturnType<typeof chamberLineup>;
  resets: number;
  free: number;
  penalty: number;
  total: number;
  art: { variant?: number; lead: number };
  editable: boolean;
  onResets: (n: number) => void;
}) {
  const { side, lineup, resets, free, penalty } = props;
  const over = Math.max(0, resets - free);
  return (
    <div className={`ct-player ${side}`}>
      <div className="ct-player-name">{lineup.player}</div>
      <div className="ct-busts">
        {lineup.members.map(({ char, element }, i) => (
          <div key={i} className="ct-bust" title={char.name}>
            <CharacterArt char={char} kind="sideBust" {...props.art} lazy={false} />
            <ElementIcon element={element} className="ct-bust-el" />
          </div>
        ))}
      </div>
      <div className="ct-resets">
        <span className="muted">Resets</span>
        <b>{resets}</b>
        {Array.from({ length: free }, (_, i) => (
          <span key={i} className={`ct-pip ${i < resets ? 'used' : ''}`} />
        ))}
        {over > 0 && (
          <span className="ct-over">
            {over} over · +{penalty} s
          </span>
        )}
        {props.editable && (
          <span className="ct-reset-btns">
            <button disabled={resets === 0} onClick={() => props.onResets(resets - 1)} aria-label="One reset fewer">
              −
            </button>
            <button onClick={() => props.onResets(resets + 1)} aria-label="One more reset">
              +
            </button>
          </span>
        )}
      </div>
      <div className="ct-player-total">
        <span className="n">{props.total}</span>
        <span className="muted">s this half</span>
        {penalty > 0 && <span className="ct-pen">+{penalty} s</span>}
      </div>
    </div>
  );
}

function TimeBox(props: {
  side: Side;
  value: number | null;
  /** Seconds faster than the other team on this run, when both are in. */
  faster: number | null;
  player: string;
  note: string | undefined;
  editable: boolean;
  editing: boolean;
  noting: boolean;
  onEdit: () => void;
  onCommit: (raw: string, advance: boolean) => boolean;
  onBlur: (raw: string) => void;
  onCancel: () => void;
  onNote: () => void;
  onNoteDone: (text: string | null) => void;
}) {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [props.editing]);
  // Enter / Esc close the note box, and closing it blurs it: handle only the first of the two.
  const noteHandled = useRef(false);
  useEffect(() => {
    if (props.noting) noteHandled.current = false;
  }, [props.noting]);
  const noteDone = (text: string | null) => {
    if (noteHandled.current) return;
    noteHandled.current = true;
    props.onNoteDone(text);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      if (!props.onCommit(e.currentTarget.value, true)) setBad(true);
    } else if (e.key === 'Escape') props.onCancel();
  };

  const cls = ['ct-time', props.side, props.value === null ? 'empty' : '', props.faster !== null ? 'faster' : '', props.editable ? 'editable' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <div className={cls} onClick={props.editable && !props.editing && !props.noting ? props.onEdit : undefined}>
      {props.editing ? (
        <>
          <input
            className={bad ? 'bad' : ''}
            autoFocus
            defaultValue={props.value ?? ''}
            placeholder="0:00"
            inputMode="numeric"
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={onKey}
            onChange={() => bad && setBad(false)}
            onBlur={(e) => props.onBlur(e.currentTarget.value)}
          />
          <span className="ct-hint">{bad ? 'Type seconds (53) or m:ss (1:05)' : 'Enter saves · Esc cancels'}</span>
        </>
      ) : (
        <>
          <div className="ct-time-v">
            {props.value === null ? '—' : props.value}
            {props.value !== null && <small>s</small>}
          </div>
          <div className="ct-time-who">{props.player}</div>
          {props.faster !== null && <span className="ct-faster">−{props.faster}s</span>}
          {props.note && (
            <span className="ct-flag" title={props.note}>
              ⚑
            </span>
          )}
          {props.editable && !props.noting && (
            <button
              className="ct-note-btn"
              title={props.note ? `Note: ${props.note}` : 'Add a note'}
              onClick={(e) => {
                e.stopPropagation();
                props.onNote();
              }}
            >
              ⚑
            </button>
          )}
        </>
      )}
      {props.noting && (
        <input
          className="ct-note-input"
          autoFocus
          defaultValue={props.note ?? ''}
          placeholder="Note, e.g. game crashed"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') noteDone(e.currentTarget.value);
            if (e.key === 'Escape') noteDone(null);
          }}
          onBlur={(e) => noteDone(e.currentTarget.value)}
        />
      )}
    </div>
  );
}
