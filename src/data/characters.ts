import raw from '../../data/characters.json';

export const ELEMENTS = ['Pyro', 'Hydro', 'Anemo', 'Electro', 'Dendro', 'Cryo', 'Geo'] as const;
export type Element = (typeof ELEMENTS)[number];
/**
 * A character's element in the draft. 'Omni' (Traveler): any element, chosen in Team
 * Verification; shown with the omni symbol and listed under every element filter.
 */
export type CharElement = Element | 'Omni';

export const WEAPON_TYPES = ['Sword', 'Claymore', 'Polearm', 'Bow', 'Catalyst'] as const;
export type WeaponType = (typeof WEAPON_TYPES)[number];

export type AssetKind = 'sideBust' | 'card' | 'splash' | 'gachaCard' | 'nameCard';

export interface Character {
  id: string;
  name: string;
  element: CharElement;
  rarity: 4 | 5;
  weaponType: WeaponType;
  costByCons: (number | null)[];
  pointsByCons: (number | null)[];
  allowedCons: number[];
  /** Can receive any kind of ban (normal / joker / extra). */
  bannable: boolean;
  /** How many times one team may pick this character (Traveler = 2, one per player). */
  maxPerTeam: number;
  /** The element is chosen per pick in Team Verification (Traveler), and must be. */
  elementSelectable: boolean;
  enkaId: string;
  /** Enka texture names. Usually one; several = show them all (e.g. Lumine + Aether). */
  assetNames: string[];
  /** Local files that replace the Enka image for a given kind. */
  assetOverrides: Partial<Record<AssetKind, string>>;
  /**
   * What the splash image is. 'scene' (default): the wide wish banner, cropped to fill.
   * 'figure': one standing full-body figure (Traveler), shown whole and never cropped through.
   */
  splashStyle?: 'scene' | 'figure';
  /**
   * Yatta avatar ids for voice lines, one per assetName (Lumine, Aether). Default: [enkaId].
   * Also used by scripts/fetch-quotes.mjs (the first id's lines).
   */
  voiceIds?: string[];
  /**
   * The character's namecard (the part after UI_NameCardIcon_), shown behind their pick card.
   * Filled by scripts/fetch-namecards.mjs; Traveler (no character card) is set by hand: "Ysxf7",
   * Achievement: Resplendence (the twins' crossed swords).
   */
  nameCard?: string;
}

export const CHARACTERS: Character[] = (raw as { characters: Character[] }).characters;

export const CHARACTER_BY_ID: ReadonlyMap<string, Character> = new Map(
  CHARACTERS.map((c) => [c.id, c]),
);

export function getCharacter(id: string): Character {
  const c = CHARACTER_BY_ID.get(id);
  if (!c) throw new Error(`Unknown character id: ${id}`);
  return c;
}
