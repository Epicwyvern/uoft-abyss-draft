import { useEffect, useMemo, useRef, useState } from 'react';
import type { Side } from '../config/ruleset';
import { CHARACTERS, CHARACTER_BY_ID, ELEMENTS, type Character, type Element } from '../data/characters';
import { CharacterArt } from '../components/CharacterArt';
import { ElementIcon } from '../components/ElementIcon';
import { unavailableReason, type DraftView, type Step, type StepKind } from '../engine/draft';
import { clockRemaining, matchDraft, sideOf, type Action, type Match } from '../engine/match';
import { formatClock, useNow } from '../hooks/useNow';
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
  const reasonFor = (c: Character) => (current ? unavailableReason(c, current, view.entries) : 'Draft complete');

  const visible = SORTED.filter(
    (c) =>
      (filter === 'All' || c.element === filter) &&
      (search === '' || c.name.toLowerCase().includes(search.toLowerCase())),
  );

  const lockIn = (id: string | null) => {
    if (!id || !current) return;
    const c = CHARACTER_BY_ID.get(id);
    if (!c || reasonFor(c)) return;
    dispatch({ type: 'lockIn', characterId: id, now: Date.now() });
    setSelected(null);
    setSearch('');
    searchRef.current?.focus();
  };
  const undo = () => {
    dispatch({ type: 'undo', now: Date.now() });
    setSelected(null);
  };

  // Keyboard: Enter = select first match / lock in, Esc = clear, Ctrl+Z = undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
      } else if (e.key === 'Escape') {
        setSelected(null);
        setSearch('');
      } else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (selected) lockIn(selected);
        else {
          const first = visible.find((c) => !reasonFor(c));
          if (first) setSelected(first.id);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const focusChar = hovered ?? selected;
  const focusCharacter = focusChar ? CHARACTER_BY_ID.get(focusChar) : undefined;
  const variantFor = (side: Side) => (settings.travelerDisplay === 'byTeam' ? (side === 'T1' ? 0 : 1) : undefined);

  return (
    <div className="draft">
      <DraftHeader match={match} view={view} teamName={teamName} />

      <div className="draft-body">
        <TeamColumn side="T1" steps={view.bySide.T1.picks} view={view} selected={selected} variant={variantFor('T1')} />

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
              <button className="primary big" onClick={() => dispatch({ type: 'startVerification' })}>
                {match.verification ? 'Back to Verification →' : 'Continue to Verification →'}
                {match.verification && <small>Arrangements and loadouts are kept; changed picks start fresh</small>}
              </button>
            </div>
          ) : (
            <>
              <div className="pane-tools">
                <input
                  ref={searchRef}
                  className="search"
                  autoFocus
                  placeholder="Type to search…  (Enter = select / lock in, Esc = clear)"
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
              <div className="grid" onMouseLeave={() => setHovered(null)}>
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
                      className={`tile r${c.rarity} ${reason ? 'unavailable' : ''} ${selected === c.id ? 'selected' : ''}`}
                      title={reason ? `${c.name}: ${reason}` : c.name}
                      onClick={() => !reason && setSelected(selected === c.id ? null : c.id)}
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

        <TeamColumn side="T2" steps={view.bySide.T2.picks} view={view} selected={selected} variant={variantFor('T2')} />
      </div>

      <div className="ban-bar">
        <BonusBox side="T1" view={view} show={bonusSide === 'T1'} selected={selected} />
        <BanSlots steps={view.bySide.T1.bans} view={view} selected={selected} />
        <div className="ban-title">Bans</div>
        <BanSlots steps={view.bySide.T2.bans} view={view} selected={selected} />
        <BonusBox side="T2" view={view} show={bonusSide === 'T2'} selected={selected} />
      </div>

      <div className="host-bar">
        <button className="primary" disabled={!selected || !current} onClick={() => lockIn(selected)}>
          Lock in {selected ? CHARACTER_BY_ID.get(selected)?.name : ''}
        </button>
        <button disabled={match.log.length === 0} onClick={undo}>
          Undo
        </button>
        <span className="sep" />
        {match.clock.paused ? (
          <button onClick={() => dispatch({ type: 'clockResume', now: Date.now() })}>▶ Resume clock</button>
        ) : (
          <button onClick={() => dispatch({ type: 'clockPause', now: Date.now() })}>⏸ Pause clock</button>
        )}
        {(['T1', 'T2'] as Side[]).map((s) => (
          <span key={s} className="adjust">
            {s}
            <button className="icon" onClick={() => dispatch({ type: 'clockAdjust', side: s, deltaMs: -10_000, now: Date.now() })}>−10s</button>
            <button className="icon" onClick={() => dispatch({ type: 'clockAdjust', side: s, deltaMs: 10_000, now: Date.now() })}>+10s</button>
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
      </div>
    </div>
  );
}

// ---------- pieces ----------

function stepText(step: Step, teamName: string): string {
  const turn = step.turnSize > 1 ? ` (${step.turnPos} of ${step.turnSize})` : '';
  return `${teamName} ${KIND_LABEL[step.kind]} ${step.number}${turn}`;
}

function DraftHeader({ match, view, teamName }: { match: Match; view: DraftView; teamName: (s: Side) => string }) {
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
        <div className="team-name">{teamName('T1')}</div>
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
        <div className="team-name">{teamName('T2')}</div>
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
