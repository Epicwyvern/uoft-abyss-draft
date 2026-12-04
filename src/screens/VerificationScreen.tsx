import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import { Waiting } from '../components/Waiting';
import { MAX_LEVEL, MIN_LEVEL, type Side, type VerificationRules } from '../config/ruleset';
import { CHARACTER_BY_ID, ELEMENTS, type Character, type Element } from '../data/characters';
import { ARTIFACT_BY_ID, WEAPON_BY_ID } from '../data/equipment';
import { CharacterArt } from '../components/CharacterArt';
import { ElementIcon } from '../components/ElementIcon';
import { GIcon } from '../components/GIcon';
import { matchDraft, sideOf, type Action, type Match } from '../engine/match';
import { isHost, useRoom } from '../net/RoomContext';
import { consMatters, deriveTeam, type Loadout, type PickCost, type TeamVerification, type TeamView } from '../engine/verification';
import { catalog } from '../state/useMatch';
import { teamLabel } from './SettingsScreen';
import { DraftRecap, type Highlight } from './DraftRecap';
import { ArtifactSelect, Icon, WeaponSelect } from './SelectModals';
import './verification.css';

interface Props {
  match: Match;
  dispatch: (a: Action) => void;
}

const SIDES: Side[] = ['T1', 'T2'];

interface BoardPos {
  side: Side;
  pos: number;
}
interface Popover {
  kind: 'level' | 'cons' | 'element';
  side: Side;
  pick: number;
  x: number;
  y: number;
}
interface SelectState {
  kind: 'weapon' | 'artifact';
  side: Side;
  pick: number;
}

export function VerificationScreen({ match, dispatch }: Props) {
  const room = useRoom();
  const host = isHost(room);
  const online = room.mode !== 'local';
  const v = match.verification!;
  const rules = match.ruleset.verification;
  const sides = match.sides!;
  const { settings } = match;
  const view = useMemo(() => matchDraft(match), [match]);
  const teamName = (side: Side) => teamLabel(settings, sides[side]);
  const variantFor = (side: Side) => (settings.travelerDisplay === 'byTeam' ? (side === 'T1' ? 0 : 1) : undefined);
  const views = useMemo(
    () => ({ T1: deriveTeam(rules, v.teams.T1, catalog), T2: deriveTeam(rules, v.teams.T2, catalog) }),
    [rules, v],
  );
  const readOnly = v.locked;

  const mySide = room.team ? sideOf(match, room.team) : null;
  // A team works on its own lineup alone until the host confirms it; then it sees the full board.
  const ownOnly = room.mode === 'team' && !!mySide && !v.teams[mySide].confirmed;
  const shownSides: Side[] = ownOnly ? [mySide!] : SIDES;
  const hidden = (side: Side) => room.hiddenLineups.includes(side);
  /** Who may edit this side's lineup right now. */
  const canEdit = (side: Side): boolean => {
    if (readOnly || hidden(side)) return false;
    if (room.mode === 'local') return true;
    if (room.mode === 'console') return true; // the authority refuses what's not allowed
    if (room.mode === 'team') return side === mySide && !v.teams[side].submitted && !v.teams[side].confirmed;
    return false;
  };

  const [swapSrc, setSwapSrc] = useState<BoardPos | null>(null);
  const [drag, setDrag] = useState<BoardPos | null>(null);
  const [dropPos, setDropPos] = useState<BoardPos | null>(null);
  const [highlight, setHighlight] = useState<Highlight | null>(null);
  const [popover, setPopover] = useState<Popover | null>(null);
  const [select, setSelect] = useState<SelectState | null>(null);

  // Esc closes the innermost thing: a select modal, then a popover, then a pending swap.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (select) setSelect(null);
      else if (popover) setPopover(null);
      else setSwapSrc(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [select, popover]);

  // Teams send requests (always for their own side); the host dispatches directly.
  const setLoadout = (side: Side, pick: number, patch: Partial<Omit<Loadout, 'characterId'>>) =>
    host ? dispatch({ type: 'setLoadout', side, pick, patch }) : room.send({ type: 'setLoadout', pick, patch });

  const swap = (side: Side, a: number, b: number) =>
    host ? dispatch({ type: 'swapPicks', side, a, b }) : room.send({ type: 'swapPicks', a, b });

  const swapPlayers = (side: Side) => (host ? dispatch({ type: 'swapChamberPlayers', side }) : room.send({ type: 'swapChamberPlayers' }));

  /** The buttons under a team's lineup, by who's looking. */
  const footer = (side: Side): ReactNode => {
    const t = v.teams[side];
    const tv = views[side];
    if (room.mode === 'local') {
      return (
        <button className={t.confirmed ? '' : 'primary'} disabled={readOnly || (!t.confirmed && !tv.canConfirm)} onClick={() => dispatch({ type: 'confirmTeam', side, confirmed: !t.confirmed })}>
          {t.confirmed ? 'Unconfirm' : `Confirm ${teamName(side)}`}
        </button>
      );
    }
    if (room.mode === 'console') {
      if (t.confirmed) return <button disabled={readOnly} onClick={() => dispatch({ type: 'confirmTeam', side, confirmed: false })}>Unconfirm</button>;
      if (!t.submitted) {
        return (
          <button disabled={readOnly} title="Emergency only: submits the lineup as it stands" onClick={() => dispatch({ type: 'setSubmitted', side, submitted: true })}>
            Force submit
          </button>
        );
      }
      return (
        <>
          <button className="primary" disabled={readOnly || !tv.canConfirm} onClick={() => dispatch({ type: 'confirmTeam', side, confirmed: true })}>
            Confirm {teamName(side)}
          </button>
          <button disabled={readOnly} title="Return the lineup to the team for changes" onClick={() => dispatch({ type: 'setSubmitted', side, submitted: false })}>
            Send back
          </button>
        </>
      );
    }
    if (room.mode === 'team' && side === mySide) {
      if (t.confirmed) return null;
      if (t.submitted) {
        return <button onClick={() => room.send({ type: 'submitLineup', submitted: false })}>Take back to edit</button>;
      }
      return (
        <button className="primary" disabled={!tv.canConfirm || room.paused} onClick={() => room.send({ type: 'submitLineup', submitted: true })}>
          Submit lineup
        </button>
      );
    }
    return null;
  };

  /** Online status line under a team's lineup. */
  const status = (side: Side): ReactNode => {
    if (!online) return null;
    const t = v.teams[side];
    if (t.confirmed) return 'Confirmed by the host';
    if (t.submitted) return room.mode === 'team' && side === mySide ? <Waiting>Submitted. Waiting for the host to confirm</Waiting> : 'Submitted';
    if (hidden(side)) return `Hidden until ${teamName(side)} submits`;
    return room.mode === 'team' && side === mySide ? null : 'Not submitted yet';
  };

  const onSwapButton = (side: Side, pos: number) => {
    if (swapSrc && swapSrc.side === side && swapSrc.pos !== pos) {
      swap(side, swapSrc.pos, pos);
      setSwapSrc(null);
    } else {
      setSwapSrc(swapSrc?.side === side && swapSrc.pos === pos ? null : { side, pos });
    }
  };

  const openPopover = (kind: Popover['kind'], side: Side, pick: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setPopover({ kind, side, pick, x: r.left, y: r.bottom + 6 });
  };

  const bothConfirmed = v.teams.T1.confirmed && v.teams.T2.confirmed;

  const selectChar = select ? CHARACTER_BY_ID.get(v.teams[select.side].loadouts[select.pick]!.characterId) : undefined;
  const selectLoadout = select ? v.teams[select.side].loadouts[select.pick] : undefined;

  return (
    <div className={`verify mode-${room.mode}`}>
      <header className="v-top">
        <h1>Team Verification</h1>
        <div className="v-top-mid">
          {settings.matchLabel && <span className="v-label">{settings.matchLabel}</span>}
          {(host || ownOnly) && (
            <span className="muted small">
              Drag a card onto another to swap · click the level and C badges · click the weapon and artifact tiles
            </span>
          )}
        </div>
        {host && (
          <button disabled={readOnly} title={readOnly ? 'Unlock the lineups first' : 'Lineups are kept'} onClick={() => dispatch({ type: 'backToDraft' })}>
            <GIcon name="arrowLeft" /> Back to draft
          </button>
        )}
      </header>

      <div className={`v-board ${ownOnly ? 'single' : ''}`}>
        {shownSides.map((side) => (
          <TeamPanel
            key={side}
            side={side}
            name={teamName(side)}
            players={settings.teams[sides[side]].players}
            team={v.teams[side]}
            tv={views[side]}
            rules={rules}
            readOnly={!canEdit(side)}
            hidden={hidden(side)}
            you={side === mySide}
            status={status(side)}
            footer={footer(side)}
            variant={variantFor(side)}
            swapSrc={swapSrc}
            dropPos={dropPos}
            highlight={highlight}
            onSwapButton={onSwapButton}
            onSwapPlayers={() => swapPlayers(side)}
            onPopover={openPopover}
            onSelect={(kind, pick) => setSelect({ kind, side, pick })}
            drag={{
              start: (pos) => setDrag({ side, pos }),
              end: () => {
                setDrag(null);
                setDropPos(null);
              },
              over: (pos) => {
                if (!drag || drag.side !== side) return false;
                if (dropPos?.side !== side || dropPos.pos !== pos) setDropPos({ side, pos });
                return true;
              },
              drop: (pos) => {
                if (drag && drag.side === side) swap(side, drag.pos, pos);
                setDrag(null);
                setDropPos(null);
              },
              dragging: drag?.side === side ? drag.pos : null,
            }}
          />
        ))}
      </div>

      {host && <div className="v-continue">
        {readOnly ? (
          <>
            <span className="v-locked"><GIcon name="lock" /> Lineups locked</span>
            <button onClick={() => dispatch({ type: 'lockLineups', locked: false })}><GIcon name="unlock" /> Unlock</button>
          </>
        ) : (
          <button
            className="primary"
            disabled={!bothConfirmed}
            title={bothConfirmed ? 'Freeze both lineups' : 'Both teams must confirm first'}
            onClick={() => dispatch({ type: 'lockLineups', locked: true })}
          >
            Lock lineups
          </button>
        )}
        <button
          className="primary"
          disabled={!readOnly}
          title={readOnly ? '' : 'Lock the lineups first'}
          onClick={() => dispatch({ type: 'startClearTimes' })}
        >
          {match.clearTimes ? 'Back to Clear Times' : 'Continue to Clear Times'}
        </button>
      </div>}
      {!host && readOnly && <div className="v-continue"><span className="v-locked"><GIcon name="lock" /> Lineups locked</span></div>}

      <DraftRecap
        view={view}
        snakeLength={match.ruleset.draftOrder.length}
        teamName={teamName}
        variantFor={variantFor}
        highlight={highlight}
        onHighlight={setHighlight}
      />

      {popover && (
        <PopoverMenu
          popover={popover}
          rules={rules}
          loadout={v.teams[popover.side].loadouts[popover.pick]!}
          onClose={() => setPopover(null)}
          onPick={(patch) => {
            setLoadout(popover.side, popover.pick, patch);
            setPopover(null);
          }}
        />
      )}

      {select && selectChar && selectLoadout && select.kind === 'weapon' && (
        <WeaponSelect
          char={selectChar}
          loadout={selectLoadout}
          rules={rules}
          onClose={() => setSelect(null)}
          onEquip={(weapon) => {
            setLoadout(select.side, select.pick, { weapon });
            setSelect(null);
          }}
          onRefine={(refinement) =>
            selectLoadout.weapon && setLoadout(select.side, select.pick, { weapon: { ...selectLoadout.weapon, refinement } })
          }
        />
      )}
      {select && selectChar && selectLoadout && select.kind === 'artifact' && (
        <ArtifactSelect
          char={selectChar}
          loadout={selectLoadout}
          onClose={() => setSelect(null)}
          onSet={(artifacts) => {
            setLoadout(select.side, select.pick, { artifacts });
            setSelect(null);
          }}
        />
      )}
    </div>
  );
}

// ---------- team panel ----------

interface DragHandlers {
  start: (pos: number) => void;
  end: () => void;
  /** Returns true when this position accepts the drop. */
  over: (pos: number) => boolean;
  drop: (pos: number) => void;
  dragging: number | null;
}

interface TeamPanelProps {
  side: Side;
  name: string;
  players: string[];
  team: TeamVerification;
  tv: TeamView;
  rules: VerificationRules;
  readOnly: boolean;
  /** Online: this viewer can't see the lineup yet; the cards show defaults under an overlay. */
  hidden: boolean;
  /** This is the viewing team's own lineup. */
  you: boolean;
  status: ReactNode;
  footer: ReactNode;
  variant: number | undefined;
  swapSrc: BoardPos | null;
  dropPos: BoardPos | null;
  highlight: Highlight | null;
  onSwapButton: (side: Side, pos: number) => void;
  onSwapPlayers: () => void;
  onPopover: (kind: Popover['kind'], side: Side, pick: number, el: HTMLElement) => void;
  onSelect: (kind: SelectState['kind'], pick: number) => void;
  drag: DragHandlers;
}

function TeamPanel(props: TeamPanelProps) {
  const { side, name, players, team, tv, rules, readOnly, hidden } = props;
  // Mirrored heights: the inner chambers (T1 Chamber 2, T2 Chamber 1) sit low and line up.
  const lowIndex = side === 'T1' ? 1 : 0;
  const playerName = (c: number) => {
    const i = team.chamberPlayers[c] ?? c;
    return players[i]?.trim() || `Player ${i + 1}`;
  };
  const shown = tv.errors.slice(0, 2).join(' · ') + (tv.errors.length > 2 ? ` · +${tv.errors.length - 2} more` : '');

  return (
    <section className={`v-team ${side} ${hidden ? 'hidden' : ''}`}>
      <div className="v-team-head">
        <div className={`v-check ${team.confirmed ? 'on' : ''}`} title={team.confirmed ? 'Confirmed' : 'Not confirmed'}>
          <GIcon name="check" />
        </div>
        <div>
          <div className="v-team-name">
            {name}
            {props.you && <span className="you-tag">you</span>}
          </div>
          <div className="v-costline">
            {hidden ? '—' : `Character costs ${tv.characterCost} · Weapon costs ${tv.weaponCost}`}
          </div>
        </div>
        <div className={`v-total ${!hidden && tv.over ? 'over' : ''}`}>
          {hidden ? '?' : tv.total} / {rules.costCapPerTeam}
          <small>team</small>
        </div>
      </div>

      <div className="v-chambers-wrap">
      {hidden && (
        <div className="v-hidden-overlay">
          <div>
            <b>Lineup hidden</b>
            <span>Revealed when {name} submits</span>
          </div>
        </div>
      )}
      <div className="v-chambers" style={{ gridTemplateColumns: `repeat(${tv.chambers.length}, 1fr)` }}>
        {tv.chambers.map((ch) => (
          <div key={ch.index} className={`v-chamber ${ch.index === lowIndex ? 'low' : ''} ${ch.over ? 'over' : ''}`}>
            <div className="v-ch-head">
              <div className="v-ch-title">
                Chamber {ch.index + 1} <span>· {playerName(ch.index)}</span>
                {ch.index === 0 && tv.chambers.length > 1 && (
                  <button className="v-mini" disabled={readOnly} title="Swap players between chambers" onClick={props.onSwapPlayers}>
                    <GIcon name="swap" />
                  </button>
                )}
              </div>
              <div className={`v-chip ${ch.over ? 'over' : ''}`}>
                {ch.cost} / {rules.costCapPerChamber}
              </div>
            </div>
            <div className="v-cols" style={{ gridTemplateColumns: `repeat(${rules.charactersPerChamber}, 1fr)` }}>
              {ch.picks.map((pick, i) => (
                <Column key={pick} {...props} pick={pick} pos={ch.positions[i]!} cost={tv.costs[pick]!} />
              ))}
            </div>
          </div>
        ))}
      </div>

      </div>

      <div className="v-foot">
        {props.footer}
        {props.status && <span className={`v-status ${team.confirmed ? 'ok' : team.submitted ? 'sub' : ''}`}>{props.status}</span>}
        {!hidden && !team.confirmed && (
          <div className="v-reason" title={tv.errors.join('\n')}>
            {shown}
          </div>
        )}
      </div>
    </section>
  );
}

// ---------- one character column ----------

function Column(props: TeamPanelProps & { pick: number; pos: number; cost: PickCost }) {
  const { side, team, pick, pos, cost, readOnly, variant, swapSrc, dropPos, highlight, drag } = props;
  const loadout = team.loadouts[pick]!;
  const char = CHARACTER_BY_ID.get(loadout.characterId);
  if (!char) return <div className="v-col" />;

  const isSrc = swapSrc?.side === side && swapSrc.pos === pos;
  const isHl = highlight?.side === side && highlight.pick === pick;
  const isDrop = dropPos?.side === side && dropPos.pos === pos && drag.dragging !== pos;
  const consUnset = loadout.cons === null;
  const element = loadout.element ?? char.element;

  const act = (kind: Popover['kind']) => (e: ReactMouseEvent<HTMLElement>) => {
    e.stopPropagation();
    if (!readOnly) props.onPopover(kind, side, pick, e.currentTarget);
  };

  return (
    <div
      className={`v-col ${isSrc ? 'swap-src' : ''} ${isHl ? 'hl' : ''} ${drag.dragging === pos ? 'dragging' : ''} ${isDrop ? 'drop' : ''}`}
      draggable={!readOnly}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(pos));
        drag.start(pos);
      }}
      onDragEnd={drag.end}
      onDragOver={(e) => drag.over(pos) && e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        drag.drop(pos);
      }}
    >
      <div className={`v-card r${char.rarity}`}>
        <CharacterArt char={char} kind="gachaCard" variant={variant} lazy={false} />
        <div className="v-shade" />
        {char.elementSelectable ? (
          <button
            className={`v-el ${loadout.element ? '' : 'unset'}`}
            title={loadout.element ? `${element} (click to change)` : 'Choose an element'}
            onClick={act('element')}
            disabled={readOnly}
          >
            <ElementIcon element={element} />
          </button>
        ) : (
          <ElementIcon element={element} className="v-el" />
        )}
        <span className="v-cost" title="character + weapon">
          {cost.character}+{cost.weapon}
        </span>
        {!readOnly && (
          <button className="v-swapbtn" title="Swap with another card" onClick={() => props.onSwapButton(side, pos)}>
            <GIcon name="swap" />
          </button>
        )}
        <div className="v-name">{char.name}</div>
        <div className="v-badges">
          <button className="v-badge" title="Level" onClick={act('level')} disabled={readOnly}>
            {loadout.level}
          </button>
          <button
            className={`v-badge ${consUnset ? 'unset' : ''}`}
            title={consMatters(char) ? 'Constellation' : 'Constellation (no effect on cost)'}
            onClick={act('cons')}
            disabled={readOnly}
          >
            {consUnset ? 'C?' : `C${loadout.cons}`}
          </button>
        </div>
      </div>
      <div className="v-tiles">
        <WeaponTile loadout={loadout} disabled={readOnly} onClick={() => props.onSelect('weapon', pick)} />
        <ArtifactTile loadout={loadout} disabled={readOnly} onClick={() => props.onSelect('artifact', pick)} />
      </div>
    </div>
  );
}

function WeaponTile({ loadout, disabled, onClick }: { loadout: Loadout; disabled: boolean; onClick: () => void }) {
  const w = loadout.weapon ? WEAPON_BY_ID.get(loadout.weapon.weaponId) : undefined;
  if (!w || !loadout.weapon) {
    return (
      <button className="v-tile empty req" title="Weapon (required)" disabled={disabled} onClick={onClick}>
        <GIcon name="plus" />
      </button>
    );
  }
  return (
    <button className={`v-tile r${w.rarity}`} title={`${w.name} R${loadout.weapon.refinement}`} disabled={disabled} onClick={onClick}>
      <Icon assetName={w.assetName} name={w.name} />
      <span className="v-br">R{loadout.weapon.refinement}</span>
    </button>
  );
}

function ArtifactTile({ loadout, disabled, onClick }: { loadout: Loadout; disabled: boolean; onClick: () => void }) {
  const a = loadout.artifacts;
  if (!a) {
    return (
      <button className="v-tile empty" title="Artifacts (optional)" disabled={disabled} onClick={onClick}>
        <GIcon name="plus" />
      </button>
    );
  }
  if (a.kind === 'fourPiece') {
    const set = ARTIFACT_BY_ID.get(a.setId);
    return (
      <button className={`v-tile r${Math.min(set?.maxRarity ?? 5, 5)}`} title={`4pc ${set?.name ?? a.setId}`} disabled={disabled} onClick={onClick}>
        {set && <Icon assetName={set.assetName} name={set.name} />}
        <span className="v-br">4</span>
      </button>
    );
  }
  const [s1, s2] = a.setIds.map((id) => ARTIFACT_BY_ID.get(id));
  return (
    <button className="v-tile r5" title={`2pc ${s1?.name} + 2pc ${s2?.name}`} disabled={disabled} onClick={onClick}>
      <div className="v-split">
        {s1 && <Icon className="a" assetName={s1.assetName} name={s1.name} />}
        {s2 && <Icon className="b" assetName={s2.assetName} name={s2.name} />}
      </div>
      <span className="v-br">2+2</span>
    </button>
  );
}

// ---------- level / constellation / element popover ----------

function PopoverMenu(props: {
  popover: Popover;
  rules: VerificationRules;
  loadout: Loadout;
  onPick: (patch: Partial<Omit<Loadout, 'characterId'>>) => void;
  onClose: () => void;
}) {
  const { popover, rules, loadout, onPick, onClose } = props;
  const char = CHARACTER_BY_ID.get(loadout.characterId) as Character;
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CSSProperties>({ left: popover.x, top: popover.y, visibility: 'hidden' });

  // Keep it on screen: flip above the badge if it would run off the bottom.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const left = Math.max(8, Math.min(popover.x, innerWidth - el.offsetWidth - 8));
    const top = popover.y + el.offsetHeight > innerHeight - 8 ? popover.y - el.offsetHeight - 40 : popover.y;
    setPos({ left, top });
  }, [popover]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && onClose();
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [onClose]);

  let title = '';
  let items: { key: string; label: string; sub?: string; cur: boolean; no?: boolean; patch: Partial<Loadout>; icon?: Element }[] = [];
  if (popover.kind === 'level') {
    title = 'Level';
    items = rules.levels.map((n) => ({ key: String(n), label: String(n), cur: loadout.level === n, patch: { level: n } }));
  } else if (popover.kind === 'cons') {
    title = 'Constellation (cost)';
    items = char.costByCons.map((c, n) => ({
      key: String(n),
      label: `C${n}`,
      sub: c === null ? undefined : String(c),
      cur: loadout.cons === n,
      no: c === null,
      patch: { cons: n },
    }));
  } else {
    title = 'Element';
    items = ELEMENTS.map((el: Element) => ({ key: el, label: el, cur: loadout.element === el, patch: { element: el }, icon: el }));
  }

  return (
    <div ref={ref} className="v-pop" style={pos}>
      <div className="v-pop-lbl">{title}</div>
      {items.map((it) => (
        <button
          key={it.key}
          className={`${it.cur ? 'cur' : ''} ${it.no ? 'no' : ''}`}
          disabled={it.no}
          title={it.no ? 'Not permitted' : undefined}
          onClick={() => onPick(it.patch)}
        >
          {it.icon && <ElementIcon element={it.icon} className="v-dot" />}
          {it.label}
          {it.sub !== undefined && <small>{it.sub}</small>}
        </button>
      ))}
      {popover.kind === 'level' && <CustomLevel level={loadout.level} onPick={(level) => onPick({ level })} />}
    </div>
  );
}

/** Any level 1–100, for levels between the ruleset's breakpoints. Enter applies it. */
function CustomLevel({ level, onPick }: { level: number; onPick: (level: number) => void }) {
  const [text, setText] = useState(String(level));
  const n = Number(text);
  const ok = Number.isInteger(n) && n >= MIN_LEVEL && n <= MAX_LEVEL;
  return (
    <form
      className="v-pop-custom"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onPick(n);
      }}
    >
      <input
        type="number"
        min={MIN_LEVEL}
        max={MAX_LEVEL}
        value={text}
        aria-label="Custom level"
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" disabled={!ok}>Set</button>
    </form>
  );
}
