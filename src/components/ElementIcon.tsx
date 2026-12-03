import { elementIconUrl, OMNI_DIE_URL } from '../assets';
import type { CharElement } from '../data/characters';
import { useImageRetry } from '../hooks/useImageRetry';

/** The game's element icon. Retried once, then falls back to a coloured dot. */
export function ElementIcon({ element, className = '' }: { element: CharElement; className?: string }) {
  if (element === 'Omni') return <OmniIcon className={className} />;
  return <GameIcon url={elementIconUrl(element)} element={element} className={className} />;
}

function GameIcon({ url, element, className }: { url: string; element: string; className: string }) {
  const { attempt, failed, onError } = useImageRetry(url);
  if (failed) return <span className={`el-icon el-icon-fallback el-${element} ${className}`} title={element} />;
  return <img key={attempt} className={`el-icon ${className}`} src={url} alt={element} title={element} draggable={false} onError={onError} />;
}

// The omni knot: three interlaced vesica loops (a triquetra) around a ring, as on the GCG omni die.
const KNOT = (() => {
  const cx = 50;
  const cy = 54;
  const out = 37; // loop tip, out from the centre
  const back = 11; // the inner tip reaches past the centre, so the loops interlace
  const r = ((out + back) / Math.sqrt(3)).toFixed(2);
  const f = (n: number) => n.toFixed(2);
  return [-90, 30, 150]
    .map((deg) => {
      const ux = Math.cos((deg * Math.PI) / 180);
      const uy = Math.sin((deg * Math.PI) / 180);
      const ax = cx + ux * out;
      const ay = cy + uy * out;
      const bx = cx - ux * back;
      const by = cy - uy * back;
      return `M${f(ax)} ${f(ay)}A${r} ${r} 0 0 1 ${f(bx)} ${f(by)}A${r} ${r} 0 0 1 ${f(ax)} ${f(ay)}Z`;
    })
    .join('');
})();

/** Omni (Traveler in the draft): the GCG omni die with the knot drawn over it. */
function OmniIcon({ className }: { className: string }) {
  const { attempt, failed, onError } = useImageRetry(OMNI_DIE_URL);
  return (
    <span className={`el-icon el-omni ${className}`} title="Omni: element chosen in Team Verification" role="img" aria-label="Omni">
      {!failed && <img key={attempt} src={OMNI_DIE_URL} alt="" draggable={false} onError={onError} />}
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <g fill="none" strokeLinejoin="round">
          <g stroke="rgba(60, 40, 20, 0.55)" strokeWidth="11">
            <path d={KNOT} />
            <circle cx="50" cy="54" r="15" />
          </g>
          <g stroke="#fff3d6" strokeWidth="6">
            <path d={KNOT} />
            <circle cx="50" cy="54" r="15" />
          </g>
        </g>
      </svg>
    </span>
  );
}
