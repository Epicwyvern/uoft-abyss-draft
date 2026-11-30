import { useEffect, useMemo, useRef, useState } from 'react';
import type { Side } from '../config/ruleset';
import { CHARACTERS, CHARACTER_BY_ID, ELEMENTS, type Character, type Element } from '../data/characters';
import { CharacterArt } from '../components/CharacterArt';
import { ElementIcon } from '../components/ElementIcon';
import { unavailableReason, type DraftView, type Step, type StepKind } from '../engine/draft';
import { clockRemaining, matchDraft, sideOf, type Action, type Match } from '../engine/match';
import { formatClock, useNow } from '../hooks/useNow';
import { isHost, useRoom } from '../net/RoomContext';
import { serverNow } from '../net/time';
import { teamLabel } from './SettingsScreen';

interface Props {
  match: Match;
  dispatch: (a: Action) => void;
}

const KIND_LABEL: Record<StepKind, string> = { ban: 'Ban', pick: 'Pick', joker: 'Joker Ban', extra: 'Extra Ban' };
const ELEMENT_ORDER: Record<string, number> = Object.fromEntries(ELEMENTS.map((e, i) => [e, i]));

const SORTED: Character[] = [...CHARACTERS].sort(
  (a, b) =>
    (ELEMENT_ORDER[a.element] ?? 0) - (ELEMENT_ORDER[b.element] ?? 0) ||
    b.rarity - a.rarity ||
    a.name.localeCompare(b.name),
);

export function DraftScreen({ match, dispatch }: Props) {
  const room = useRoom();
  const host = isHost(room);
  const view = useMemo(() => matchDraft(match), [match]);
  const sides = match.sides!;
  const { settings } = match;
  const teamName = (side: Side) => teamLabel(settings, sides[side]);
  const bonusSide = settings.bonus.team ? sideOf(match, settings.bonus.team) : null;

  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [filter, setFilter] = useState<Element | 'All'>('All');
  const [search, setSearch] = useState('');
  const [confirm, setConfirm] = useState<'reset' | 'new' | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const current = view.current;
  const mySide = room.team ? sideOf(match, room.team) : null;
  // Team clients act only on their own turns, and not while the host has paused.
  const myTurn = room.mode === 'team' && !!current && current.side === mySide && !room.paused;
  const canAct = host || myTurn;
  // The on-the-clock team's hover (online), as far as this viewer may see it.
  const teamHover = current ? room.hover[sides[current.side]] : null;
  // What the current slot previews: your own selection when you're acting, otherwise the team's hover.
  const preview = canAct ? (selected ?? (room.mode === 'console' ? teamHover : null)) : teamHover;

  // A new step starts with nothing selected.
  useEffect(() => setSelected(null), [match.log.length, match.stage]);

  const reasonFor = (c: Character) => (current ? unavailableReason(c, current, view.entries) : 'Draft complete');

  const visible = SORTED.filter(
    (c) =>
      (filter === 'All' || c.element === filter) &&
      (search === '' || c.name.toLowerCase().includes(search.toLowerCase())),
  );

  const select = (id: string | null) => {
    if (!canAct) return;
    setSelected(id);
    if (room.mode === 'team') room.send({ type: 'hover', characterId: id });
  };

  const lockIn = (id: string | null) => {
    if (!id || !current || !canAct) return;
    const c = CHARACTER_BY_ID.get(id);
    if (!c || reasonFor(c)) return;
    if (host) dispatch({ type: 'lockIn', characterId: id, now: serverNow() });
    else room.send({ type: 'lockIn', characterId: id, step: match.log.length });
    setSelected(null);
    setSearch('');
    searchRef.current?.focus();
  };
  const undo = () => {
    if (!host) return;
    dispatch({ type: 'undo', now: serverNow() });
    setSelected(null);
  };

  // Keyboard: Enter = select first match / lock in, Esc = clear, Ctrl+Z = undo (host).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (!host) return;
        e.preventDefault();
        undo();
      } else if (e.key === 'Escape') {
        select(null);
        setSearch('');
      } else if (e.key === 'Enter' && canAct && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (selected) lockIn(selected);
        else {
          const first = visible.find((c) => !reasonFor(c));
          if (first) select(first.id);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const focusChar = (canAct ? hovered : null) ?? preview;
  const focusCharacter = focusChar ? CHARACTER_BY_ID.get(focusChar) : undefined;
  const variantFor = (side: Side) => (settings.travelerDisplay === 'byTeam' ? (side === 'T1' ? 0 : 1) : undefined);

  return (
    <div className={`draft mode-${room.mode}`}>
      <DraftHeader match={match} view={view} teamName={teamName} you={mySide} />

      <div className="draft-body">
        <TeamColumn side="T1" steps={view.bySide.T1.picks} view={view} selected={preview} variant={variantFor('T1')} />

        <main className="pane">
          {focusCharacter && (
            <div className="pane-splash" key={focusCharacter.id}>
              <CharacterArt char={focusCharacter} kind="splash" />
            </div>
          )}
          {view.complete ? (
            <div className="complete-banner">
              <h2>Draft complete</h2>
              <p>
                {teamName('T1')} vs {teamName('T2')}
              </p>
              {host ? (
                <button className="primary big" onClick={() => dispatch({ type: 'startVerification' })}>
                  {match.verification ? 'Back to Team Verification →' : 'Continue to Team Verification →'}
                  {match.verification && <small>Arrangements and loadouts are kept; changed picks start fresh</small>}
                </button>
              ) : (
                <p className="muted">Team Verification starts when the host is ready.</p>
              )}
            </div>
          ) : (
            <>
              {room.mode !== 'broadcast' && (
                <div className="pane-tools">
                  <input
                    ref={searchRef}
                    className="search"
                    autoFocus={canAct}
                    placeholder={canAct ? 'Type to search…  (Enter = select / lock in, Esc = clear)' : 'Search…'}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <div className="el-filters">
                    {(['All', ...ELEMENTS] as const).map((el) => (
                      <button
                        key={el}
                        className={`el-btn ${el !== 'All' ? `el-${el}` : ''} ${filter === el ? 'active' : ''}`}
                        onClick={() => setFilter(el)}
                      >
                        {el}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className={`grid ${canAct ? '' : 'readonly'}`} onMouseLeave={() => setHovered(null)}>
                {visible.map((c) => {
                  const reason = reasonFor(c);
                  const jokerBy = view.entries.find((e) => e.characterId === c.id && e.step.kind === 'joker')?.step.side;
                  const multi = c.maxPerTeam > 1 && current?.kind === 'pick';
                  const owned = multi
                    ? view.entries.filter((e) => e.characterId === c.id && e.step.kind === 'pick' && e.step.side === current!.side).length
                    : 0;
                  return (
                    <button
                      key={c.id}
                      className={`tile r${c.rarity} ${reason ? 'unavailable' : ''} ${preview === c.id ? 'selected' : ''}`}
                      title={reason ? `${c.name}: ${reason}` : c.name}
                      onClick={() => !reason && select(selected === c.id ? null : c.id)}
                      onDoubleClick={() => lockIn(c.id)}
                      onMouseEnter={() => setHovered(c.id)}
                    >
                      <CharacterArt char={c} kind="card" />
                      <ElementIcon element={c.element} className="tile-el" />
                      {jokerBy && <span className="tile-tag">JOKER · {jokerBy === 'T1' ? 'T1' : 'T2'}</span>}
                      {multi && <span className="tile-tag count">{owned}/{c.maxPerTeam}</span>}
                      <span className="tile-name">{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </main>

        <TeamColumn side="T2" steps={view.bySide.T2.picks} view={view} selected={preview} variant={variantFor('T2')} />
      </div>

      <div className="ban-bar">
        <BonusBox side="T1" view={view} show={bonusSide === 'T1'} selected={preview} />
        <BanSlots steps={view.bySide.T1.bans} view={view} selected={preview} />
        <div className="ban-title">Bans</div>
        <BanSlots steps={view.bySide.T2.bans} view={view} selected={preview} />
        <BonusBox side="T2" view={view} show={bonusSide === 'T2'} selected={preview} />
      </div>

      {room.mode === 'team' && !view.complete && (
        <div className="host-bar team-bar">
          <button className="primary" disabled={!myTurn || !selected} onClick={() => lockIn(selected)}>
            Lock in {myTurn && selected ? CHARACTER_BY_ID.get(selected)?.name : ''}
          </button>
          <span className={`turn-note ${myTurn ? 'mine' : ''}`}>
            {room.paused
              ? 'Paused by the host'
              : myTurn && current
                ? `Your turn: ${KIND_LABEL[current.kind]} ${current.number}${current.turnSize > 1 ? ` (${current.turnPos} of ${current.turnSize})` : ''}. Click a character, then Lock in.`
                : current
                  ? `Waiting for ${teamName(current.side)}…`
                  : ''}
          </span>
        </div>
      )}

      {host && <div className="host-bar">
        <button className="primary" disabled={!selected || !current} onClick={() => lockIn(selected)}>
          Lock in {selected ? CHARACTER_BY_ID.get(selected)?.name : ''}
        </button>
        <button disabled={match.log.length === 0} onClick={undo}>
          Undo
        </button>
        <span className="sep" />
        {/* Online, the console bar's Pause covers the clocks and team input together. */}
        {room.mode === 'local' &&
          (match.clock.paused ? (
            <button onClick={() => dispatch({ type: 'clockResume', now: serverNow() })}>▶ Resume clock</button>
          ) : (
            <button onClick={() => dispatch({ type: 'clockPause', now: serverNow() })}>⏸ Pause clock</button>
          ))}
        {(['T1', 'T2'] as Side[]).map((s) => (
          <span key={s} className="adjust">
            {s}
            <button className="icon" onClick={() => dispatch({ type: 'clockAdjust', side: s, deltaMs: -10_000, now: serverNow() })}>−10s</button>
            <button className="icon" onClick={() => dispatch({ type: 'clockAdjust', side: s, deltaMs: 10_000, now: serverNow() })}>+10s</button>
          </span>
        ))}
        <span className="sep" />
        {confirm ? (
          <>
            <span className="problem">{confirm === 'reset' ? 'Clear all picks and bans?' : 'Start a new match (same teams)?'}</span>
            <button
              className="danger"
              onClick={() => {
                dispatch(confirm === 'reset' ? { type: 'resetDraft' } : { type: 'newMatch', keepSettings: true });
                setConfirm(null);
                setSelected(null);
              }}
            >
              Yes
            </button>
            <button onClick={() => setConfirm(null)}>No</button>
          </>
        ) : (
          <>
            <button onClick={() => setConfirm('reset')}>Reset draft</button>
            <button onClick={() => setConfirm('new')}>New match</button>
          </>
        )}
      </div>}
    </div>
  );
}

// ---------- pieces ----------

function stepText(step: Step, teamName: string): string {
  const turn = step.turnSize > 1 ? ` (${step.turnPos} of ${step.turnSize})` : '';
  return `${teamName} ${KIND_LABEL[step.kind]} ${step.number}${turn}`;
}

function DraftHeader(props: { match: Match; view: DraftView; teamName: (s: Side) => string; you: Side | null }) {
  const { match, view, teamName, you } = props;
  const now = useNow(match.clock.runningSide !== null);
  const sides = match.sides!;
  const clock = (side: Side) => {
    const left = clockRemaining(match.clock, side, now);
    const running = match.clock.runningSide === side;
    return (
      <div className={`clock ${running ? 'running' : ''} ${left === 0 ? 'expired' : ''} ${match.clock.paused ? 'paused' : ''}`}>
        {formatClock(left)}
      </div>
    );
  };
  const players = (side: Side) => match.settings.teams[sides[side]].players.filter((p) => p.trim());
  const cur = view.current;

  return (
    <header className="draft-head">
      <div className={`team-plate T1 ${cur?.side === 'T1' ? 'active' : ''}`}>
        <div className="team-name">
          {teamName('T1')}
          {you === 'T1' && <span className="you-tag">you</span>}
        </div>
        <div className="team-players">{players('T1').map((p, i) => <div key={i}>{p}</div>)}</div>
      </div>
      {clock('T1')}
      <div className="center-plate">
        <div className="match-label">{match.settings.matchLabel || ' '}</div>
        <div className={`step-label ${cur ? cur.side : ''} ${cur?.kind ?? ''}`}>
          {cur ? stepText(cur, teamName(cur.side)) : 'Draft complete'}
        </div>
      </div>
      {clock('T2')}
      <div className={`team-plate T2 ${cur?.side === 'T2' ? 'active' : ''}`}>
        <div className="team-players">{players('T2').map((p, i) => <div key={i}>{p}</div>)}</div>
        <div className="team-name">
          {you === 'T2' && <span className="you-tag">you</span>}
          {teamName('T2')}
        </div>
      </div>
    </header>
  );
}

function slotState(step: Step, view: DraftView, selected: string | null) {
  const filled = view.filled(step.index);
  const isCurrent = view.current?.index === step.index;
  const preview = isCurrent && selected ? selected : undefined;
  const id = filled ?? preview;
  return { char: id ? CHARACTER_BY_ID.get(id) : undefined, isCurrent, isPreview: !filled && !!preview };
}

function TeamColumn(props: { side: Side; steps: Step[]; view: DraftView; selected: string | null; variant?: number }) {
  const { side, steps, view, selected, variant } = props;
  return (
    <aside className={`team-col ${side}`}>
      {steps.map((step) => {
        const { char, isCurrent, isPreview } = slotState(step, view, selected);
        return (
          <div key={step.index} className={`pick-slot ${isCurrent ? 'current' : ''} ${isPreview ? 'preview' : ''} ${char ? `el-border-${char.element}` : ''}`}>
            <div className="bust">{char ? <CharacterArt char={char} kind="sideBust" variant={variant} /> : <div className="bust-empty" />}</div>
            <div className="slot-name">{char ? char.name : `Pick ${step.number}`}</div>
          </div>
        );
      })}
    </aside>
  );
}

function BanSlots({ steps, view, selected }: { steps: Step[]; view: DraftView; selected: string | null }) {
  return (
    <div className="ban-slots">
      {steps.map((step) => {
        const { char, isCurrent, isPreview } = slotState(step, view, selected);
        return (
          <div key={step.index} className={`ban-slot ${isCurrent ? 'current' : ''} ${isPreview ? 'preview' : ''} ${char ? 'filled' : ''}`}>
            {char ? <CharacterArt char={char} kind="card" /> : <div className="ban-empty" />}
          </div>
        );
      })}
    </div>
  );
}

function BonusBox(props: { side: Side; view: DraftView; show: boolean; selected: string | null }) {
  const { side, view, show, selected } = props;
  if (!show) return <div className="bonus-box empty" />;
  const steps = [...view.bySide[side].jokers, ...view.bySide[side].extras].sort((a, b) => a.index - b.index);
  return (
    <div className="bonus-box">
      <div className="bonus-title">Extra Bans</div>
      <div className="bonus-slots">
        {steps.map((step) => {
          const { char, isCurrent, isPreview } = slotState(step, view, selected);
          return (
            <div key={step.index} className="bonus-cell">
              <div className={`ban-slot small ${isCurrent ? 'current' : ''} ${isPreview ? 'preview' : ''} ${char ? 'filled' : ''}`}>
                {char ? <CharacterArt char={char} kind="card" /> : <div className="ban-empty" />}
              </div>
              {step.kind === 'joker' && <div className="joker-label">JOKER</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
