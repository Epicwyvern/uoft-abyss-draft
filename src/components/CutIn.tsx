import { useEffect, type CSSProperties } from 'react';
import { playVoice } from '../audio/voice';
import { getVoicePrefs, PRESENTATION, type CutInMode } from '../config/presentation';
import { CHARACTER_BY_ID } from '../data/characters';
import { lineFor, voiceUrlFor } from '../data/quotes';
import type { Step, StepKind } from '../engine/draft';
import { CharacterArt } from './CharacterArt';
import { ElementIcon } from './ElementIcon';

const KIND_LABEL: Record<StepKind, string> = { ban: 'Ban', pick: 'Pick', joker: 'Joker Ban', extra: 'Extra Ban' };
const STAMP: Record<StepKind, string> = { ban: 'Banned', pick: '', joker: 'Joker Ban', extra: 'Extra Ban' };

interface Props {
  characterId: string;
  step: Step;
  teamName: string;
  /** Traveler: one twin alone (byTeam display). */
  variant?: number;
  /** Traveler: the twin in front, who also speaks. */
  lead?: number;
  mode: Exclude<CutInMode, 'off'>;
  onDone: () => void;
}

/**
 * The moment a pick or ban locks in. Picks: the splash art sweeps in on a gold (5★) or purple (4★)
 * light, like a wish, with the character's "Joining Party" line. Bans: the art drains to grey, a
 * seal slashes across it and the character's "Fallen" line plays. The line is voiced (in this
 * device's voice language) unless muted; the voice may run past the cut-in. It never takes input,
 * so the next team can keep working underneath; Esc dismisses it.
 */
export function CutIn({ characterId, step, teamName, variant, lead, mode, onDone }: Props) {
  const char = CHARACTER_BY_ID.get(characterId);
  const pick = step.kind === 'pick';
  const full = pick ? PRESENTATION.cutIn.pickMs : PRESENTATION.cutIn.banMs;
  const ms = mode === 'compact' ? Math.round(full * 0.62) : full;

  const line = char ? lineFor(char, step.kind, step.index) : null;

  useEffect(() => {
    const t = window.setTimeout(onDone, ms);
    return () => window.clearTimeout(t);
  }, [ms, onDone]);

  // Once per cut-in (it is keyed by step), read at that moment: changing the language mid-line
  // doesn't restart it.
  useEffect(() => {
    const prefs = getVoicePrefs();
    if (!char || prefs.muted || prefs.volume <= 0) return;
    const url = voiceUrlFor(char, line, step.index, prefs.lang, lead);
    if (!url) return;
    const t = window.setTimeout(() => playVoice(url, prefs.volume), PRESENTATION.voice.delayMs);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!char) return null;
  const quote = line?.text;
  const nameSize = char.name.length > 15 ? 'xl' : char.name.length > 10 ? 'l' : '';

  return (
    <div
      className={`cutin ${mode} ${pick ? 'pick' : 'ban'} k-${step.kind} ${step.side} r${char.rarity} el-${char.element}`}
      style={{ '--ci-ms': `${ms}ms` } as CSSProperties}
      role="status"
      aria-label={`${teamName} ${KIND_LABEL[step.kind].toLowerCase()}s ${char.name}`}
    >
      <div className="ci-dim" />
      <div className="ci-band">
        <div className="ci-light" />
        <div className="ci-art">
          <CharacterArt char={char} kind="splash" variant={variant} lead={lead} lazy={false} />
        </div>
        <div className="ci-shade" />
        {!pick && <div className="ci-slash" />}
      </div>
      <div className="ci-streak" />
      <div className="ci-text">
        <div className="ci-kicker">
          <span className="ci-team">{teamName}</span>
          <span className="ci-sep" />
          {KIND_LABEL[step.kind]} {step.number}
        </div>
        <div className={`ci-name ${nameSize}`}>
          <ElementIcon element={char.element} className="ci-el" />
          {char.name}
        </div>
        {pick ? (
          <div className="ci-stars" aria-label={`${char.rarity} stars`}>
            {Array.from({ length: char.rarity }, (_, i) => (
              <span key={i} style={{ animationDelay: `${520 + i * 70}ms` }}>★</span>
            ))}
          </div>
        ) : (
          <div className="ci-stamp">{STAMP[step.kind]}</div>
        )}
        {quote && <blockquote className="ci-quote">“{quote}”</blockquote>}
      </div>
    </div>
  );
}
