import { animate } from 'motion';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { preloadCharacterArt } from '../assets';
import { Glyph } from '../components/Glyph';
import { askConfirm } from '../components/Modal';
import { Seg } from '../components/Seg';
import { DetailCard, SettingsList, stepDir, type LastStep, type SettingGroup } from '../components/SettingsRows';
import { suggestBonus, type BonusAllocation, type TeamKey } from '../engine/bonus';
import type { MatchSettings, TeamSettings } from '../engine/match';
import { formatById } from '../formats';
import type { StageScreensProps } from '../formats/screens';
import { useRoom, type LinkViewer, type RoomLinks } from '../net/RoomContext';
import './setup.css';

/**
 * Match Setup (docs/DESIGN_GUIDELINES.md, Match Setup): the two teams, the bonus bans the rules give,
 * and Start. Rules is one level down on the same stage: the view slides to it and back. Online, the
 * same overview becomes the Connection Check, where everything set folds away and each team turns
 * into a read-only card with its link and its Joined → Ready track. Teams and the broadcast only ever
 * see the Connection Check.
 */

const TEAM_KEYS: TeamKey[] = ['A', 'B'];
const SIDE: Record<TeamKey, string> = { A: 'left', B: 'right' };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (a: string[]) => a.join(', ').replace(/, ([^,]*)$/, ' and $1');
const poss = (s: string) => s + (/s$/i.test(s) ? "'" : "'s");
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const SEP = ' · ';
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

function sized<T>(arr: T[], n: number, fill: T): T[] {
  return Array.from({ length: n }, (_, i) => (i < arr.length ? arr[i]! : fill));
}

/** A list of choices that always includes the current value, in order. */
function withCurrent(values: number[], cur: number): number[] {
  return values.includes(cur) ? values : [...values, cur].sort((a, b) => a - b);
}

type Phase = 'setup' | 'connect';
type View = 'overview' | 'rules';
type Play = 'local' | 'online';
type Viewer = 'host' | 'team' | 'broadcast';
type Val = string | number;

interface Rule {
  id: string;
  group: string;
  label: string;
  values: Val[];
  /** undefined: not known yet (Auto, before both teams' points are in). */
  value: Val | undefined;
  show: (v: Val) => string;
  set: (v: Val) => void;
  locked?: string | false;
  online?: boolean;
  desc: (v: Val | undefined) => string;
  why?: string;
}

export function MatchSetup({ match, dispatch, onGoOnline, onMenu, onEndOnline }: StageScreensProps) {
  const room = useRoom();
  const { settings, ruleset } = match;
  const viewer: Viewer = room.mode === 'team' ? 'team' : room.mode === 'broadcast' ? 'broadcast' : 'host';
  const me = room.team;
  const [hostPhase, setPhase] = useState<Phase>(room.mode === 'console' ? 'connect' : 'setup');
  const phase: Phase = viewer === 'host' ? hostPhase : 'connect';
  const [view, setView] = useState<View>('overview');
  const [localPlay, setLocalPlay] = useState<Play>('local');
  const play: Play = room.mode === 'local' ? localPlay : 'online';
  const [sel, setSel] = useState('clock');
  const last = useRef<LastStep | null>(null);
  /** Manual counts kept while "Goes to" is Nobody, so picking a team again brings them back. */
  const keptCounts = useRef<{ joker: number; extra: number } | null>(null);
  const editable = viewer === 'host' && phase === 'setup';

  // Warm the cache while the match is set up, so the draft's art and cut-ins are instant.
  useEffect(() => preloadCharacterArt(), []);

  // ---------- teams ----------
  const update = (patch: Partial<MatchSettings>) => dispatch({ type: 'updateSettings', settings: { ...settings, ...patch } });
  const updateTeam = (k: TeamKey, patch: Partial<TeamSettings>) =>
    update({ teams: { ...settings.teams, [k]: { ...settings.teams[k], ...patch } } });
  const n = ruleset.playersPerTeam;
  const players = (k: TeamKey) => sized(settings.teams[k].players, n, '');
  const points = (k: TeamKey) => sized(settings.teams[k].points, n, null);
  const nameOf = (k: TeamKey) => settings.teams[k].name.trim();
  const label = (k: TeamKey) => nameOf(k) || `the ${SIDE[k]} team`;
  const Label = (k: TeamKey) => nameOf(k) || `The ${SIDE[k]} team`;
  // A total only once every player's points are in.
  const total = (k: TeamKey) => {
    const p = points(k);
    return p.every((x) => x !== null) ? p.reduce<number>((a, b) => a + (b ?? 0), 0) : null;
  };
  const tA = total('A');
  const tB = total('B');

  // ---------- bonus bans ----------
  const auto = tA !== null && tB !== null ? suggestBonus(tA, tB, ruleset.bonusBanTable) : null;
  const manual = settings.bonusMode === 'manual';
  const bonus: BonusAllocation | null = manual ? settings.bonus : auto;
  const setBonus = (b: Partial<BonusAllocation>) => update({ bonus: { ...settings.bonus, ...b } });
  const minDiff = Math.min(...ruleset.bonusBanTable.map((t) => t.minDiff));

  // ---------- what's missing ----------
  const missing: { k: TeamKey | 'both' | 'rules'; text: string }[] = [];
  {
    const per: { k: TeamKey; parts: string[] }[] = [];
    for (const k of TEAM_KEYS) {
      const parts: string[] = [];
      if (!nameOf(k)) parts.push('team name');
      const noName = players(k).filter((p) => !p.trim()).length;
      if (noName) parts.push(noName > 1 ? 'player names' : 'a player name');
      if (!manual && points(k).some((p) => p === null)) parts.push('points');
      if (parts.length) per.push({ k, parts });
    }
    // Both teams missing the same things, neither named yet: say it once.
    if (per.length === 2 && !nameOf('A') && !nameOf('B') && per[0]!.parts.join() === per[1]!.parts.join()) {
      const parts = per[0]!.parts.map((p) => (p === 'team name' ? 'team names' : p === 'a player name' ? 'player names' : p));
      missing.push({ k: 'both', text: `Both teams: ${list(parts)}` });
    } else {
      for (const { k, parts } of per) missing.push({ k, text: `${nameOf(k) || `${cap(SIDE[k])} team`}: ${list(parts)}` });
    }
    if (ruleset.draftOrder.length === 0) missing.push({ k: 'rules', text: "Draft order: this format's rules have no steps" });
    if (manual && settings.bonus.team && settings.bonus.joker + settings.bonus.extra === 0)
      missing.push({ k: 'rules', text: 'Bonus bans: set how many, or Goes to Nobody' });
  }
  const complete = (k: TeamKey) => !missing.some((m) => m.k === k || m.k === 'both');

  // ---------- rules ----------
  const timers = ruleset.timers;
  const setTimers = (patch: Partial<typeof timers>) => dispatch({ type: 'updateRuleset', ruleset: { ...ruleset, timers: { ...timers, ...patch } } });
  const vis = settings.visibility;
  const prepNow = timers.prepEnabled ? timers.prepSeconds : 0;
  const goesTo = (v: Val) => (v === 'none' ? 'Nobody' : nameOf(v as TeamKey) || `${cap(SIDE[v as TeamKey])} team`);
  const countLock = !manual ? 'Auto' : !settings.bonus.team && 'Nobody';
  const countWhy = (lk: string | false) =>
    lk === 'Auto'
      ? auto
        ? 'Worked out from the points. Switch Bonus bans to Manual to change it.'
        : "Worked out from the points once both teams' points are in."
      : lk === 'Nobody'
        ? 'Choose a team under Goes to first.'
        : '';
  const range = (to: number) => Array.from({ length: to + 1 }, (_, i) => i);

  const rules: Rule[] = [
    {
      id: 'clock', group: 'Draft', label: 'Draft clock',
      values: withCurrent(Array.from({ length: 39 }, (_, i) => 60 + i * 30), timers.perTeamSeconds),
      value: timers.perTeamSeconds, show: (v) => mmss(+v), set: (v) => setTimers({ perTeamSeconds: +v }),
      desc: () => "Each team's time bank for the whole draft. It runs only on that team's turns.",
    },
    {
      id: 'prep', group: 'Draft', label: 'Prep time',
      values: withCurrent([0, 60, 120, 180, 240, 300, 360, 420, 480, 540, 600], prepNow),
      value: prepNow, show: (v) => (+v ? mmss(+v) : 'Off'),
      set: (v) => setTimers(+v ? { prepEnabled: true, prepSeconds: +v } : { prepEnabled: false }),
      desc: (v) => (v ? 'A countdown after the coin flip for teams to plan before the draft.' : 'No countdown: the coin flip goes straight to the draft.'),
    },
    {
      id: 'trav', group: 'Draft', label: 'Traveler', values: ['both', 'byTeam'], value: settings.travelerDisplay,
      show: (v) => (v === 'both' ? 'Both twins' : 'One twin'),
      set: (v) => update({ travelerDisplay: v as MatchSettings['travelerDisplay'] }),
      desc: (v) =>
        v === 'both'
          ? 'Traveler art will show both twins, with Lumine in front for Team 1 and Aether in front for Team 2.'
          : 'Traveler art will show Lumine for Team 1 and Aether for Team 2.',
    },
    {
      id: 'bonus', group: 'Bonus bans', label: 'Bonus bans', values: ['auto', 'manual'], value: settings.bonusMode,
      show: (v) => (v === 'auto' ? 'Auto' : 'Manual'),
      // Manual starts from what the points table gave.
      set: (v) => {
        keptCounts.current = null;
        update(v === 'manual' ? { bonusMode: 'manual', bonus: auto ? { team: auto.team, joker: auto.joker, extra: auto.extra } : { team: null, joker: 0, extra: 0 } } : { bonusMode: 'auto' });
      },
      desc: (v) =>
        v === 'auto'
          ? 'The team behind on points gets bonus bans from the points table.'
          : 'You set who gets bonus bans and how many. Starts from what the points table gave.',
    },
    {
      id: 'side', group: 'Bonus bans', label: 'Goes to', values: ['A', 'none', 'B'],
      value: bonus ? (bonus.team ?? 'none') : undefined, show: goesTo,
      set: (v) => {
        const b = settings.bonus;
        if (v === 'none') {
          keptCounts.current = { joker: b.joker, extra: b.extra };
          setBonus({ team: null, joker: 0, extra: 0 });
        } else if (!b.team && keptCounts.current) {
          setBonus({ team: v as TeamKey, ...keptCounts.current });
          keptCounts.current = null;
        } else setBonus({ team: v as TeamKey });
      },
      locked: !manual && 'Auto', why: countWhy(!manual && 'Auto'),
      desc: () => 'The team that gets the bonus bans.',
    },
    {
      id: 'joker', group: 'Bonus bans', label: 'Joker bans', values: range(10), value: bonus?.joker, show: String,
      set: (v) => setBonus({ joker: +v }), locked: countLock, why: countWhy(countLock),
      desc: () => "Bans that only apply to the other team: they can't pick the character, but this team still can.",
    },
    {
      id: 'extra', group: 'Bonus bans', label: 'Extra bans', values: range(10), value: bonus?.extra, show: String,
      set: (v) => setBonus({ extra: +v }), locked: countLock, why: countWhy(countLock),
      desc: () => "Additional ban turns added to the team's side of the draft order.",
    },
    {
      id: 'hover', group: 'Online', label: 'Draft hover', online: true, values: ['hidden', 'visible'], value: vis.hoverToEnemy,
      show: (v) => (v === 'hidden' ? 'Hidden' : 'Visible'),
      set: (v) => update({ visibility: { ...vis, hoverToEnemy: v as typeof vis.hoverToEnemy } }),
      desc: (v) =>
        v === 'hidden'
          ? "The other team can't see which character a team is hovering until it locks in."
          : 'The other team sees which character a team is hovering before it locks in.',
    },
    {
      id: 'lineups', group: 'Online', label: 'Lineups', online: true, values: ['onSubmit', 'live'], value: vis.lineupVisibility,
      show: (v) => (v === 'onSubmit' ? 'On submit' : 'Live'),
      set: (v) => update({ visibility: { ...vis, lineupVisibility: v as typeof vis.lineupVisibility } }),
      desc: (v) =>
        v === 'onSubmit'
          ? 'Team Verification lineups stay hidden until that team submits.'
          : 'Everyone sees Team Verification lineups as they are entered.',
    },
  ];
  const ruleById = (id: string) => rules.find((r) => r.id === id)!;
  const shownText = (r: Rule) => (r.value === undefined ? '—' : r.show(r.value));
  // Online-only rules close up when the match is local.
  const hiddenRule = (r: Rule) => !!r.online && play === 'local';
  const groups: SettingGroup[] = [];
  for (const r of rules) {
    let g = groups.find((x) => x.name === r.group);
    if (!g) groups.push((g = { name: r.group, hidden: hiddenRule(r), rows: [] }));
    const at = r.value === undefined ? -1 : r.values.indexOf(r.value);
    g.rows.push({ id: r.id, label: r.label, value: shownText(r), canPrev: at > 0, canNext: at >= 0 && at < r.values.length - 1, locked: r.locked });
  }
  // A selected rule whose group closed hands the selection to the nearest one above it.
  const visible = rules.filter((r) => !hiddenRule(r));
  const selRule = hiddenRule(ruleById(sel))
    ? (visible.filter((r) => rules.indexOf(r) < rules.indexOf(ruleById(sel))).pop() ?? visible[0]!)
    : ruleById(sel);
  const stepRule = (id: string, d: number) => {
    const r = ruleById(id);
    const at = r.value === undefined ? -1 : r.values.indexOf(r.value);
    const v = r.values[at + d];
    if (v !== undefined) r.set(v);
  };

  // ---------- flow ----------
  const flip = () => dispatch({ type: 'startCoinFlip', teamAHeads: Math.random() < 0.5 });
  const start = () => {
    if (play === 'local') return flip();
    // Online, the Connection Check happens on the overview: from Rules, slide back up first.
    const go = room.mode === 'local' ? () => onGoOnline?.() : () => setPhase('connect');
    if (view === 'rules') {
      setView('overview');
      setTimeout(go, 450);
    } else go();
  };
  const choosePlay = async (p: Play) => {
    if (room.mode === 'local') return setLocalPlay(p);
    // The console is the online room: going local ends it.
    const ok = await askConfirm({
      title: 'End the online room?',
      body: 'The team and broadcast links stop working. The match stays in this browser.',
      confirm: 'End online',
    });
    if (ok) onEndOnline?.();
  };
  const openRules = () => {
    setSel('clock');
    setView('rules');
  };
  // Leaving the setup phase drops focus from the fields that just went read-only.
  useEffect(() => {
    if (phase === 'connect') (document.activeElement as HTMLElement | null)?.blur?.();
  }, [phase]);

  // ---------- Connection Check ----------
  const conn = (k: TeamKey) => (room.connected[k] ? (room.ready[k] ? 2 : 1) : 0);
  const waiting = TEAM_KEYS.filter((k) => conn(k) < 2);
  const what = (k: TeamKey) => (conn(k) === 0 ? `${label(k)} to join` : `${label(k)} to press Ready`);
  let status: { tag: string; text: string; ok?: boolean; dots?: boolean; sk: string };
  if (phase === 'setup' || missing.length) {
    status = missing.length
      ? { tag: 'Still needed', text: missing.map((m) => m.text).join(SEP), sk: missing.map((m) => m.k + m.text.split(':')[1]).join() }
      : { tag: '', text: '', sk: '' };
  } else if (viewer === 'team' && me) {
    const other: TeamKey = me === 'A' ? 'B' : 'A';
    status =
      conn(me) < 2
        ? { tag: 'Joined', text: 'Press Ready when your team is set', sk: 'joined' }
        : conn(other) < 2
          ? { tag: 'Waiting', text: `for ${what(other)}`, dots: true, sk: `w${conn(other)}` }
          : { tag: 'Ready', text: 'The host starts the coin flip', ok: true, sk: 'ready' };
  } else {
    status = waiting.length
      ? { tag: 'Waiting', text: `for ${waiting.map(what).join(' and ')}`, dots: true, sk: `w${conn('A')}${conn('B')}` }
      : { tag: 'Ready', text: 'Both teams are connected', ok: true, sk: 'ready' };
  }

  // ---------- the overview's rules pill ----------
  const pill = [
    { k: 'Draft clock', v: shownText(ruleById('clock')) },
    { k: 'Prep time', v: shownText(ruleById('prep')) },
    { k: 'Bonus bans', v: manual ? 'Set by hand' : 'Auto' },
  ];

  const kicker = formatById(match.format)?.name ?? 'Spiral Abyss Draft';
  const blocked = missing.length > 0;
  const stat = (n: number, k: string, cls: string) => (
    <span className={`su-stat ${cls} ${n ? '' : 'zero'}`}>
      <b>{n}</b>
      <span>{k}</span>
    </span>
  );
  const diff = tA !== null && tB !== null ? Math.abs(tA - tB) : 0;
  const why = manual ? (
    <span className="tag">Set by hand</span>
  ) : tA === null && tB === null ? (
    "Waiting for both teams' points"
  ) : !auto ? (
    `Waiting for ${poss(label(tA === null ? 'A' : 'B'))} points`
  ) : auto.team ? (
    `${Label(auto.team)} is ${diff} points behind`
  ) : diff === 0 ? (
    'Level on points'
  ) : (
    `${diff} points apart, ${minDiff} needed`
  );

  return (
    <div className="ms" data-view={view} data-phase={phase} data-viewer={viewer} data-play={play}>
      <div className="ms-stage">
        {/* the overview: teams, the bonus result, every rule at a glance */}
        <section className="ms-page p-over" inert={view !== 'overview'}>
          <header className="screen-head">
            <span className="kicker">{kicker}</span>
            <h1>{phase === 'connect' ? 'Connection Check' : 'Match Setup'}</h1>
            <div className="g-rule" />
          </header>
          <div className="p-body">
            <div className={`fold su-label-wrap ${settings.matchLabel.trim() ? '' : 'empty'}`}>
              <div>
                <label className="su-tag su-label">
                  <span className="su-tag-k">Match label</span>
                  <input
                    value={settings.matchLabel}
                    maxLength={60}
                    placeholder="Optional, e.g. Winners Bracket Semifinals"
                    autoComplete="off"
                    readOnly={!editable}
                    tabIndex={editable ? 0 : -1}
                    onChange={(e) => update({ matchLabel: e.target.value })}
                  />
                </label>
              </div>
            </div>
            <div className="su-board">
              <TeamCard
                k="A"
                {...{ settings, players, points, total, editable, updateTeam }}
                complete={complete('A')}
                conn={conn('A')}
                mine={me === 'A'}
                links={room.links}
              />
              <div className="su-mid">
                <div className="su-vs">VS</div>
                <div className="su-bonus">
                  <span className="su-kicker">Bonus bans</span>
                  <div className="su-result">
                    {bonus && bonus.team && (bonus.joker || bonus.extra) ? (
                      <>
                        <span>{bonus.team === 'A' && <span className="su-arrow l" />}</span>
                        <span className="su-stats">
                          {stat(bonus.joker, 'Joker', 'joker')}
                          {stat(bonus.extra, 'Extra', '')}
                        </span>
                        <span>{bonus.team === 'B' && <span className="su-arrow r" />}</span>
                      </>
                    ) : (
                      <span className="su-none">None</span>
                    )}
                  </div>
                  <div className="su-why">{why}</div>
                </div>
              </div>
              <TeamCard
                k="B"
                {...{ settings, players, points, total, editable, updateTeam }}
                complete={complete('B')}
                conn={conn('B')}
                mine={me === 'B'}
                links={room.links}
              />
            </div>
            <StatusLine {...status} />
            {phase === 'connect' && room.links && <BroadcastRow links={room.links} open={room.broadcastConnected} />}
            <div className="fold ov-rules-wrap">
              <div>
                <button className="action su-pill" data-sfx="open" onClick={openRules} tabIndex={editable ? 0 : -1}>
                  <Glyph name="sliders" />
                  <span className="pk">Rules</span>
                  <span className="items">
                    {pill.map((it) => (
                      <span className="it" key={it.k}>
                        <span>{it.k}</span>
                        <b>{it.v}</b>
                      </span>
                    ))}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* the rules: one level down, same step */}
        <section className="ms-page p-rules" inert={view !== 'rules'}>
          <button className="round corner" onClick={() => setView('overview')} title="Back to the overview" aria-label="Back to the overview">
            <Glyph name="back" tone="cancel" />
          </button>
          <header className="screen-head">
            <span className="kicker">Match Setup</span>
            <h1>Rules</h1>
            <div className="g-rule" />
          </header>
          <div className="p-body">
            <div className="r-wrap">
              <SettingsList
                groups={groups}
                sel={selRule.id}
                onSelect={setSel}
                onStep={stepRule}
                last={last}
                active={view === 'rules' && editable}
                onBack={() => setView('overview')}
              />
              <DetailCard
                className="r-desc"
                subject={selRule.id}
                kicker={selRule.group}
                title={selRule.label}
                value={shownText(selRule)}
                dir={stepDir(last.current, selRule.id)}
                body={selRule.desc(selRule.value)}
                why={selRule.why}
              />
            </div>
          </div>
        </section>
      </div>

      <footer className="ms-ft">
        {phase === 'setup' ? (
          <>
            <div className="ft-l">
              {onMenu && (
                <button className="action big" onClick={onMenu} title="The match stays saved; Continue picks it up">
                  <Glyph name="back" tone="cancel" />
                  Main menu
                </button>
              )}
            </div>
            <div className="ft-r">
              <span className="k">Match</span>
              <Seg
                label="Match"
                options={[
                  { value: 'local', label: 'Local' },
                  { value: 'online', label: 'Online' },
                ]}
                value={play}
                onChange={(p) => void choosePlay(p)}
              />
              <button className={`primary big ${play === 'online' ? 'net' : ''}`} disabled={blocked} onClick={start}>
                Start match
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="ft-l cc-in">
              {viewer === 'host' && (
                <button className="action big" onClick={() => setPhase('setup')}>
                  <Glyph name="back" tone="cancel" />
                  Back to setup
                </button>
              )}
            </div>
            <div className="ft-r cc-in">
              {viewer === 'host' ? (
                waiting.length ? (
                  <button className="action big" disabled={blocked} onClick={flip} title="Skip the ready check">
                    <Glyph name="play" tone="forward" />
                    Start anyway
                  </button>
                ) : (
                  <button className="primary big" disabled={blocked} onClick={flip}>
                    Coin flip
                  </button>
                )
              ) : viewer === 'team' && me ? (
                room.ready[me] ? (
                  <button className="cancel big" onClick={() => room.send({ type: 'ready', ready: false })}>
                    Not ready
                  </button>
                ) : (
                  <button className="primary big" onClick={() => room.send({ type: 'ready', ready: true })}>
                    Ready
                  </button>
                )
              ) : null}
            </div>
          </>
        )}
      </footer>

    </div>
  );
}

interface TeamCardProps {
  k: TeamKey;
  settings: MatchSettings;
  players: (k: TeamKey) => string[];
  points: (k: TeamKey) => (number | null)[];
  total: (k: TeamKey) => number | null;
  editable: boolean;
  updateTeam: (k: TeamKey, patch: Partial<TeamSettings>) => void;
  complete: boolean;
  /** 0 not joined, 1 joined, 2 ready. */
  conn: number;
  mine: boolean;
  links: RoomLinks | null;
}

/** A team slot: a form at setup, a read-only detail card at the Connection Check. */
function TeamCard({ k, settings, players, points, total, editable, updateTeam, complete, conn, mine, links }: TeamCardProps) {
  const name = settings.teams[k].name;
  const names = players(k);
  const pts = points(k);
  const t = total(k);
  const nameRef = useRef<HTMLInputElement>(null);
  // Long team names shrink to fit instead of cutting off, down to a floor.
  useLayoutEffect(() => {
    const i = nameRef.current;
    if (!i) return;
    let size = 1.6;
    i.style.fontSize = `${size}rem`;
    while (i.scrollWidth > i.clientWidth + 1 && size > 1.15) {
      size -= 0.05;
      i.style.fontSize = `${size}rem`;
    }
  }, [name]);
  const field = { readOnly: !editable, tabIndex: editable ? 0 : -1, autoComplete: 'off' };
  return (
    <section className={`su-team ${complete ? 'complete' : ''} ${conn >= 2 ? 'ready' : ''} ${mine ? 'me' : ''}`}>
      <label className="su-tag big">
        <span className="su-tag-k">Team name</span>
        <input ref={nameRef} className="su-name" maxLength={40} placeholder="Enter a team name" value={name} {...field} onChange={(e) => updateTeam(k, { name: e.target.value })} />
      </label>
      <div className="su-heads">
        <span>Player</span>
        <span>Points</span>
      </div>
      {names.map((p, i) => (
        <label className="su-row" key={i}>
          <input
            maxLength={24}
            placeholder={`Player ${i + 1}`}
            value={p}
            {...field}
            onChange={(e) => updateTeam(k, { players: names.map((x, j) => (j === i ? e.target.value : x)) })}
          />
          <span className="su-pts">
            <input
              inputMode="numeric"
              maxLength={4}
              placeholder="0"
              value={pts[i] ?? ''}
              {...field}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                updateTeam(k, { points: pts.map((x, j) => (j === i ? (digits === '' ? null : Number(digits)) : x)) });
              }}
            />
            <i>pts</i>
          </span>
        </label>
      ))}
      <span className="su-you">Your team</span>
      <div className="su-foot">
        <span className="su-state">{complete ? 'Complete' : 'Incomplete'}</span>
        <span className="su-total">
          Team points <b className={t === null ? 'none' : ''}>{t ?? ' '}</b>
        </span>
      </div>
      <div className="su-conn">
        {links && <LinkTools links={links} viewer={k} />}
        <div className="su-track">
          <span className={`su-st joined ${conn >= 1 ? 'on' : ''}`}>
            <span className="su-dot" />
            Joined
          </span>
          <span className={`su-bar ${conn >= 2 ? 'on' : ''}`} />
          <span className={`su-st ready ${conn >= 2 ? 'on' : ''}`}>
            <span className="su-dot" />
            Ready
          </span>
        </div>
      </div>
    </section>
  );
}

/** A link: the address in a slim pill, then its tools. */
function LinkTools({ links, viewer }: { links: RoomLinks; viewer: LinkViewer }) {
  const url = links.url(viewer);
  const [copied, setCopied] = useState(false);
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1400);
    return () => clearTimeout(t);
  }, [copied]);
  useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => setFresh(false), 1200);
    return () => clearTimeout(t);
  }, [fresh]);
  const copy = () => {
    navigator.clipboard?.writeText(url).then(() => setCopied(true), () => {});
  };
  return (
    <div className="su-link">
      <span className={`su-url ${fresh ? 'fresh' : ''}`} title={url}>
        {url.replace(/^https?:\/\//, '')}
      </span>
      <button className="action" onClick={copy}>
        <Glyph name="page" />
        <span>{copied ? 'Copied' : 'Copy'}</span>
      </button>
      {viewer === 'broadcast' ? (
        <button
          className="action"
          title="Opens the broadcast window on this machine, to share in the main call"
          onClick={() => window.open(url, 'abyss-broadcast', 'popup,width=1600,height=900')}
        >
          <Glyph name="external" />
          Open
        </button>
      ) : (
        <button
          className="action"
          title="Make a new link; the old one stops working"
          onClick={() => {
            links.reissue(viewer);
            setFresh(true);
          }}
        >
          <Glyph name="refresh" />
          New link
        </button>
      )}
    </div>
  );
}

/** The broadcast window's link: host only, under the slots. */
function BroadcastRow({ links, open }: { links: RoomLinks; open: boolean }) {
  return (
    <div className="cc-only">
      <div className="su-bc">
        <span className="k">Broadcast</span>
        <span className={`bc-st ${open ? 'on' : ''}`}>{open ? 'Open' : 'Not open'}</span>
        <LinkTools links={links} viewer="broadcast" />
      </div>
    </div>
  );
}

/** What the step is waiting on: one line under the slots. It rises in when what it says changes. */
function StatusLine({ tag, text, ok, dots, sk: k }: { tag: string; text: string; ok?: boolean; dots?: boolean; sk: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const shown = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (shown.current === k) return;
    shown.current = k;
    if (tag && ref.current && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      animate(ref.current, { opacity: [0, 1], y: [rem() * 0.4, 0] }, { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] });
  }, [k, tag]);
  return (
    <div className="su-status-wrap">
      <p className={`su-status ${ok ? 'ok' : ''}`} ref={ref} role="status">
        {tag && (
          <>
            <b>{tag}</b>
            {text}
            {dots && (
              <span className="g-dots">
                <i />
                <i />
                <i />
              </span>
            )}
          </>
        )}
      </p>
    </div>
  );
}
