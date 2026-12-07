import type { Ruleset } from '../config/ruleset';
import type { Stage } from '../engine/match';

/**
 * A tournament format: what a match is played under. The format decides the flow (which stages, in
 * what order) and starts the match with its rules; its screens live in the matching UI registry
 * (src/formats/screens.ts). Everything a host may tune per event is in `ruleset` (plain data);
 * a format is the part that doesn't change between events of the same kind.
 *
 * A new format reuses the engine pieces (draft, verification, clear times) and the screens that
 * show them; see docs/FORMATS.md.
 */
export interface FormatDef {
  /** Stored in every match and match file. Never reuse or rename one: old files name it. */
  id: string;
  /** Shown on the format picker and the setup screen. */
  name: string;
  /** The game mode it's played in, as the game names it ("Spiral Abyss", "Stygian Onslaught"). Leads the picker card with the players a side. */
  endgame: string;
  /** A sentence or two: what the teams do. */
  summary: string;
  /** Art on the format picker (a URL). */
  art?: string;
  /** The rules a new match starts with. The host can still change them in Match Setup. */
  ruleset: Ruleset;
  /** The flow, in order. A match file at a stage outside this list doesn't load. */
  stages: readonly Stage[];
  /** How each stage is named in sentences ("saved at the draft"). */
  stageNames: Partial<Record<Stage, string>>;
  /** Each stage as a step's title ("Step 4 of 7 · Draft"). */
  stageTitles: Partial<Record<Stage, string>>;
  /** Key facts for the picker, from the rules (so they stay true when the rules change). */
  facts(ruleset: Ruleset): string[];
}
