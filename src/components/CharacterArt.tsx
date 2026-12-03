import { assetUrls } from '../assets';
import type { AssetKind, Character } from '../data/characters';
import { useImageRetry } from '../hooks/useImageRetry';

interface Props {
  char: Character;
  kind: AssetKind;
  /** Pick one assetName (byTeam Traveler). Omit to show all (Lumine and Aether side by side). */
  variant?: number;
  /** When all are shown: which one leads (in front, or on the left of a split). Default 0. */
  lead?: number;
  className?: string;
  /** Lazy by default; pass false for images that are on screen at once. */
  lazy?: boolean;
}

/**
 * Renders a character image from Enka. Never breaks: a failed image is retried once, then
 * falls back to an element-coloured tile with the name.
 *
 * Several asset names (Traveler) render as a pair: each twin gets their own half, with their
 * face centred in it (`art-pair`, styled in styles.css). A 'figure' splash (a standing full-body
 * portrait instead of the wide wish banner) is shown whole (`art-figure`).
 */
export function CharacterArt({ char, kind, variant, lead = 0, className = '', lazy = true }: Props) {
  const all = assetUrls(char, kind, variant);
  const first = all.length > 1 ? lead % all.length : 0;
  const urls = first ? [all[first]!, ...all.filter((_, i) => i !== first)] : all;
  // Keyed by *which* image set, so reusing this component for another character starts over.
  const { attempt, failed, onError } = useImageRetry(urls.join('|'));

  if (failed || urls.length === 0) {
    return (
      <div className={`art art-fallback el-${char.element} ${className}`} title={char.name}>
        <span>{char.name}</span>
      </div>
    );
  }
  const figure = kind === 'splash' && char.splashStyle === 'figure' && !char.assetOverrides.splash;
  const pair = urls.length > 1;
  return (
    <div className={`art art-${kind} ${figure ? 'art-figure' : ''} ${pair ? 'art-pair' : ''} ${className}`}>
      {urls.map((url, i) => (
        <img
          key={`${url}#${attempt}`}
          src={url}
          className={pair ? `pair-${i}` : undefined}
          alt={i === 0 ? char.name : ''}
          draggable={false}
          loading={lazy ? 'lazy' : undefined}
          onError={onError}
        />
      ))}
    </div>
  );
}
