import { useEffect, useState } from 'react';
import { Waiting } from '../components/Waiting';
import { preloadCharacterArt, type PreloadProgress } from '../assets';
import { Glyph } from '../components/Glyph';
import { buildSteps } from '../engine/draft';
import type { TeamKey } from '../engine/bonus';
import { formatById } from '../formats';
import { teamTotal, type Action, type Match, type MatchSettings, type TeamSettings } from '../engine/match';
import { useRoom } from '../net/RoomContext';
import { RulesetEditor } from './RulesetEditor';

interface Props {
  match: Match;
  dispatch: (a: Action) => void;
  /** Offline app only: start an online session for this match. */
  onGoOnline?: () => void;
  /** Offline app only: back to the main menu. */
  onMenu?: () => void;
}

const TEAM_KEYS: TeamKey[] = ['A', 'B'];

export function teamLabel(settings: MatchSettings, key: TeamKey): string {
  return settings.teams[key].name.trim() || `Team ${key}`;
}

function sized<T>(arr: T[], n: number, fill: T): T[] {
  return Array.from({ length: n }, (_, i) => (i < arr.length ? arr[i]! : fill));
}

function usePreload(): PreloadProgress | null {
  const [progress, setProgress] = useState<PreloadProgress | null>(null);
  // Small images first so the grid is ready quickly, then the heavy splash art.
  useEffect(() => preloadCharacterArt(setProgress), []);
  return progress;
}

export function SettingsScreen({ match, dispatch, onGoOnline, onMenu }: Props) {
  const room = useRoom();
  const { settings, ruleset } = match;
  const players = ruleset.playersPerTeam;
  const progress = usePreload();
  const [showRules, setShowRules] = useState(false);
  const update = (patch: Partial<MatchSettings>) =>
    dispatch({ type: 'updateSettings', settings: { ...settings, ...patch } });
  const updateTeam = (key: TeamKey, patch: Partial<TeamSettings>) =>
    update({ teams: { ...settings.teams, [key]: { ...settings.teams[key], ...patch } } });

  const totals = { A: teamTotal(settings.teams.A), B: teamTotal(settings.teams.B) };
  const diff = totals.A !== null && totals.B !== null ? Math.abs(totals.A - totals.B) : null;
  const { bonus } = settings;
  const stepCount = buildSteps(ruleset, { side: bonus.team ? 'T1' : null, joker: bonus.joker, extra: bonus.extra }).length;

  const problems: string[] = [];
  if (ruleset.draftOrder.length === 0) problems.push('The draft order has no steps (Advanced rules).');
  if (bonus.team && bonus.joker + bonus.extra === 0) problems.push('A bonus team is set but has 0 bonus bans.');

  const start = () => dispatch({ type: 'startCoinFlip', teamAHeads: Math.random() < 0.5 });
  // Online: both teams press Ready before the coin flip; the host can start anyway (§6.1).
  const notReady = room.mode === 'console' ? TEAM_KEYS.filter((k) => !room.ready[k]) : [];
  const vis = settings.visibility;
  const setVis = (patch: Partial<MatchSettings['visibility']>) => update({ visibility: { ...vis, ...patch } });

  return (
    <div className="screen settings">
      {onMenu && (
        <button className="round corner" onClick={onMenu} aria-label="Main menu" title="Main menu (the match stays saved; Continue picks it up)">
          <Glyph name="back" tone="cancel" />
        </button>
      )}
      <header className="screen-head">
        <span className="kicker">{formatById(match.format)?.name ?? 'Spiral Abyss Draft'}</span>
        <h1>Draft Setup</h1>
        <div className="g-rule" />
        <div className="head-meta">
          <span className="muted">Ruleset: {ruleset.name}</span>
        </div>
      </header>

      <section className="card">
        <label className="field wide">
          <span>Match label</span>
          <input
            value={settings.matchLabel}
            placeholder="e.g. Winners Bracket Semifinals"
            onChange={(e) => update({ matchLabel: e.target.value })}
          />
        </label>
      </section>

      <div className="team-cards">
        {TEAM_KEYS.map((key) => {
          const t = settings.teams[key];
          const names = sized(t.players, players, '');
          const points = sized(t.points, players, null);
          return (
            <section className="card team-card" key={key}>
              <h2>Team {key}</h2>
              <p className="muted small">Sides (Team 1 / Team 2) are decided by the coin flip.</p>
              <label className="field wide">
                <span>Team name</span>
                <input value={t.name} placeholder={`Team ${key}`} onChange={(e) => updateTeam(key, { name: e.target.value })} />
              </label>
              {names.map((p, i) => (
                <div className="player-row" key={i}>
                  <label className="field">
                    <span>Player {i + 1}</span>
                    <input
                      value={p}
                      onChange={(e) => updateTeam(key, { players: names.map((n, j) => (j === i ? e.target.value : n)) })}
                    />
                  </label>
                  <label className="field points">
                    <span>Points</span>
                    <input
                      type="number"
                      min={0}
                      value={points[i] ?? ''}
                      onChange={(e) => {
                        const v = e.target.value === '' ? null : Number(e.target.value);
                        updateTeam(key, { points: points.map((n, j) => (j === i ? v : n)) });
                      }}
                    />
                  </label>
                </div>
              ))}
              <p className="total">
                Team points: <strong>{totals[key] ?? '—'}</strong>
              </p>
            </section>
          );
        })}
      </div>

      <div className="settings-grid">
      <section className="card">
        <h2>Bonus bans</h2>
        <div className="row">
          <label className="radio">
            <input type="radio" checked={settings.bonusMode === 'auto'} onChange={() => update({ bonusMode: 'auto' })} />
            Automatic (from points)
          </label>
          <label className="radio">
            <input type="radio" checked={settings.bonusMode === 'manual'} onChange={() => update({ bonusMode: 'manual' })} />
            Manual
          </label>
        </div>

        {settings.bonusMode === 'auto' ? (
          <p className="bonus-summary">
            {diff === null
              ? 'Enter both teams’ points to calculate bonus bans.'
              : bonus.team
                ? `${teamLabel(settings, bonus.team)} has ${diff} fewer points → ${bonus.joker} joker ban(s) + ${bonus.extra} extra ban(s).`
                : `Point difference ${diff} → no bonus bans.`}
          </p>
        ) : (
          <div className="row">
            <label className="field">
              <span>Team</span>
              <select
                value={bonus.team ?? ''}
                onChange={(e) => update({ bonus: { ...bonus, team: (e.target.value || null) as TeamKey | null } })}
              >
                <option value="">None</option>
                {TEAM_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {teamLabel(settings, k)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field points">
              <span>Joker bans</span>
              <input
                type="number"
                min={0}
                value={bonus.joker}
                onChange={(e) => update({ bonus: { ...bonus, joker: Math.max(0, Number(e.target.value) || 0) } })}
              />
            </label>
            <label className="field points">
              <span>Extra bans</span>
              <input
                type="number"
                min={0}
                value={bonus.extra}
                onChange={(e) => update({ bonus: { ...bonus, extra: Math.max(0, Number(e.target.value) || 0) } })}
              />
            </label>
          </div>
        )}
        <p className="muted small">
          Order: {ruleset.bonusBanOrder.join(' bans, then ')} bans, before the first draft step. Joker = blocks only the
          opponent; extra = blocks both teams.
        </p>
      </section>

      <section className="card">
        <h2>Timers &amp; display</h2>
        <div className="row">
          <label className="field points">
            <span>Draft clock per team (sec)</span>
            <input
              type="number"
              min={0}
              value={ruleset.timers.perTeamSeconds}
              onChange={(e) =>
                dispatch({
                  type: 'updateRuleset',
                  ruleset: { ...ruleset, timers: { ...ruleset.timers, perTeamSeconds: Math.max(0, Number(e.target.value) || 0) } },
                })
              }
            />
          </label>
          <label className="radio">
            <input
              type="checkbox"
              checked={ruleset.timers.prepEnabled}
              onChange={(e) =>
                dispatch({ type: 'updateRuleset', ruleset: { ...ruleset, timers: { ...ruleset.timers, prepEnabled: e.target.checked } } })
              }
            />
            Prep timer
          </label>
          <label className="field points">
            <span>Prep length (sec)</span>
            <input
              type="number"
              min={0}
              disabled={!ruleset.timers.prepEnabled}
              value={ruleset.timers.prepSeconds}
              onChange={(e) =>
                dispatch({
                  type: 'updateRuleset',
                  ruleset: { ...ruleset, timers: { ...ruleset.timers, prepSeconds: Math.max(0, Number(e.target.value) || 0) } },
                })
              }
            />
          </label>
          <label className="field">
            <span>Traveler art</span>
            <select
              value={settings.travelerDisplay}
              onChange={(e) => update({ travelerDisplay: e.target.value as MatchSettings['travelerDisplay'] })}
            >
              <option value="both">Both twins (Team 1: Lumine in front, Team 2: Aether)</option>
              <option value="byTeam">One twin (Team 1: Lumine, Team 2: Aether)</option>
            </select>
          </label>
        </div>
      </section>

      </div>

      <section className="card">
        <h2>Online play</h2>
        <p className="muted small">
          Each team gets its own link to pick, ban and enter its lineup. These choices only matter online.
        </p>
        <div className="row">
          <label className="field">
            <span>Draft hover</span>
            <select value={vis.hoverToEnemy} onChange={(e) => setVis({ hoverToEnemy: e.target.value as typeof vis.hoverToEnemy })}>
              <option value="hidden">Hidden from the enemy team</option>
              <option value="visible">Visible to the enemy team</option>
            </select>
          </label>
          <label className="field">
            <span>Team Verification lineups</span>
            <select
              value={vis.lineupVisibility}
              onChange={(e) => setVis({ lineupVisibility: e.target.value as typeof vis.lineupVisibility })}
            >
              <option value="onSubmit">Hidden from everyone until that team submits</option>
              <option value="live">Live: everyone sees changes as they're made</option>
            </select>
          </label>
          {onGoOnline && (
            <button className="primary" onClick={onGoOnline}>
              Go online
            </button>
          )}
        </div>
        {room.mode === 'console' && (
          <div className="ready-row">
            {TEAM_KEYS.map((k) => (
              <span key={k} className={`ready-pill ${room.ready[k] ? 'on' : ''}`}>
                <span className={`dot ${room.connected[k] ? 'on' : ''}`} />
                {teamLabel(settings, k)}: {!room.connected[k] ? 'not connected' : room.ready[k] ? 'ready' : 'connected, not ready'}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <button className="link" onClick={() => setShowRules((s) => !s)}>
          {showRules ? '▾' : '▸'} Advanced: tournament rules
        </button>
        {showRules && <RulesetEditor ruleset={ruleset} onChange={(r) => dispatch({ type: 'updateRuleset', ruleset: r })} />}
      </section>

      <footer className="settings-foot">
        <div className="muted small">
          {stepCount} draft steps ·{' '}
          {progress
            ? progress.done < progress.total
              ? <Waiting>caching character art {progress.done}/{progress.total}</Waiting>
              : 'character art cached ✓'
            : ''}
        </div>
        {problems.map((p) => (
          <div className="problem" key={p}>
            {p}
          </div>
        ))}
        {notReady.length > 0 && problems.length === 0 ? (
          <div className="row center">
            <span className="muted"><Waiting>Waiting for {notReady.map((k) => teamLabel(settings, k)).join(' and ')} to press Ready</Waiting></span>
            <button onClick={start} title="Skip the ready check">
              Start anyway
            </button>
          </div>
        ) : (
          <button className="primary big" disabled={problems.length > 0} onClick={start}>
            <span>
              Start the match<small>Coin flip, then the draft</small>
            </span>
          </button>
        )}
      </footer>
    </div>
  );
}
