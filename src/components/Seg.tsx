import { animate, type AnimationPlaybackControls } from 'motion';
import { useId, useLayoutEffect, useRef } from 'react';
import './seg.css';

/**
 * The app's two-way switch (docs/DESIGN_GUIDELINES.md §7, Segmented control): a cream pill and a gold
 * four-point star fixed on the line between the two options. At rest the pill's inner end stops under
 * the star, with fainter stars trailing into it (the game's value-bar motif). Switching, the trail
 * folds into the star, the pill slides through it and the trail fans out on the other side; the star
 * pulses gold as the trail passes behind it. Drawn in an SVG, because the pill's ends change shape.
 */
export interface SegOption<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  options: readonly [SegOption<T>, SegOption<T>];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
}

interface Thumb {
  /** The pill's left and right edges, in px from the track's left. */
  a: number;
  b: number;
  /** -1: the trail runs left into the pill, +1 right, 0 folded away behind the star. */
  tr: number;
}

/** A pill whose two ends each have their own corner radius (0 = flat, r = round). */
function barPath(a: number, b: number, y: number, h: number, rl: number, rr: number): string {
  const k = 0.5523;
  const Y = y + h;
  return (
    `M${a + rl},${y} H${b - rr} C${b - rr + k * rr},${y} ${b},${y + rr - k * rr} ${b},${y + rr} V${Y - rr}` +
    ` C${b},${Y - rr + k * rr} ${b - rr + k * rr},${Y} ${b - rr},${Y} H${a + rl}` +
    ` C${a + rl - k * rl},${Y} ${a},${Y - rl + k * rl} ${a},${Y - rl} V${y + rl}` +
    ` C${a},${y + rl - k * rl} ${a + rl - k * rl},${y} ${a + rl},${y} Z`
  );
}

const STAR_POINTS = [
  [0, -1], [0.12, -0.42], [0.42, -0.12], [1, 0], [0.42, 0.12], [0.12, 0.42],
  [0, 1], [-0.12, 0.42], [-0.42, 0.12], [-1, 0], [-0.42, -0.12], [-0.12, -0.42],
] as const;

/** The gold sparkle's outline, a little fuller so its points read at this size, centred on (cx, cy). */
function starPath(cx: number, cy: number, r: number): string {
  const P = STAR_POINTS.map(([x, y]) => `${cx + x * r},${cy + y * r}`);
  return `M${P[0]} C${P[1]} ${P[2]} ${P[3]} C${P[4]} ${P[5]} ${P[6]} C${P[7]} ${P[8]} ${P[9]} C${P[10]} ${P[11]} ${P[0]} Z`;
}

/** The trail behind the star, farthest first so the nearer, brighter star sits on top. */
const TRAIL = [
  { at: 2.05, size: 0.56, op: 0.25 },
  { at: 1.15, size: 0.78, op: 0.5 },
] as const;
const trailFits = (t: (typeof TRAIL)[number], r: number, room: number) => (t.at + t.size) * r + r * 0.15 <= room;

const inOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const easeIn = (x: number) => x * x;
const easeOut = (x: number) => 1 - (1 - x) ** 3;

export function Seg<T extends string>({ options, value, onChange, label, className }: Props<T>) {
  const gradId = useId();
  const segRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const live = useRef({
    now: null as Thumb | null,
    anim: null as AnimationPlaybackControls | null,
    pulseAnim: null as AnimationPlaybackControls | null,
    pulse: 0,
    synced: false,
  });
  const index = options[0].value === value ? 0 : 1;
  const indexRef = useRef(index);
  indexRef.current = index;
  const placeRef = useRef<(tween: boolean) => void>(() => {});

  useLayoutEffect(() => {
    const seg = segRef.current!;
    const svg = svgRef.current!;
    const st = live.current;
    const btns = () => [...seg.querySelectorAll<HTMLButtonElement>(':scope > button')];
    const geom = () => {
      const pad = parseFloat(getComputedStyle(seg).paddingTop);
      const h = seg.clientHeight - 2 * pad;
      return { pad, h, r: h / 2, c: btns()[1]!.offsetLeft };
    };
    // How much room the trail has on one side: from the star to the edge of that option's label.
    const room = (side: number, c: number) => {
      const rg = document.createRange();
      rg.selectNodeContents(btns()[side < 0 ? 0 : 1]!);
      const tb = rg.getBoundingClientRect();
      const sb = seg.getBoundingClientRect();
      return side < 0 ? c - (tb.right - sb.left) : tb.left - sb.left - c;
    };
    const draw = (s: Thumb) => {
      const { pad, h, r, c } = geom();
      const mid = pad + r;
      // An end is flat under the star and rounds off gradually with distance from it, the same leaving as
      // arriving: it peels away from the star and docks flush, never showing a gap beside it.
      const near = (e: number) => {
        const t = Math.min(1, Math.abs(e - c) / (r * 1.8));
        return t * t * (3 - 2 * t);
      };
      svg.setAttribute('width', String(seg.clientWidth));
      svg.setAttribute('height', String(seg.clientHeight));
      const [bar, t0, t1, star, pulse] = [...svg.querySelectorAll('path')];
      bar!.setAttribute('d', barPath(s.a, s.b, pad, h, r * near(s.a), r * near(s.b)));
      const d = starPath(c, mid, r);
      star!.setAttribute('d', d);
      pulse!.setAttribute('d', d);
      // With a trail, the pulse is the trail folding in: brightest when it is behind the star (tr = 0).
      pulse!.style.opacity = String(st.synced ? (1 - Math.min(1, Math.abs(s.tr))) ** 0.6 : st.pulse);
      const k = 0.55 + 0.45 * Math.abs(s.tr);
      // Only the trail stars that fit between the star and the label are drawn: two, one or none.
      const space = room(s.tr < 0 ? -1 : 1, c);
      [t0, t1].forEach((el, i) => {
        const t = TRAIL[i]!;
        el!.setAttribute('d', starPath(c + s.tr * t.at * r, mid, t.size * r * k));
        el!.style.opacity = String(trailFits(t, r, space) ? t.op : 0);
      });
    };
    const place = (tween: boolean) => {
      const index = indexRef.current;
      const on = btns()[index]!;
      if (!on.offsetWidth) return;
      const to: Thumb = { a: on.offsetLeft, b: on.offsetLeft + on.offsetWidth, tr: index === 0 ? -1 : 1 };
      st.anim?.stop();
      if (!tween || !st.now || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        st.now = to;
        st.pulse = 0;
        draw(to);
        return;
      }
      const from = { ...st.now };
      const { r, c } = geom();
      st.synced = [-1, 1].some((side) => TRAIL.some((t) => trailFits(t, r, room(side, c))));
      // The pill eases across without overshoot, so it never pulls away from the star. The trail folds into
      // the star on the old side, rests behind it a moment (the pulse's peak), then fans out on the new one.
      st.anim = animate(0, 1, {
        duration: 0.6,
        ease: 'linear',
        onUpdate: (t) => {
          const p = inOut(t);
          const tr = t < 0.38 ? from.tr * (1 - easeIn(t / 0.38)) : t < 0.46 ? 0 : to.tr * easeOut((t - 0.46) / 0.54);
          st.now = { a: from.a + (to.a - from.a) * p, b: from.b + (to.b - from.b) * p, tr };
          draw(st.now);
        },
      });
      // A star with no trail: a timed pulse, peaking as the pill sets off and fading as it docks.
      st.pulseAnim?.stop();
      if (st.synced) return;
      st.pulseAnim = animate(0, 1, {
        duration: 0.9,
        ease: 'linear',
        onUpdate: (t) => {
          st.pulse = t < 0.28 ? 1 - (1 - t / 0.28) ** 2 : (1 - (t - 0.28) / 0.72) ** 2;
          if (st.now) draw(st.now);
        },
      });
    };
    placeRef.current = place;
    // Redraw at rest when the track changes size (its first report, on observe, is skipped).
    let first = true;
    const ro = new ResizeObserver(() => (first ? (first = false) : place(false)));
    ro.observe(seg);
    void document.fonts?.ready.then(() => place(false));
    return () => {
      ro.disconnect();
      st.anim?.stop();
      st.pulseAnim?.stop();
    };
  }, []);

  // Drawn at rest on the first render, tweened on every switch after.
  useLayoutEffect(() => placeRef.current(true), [index]);

  return (
    <div className={`seg ${className ?? ''}`} ref={segRef} role="radiogroup" aria-label={label}>
      <svg className="thumb" ref={svgRef} aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6e1aa" />
            <stop offset="1" stopColor="#d4ab62" />
          </linearGradient>
        </defs>
        <path className="bar" />
        <path className="trail" fill={`url(#${gradId})`} />
        <path className="trail" fill={`url(#${gradId})`} />
        <path className="star" fill={`url(#${gradId})`} />
        <path className="pulse" style={{ opacity: 0 }} />
      </svg>
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={i === index}
          className={i === index ? 'on' : ''}
          data-sfx="toggle"
          onClick={() => i !== index && onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
