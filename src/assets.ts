import type { AssetKind, Character } from './data/characters';

/** Single switch for the image host. Yatta mirror: 'https://gi.yatta.moe/assets/UI/' */
export const ASSET_BASE = 'https://enka.network/ui/';

const PREFIX: Record<AssetKind, string> = {
  sideBust: 'UI_AvatarIcon_Side_',
  card: 'UI_AvatarIcon_',
  splash: 'UI_Gacha_AvatarImg_',
  gachaCard: 'UI_Gacha_AvatarIcon_',
};

/**
 * URLs for a character's art of one kind. Usually one; several when the character has
 * several assetNames (Traveler: Lumine + Aether). A local override replaces them all.
 * `variant` picks a single assetName (e.g. Lumine for Team 1 in 'byTeam' mode).
 */
export function assetUrls(char: Character, kind: AssetKind, variant?: number): string[] {
  const override = char.assetOverrides[kind];
  if (override) return [import.meta.env.BASE_URL + override];
  const names =
    variant !== undefined && char.assetNames.length > 1
      ? [char.assetNames[variant % char.assetNames.length]!]
      : char.assetNames;
  return names.map((n) => `${ASSET_BASE}${PREFIX[kind]}${n}.png`);
}

// ---------- background preloading (fills the browser cache) ----------

export interface PreloadProgress {
  done: number;
  total: number;
}

let started = false;

/** Loads URLs a few at a time so the page stays responsive. Runs once per page load. */
export function preloadAll(urls: string[], onProgress: (p: PreloadProgress) => void, concurrency = 6) {
  if (started) return;
  started = true;
  const queue = [...new Set(urls)];
  const total = queue.length;
  let done = 0;
  const next = () => {
    const url = queue.shift();
    if (!url) return;
    const img = new Image();
    img.onload = img.onerror = () => {
      done++;
      onProgress({ done, total });
      next();
    };
    img.src = url;
  };
  onProgress({ done, total });
  for (let i = 0; i < concurrency; i++) next();
}
