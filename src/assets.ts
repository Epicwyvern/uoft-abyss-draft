import { CHARACTERS, type AssetKind, type Character, type Element } from './data/characters';

/** Single switch for the image host. Yatta mirror: 'https://gi.yatta.moe/assets/UI/' */
export const ASSET_BASE = 'https://enka.network/ui/';

const PREFIX: Record<AssetKind, string> = {
  sideBust: 'UI_AvatarIcon_Side_',
  card: 'UI_AvatarIcon_',
  splash: 'UI_Gacha_AvatarImg_',
  gachaCard: 'UI_Gacha_AvatarIcon_',
  nameCard: 'UI_NameCardPic_',
};

/**
 * URLs for a character's art of one kind. Usually one; several when the character has
 * several assetNames (Traveler: Lumine + Aether). A local override replaces them all.
 * `variant` picks a single assetName (e.g. Lumine for Team 1 in 'byTeam' mode).
 */
export function assetUrls(char: Character, kind: AssetKind, variant?: number): string[] {
  const override = char.assetOverrides[kind];
  if (override) return [import.meta.env.BASE_URL + override];
  // One namecard per character (not per asset name): the wide "_P" version, ~100 KB.
  if (kind === 'nameCard') return char.nameCard ? [`${ASSET_BASE}${PREFIX.nameCard}${char.nameCard}_P.png`] : [];
  const names =
    variant !== undefined && char.assetNames.length > 1
      ? [char.assetNames[variant % char.assetNames.length]!]
      : char.assetNames;
  return names.map((n) => `${ASSET_BASE}${PREFIX[kind]}${n}.png`);
}

/**
 * Art props for a character that may have several asset names (Traveler), given the match's
 * display setting and which twin leads: 'both' shows the pair with that twin in front,
 * 'byTeam' shows that twin alone. Other characters ignore both.
 */
export function twinArt(display: 'both' | 'byTeam', lead: number): { variant?: number; lead: number } {
  return display === 'byTeam' ? { variant: lead, lead } : { lead };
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

/**
 * Every character's grid card and side bust, then the heavy splash art the pick/ban cut-ins use.
 * Runs once per page load, whichever screen asks first (Match Setup, for every viewer, or the draft).
 */
export function preloadCharacterArt(onProgress: (p: PreloadProgress) => void = () => {}) {
  preloadAll(
    [
      ...CHARACTERS.flatMap((c) => [...assetUrls(c, 'card'), ...assetUrls(c, 'sideBust')]),
      ...CHARACTERS.flatMap((c) => assetUrls(c, 'splash')),
    ],
    onProgress,
  );
}

// ---------- element icons ----------

/** Yatta's mirror of the same game files. */
const YATTA_BASE = 'https://gi.yatta.moe/assets/UI/';

/** The game's internal element names, used in the icon file names. */
const ELEMENT_FILE: Record<Element, string> = {
  Pyro: 'Fire',
  Hydro: 'Water',
  Anemo: 'Wind',
  Electro: 'Electric',
  Dendro: 'Grass',
  Cryo: 'Ice',
  Geo: 'Rock',
};

/**
 * Element icon URL. All seven come from Yatta's mirror: Enka lacks the Cryo icon
 * (UI_Buff_Element_Ice is 404), and one source keeps them consistent (checked 2026-11-30).
 */
export function elementIconUrl(element: Element): string {
  return `${YATTA_BASE}UI_Buff_Element_${ELEMENT_FILE[element]}.png`;
}

/**
 * The Genius Invokation omni die (iridescent, blank: the game draws the knot on top, and so does
 * ElementIcon). The only copy found online, 60×64 (checked 2026-12-03).
 */
export const OMNI_DIE_URL = `${YATTA_BASE}UI_Gcg_DiceS_Any.png`;

/**
 * The Mora icon (256×256, the coin drawn a little inside a soft glow): both faces of the coin flip's
 * coin. Yatta's mirror (checked 2026-12-07).
 */
export const MORA_URL = `${YATTA_BASE}UI_ItemIcon_202.png`;

/**
 * Game UI textures Enka and Yatta don't mirror: an extracted-texture repo on GitHub
 * (PandaLeei/gsgametextures), served by jsDelivr. Pinned to a commit, so the files never change
 * under us and jsDelivr caches them for a year. Paths are as in the game: <Group>/<Sub>/<Name>.png.
 */
const TEXTURES_BASE = 'https://cdn.jsdelivr.net/gh/PandaLeei/gsgametextures@c908d67b979d9a7fb93a3cfe71f1e2c306a17e2a/Texture2D/UI/';

/** The Abyssal Moon Spire (floors 9–12) background, 1024×576: behind every screen. */
export const ABYSS_SPIRE_BG_URL = `${TEXTURES_BASE}Tower/Bg3/UI_Tower_Bg3.png`;

// ---------- voice lines ----------

/**
 * A voice-over clip on Yatta's mirror (Ogg, ~80 KB, CORS open, cached for months; checked
 * 2026-12-03). `lang` is a folder name (EN, JP, CHS, KR); `avatarId` is the character's Yatta id
 * (enkaId, or one of voiceIds for the Traveler twins); `audioId` comes from data/quotes.json.
 */
export function voiceLineUrl(lang: string, avatarId: string, audioId: string): string {
  return `${YATTA_BASE.replace('/UI/', '/Audio/')}${lang}/${avatarId}/${audioId}.ogg`;
}

// ---------- abyss enemies ----------

/** Enemy icons, hotlinked from alioth.wiki (Enka doesn't host monster icons; checked 2026-12-02). */
export function monsterIconUrl(icon: string): string {
  return `https://transform.alioth.wiki/i/gi/MonsterIcon/${icon}.png`;
}
