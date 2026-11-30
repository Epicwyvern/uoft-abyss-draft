import { elementIconUrl } from '../assets';
import type { Element } from '../data/characters';
import { useImageRetry } from '../hooks/useImageRetry';

/** The game's element icon. Retried once, then falls back to a coloured dot. */
export function ElementIcon({ element, className = '' }: { element: Element; className?: string }) {
  const url = elementIconUrl(element);
  const { attempt, failed, onError } = useImageRetry(url);
  if (failed) return <span className={`el-icon el-icon-fallback el-${element} ${className}`} title={element} />;
  return <img key={attempt} className={`el-icon ${className}`} src={url} alt={element} title={element} draggable={false} onError={onError} />;
}
