import raw from '../../data/characters.json';

export const ELEMENTS = ['Pyro', 'Hydro', 'Anemo', 'Electro', 'Dendro', 'Cryo', 'Geo'] as const;
export type Element = (typeof ELEMENTS)[number];

export const WEAPON_TYPES = ['Sword', 'Claymore', 'Polearm', 'Bow', 'Catalyst'] as const;
export type WeaponType = (typeof WEAPON_TYPES)[number];

export type AssetKind = 'sideBust' | 'card' | 'splash' | 'gachaCard';

export interface Character {
  id: string;
  name: string;
  element: Element;
  rarity: 4 | 5;
  weaponType: WeaponType;
  costByCons: (number | null)[];
  pointsByCons: (number | null)[];
  allowedCons: number[];
  /** Can receive any kind of ban (normal / joker / extra). */
  bannable: boolean;
  /** How many times one team may pick this character (Traveler = 2, one per player). */
  maxPerTeam: number;
  /** Element can be changed later (Traveler). `element` is the default. */
  elementSelectable: boolean;
  enkaId: string;
  /** Enka texture names. Usually one; several = show them all (e.g. Lumine + Aether). */
  assetNames: string[];
  /** Local files that replace the Enka image for a given kind. */
  assetOverrides: Partial<Record<AssetKind, string>>;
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
