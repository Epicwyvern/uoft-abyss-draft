import type { ComponentType } from 'react';
import type { Action, Match } from '../engine/match';
import { Abyss72Screens } from './abyss72/Screens';
import { abyss72 } from './abyss72/format';

export interface StageScreensProps {
  match: Match;
  dispatch: (a: Action) => void;
  /** Offline app only: start an online session for this match. */
  onGoOnline?: () => void;
  /** Offline app only: back to the main menu (the match stays saved). */
  onMenu?: () => void;
  /** Online console only: end the room and carry on offline (the match stays saved). */
  onEndOnline?: () => void;
}

/**
 * Each format's screens, by format id: the component shows the screen for `match.stage`.
 * The data half of a format is in src/formats/index.ts; both registries list the same ids.
 */
export const FORMAT_SCREENS: Readonly<Record<string, ComponentType<StageScreensProps>>> = {
  [abyss72.id]: Abyss72Screens,
};
