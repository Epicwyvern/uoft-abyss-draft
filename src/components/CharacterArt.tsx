import { useState } from 'react';
import { assetUrls } from '../assets';
import type { AssetKind, Character } from '../data/characters';

interface Props {
  char: Character;
  kind: AssetKind;
  /** Pick one assetName (byTeam Traveler). Omit to show all (split). */
  variant?: number;
  className?: string;
}

/** Diagonal split for characters with several asset names (Lumine | Aether). */
function splitClip(i: number, n: number): string | undefined {
  if (n < 2) return undefined;
  const w = 100 / n;
  const skew = 10;
  const l = i * w;
  const r = (i + 1) * w;
  const tl = i === 0 ? 0 : l + skew;
  const tr = i === n - 1 ? 100 : r + skew;
  const bl = i === 0 ? 0 : l - skew;
  const br = i === n - 1 ? 100 : r - skew;
  return `polygon(${tl}% 0, ${tr}% 0, ${br}% 100%, ${bl}% 100%)`;
}

/**
 * Renders a character image from Enka. Never breaks: any failed image falls back to an
 * element-coloured tile with the name.
 */
export function CharacterArt({ char, kind, variant, className = '' }: Props) {
  const urls = assetUrls(char, kind, variant);
  // Remember *which* image set failed, so reusing this component for another character retries.
  const key = urls.join('|');
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const failed = failedKey === key;
  const setFailed = () => setFailedKey(key);

  if (failed || urls.length === 0) {
    return (
      <div className={`art art-fallback el-${char.element} ${className}`} title={char.name}>
        <span>{char.name}</span>
      </div>
    );
  }
  return (
    <div className={`art art-${kind} ${className}`}>
      {urls.map((url, i) => (
        <img
          key={url}
          src={url}
          alt={urls.length > 1 ? '' : char.name}
          draggable={false}
          loading="lazy"
          style={{ clipPath: splitClip(i, urls.length) }}
          onError={setFailed}
        />
      ))}
    </div>
  );
}
