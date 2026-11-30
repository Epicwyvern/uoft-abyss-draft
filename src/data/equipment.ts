import weaponsRaw from '../../data/weapons.json';
import artifactsRaw from '../../data/artifacts.json';
import { ASSET_BASE } from '../assets';
import type { WeaponType } from './characters';

export interface Weapon {
  id: string;
  name: string;
  type: WeaponType;
  rarity: 3 | 4 | 5;
  /** 5-star only: standard banner or not. Costs live in the ruleset. */
  pool?: 'standard' | 'exclusive';
  /** Grows with release order, so it sorts newest first. */
  yattaId: number;
  assetName: string;
}

export interface ArtifactSet {
  id: number;
  name: string;
  maxRarity: number;
  assetName: string;
}

export const WEAPONS: Weapon[] = (weaponsRaw as { weapons: Weapon[] }).weapons;
export const WEAPON_BY_ID: ReadonlyMap<string, Weapon> = new Map(WEAPONS.map((w) => [w.id, w]));

/** 5-star sets first, newest first (data file order). */
export const ARTIFACT_SETS: ArtifactSet[] = (artifactsRaw as { artifacts: ArtifactSet[] }).artifacts;
export const ARTIFACT_BY_ID: ReadonlyMap<number, ArtifactSet> = new Map(ARTIFACT_SETS.map((a) => [a.id, a]));

export const iconUrl = (assetName: string) => `${ASSET_BASE}${assetName}.png`;
