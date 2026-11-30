import { assetUrls } from '../assets';
import type { AssetKind, Character } from '../data/characters';
import { useImageRetry } from '../hooks/useImageRetry';

interface Props {
  char: Character;
  kind: AssetKind;
  /** Pick one assetName (byTeam Traveler). Omit to show all (split). */
  variant?: number;
  className?: string;
  /** Lazy by default; pass false for images that are on screen at once. */
  lazy?: boolean;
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
 * Renders a character image from Enka. Never breaks: a failed image is retried once, then
 * falls back to an element-coloured tile with the name.
 */
export function CharacterArt({ char, kind, variant, className = '', lazy = true }: Props) {
  const urls = assetUrls(char, kind, variant);
  // Keyed by *which* image set, so reusing this component for another character starts over.
  const { attempt, failed, onError } = useImageRetry(urls.join('|'));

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
          key={`${url}#${attempt}`}
          src={url}
          alt={urls.length > 1 ? '' : char.name}
          draggable={false}
          loading={lazy ? 'lazy' : undefined}
          style={{ clipPath: splitClip(i, urls.length) }}
          onError={onError}
        />
      ))}
    </div>
  );
}
