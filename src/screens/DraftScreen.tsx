import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Waiting } from '../components/Waiting';
import type { Side } from '../config/ruleset';
import { playSfx } from '../audio/sfx';
import { prefetchVoice, stopVoice } from '../audio/voice';
import { PRESENTATION, useVoicePrefs } from '../config/presentation';
import { CHARACTERS, CHARACTER_BY_ID, ELEMENTS, type Character, type Element } from '../data/characters';
import { preloadCharacterArt, twinArt } from '../assets';
import { CharacterArt } from '../components/CharacterArt';
import { CutIn } from '../components/CutIn';
import { ElementIcon } from '../components/ElementIcon';
import { GIcon } from '../components/GIcon';
import { SoundMenu } from '../components/SoundMenu';
import { lineFor, voiceUrlFor } from '../data/quotes';
import { unavailableReason, type DraftView, type Entry, type Step, type StepKind } from '../engine/draft';
import { clockRemaining, matchDraft, sideOf, twinLead, type Action, type Match } from '../engine/match';
import { formatClock, useNow } from '../hooks/useNow';
import { isHost, useRoom } from '../net/RoomContext';
import { serverNow } from '../net/time';
import { teamLabel } from './SettingsScreen';
import './draft.css';

interface Props {
  match: Match;
  dispatch: (a: Action) => void;
}

const KIND_LABEL: Record<StepKind, string> = { ban: 'Ban', pick: 'Pick', joker: 'Joker Ban', extra: 'Extra Ban' };
// Omni (Traveler) first: it belongs to every element.
const ELEMENT_ORDER: Record<string, number> = { Omni: -1, ...Object.fromEntries(ELEMENTS.map((e, i) => [e, i])) };
const SIDE_LABEL: Record<Side, string> = { T1: 'Team 1', T2: 'Team 2' };

const SORTED: Character[] = [...CHARACTERS].sort(
  (a, b) =>
    (ELEMENT_ORDER[a.element] ?? 0) - (ELEMENT_ORDER[b.element] ?? 0) ||
    b.rarity - a.rarity ||
    a.name.localeCompare(b.name),
);

/** What has happened to a character so far, for the marks on its grid tile. */
interface TileState {
  pickedBy: Side[];
  banned: boolean;
  jokerBy: Side | null;
}

function tileStates(entries: Entry[]): Map<string, TileState> {
  const map = new Map<string, TileState>();
  for (const e of entries) {
    const s = map.get(e.characterId) ?? { pickedBy: [], banned: false, jokerBy: null };
    if (e.step.kind === 'pick') s.pickedBy.push(e.step.side);
    else if (e.step.kind === 'joker') s.jokerBy = e.step.side;
    else s.banned = true;
    map.set(e.characterId, s);
  }
  return map;
}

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

  useEffect(() => preloadCharacterArt(), []);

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

  // ---- cut-ins: one per lock-in seen live (never on load, a reconnect or an undo) ----
  const [cut, setCut] = useState<number | null>(null);
  const seen = useRef(match.log.length);
  useEffect(() => {
    const n = match.log.length;
    if (n === seen.current + 1) setCut(n - 1);
    else if (n <= seen.current) {
      setCut(null);
      stopVoice(); // undone: the line no longer applies
    }
    seen.current = n;
  }, [match.log.length]);
  const endCut = useCallback(() => setCut(null), []);
  const cutEntry = cut !== null ? view.entries[cut] : undefined;

  const tiles = useMemo(() => tileStates(view.entries), [view.entries]);
  const reasonFor = (c: Character) => (current ? unavailableReason(c, current, view.entries) : 'Draft complete');

  const visible = SORTED.filter(
    (c) =>
      (filter === 'All' || c.element === filter || c.element === 'Omni') &&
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

  // Keyboard: Enter = select first match / lock in, Esc = clear (and dismiss a cut-in), Ctrl+Z = undo (host).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (!host) return;
        e.preventDefault();
        undo();
      } else if (e.key === 'Escape') {
        setCut(null);
        stopVoice();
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
  // Traveler art: per pick (its twin can be flipped), or the side's default for bans.
  const artFor = (step: Step) => twinArt(settings.travelerDisplay, twinLead(match, step));
  const variantFor = (side: Side) => twinArt(settings.travelerDisplay, side === 'T1' ? 0 : 1).variant;
  const canFlip = (side: Side) => host || (room.mode === 'team' && mySide === side);
  const flipTwin = (step: number, twin: number) => {
    if (host) dispatch({ type: 'setTwin', step, twin });
    else room.send({ type: 'setTwin', step, twin });
  };
  const selectedName = selected ? CHARACTER_BY_ID.get(selected)?.name : undefined;

  // Fetch the voice line for the character about to be locked in, so it plays without a gap.
  const voice = useVoicePrefs();
  const previewChar = preview ? CHARACTER_BY_ID.get(preview) : undefined;
  useEffect(() => {
    if (!previewChar || !current || voice.muted) return;
    prefetchVoice(voiceUrlFor(previewChar, lineFor(previewChar, current.kind, current.index), current.index, voice.lang, twinLead(match, current)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewChar, current?.index, voice.muted, voice.lang]);

  const cutIn =
    cutEntry ? (
      <CutIn
        key={cut}
        characterId={cutEntry.characterId}
        step={cutEntry.step}
        teamName={teamName(cutEntry.step.side)}
        {...artFor(cutEntry.step)}
        onDone={endCut}
      />
    ) : null;

  return (
    <div className={`draft mode-${room.mode} ${current ? `turn-${current.side}` : 'done'}`}>
      <DraftHeader match={match} view={view} teamName={teamName} you={mySide} myTurn={myTurn} />

      <div className="draft-body">
        <TeamColumn side="T1" steps={view.bySide.T1.picks} view={view} selected={preview} artFor={artFor} canFlip={canFlip('T1')} onFlip={flipTwin} />

        <main className="pane">
          {focusCharacter && !view.complete && (
            <div className="pane-splash" key={focusCharacter.id}>
              <CharacterArt char={focusCharacter} kind="splash" {...(current ? artFor(current) : {})} />
            </div>
          )}
          {view.complete ? (
            <div className="complete-banner">
              <div className="kicker">Spiral Abyss</div>
              <h2 className="display">Draft Complete</h2>
              <div className="g-rule" />
              <p className="matchup">
                <span className="T1">{teamName('T1')}</span>
                <i>vs</i>
                <span className="T2">{teamName('T2')}</span>
              </p>
              {host ? (
                <button className="primary big" onClick={() => dispatch({ type: 'startVerification' })}>
                  <span>
                    {match.verification ? 'Back to Team Verification' : 'Continue to Team Verification'}
                    {match.verification && <small>Arrangements and loadouts are kept; changed picks start fresh</small>}
                  </span>
                </button>
              ) : (
                <p className="muted">Team Verification starts when the host is ready.</p>
              )}
            </div>
          ) : (
            <>
              {room.mode !== 'broadcast' && (
                <div className="pane-tools">
                  <label className="search">
                    <GIcon name="search" />
                    <input
                      ref={searchRef}
                      autoFocus={canAct}
                      placeholder={canAct ? 'Search characters' : 'Search'}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    {canAct && (
                      <span className="search-hint">
                        <kbd>Enter</kbd> select · lock in &nbsp; <kbd>Esc</kbd> clear
                      </span>
                    )}
                  </label>
                  <div className="el-filters" role="radiogroup" aria-label="Element">
                    <button className={`el-btn all ${filter === 'All' ? 'active' : ''}`} onClick={() => setFilter('All')}>
                      All
                    </button>
                    {ELEMENTS.map((el) => (
                      <button
                        key={el}
                        className={`el-btn el-${el} ${filter === el ? 'active' : ''}`}
                        title={el}
                        aria-label={el}
                        onClick={() => setFilter(filter === el ? 'All' : el)}
                      >
                        <ElementIcon element={el} />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className={`grid ${canAct ? '' : 'readonly'}`} onMouseLeave={() => setHovered(null)}>
                {visible.map((c) => {
                  const reason = reasonFor(c);
                  const t = tiles.get(c.id);
                  const multi = c.maxPerTeam > 1 && current?.kind === 'pick';
                  const owned = multi ? (t?.pickedBy.filter((s) => s === current!.side).length ?? 0) : 0;
                  const pickedBy = t?.pickedBy[0];
                  return (
                    <button
                      key={c.id}
                      className={`tile r${c.rarity} ${reason ? 'unavailable' : ''} ${preview === c.id ? 'selected' : ''} ${t?.banned ? 'banned' : ''}`}
                      title={reason ? `${c.name}: ${reason}` : c.name}
                      onClick={() => !reason && select(selected === c.id ? null : c.id)}
                      onDoubleClick={() => lockIn(c.id)}
                      onMouseEnter={() => setHovered(c.id)}
                    >
                      <div className="tile-art">
                        <CharacterArt char={c} kind="card" />
                      </div>
                      <ElementIcon element={c.element} className="tile-el" />
                      {t?.jokerBy && <span className={`tile-tag joker ${t.jokerBy}`}>Joker · {t.jokerBy}</span>}
                      {!t?.jokerBy && pickedBy && !multi && <span className={`tile-tag ${pickedBy}`}>{pickedBy}</span>}
                      {multi && <span className="tile-tag count">{owned}/{c.maxPerTeam}</span>}
                      <span className="tile-name">{c.name}</span>
                    </button>
                  );
                })}
                {visible.length === 0 && <div className="grid-empty">No character matches “{search}”</div>}
              </div>
            </>
          )}
        </main>

        <TeamColumn side="T2" steps={view.bySide.T2.picks} view={view} selected={preview} artFor={artFor} canFlip={canFlip('T2')} onFlip={flipTwin} />
      </div>

      <div className="ban-bar">
        <div className="ban-side T1">
          {bonusSide === 'T1' && <BonusBox side="T1" view={view} selected={preview} variant={variantFor('T1')} />}
          <BanSlots steps={view.bySide.T1.bans} view={view} selected={preview} variant={variantFor('T1')} />
        </div>
        <div className="ban-title">
          <span className="display">Bans</span>
        </div>
        <div className="ban-side T2">
          <BanSlots steps={view.bySide.T2.bans} view={view} selected={preview} variant={variantFor('T2')} />
          {bonusSide === 'T2' && <BonusBox side="T2" view={view} selected={preview} variant={variantFor('T2')} />}
        </div>
      </div>

      {room.mode === 'team' && !view.complete && (
        <div className={`action-bar team-bar ${myTurn ? 'mine' : ''} ${current?.side ?? ''}`}>
          <span className="turn-note">
            {room.paused ? (
              'Paused by the host'
            ) : myTurn && current ? (
              <>
                <b>Your turn</b> · {KIND_LABEL[current.kind]} {current.number}
                {current.turnSize > 1 ? ` (${current.turnPos} of ${current.turnSize})` : ''} · click a character, then lock in
              </>
            ) : current ? (
              <Waiting>Waiting for {teamName(current.side)}</Waiting>
            ) : (
              ''
            )}
          </span>
          <button className="primary big lock" data-sfx="lock" disabled={!myTurn || !selected} onClick={() => lockIn(selected)}>
            {current && myTurn ? `${KIND_LABEL[current.kind]}${selectedName ? ` ${selectedName}` : ''}` : 'Lock in'}
          </button>
          <SoundMenu />
        </div>
      )}

      {room.mode === 'broadcast' && <SoundMenu floating />}

      {host && (
        <div className="action-bar host-bar">
          <div className="hb-group">
            <button className="primary lock" data-sfx="lock" disabled={!selected || !current} onClick={() => lockIn(selected)}>
              {current ? `${KIND_LABEL[current.kind]}${selectedName ? ` ${selectedName}` : ''}` : 'Lock in'}
            </button>
            <button disabled={match.log.length === 0} onClick={undo} title="Undo the last step (Ctrl+Z)">
              <GIcon name="undo" /> Undo
            </button>
          </div>
          <div className="hb-group">
            {/* Online, the console bar's Pause covers the clocks and team input together. */}
            {room.mode === 'local' &&
              (match.clock.paused ? (
                <button onClick={() => dispatch({ type: 'clockResume', now: serverNow() })}>
                  <GIcon name="play" /> Resume clock
                </button>
              ) : (
                <button onClick={() => dispatch({ type: 'clockPause', now: serverNow() })}>
                  <GIcon name="pause" /> Pause clock
                </button>
              ))}
            {(['T1', 'T2'] as Side[]).map((s) => (
              <span key={s} className={`adjust ${s}`}>
                <span className="adjust-label">{teamName(s)}</span>
                <button className="icon" onClick={() => dispatch({ type: 'clockAdjust', side: s, deltaMs: -10_000, now: serverNow() })}>
                  −10s
                </button>
                <button className="icon" onClick={() => dispatch({ type: 'clockAdjust', side: s, deltaMs: 10_000, now: serverNow() })}>
                  +10s
                </button>
              </span>
            ))}
          </div>
          <div className="hb-group">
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
                <button className="ghost" onClick={() => setConfirm('reset')}>Reset draft</button>
                <button className="ghost" onClick={() => setConfirm('new')}>New match</button>
              </>
            )}
            <SoundMenu />
          </div>
        </div>
      )}

      {cutIn}
    </div>
  );
}

// ---------- pieces ----------

/** Clock digits in fixed-width cells, so the time doesn't jitter as it counts down. */
function Digits({ text }: { text: string }) {
  return (
    <span className="digits">
      {[...text].map((ch, i) => (
        <span key={i} className={ch === ':' ? 'colon' : 'd'}>
          {ch}
        </span>
      ))}
    </span>
  );
}

function DraftHeader(props: { match: Match; view: DraftView; teamName: (s: Side) => string; you: Side | null; myTurn: boolean }) {
  const { match, view, teamName, you, myTurn } = props;
  const now = useNow(match.clock.runningSide !== null);
  const sides = match.sides!;
  const total = match.ruleset.timers.perTeamSeconds * 1000;
  const players = (side: Side) => match.settings.teams[sides[side]].players.filter((p) => p.trim());
  const cur = view.current;

  // The clock sound plays once as the running team's time bank drops past the warning mark.
  const runSide = match.clock.paused ? null : match.clock.runningSide;
  const runLeft = runSide ? clockRemaining(match.clock, runSide, now) : 0;
  const lastLeft = useRef<Partial<Record<Side, number>>>({});
  useEffect(() => {
    if (!runSide) return;
    const warn = PRESENTATION.sfx.clockWarnSeconds * 1000;
    const prev = lastLeft.current[runSide];
    lastLeft.current[runSide] = runLeft;
    if (prev !== undefined && prev > warn && runLeft <= warn && runLeft > 0) playSfx('clock');
  }, [runSide, runLeft]);

  const plate = (side: Side) => {
    const left = clockRemaining(match.clock, side, now);
    const running = match.clock.runningSide === side;
    const active = cur?.side === side;
    return (
      <div className={`team-plate ${side} ${active ? 'active' : ''}`}>
        <div className="tp-main">
          <div className="tp-side">
            {SIDE_LABEL[side]}
            {you === side && <span className="you-tag">you</span>}
          </div>
          <div className="team-name">{teamName(side)}</div>
          <div className="team-players">{players(side).join('  ·  ')}</div>
        </div>
        <div className={`tp-clock ${running ? 'running' : ''} ${left === 0 ? 'expired' : ''} ${match.clock.paused ? 'paused' : ''}`}>
          <Digits text={formatClock(left)} />
          <span className="tp-clock-label">{match.clock.paused && active ? 'Paused' : running ? 'On the clock' : 'Time bank'}</span>
        </div>
        <div className="tp-bar">
          <i style={{ width: `${total > 0 ? Math.min(100, (left / total) * 100) : 0}%` }} />
        </div>
      </div>
    );
  };

  return (
    <header className="draft-head">
      {plate('T1')}
      <div className="center-plate">
        <div className="match-label">{match.settings.matchLabel || 'Spiral Abyss Draft'}</div>
        {cur ? (
          <div className={`step-banner ${cur.side} ${cur.kind}`}>
            {myTurn && <span className="sb-you">Your turn</span>}
            <span className="sb-team">{teamName(cur.side)}</span>
            <span className="sb-kind">
              {KIND_LABEL[cur.kind]} {cur.number}
              {cur.turnSize > 1 && <small> · {cur.turnPos} of {cur.turnSize}</small>}
            </span>
          </div>
        ) : (
          <div className="step-banner done">
            <span className="sb-kind">Draft complete</span>
          </div>
        )}
        <StepTrack view={view} teamName={teamName} />
      </div>
      {plate('T2')}
    </header>
  );
}

/** Every step of the draft as a row of marks: diamonds for bans, circles for picks. */
function StepTrack({ view, teamName }: { view: DraftView; teamName: (s: Side) => string }) {
  const done = view.entries.length;
  return (
    <div className="step-track" aria-hidden>
      {view.steps.map((s, i) => {
        const next = view.steps[i + 1];
        const isBonus = (k: StepKind) => k === 'joker' || k === 'extra';
        // Turns are grouped; the bonus bans stand apart from the snake.
        const gap = !next ? '' : isBonus(s.kind) && !isBonus(next.kind) ? 'gap-lg' : next.side !== s.side || next.kind !== s.kind ? 'gap' : '';
        const name = view.filled(s.index) ? CHARACTER_BY_ID.get(view.filled(s.index)!)?.name : undefined;
        return (
          <i
            key={s.index}
            className={`st ${s.side} ${s.kind} ${i < done ? 'done' : ''} ${i === done ? 'now' : ''} ${gap}`}
            title={`${teamName(s.side)} ${KIND_LABEL[s.kind]} ${s.number}${name ? `: ${name}` : ''}`}
          />
        );
      })}
    </div>
  );
}

function slotState(step: Step, view: DraftView, selected: string | null) {
  const filled = view.filled(step.index);
  const isCurrent = view.current?.index === step.index;
  const preview = isCurrent && selected ? selected : undefined;
  const id = filled ?? preview;
  return { char: id ? CHARACTER_BY_ID.get(id) : undefined, isCurrent, isPreview: !filled && !!preview, filled: !!filled };
}

function TeamColumn(props: {
  side: Side;
  steps: Step[];
  view: DraftView;
  selected: string | null;
  artFor: (step: Step) => { variant?: number; lead: number };
  canFlip: boolean;
  onFlip: (step: number, twin: number) => void;
}) {
  const { side, steps, view, selected, artFor, canFlip, onFlip } = props;
  return (
    <aside className={`team-col ${side}`}>
      {steps.map((step) => {
        const { char, isCurrent, isPreview, filled } = slotState(step, view, selected);
        const art = artFor(step);
        const twins = char ? char.assetNames.length : 0;
        const next = twins > 1 ? (art.lead + 1) % twins : 0;
        return (
          <div
            key={step.index}
            className={`pick-slot ${isCurrent ? 'current' : ''} ${isPreview ? 'preview' : ''} ${filled ? 'filled' : ''} ${char ? `el-${char.element}` : ''}`}
          >
            <div className="ps-inner" key={filled ? char?.id : 'empty'}>
              {char && <PickArt char={char} />}
              <div className="ps-bust">
                {char ? <CharacterArt char={char} kind="sideBust" {...art} lazy={false} /> : <span className="ps-emblem" />}
              </div>
              <div className="ps-text">
                {!filled && <span className="ps-label">{isCurrent ? (isPreview ? 'Selecting' : 'Picking') : `Pick ${step.number}`}</span>}
                {char && (
                  <span className="ps-name">
                    <ElementIcon element={char.element} className="ps-el" />
                    <span className="ps-name-text">{char.name}</span>
                  </span>
                )}
              </div>
              {filled && char && twins > 1 && canFlip && (
                <button
                  className="ps-flip"
                  title={`Show ${twinName(char, next)} in front`}
                  aria-label={`Show ${twinName(char, next)} in front`}
                  onClick={() => onFlip(step.index, next)}
                >
                  <GIcon name="swap" />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </aside>
  );
}

/** Lumine / Aether, from the asset names (PlayerGirl / PlayerBoy). */
function twinName(char: Character, i: number): string {
  const n = char.assetNames[i] ?? '';
  return n === 'PlayerGirl' ? 'Lumine' : n === 'PlayerBoy' ? 'Aether' : char.name;
}

/** Behind a filled pick card: the character's namecard, as on their profile in the game. */
function PickArt({ char }: { char: Character }) {
  if (!char.nameCard) return null;
  return (
    <div className="ps-bg">
      <CharacterArt char={char} kind="nameCard" lazy={false} />
    </div>
  );
}

function BanSlots({ steps, view, selected, variant }: { steps: Step[]; view: DraftView; selected: string | null; variant?: number }) {
  return (
    <div className="ban-slots">
      {steps.map((step) => (
        <BanSlot key={step.index} step={step} view={view} selected={selected} variant={variant} />
      ))}
    </div>
  );
}

function BanSlot({ step, view, selected, variant, small }: { step: Step; view: DraftView; selected: string | null; variant?: number; small?: boolean }) {
  const { char, isCurrent, isPreview, filled } = slotState(step, view, selected);
  return (
    <div
      className={`ban-slot ${step.side} ${small ? 'small' : ''} ${isCurrent ? 'current' : ''} ${isPreview ? 'preview' : ''} ${filled ? 'filled' : ''}`}
      title={char ? `${KIND_LABEL[step.kind]} ${step.number}: ${char.name}` : `${KIND_LABEL[step.kind]} ${step.number}`}
    >
      {char ? (
        <div className="ban-art" key={filled ? char.id : 'preview'}>
          <CharacterArt char={char} kind="card" variant={variant} lazy={false} />
        </div>
      ) : (
        <span className="ban-num">{step.number}</span>
      )}
    </div>
  );
}

function BonusBox(props: { side: Side; view: DraftView; selected: string | null; variant?: number }) {
  const { side, view, selected, variant } = props;
  const steps = [...view.bySide[side].jokers, ...view.bySide[side].extras].sort((a, b) => a.index - b.index);
  if (!steps.length) return null;
  return (
    <div className="bonus-box">
      <div className="bonus-title">Bonus bans</div>
      <div className="bonus-slots">
        {steps.map((step) => (
          <div key={step.index} className="bonus-cell">
            <BanSlot step={step} view={view} selected={selected} variant={variant} small />
            <div className={`bonus-kind ${step.kind}`}>{step.kind === 'joker' ? 'Joker' : 'Extra'}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
