import { useEffect, useState } from 'react';
import { askConfirm } from '../components/Modal';
import type { Side } from '../config/ruleset';
import { CharacterArt } from '../components/CharacterArt';
import { matchResult, runLabel } from '../engine/clearTimes';
import { teamLabel, type Action, type Match } from '../engine/match';
import { formatById } from '../formats';
import { isHost, useRoom } from '../net/RoomContext';
import { exportMatchJson } from '../state/useMatch';
import { chamberLineup, formatAbyssDates } from './ClearTimesScreen';
import { GIcon } from '../components/GIcon';
import './clearTimes.css';

interface Props {
  match: Match;
  dispatch: (a: Action) => void;
}

const SIDES: Side[] = ['T1', 'T2'];
const COUNT_MS = 1400;

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Counts from 0 up to each target together, easing out. */
function useCountUp(targets: number[]): number[] {
  const [k, setK] = useState(() => (reducedMotion() ? 1 : 0));
  useEffect(() => {
    if (reducedMotion()) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / COUNT_MS);
      setK(1 - Math.pow(1 - p, 3));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return targets.map((n) => Math.round(n * k));
}

export function WinnerScreen({ match, dispatch }: Props) {
  const room = useRoom();
  const host = isHost(room);
  const rules = match.ruleset.clearTimes;
  const ct = match.clearTimes!;
  const result = matchResult(rules, ct);
  const teamName = (side: Side) => teamLabel(match.settings, match.sides![side]);
  const variantFor = (side: Side) => (match.settings.travelerDisplay === 'byTeam' ? (side === 'T1' ? 0 : 1) : undefined);
  const [t1, t2] = useCountUp([result?.scores.T1.total ?? 0, result?.scores.T2.total ?? 0]);

  if (!result) {
    return (
      <div className="screen notice">
        <h1>Some times are missing</h1>
        {host && <button onClick={() => dispatch({ type: 'backToClearTimes' })}><GIcon name="arrowLeft" /> Back to clear times</button>}
      </div>
    );
  }

  const w = result.winner;
  const chambers = ct.times.T1.length;
  const rooms = rules.roomsPerChamber;
  const players = (side: Side) =>
    match.settings.teams[match.sides![side]].players
      .map((p) => p.trim())
      .filter(Boolean)
      .join(' & ');
  const kicker = [match.settings.matchLabel, `Floor ${rules.floor}`, ct.abyss && `${ct.abyss.version} · ${formatAbyssDates(ct.abyss.dates)}`]
    .filter(Boolean)
    .join(' · ');

  const download = () => {
    const blob = new Blob([exportMatchJson(match)], { type: 'application/json' });
    const a = document.createElement('a');
    const label = (match.settings.matchLabel || `${teamName('T1')} vs ${teamName('T2')}`).replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '');
    a.href = URL.createObjectURL(blob);
    a.download = `${label || 'match'}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const cards = (side: Side, small: boolean) =>
    Array.from({ length: chambers }, (_, c) => {
      const lu = chamberLineup(match, side, c);
      return (
        <div key={`${side}${c}`} className="wn-cardset">
          <div className="wn-cardset-label">
            Chamber {c + 1}
            <b>{lu.player}</b>
          </div>
          <div className="wn-cardrow">
            {lu.members.map(({ char }, i) => (
              <div key={i} className={`wn-card ${small ? 'small' : ''}`} style={{ animationDelay: `${2.3 + c * 0.35 + i * 0.08}s` }}>
                <CharacterArt char={char} kind="gachaCard" variant={variantFor(side)} lazy={false} />
                <span>{char.name}</span>
              </div>
            ))}
          </div>
        </div>
      );
    });

  const diff = (a: number, b: number) => (a === b ? 'even' : `${Math.abs(a - b)}s ${a < b ? '◀' : '▶'}`);

  return (
    <div className={`wn ${w ?? 'tie'}`}>
      <div className="wn-head">
        <div className="wn-kicker">{kicker}</div>
        <h1 className="wn-title">{w ? `${teamName(w)} win` : 'Tie'}</h1>
        <div className="wn-players">{w ? players(w) : 'Both teams finished on the same time. The host settles the tie.'}</div>
      </div>

      <div className="wn-cards">{w ? cards(w, false) : SIDES.flatMap((s) => cards(s, true))}</div>

      <div className="wn-final">
        {SIDES.map((side, i) => (
          <div key={side} className={`wn-side ${side} ${w && w !== side ? 'loser' : ''}`}>
            <span className="wn-team">{teamName(side)}</span>
            <span className="wn-total">
              {i === 0 ? t1 : t2}
              <small>s</small>
            </span>
          </div>
        ))}
        <div className="wn-margin">
          <div className="wn-margin-big">{w ? `by ${result.margin} s` : 'level'}</div>
          <div className="muted small">lower total wins</div>
        </div>
      </div>

      <table className="wn-table">
        <thead>
          <tr>
            <th />
            <th className="T1">{teamName('T1')}</th>
            <th className="T2">{teamName('T2')}</th>
            <th>Difference</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: chambers }, (_, c) => [
            ...Array.from({ length: rooms }, (_, r) => {
              const a = ct.times.T1[c]![r]!;
              const b = ct.times.T2[c]![r]!;
              return (
                <tr key={`${c}-${r}`}>
                  <td className="l">{runLabel(rules, c, r)}</td>
                  <td className={a < b ? 'w' : ''}>{a}s</td>
                  <td className={b < a ? 'w' : ''}>{b}s</td>
                  <td>{diff(a, b)}</td>
                </tr>
              );
            }),
            <tr key={`${c}-resets`} className="resets">
              <td className="l">Chamber {c + 1} resets</td>
              {SIDES.map((side) => {
                const ch = result.scores[side].chambers[c]!;
                return (
                  <td key={side}>
                    {ct.resets[side][c]} {ch.penalty > 0 ? `→ +${ch.penalty}s` : ''}
                  </td>
                );
              })}
              <td>{diff(result.scores.T1.chambers[c]!.penalty, result.scores.T2.chambers[c]!.penalty).replace('even', '')}</td>
            </tr>,
          ])}
          <tr className="tot">
            <td className="l">Total</td>
            <td className={w === 'T1' ? 'w' : ''}>{result.scores.T1.total}s</td>
            <td className={w === 'T2' ? 'w' : ''}>{result.scores.T2.total}s</td>
            <td>{result.margin}s</td>
          </tr>
        </tbody>
      </table>

      {host && (
        <footer className="wn-actions">
          <button onClick={() => dispatch({ type: 'backToClearTimes' })}><GIcon name="arrowLeft" /> Back to clear times</button>
          <span>
            <button onClick={download}>Download match</button>{' '}
            <button
              className="primary"
              onClick={async () => {
                const ok = await askConfirm({
                  title: 'New match',
                  body: 'This match is cleared from the app. Download it first to keep it.',
                  confirm: 'Clear and start new',
                });
                // New teams, so the format's current rules (its default draft clock and so on), not this match's.
                if (ok) dispatch({ type: 'newMatch', keepSettings: false, ruleset: formatById(match.format)?.ruleset });
              }}
            >
              New match
            </button>
          </span>
        </footer>
      )}
    </div>
  );
}
