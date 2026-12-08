import { animate, type AnimationPlaybackControls } from 'motion';
import { useEffect, useRef } from 'react';
import { MORA_URL } from '../assets';
import { PRESENTATION } from '../config/presentation';
import type { Coin } from '../engine/match';

/**
 * The coin flip's Mora coin: the game's Mora icon on both faces. Heads is the face as struck;
 * tails is the same face turned over (knot pointing down), so its light falls from below and the
 * knot reads as sunken. A band of thin strips round the rim gives it an edge when seen side-on.
 *
 * It spins on its edge and drops flat for each new flip (`flipId` changes with a result set), then
 * calls `onLanded`; every client plays it when the flip arrives. A flip already made at mount is
 * shown at rest, and so is the last face while there's no result (after a swap).
 */

const EDGE_STRIPS = 56;
const STRIPS = Array.from({ length: EDGE_STRIPS }, (_, i) => {
  const deg = (i / EDGE_STRIPS) * 360;
  // Lit from above, with light reeding: alternate strips a shade brighter.
  const light = 34 + 18 * Math.cos(((deg - 20) * Math.PI) / 180) + (i % 2 ? 0 : 5);
  return { deg, background: `hsl(40 70% ${light}%)` };
});

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const outCubic = (u: number) => 1 - Math.pow(1 - u, 3);
/** A damped wobble that starts and ends at 0. */
const wobble = (u: number, cycles: number) => Math.exp(-5 * u) * Math.sin(cycles * 2 * Math.PI * u);
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Pose {
  spin: number;
  tilt: number;
  scale: number;
}

/** Table spin at time t (0..1): fast on its edge, slowing, then flat with a wobble. */
function spinPose(t: number, from: number, to: number, landAt: number): Pose {
  const { tiltDeg } = PRESENTATION.coinFlip;
  if (t < landAt) {
    const u = t / landAt;
    return { spin: from + (to - from) * outCubic(u), tilt: tiltDeg * (1 - u * u), scale: 1 };
  }
  const u = (t - landAt) / (1 - landAt);
  return { spin: to, tilt: 10 * wobble(u, 2.2), scale: 1 + 0.04 * wobble(u, 1) };
}

const faceAngle = (c: Coin) => (c === 'heads' ? 0 : 180);

/** How long a spin is: `landMs`, if given, is when it should land (a longer spin, for the easter egg). */
export function spinTiming(landMs?: number) {
  const { spinMs, landAt, turns } = PRESENTATION.coinFlip;
  const base = spinMs * landAt;
  if (!landMs || landMs <= base) return { spinMs, landAt, turns };
  // The same wobble after landing; more turns, so it doesn't spin slower.
  const after = spinMs - base;
  return { spinMs: landMs + after, landAt: landMs / (landMs + after), turns: Math.round((turns * landMs) / base) };
}

export function MoraCoin({ result, flipId, landMs, onLanded }: { result: Coin | null; flipId: number; landMs?: number; onLanded?: () => void }) {
  const coin = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const faces = useRef<Record<Coin, HTMLDivElement | null>>({ heads: null, tails: null });
  const angle = useRef(faceAngle(result ?? 'heads'));
  const shown = useRef(flipId);
  const run = useRef<AnimationPlaybackControls | null>(null);
  const landedCb = useRef(onLanded);
  landedCb.current = onLanded;

  const pose = ({ spin, tilt, scale }: Pose) => {
    if (!coin.current) return;
    coin.current.style.transform = `scale(${scale}) rotateX(${tilt}deg) rotateY(${spin}deg)`;
    // Each face darkens as it turns away and catches a glint as it passes the light.
    const a = (tilt * Math.PI) / 180;
    const b = (spin * Math.PI) / 180;
    const nz = Math.cos(a) * Math.cos(b);
    const sweep = Math.sin(a) + Math.sin(b);
    for (const side of ['heads', 'tails'] as const) {
      const f = faces.current[side];
      if (!f) continue;
      const facing = side === 'heads' ? nz : -nz;
      f.style.setProperty('--shade', String(facing > 0 ? (1 - facing) * 0.62 : 0));
      f.style.setProperty('--glint', String(facing > 0 ? clamp(1 - Math.abs(sweep) * 0.9) * clamp(facing * 3) : 0));
      f.style.setProperty('--glint-y', `${sweep * 22}%`);
    }
  };

  useEffect(() => {
    pose({ spin: angle.current, tilt: 0, scale: 1 });
    return () => run.current?.stop();
  }, []);

  useEffect(() => {
    if (!result || flipId === shown.current) return;
    shown.current = flipId;
    const from = ((angle.current % 360) + 360) % 360;
    const timing = spinTiming(landMs);
    const to = from + timing.turns * 360 + ((faceAngle(result) - from + 360) % 360);
    angle.current = to;
    run.current?.stop();
    if (reducedMotion()) {
      pose({ spin: to, tilt: 0, scale: 1 });
      landedCb.current?.();
      return;
    }
    let landed = false;
    run.current = animate(0, 1, {
      duration: timing.spinMs / 1000,
      ease: 'linear',
      onUpdate: (t) => {
        pose(spinPose(t, from, to, timing.landAt));
        if (!landed && t >= timing.landAt) {
          landed = true;
          if (ring.current) animate(ring.current, { opacity: [0.9, 0], scale: [0.95, 1.55] }, { duration: 0.55, ease: 'easeOut' });
          landedCb.current?.();
        }
      },
    });
  }, [result, flipId]);

  return (
    <div className="mora">
      <div className="mora-ring" ref={ring} />
      <div className="mora-coin" ref={coin} style={{ ['--n' as string]: EDGE_STRIPS }}>
        {(['heads', 'tails'] as const).map((side) => (
          <div className={`mora-face ${side}`} key={side} ref={(el) => void (faces.current[side] = el)}>
            <div className="mora-art" style={{ backgroundImage: `url(${MORA_URL})` }} />
          </div>
        ))}
        {STRIPS.map((s) => (
          <div className="mora-edge" key={s.deg} style={{ background: s.background, ['--deg' as string]: `${s.deg}deg` }} />
        ))}
      </div>
    </div>
  );
}

/** A small coin face, for "calls Heads" and the like. */
export function MoraChip({ side }: { side: Coin }) {
  return <span className={`mora-chip ${side}`} style={{ backgroundImage: `url(${MORA_URL})` }} aria-hidden="true" />;
}
