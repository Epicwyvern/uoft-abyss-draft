import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { playSfx } from '../audio/sfx';
import { Glyph } from '../components/Glyph';
import { askConfirm } from '../components/Modal';
import { MoraChip, MoraCoin } from '../components/MoraCoin';
import { CoinFlipEgg, eggLandMs, prefetchEggs, rollEgg } from '../components/CoinFlipEgg';
import { Waiting } from '../components/Waiting';
import type { Side } from '../config/ruleset';
import type { TeamKey } from '../engine/bonus';
import { draftRounds } from '../engine/draft';
import { teamLabel, type Action, type Match } from '../engine/match';
import { isHost, useRoom } from '../net/RoomContext';
import { serverNow } from '../net/time';
import '../components/settings.css';
import './coinflip.css';

interface Props {
  match: Match;
  dispatch: (a: Action) => void;
}

const SIDES: Side[] = ['T1', 'T2'];
const sideName = (s: Side) => (s === 'T1' ? 'Team 1' : 'Team 2');
const faceName = (c: 'heads' | 'tails') => (c === 'heads' ? 'Heads' : 'Tails');
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/** What each side gets, from the draft order: "Bans and picks first in round 1". */
function sideFacts(order: Match['ruleset']['draftOrder']): Record<Side, string[]> {
  const rounds = draftRounds(order);
  const facts: Record<Side, string[]> = { T1: [], T2: [] };
  for (const r of rounds) {
    const where = rounds.length > 1 ? ` in round ${r.round}` : '';
    for (const s of SIDES) {
      const ban = r.firstBan === s;
      const pick = r.firstPick === s;
      if (ban || pick) facts[s].push(`${ban && pick ? 'Bans and picks' : ban ? 'Bans' : 'Picks'} first${where}`);
    }
  }
  return facts;
}

/**
 * The coin flip. The stage (teams, coin, result, side cards) is the same for everyone; the host's
 * controls are in the footer. Online, the winning team chooses its side on its own link.
 */
export function CoinFlipScreen({ match, dispatch }: Props) {
  const room = useRoom();
  const host = isHost(room);
  const broadcast = room.mode === 'broadcast';
  const flip = match.coinFlip;
  const { settings, sides } = match;
  const flips = flip?.flips ?? 0;
  // Every client spins the coin when a flip arrives; the winner shows once it has landed here.
  const [landedId, setLandedId] = useState(flips);
  useEffect(prefetchEggs, []);

  if (!flip) return null;
  const name = (k: TeamKey) => teamLabel(settings, k);
  const result = flip.result;
  const flipping = result !== null && landedId !== flips;
  const shown = flipping ? null : result;
  const winner: TeamKey | null = shown ? (flip.calls.A === shown ? 'A' : 'B') : null;
  const sideOf = (k: TeamKey): Side | null => (sides ? (sides.T1 === k ? 'T1' : 'T2') : null);
  const order: TeamKey[] = sides ? [sides.T1, sides.T2] : ['A', 'B'];
  const choosing = !!winner && !sides;
  const canChoose = choosing && (host || (room.mode === 'team' && room.team === winner));
  const facts = sideFacts(match.ruleset.draftOrder);

  const flipNow = () => dispatch({ type: 'flipCoin', result: Math.random() < 0.5 ? 'heads' : 'tails', egg: rollEgg() });
  const choose = (winnerSide: Side) =>
    host ? dispatch({ type: 'chooseSide', winnerSide }) : room.send({ type: 'chooseSide', winnerSide });
  /** Undoing a side choice asks first. */
  const clearsSides = async (title: string, confirm: string, flipsAgain: boolean) =>
    !sides || askConfirm({ title, body: `Team 1 and Team 2 are cleared${flipsAgain ? ', and the coin is flipped again' : ''}.`, confirm });
  const reflip = async () => {
    if (await clearsSides('Flip again?', 'Flip again', true)) flipNow();
  };
  // A swap trades the faces and puts the coin back unflipped; the host flips when ready.
  const swap = async () => {
    if (await clearsSides('Swap Heads and Tails?', 'Swap', false)) dispatch({ type: 'swapCalls' });
  };

  let say: { head?: ReactNode; line?: ReactNode } = {};
  if (choosing && winner) {
    say = {
      head: <><b>{name(winner)}</b> wins the flip</>,
      line: canChoose
        ? room.mode === 'console'
          ? `${name(winner)} chooses on its own link. Choosing here overrides it.`
          : 'Choose a side'
        : <Waiting>Waiting for {name(winner)} to choose</Waiting>,
    };
  } else if (sides && winner) {
    say = { head: <><b>{name(winner)}</b> takes {sideName(sideOf(winner)!)}</> };
  }
  if (!host && !flipping) {
    if (!result) say.line = broadcast ? 'Coin flip next' : <Waiting>Waiting for the host to flip</Waiting>;
    else if (sides && !broadcast) say.line = <Waiting>Waiting for the host to start</Waiting>;
  }

  return (
    <div className="cf">
      <header className="screen-head">
        {settings.matchLabel && <span className="kicker">{settings.matchLabel}</span>}
        <h1>Coin Flip</h1>
        <div className="g-rule" />
      </header>

      {/* Each team, with its coin face big under the name; its side once chosen. */}
      <div className="cf-calls">
        {order.flatMap((k, i) => {
          const side = sideOf(k);
          const call = (
            <motion.div
              layout
              transition={{ duration: 0.6, ease: EASE_OUT }}
              key={k}
              className={`cf-call ${side ?? ''} ${choosing && winner === k ? 'won' : ''} ${choosing && winner !== k ? 'lost' : ''}`}
            >
              <span className="cf-call-team">
                {name(k)}
                {room.team === k && <span className="you-tag">you</span>}
              </span>
              <MoraChip side={flip.calls[k]} />
              <span className="cf-call-face">{faceName(flip.calls[k])}</span>
              <span className="cf-call-side">{side ? sideName(side) : ''}</span>
            </motion.div>
          );
          return i === 0 ? [call, <span key="vs" className="cf-vs">VS</span>] : [call];
        })}
      </div>

      <div className="cf-mid">
        <AnimatePresence>
          {choosing &&
            SIDES.map((s) => (
              <motion.button
                key={s}
                className={`cf-side d-card ${s} ${canChoose ? '' : 'idle'}`}
                data-sfx="confirm"
                disabled={!canChoose}
                onClick={() => choose(s)}
                initial={{ opacity: 0, x: s === 'T1' ? '-25%' : '25%' }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.4, ease: EASE_OUT }}
              >
                <div className="d-hd">
                  <span className="d-t">{sideName(s)}</span>
                </div>
                <ul className="d-bd cf-facts">
                  {facts[s].map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </motion.button>
            ))}
        </AnimatePresence>
        <MoraCoin
          result={result}
          flipId={flips}
          landMs={eggLandMs(flip.egg)}
          onLanded={() => {
            setLandedId(flips);
            playSfx('lock');
          }}
        />
      </div>

      <div className="cf-say">
        {say.head && <h2>{say.head}</h2>}
        {say.line && <p>{say.line}</p>}
      </div>

      {/* An easter egg plays while the coin spins on its flip, on every screen that sees it spin. */}
      {flipping && flip.egg && <CoinFlipEgg key={flips} id={flip.egg} />}

      {host && (
        <footer className="cf-ft">
          <div className="ft-l">
            <button className="action big" onClick={() => dispatch({ type: 'backToSettings' })}>
              <Glyph name="back" tone="cancel" />
              Back to setup
            </button>
          </div>
          <div className="ft-r">
            <button className="action big" disabled={flipping} onClick={() => void swap()}>
              <Glyph name="swap" />
              Swap Heads and Tails
            </button>
            {result && (
              <button className="action big" disabled={flipping} onClick={() => void reflip()}>
                <Glyph name="refresh" />
                Re-flip
              </button>
            )}
            {!sides && (!result || flipping) ? (
              <button className="primary big" disabled={flipping} onClick={flipNow}>
                Flip coin
              </button>
            ) : (
              <button className="primary big" disabled={!sides} onClick={() => dispatch({ type: 'beginDraft', now: serverNow() })}>
                {match.ruleset.timers.prepEnabled ? 'Continue to prep time' : 'Continue to the draft'}
              </button>
            )}
          </div>
        </footer>
      )}

    </div>
  );
}
