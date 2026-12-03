import raw from '../../data/quotes.json';
import { voiceLineUrl } from '../assets';
import type { StepKind } from '../engine/draft';
import type { Character } from './characters';

/** A line as stored: { text, audio } from the script, or a plain string typed by hand (silent). */
type RawLine = string | { text: string; audio?: string };

interface QuoteFile {
  fallback: { pick: RawLine[]; ban: RawLine[] };
  quotes: Record<string, { pick: RawLine[]; ban: RawLine[] }>;
}

const DATA = raw as QuoteFile;

export interface Line {
  text: string;
  /** In-game voice-over id; absent for fallback and hand-written lines. */
  audio?: string;
}

/** Small stable hash, so every viewer of a room gets the same line for the same step. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * The line a character says when picked (their "Joining Party" lines) or banned (their "Fallen"
 * lines), from data/quotes.json. `seed` (the step index) varies the line between steps.
 */
export function lineFor(char: Character, kind: StepKind, seed: number): Line | null {
  const group = kind === 'pick' ? 'pick' : 'ban';
  const own = DATA.quotes[char.id]?.[group] ?? [];
  const list = own.length ? own : DATA.fallback[group];
  if (!list.length) return null;
  const l = list[hash(`${char.id}:${seed}`) % list.length]!;
  const line = typeof l === 'string' ? { text: l } : l;
  return { text: line.text.replaceAll('{name}', char.name), audio: own.length ? line.audio : undefined };
}

/**
 * Where that line's voice-over is, in `lang`. Traveler: the twin in front (`twin`) speaks; without
 * one, it alternates by step.
 */
export function voiceUrlFor(char: Character, line: Line | null, seed: number, lang: string, twin?: number): string | null {
  if (!line?.audio) return null;
  const ids = char.voiceIds?.length ? char.voiceIds : [char.enkaId];
  const id = ids[(twin ?? seed) % ids.length]!;
  return voiceLineUrl(lang, id, line.audio);
}
