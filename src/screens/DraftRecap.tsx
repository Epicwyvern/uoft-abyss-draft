import { useEffect, useState } from 'react';
import type { Side } from '../config/ruleset';
import { CHARACTER_BY_ID } from '../data/characters';
import { CharacterArt } from '../components/CharacterArt';
import type { DraftView, Step, StepKind } from '../engine/draft';
import { GIcon } from '../components/GIcon';

/** Presentation settings for the replay (not tournament rules). */
export const REPLAY = {
  stepMs: 1200,
  /** Hold the finished draft this long, then play again. */
  loopPauseMs: 5000,
  autoplay: true,
  autoplayDelayMs: 800,
};

export interface Highlight {
  side: Side;
  /** Team pick number (0-based). */
  pick: number;
}

interface Props {
  view: DraftView;
  /** Length of the snake, for "Step 7 / 20". */
  snakeLength: number;
  teamName: (side: Side) => string;
  variantFor: (side: Side) => number | undefined;
  highlight: Highlight | null;
  onHighlight: (h: Highlight | null) => void;
}

type Phase = { kind: 'idle' } | { kind: 'playing'; i: number } | { kind: 'hold' };

const VERB: Record<StepKind, string> = { pick: 'picks', ban: 'bans', joker: 'joker-bans', extra: 'extra-bans' };
const SIDES: Side[] = ['T1', 'T2'];

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Each team's bans and picks in draft order, plus a looping replay that lights them up one step
 * at a time. Only class names change while it plays, so no image is re-requested.
 */
export function DraftRecap({ view, snakeLength, teamName, variantFor, highlight, onHighlight }: Props) {
  const steps = view.steps.filter((s) => view.filled(s.index));
  const last = steps.length - 1;
  const bonusCount = view.steps.filter((s) => s.kind === 'joker' || s.kind === 'extra').length;
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });

  useEffect(() => {
    if (!REPLAY.autoplay || reducedMotion()) return;
    const t = window.setTimeout(() => setPhase({ kind: 'playing', i: 0 }), REPLAY.autoplayDelayMs);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (phase.kind === 'idle') return;
    const t =
      phase.kind === 'playing'
        ? window.setTimeout(
            () => setPhase(phase.i >= last ? { kind: 'hold' } : { kind: 'playing', i: phase.i + 1 }),
            REPLAY.stepMs,
          )
        : window.setTimeout(() => setPhase({ kind: 'playing', i: 0 }), REPLAY.loopPauseMs);
    return () => window.clearTimeout(t);
  }, [phase, last]);

  const order = new Map(steps.map((s, i) => [s.index, i]));
  const replayClass = (step: Step) => {
    if (phase.kind !== 'playing') return '';
    const n = order.get(step.index) ?? -1;
    return n > phase.i ? 'rp-off' : n === phase.i ? 'rp-now' : '';
  };

  const face = (step: Step, ban: boolean, extra?: { pick: number }) => {
    const char = CHARACTER_BY_ID.get(view.filled(step.index) ?? '');
    if (!char) return null;
    const hl = extra && highlight?.side === step.side && highlight.pick === extra.pick;
    return (
      <div
        key={step.index}
        className={`v-face r${char.rarity} ${ban ? 'ban' : 'pick'} ${replayClass(step)} ${hl ? 'hl' : ''}`}
        title={char.name}
        onMouseEnter={extra ? () => onHighlight({ side: step.side, pick: extra.pick }) : undefined}
      >
        <CharacterArt char={char} kind="card" variant={variantFor(step.side)} lazy={false} />
        {(step.kind === 'joker' || step.kind === 'extra') && <span className={`v-tag ${step.kind}`}>{step.kind.toUpperCase()}</span>}
      </div>
    );
  };

  const playing = phase.kind !== 'idle';

  return (
    <section className="v-recap">
      <h2>Draft recap</h2>
      <div className="v-rpbar">
        <div className="v-rpcap">
          <Caption phase={phase} steps={steps} bonusCount={bonusCount} snakeLength={snakeLength} view={view} teamName={teamName} />
        </div>
        <button onClick={() => setPhase(playing ? { kind: 'idle' } : { kind: 'playing', i: 0 })}>
          {playing ? (
            <>
              <GIcon name="stop" /> Stop
            </>
          ) : (
            <>
              <GIcon name="replay" /> Replay draft
            </>
          )}
        </button>
      </div>
      <div className="v-recap-grid" onMouseLeave={() => onHighlight(null)}>
        {SIDES.map((side) => {
          const s = view.bySide[side];
          const bonus = [...s.jokers, ...s.extras].sort((a, b) => a.index - b.index);
          return (
            <div key={side} className={`v-rteam ${side}`}>
              {chunk(
                [
                  ...s.bans.map((st) => face(st, true)),
                  ...(bonus.length > 0 ? [<span key="sep" className="v-rsep" />] : []),
                  ...bonus.map((st) => face(st, true)),
                ].filter(Boolean),
                RECAP_COLUMNS,
              ).map((row, r) => (
                <div key={`bans${r}`} className="v-rrow">
                  <span className="v-rlabel">{r === 0 ? 'Bans' : ''}</span>
                  {row}
                </div>
              ))}
              <div className="v-rrow">
                <span className="v-rlabel">Picks</span>
                {s.picks.map((st, pick) => face(st, false, { pick }))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Faces per recap row (matches the grid columns in verification.css). Long ban lists wrap onto extra rows. */
const RECAP_COLUMNS = 8;

function chunk<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size));
  return rows.length ? rows : [[]];
}

function Caption(props: {
  phase: Phase;
  steps: Step[];
  bonusCount: number;
  snakeLength: number;
  view: DraftView;
  teamName: (side: Side) => string;
}) {
  const { phase, steps, bonusCount, snakeLength, view, teamName } = props;
  if (phase.kind === 'hold') {
    return <span className="v-rpidle">Draft complete · replaying in {REPLAY.loopPauseMs / 1000} s</span>;
  }
  if (phase.kind === 'idle') return <span className="v-rpidle">{steps.length} bans and picks, in draft order</span>;
  const step = steps[phase.i];
  if (!step) return null;
  const char = CHARACTER_BY_ID.get(view.filled(step.index) ?? '');
  const bonus = step.kind === 'joker' || step.kind === 'extra';
  return (
    <>
      <span className={`v-rpstep ${step.side}`}>
        {bonus ? (
          'Bonus'
        ) : (
          <>
            Step {step.index - bonusCount + 1}
            <small> / {snakeLength}</small>
          </>
        )}
      </span>
      <span className="v-rptext">
        <span className={step.side}>{teamName(step.side)}</span> {VERB[step.kind]} <b>{char?.name}</b>
      </span>
    </>
  );
}
