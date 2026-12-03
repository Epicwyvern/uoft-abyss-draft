import { abyss72 } from './abyss72/format';
import type { FormatDef } from './types';

export type { FormatDef } from './types';

/** Every format this version of the app can play, in picker order. */
export const FORMATS: readonly FormatDef[] = [abyss72];

export const FORMAT_BY_ID: ReadonlyMap<string, FormatDef> = new Map(FORMATS.map((f) => [f.id, f]));

/** New matches with no format chosen (tests, a fresh console). */
export const DEFAULT_FORMAT_ID = abyss72.id;

/** Matches saved before formats existed were all played under this one. */
export const LEGACY_FORMAT_ID = abyss72.id;

export function formatById(id: string): FormatDef | undefined {
  return FORMAT_BY_ID.get(id);
}
