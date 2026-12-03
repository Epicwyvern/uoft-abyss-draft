import type { Side, VerificationRules } from '../config/ruleset';
import type { CharElement, Element } from '../data/characters';

/**
 * Phase 2: each team arranges its picks into chambers and records what each character brings.
 * Pure functions over plain data; see docs/VERIFICATION_PHASE.md.
 */

export type Refinement = 1 | 2 | 3 | 4 | 5;

export interface EquippedWeapon {
  weaponId: string;
  refinement: Refinement;
}

export type ArtifactChoice =
  | { kind: 'fourPiece'; setId: number }
  | { kind: 'twoTwo'; setIds: [number, number] };

/** One picked character's loadout. Keyed by the team's pick number, so two Travelers stay distinct. */
export interface Loadout {
  /** The pick this loadout belongs to; used to keep loadouts when returning from the draft. */
  characterId: string;
  /** null = not set yet (only when the constellation changes the cost). */
  cons: number | null;
  level: number;
  weapon: EquippedWeapon | null;
  artifacts: ArtifactChoice | null;
  /** Only for elementSelectable characters (Traveler). */
  element: Element | null;
}

export interface TeamVerification {
  /** Pick numbers (0-based) in board order: the first `charactersPerChamber` are Chamber 1, and so on. */
  order: number[];
  /** By pick number. */
  loadouts: Loadout[];
  /** chamberPlayers[c] = index into the team's player list. */
  chamberPlayers: number[];
  confirmed: boolean;
  /**
   * Online play: the team has handed its lineup in (docs/MULTIPLAYER.md §5.2). Edits don't clear it;
   * the team must take it back first, and the host can send it back. Unused in local mode.
   */
  submitted: boolean;
}

export interface VerificationState {
  teams: Record<Side, TeamVerification>;
  locked: boolean;
}

/** Only the character fields verification needs, so tests can use fake characters. */
export interface VCharacter {
  id: string;
  name: string;
  costByCons: (number | null)[];
  weaponType: string;
  element: CharElement;
  elementSelectable: boolean;
}

export interface VWeapon {
  id: string;
  name: string;
  type: string;
  rarity: number;
  /** 5-star only. */
  pool?: 'standard' | 'exclusive';
}

export interface Catalog {
  character: (id: string) => VCharacter | undefined;
  weapon: (id: string) => VWeapon | undefined;
}

// ---------- costs ----------

/** Cost of a character at a constellation. Unset counts as C0 until it's chosen. */
export function characterCost(char: VCharacter, cons: number | null): number {
  return char.costByCons[cons ?? 0] ?? 0;
}

export function weaponCost(rules: VerificationRules, characterId: string, weapon: VWeapon | undefined): number {
  if (!weapon) return 0;
  const overrides = rules.weaponCostOverrides.filter((o) => o.weaponId === weapon.id);
  const own = overrides.find((o) => o.characterId === characterId);
  const general = overrides.find((o) => o.characterId === undefined);
  if (own) return own.cost;
  if (general) return general.cost;
  if (weapon.rarity < 5) return rules.weaponCost.lowerRarity;
  return weapon.pool === 'standard' ? rules.weaponCost.standard5 : rules.weaponCost.exclusive5;
}

/** Constellation is worth asking for only when it changes the cost (not for 4-stars or Traveler). */
export function consMatters(char: VCharacter): boolean {
  const permitted = char.costByCons.filter((c): c is number => c !== null);
  return new Set(permitted).size > 1;
}

// ---------- building ----------

export function newLoadout(rules: VerificationRules, char: VCharacter): Loadout {
  return {
    characterId: char.id,
    cons: consMatters(char) ? null : 0,
    level: rules.defaultLevel,
    weapon: null,
    artifacts: null,
    element: null, // elementSelectable: chosen by the team; until then the lineup can't be confirmed
  };
}

function newTeam(rules: VerificationRules, picks: string[], catalog: Catalog): TeamVerification {
  return {
    order: picks.map((_, i) => i),
    loadouts: picks.map((id) => newLoadout(rules, mustChar(catalog, id))),
    chamberPlayers: Array.from({ length: rules.chambers }, (_, i) => i),
    confirmed: false,
    submitted: false,
  };
}

/**
 * The same team with every choice reset to defaults: what a viewer gets while a lineup is hidden.
 * Only the picks (already public from the draft) survive, so nothing private leaks.
 */
export function blankTeam(rules: VerificationRules, team: TeamVerification, catalog: Catalog): TeamVerification {
  return newTeam(
    rules,
    team.loadouts.map((l) => l.characterId),
    catalog,
  );
}

/**
 * Verification state for these picks. With `prev` (returning from the draft), loadouts whose pick
 * is unchanged are kept, changed picks start fresh, and a team with any change is unconfirmed.
 */
export function buildVerification(
  rules: VerificationRules,
  picks: Record<Side, string[]>,
  catalog: Catalog,
  prev: VerificationState | null = null,
): VerificationState {
  const team = (side: Side): TeamVerification => {
    const ids = picks[side];
    const old = prev?.teams[side];
    if (!old || old.loadouts.length !== ids.length) return newTeam(rules, ids, catalog);
    let changed = false;
    const loadouts = ids.map((id, i) => {
      const l = old.loadouts[i]!;
      if (l.characterId === id) return l;
      changed = true;
      return newLoadout(rules, mustChar(catalog, id));
    });
    return { ...old, loadouts, confirmed: old.confirmed && !changed, submitted: (old.submitted ?? false) && !changed };
  };
  return { teams: { T1: team('T1'), T2: team('T2') }, locked: false };
}

function mustChar(catalog: Catalog, id: string): VCharacter {
  const c = catalog.character(id);
  if (!c) throw new Error(`Unknown character id: ${id}`);
  return c;
}

// ---------- derived view ----------

export interface PickCost {
  character: number;
  weapon: number;
}

export interface ChamberView {
  index: number;
  /** Pick numbers in this chamber, in board order. */
  picks: number[];
  /** Board positions of those picks (for swapping). */
  positions: number[];
  cost: number;
  over: boolean;
}

export interface TeamView {
  chambers: ChamberView[];
  costs: PickCost[];
  characterCost: number;
  weaponCost: number;
  total: number;
  over: boolean;
  /** Everything stopping Confirm, most important first. */
  errors: string[];
  canConfirm: boolean;
}

export function deriveTeam(rules: VerificationRules, team: TeamVerification, catalog: Catalog): TeamView {
  const per = rules.charactersPerChamber;
  const errors: string[] = [];
  const minor: string[] = [];

  const costs = team.loadouts.map((l) => {
    const char = catalog.character(l.characterId);
    const weapon = l.weapon ? catalog.weapon(l.weapon.weaponId) : undefined;
    return {
      character: char ? characterCost(char, l.cons) : 0,
      weapon: weaponCost(rules, l.characterId, weapon),
    };
  });

  const chambers: ChamberView[] = Array.from({ length: rules.chambers }, (_, c) => {
    const positions = Array.from({ length: per }, (_, i) => c * per + i).filter((p) => p < team.order.length);
    const picks = positions.map((p) => team.order[p]!);
    const cost = picks.reduce((s, pi) => s + costs[pi]!.character + costs[pi]!.weapon, 0);
    return { index: c, picks, positions, cost, over: cost > rules.costCapPerChamber };
  });

  const expected = rules.chambers * per;
  if (team.order.length !== expected) {
    errors.push(`Team has ${team.order.length} picks; the ruleset expects ${expected} (${rules.chambers} × ${per})`);
  }

  const characterTotal = costs.reduce((s, c) => s + c.character, 0);
  const weaponTotal = costs.reduce((s, c) => s + c.weapon, 0);
  const total = characterTotal + weaponTotal;
  if (total > rules.costCapPerTeam) errors.push(`Team over cap: ${total} / ${rules.costCapPerTeam}`);
  for (const ch of chambers) {
    if (ch.over) errors.push(`Chamber ${ch.index + 1} over cap: ${ch.cost} / ${rules.costCapPerChamber}`);
    // V2: the same character twice in one chamber (two Travelers must split up).
    const seen = new Set<string>();
    for (const pi of ch.picks) {
      const id = team.loadouts[pi]!.characterId;
      if (seen.has(id)) errors.push(`Chamber ${ch.index + 1} has ${catalog.character(id)?.name ?? id} twice`);
      seen.add(id);
    }
  }

  team.loadouts.forEach((l) => {
    const char = catalog.character(l.characterId);
    if (!char) return;
    const name = char.name;
    if (l.cons === null) minor.push(`${name}: constellation not set`);
    else if (char.costByCons[l.cons] === undefined || char.costByCons[l.cons] === null) minor.push(`${name}: C${l.cons} not permitted`);
    if (!l.weapon) minor.push(`${name}: no weapon`);
    else {
      const w = catalog.weapon(l.weapon.weaponId);
      if (!w) minor.push(`${name}: unknown weapon`);
      else if (w.type !== char.weaponType) minor.push(`${name} can't use a ${w.type.toLowerCase()}`);
    }
    if (char.elementSelectable && !l.element) minor.push(`${name}: element not set`);
  });

  errors.push(...minor);
  const over = total > rules.costCapPerTeam;
  return {
    chambers,
    costs,
    characterCost: characterTotal,
    weaponCost: weaponTotal,
    total,
    over,
    errors,
    canConfirm: errors.length === 0,
  };
}

// ---------- edits ----------

/** Swap the picks at two board positions. Loadouts travel with the pick. */
export function swapPositions(team: TeamVerification, a: number, b: number): TeamVerification {
  if (a === b || a < 0 || b < 0 || a >= team.order.length || b >= team.order.length) return team;
  const order = [...team.order];
  [order[a], order[b]] = [order[b]!, order[a]!];
  return { ...team, order, confirmed: false };
}

/** Swap which player takes Chamber 1 and Chamber 2. */
export function swapChamberPlayers(team: TeamVerification): TeamVerification {
  if (team.chamberPlayers.length < 2) return team;
  const chamberPlayers = [...team.chamberPlayers];
  [chamberPlayers[0], chamberPlayers[1]] = [chamberPlayers[1]!, chamberPlayers[0]!];
  return { ...team, chamberPlayers, confirmed: false };
}

export function patchLoadout(team: TeamVerification, pick: number, patch: Partial<Omit<Loadout, 'characterId'>>): TeamVerification {
  const old = team.loadouts[pick];
  if (!old) return team;
  const loadouts = team.loadouts.map((l, i) => (i === pick ? { ...l, ...patch } : l));
  return { ...team, loadouts, confirmed: false };
}
