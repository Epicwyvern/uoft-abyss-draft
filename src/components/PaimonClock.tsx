import { useEffect, useMemo, useRef, useState, type AnimationEvent, type CSSProperties } from 'react';
import dialUrl from '../assets/clock/dial.webp';
import arcUrl from '../assets/clock/arc.webp';
import arcColorUrl from '../assets/clock/arc-color.webp';
import hourHandUrl from '../assets/clock/hand-hour.webp';
import starsUrl from '../assets/clock/face-stars.webp';
import faceRingUrl from '../assets/clock/face-ring.webp';
import gearBigUrl from '../assets/clock/gear-big.webp';
import gearMiddleUrl from '../assets/clock/gear-middle.webp';
import gearSmallUrl from '../assets/clock/gear-small.webp';
import noonUrl from '../assets/clock/icon-noon.webp';
import duskUrl from '../assets/clock/icon-dusk.webp';
import nightUrl from '../assets/clock/icon-night.webp';
import morningUrl from '../assets/clock/icon-morning.webp';
import './paimon-clock.css';

/**
 * The game's clock (Paimon Menu → Time, `InLevelClockDialog`), run as a countdown. Every piece is the
 * game's own sprite, extracted from the client (docs/ASSET_SOURCES.md, "The clock").
 *
 * In the game the big hand is the time you wait until and the small hand is the time now; on Confirm
 * the small hand sweeps clockwise to the big one and the coloured arc between them shrinks. A
 * countdown needs one hand, so only the big one is drawn: it starts at the top with the arc a full
 * circle, runs clockwise, and the arc ahead of it drains until it's back at the top (time's up).
 *
 * Geometry is in the dial texture's pixels (1024 square), so the clock scales as one picture.
 */

const D = 1024;
/** A box centred on (x, y) in dial pixels, as percentages of the clock. */
const box = (x: number, y: number, w: number, h: number): CSSProperties => ({
  left: `${((x - w / 2) / D) * 100}%`,
  top: `${((y - h / 2) / D) * 100}%`,
  width: `${(w / D) * 100}%`,
  height: `${(h / D) * 100}%`,
});
const C = D / 2;

/**
 * The dial's four time-of-day marks. The dial texture draws them grey; each lit sprite goes exactly over
 * its grey twin (centre and size fitted to the dial's pixels), so lighting it is a clean crossfade. `at`
 * is where the hand reaches it, in degrees from the start, and `hour` the game's hour it stands for.
 */
const MARKS = [
  { key: 'dusk', src: duskUrl, at: 90, hour: 18, x: 832, y: 510, w: 106, h: 88, tone: 'rgb(255 138 104)' },
  { key: 'night', src: nightUrl, at: 180, hour: 0, x: 512, y: 833.5, w: 118, h: 119, tone: 'rgb(112 222 255)' },
  { key: 'morning', src: morningUrl, at: 270, hour: 6, x: 192, y: 506, w: 122, h: 100, tone: 'rgb(255 226 120)' },
  { key: 'noon', src: noonUrl, at: 360, hour: 12, x: 512, y: 192, w: 111.4, h: 111.4, tone: 'rgb(255 214 128)' },
] as const;
/** Each mark sits in a disc in the dial, centred on its own centre; this is the disc's outer diameter. */
const MARK_DISC = 108;
export type ClockMark = (typeof MARKS)[number]['key'];

/**
 * The face under the dial: a starfield, six turning gold gears and a ring.
 * The prefab's layout isn't readable from the client, so each layer was found in the idle footage by
 * stacking its frames turned back at a trial speed about a trial centre: the layer that turns that way
 * comes out sharp and the rest blurs. Its sprite, size (dial pixels, the sprite's whole square) and
 * starting angle `a0` (degrees clockwise) were then fitted to the sharp picture.
 *
 * Directions and which layers turn together are the game's clips: BigGear turns four layers (three
 * anticlockwise, one clockwise), MiddleGear one clockwise, SmallGear two anticlockwise. The footage runs
 * them 1.25 times as fast as the clips say (72, 48 and 32 s a turn, not 90, 60 and 40), so the footage's
 * speeds are used. The stars turn once in about 82 s.
 *
 * The big gear (48 teeth) meshes with the middle gear (32 teeth) at the lower right, and their speeds
 * keep that ratio. Their sizes are measured from the footage's tooth bands; the middle gear sits 270 dial
 * pixels from the big one (6 of the teeth's 7.5 pixels engaged) at the angle where no tooth touches
 * another through a whole tooth's turn, so the teeth interlock as in the game. Two gears sit dimly in
 * the background: one at the bottom left, mostly below the face, and a small one inside the middle gear. The ring (with the scale and the small offset circles) turns
 * with the BigGear group about its own centre, up and right of the dial's.
 *
 * Layers one clip turns share its angle at any moment, which the fits bear out: the BigGear layers all
 * stand at 166° in the footage's first frame (the clockwise one at -166°, the small inner gear at 166°
 * plus a half turn, which looks the same).
 */
const FACE = {
  stars: { x: C, y: C, size: 416, periodS: 82, dir: -1, a0: 0 },
  backLeft: { x: C - 100, y: C + 268, size: 340, periodS: 72, dir: 1, a0: 194 },
  backInner: { x: C + 194.4, y: C + 109.6, size: 114, periodS: 72, dir: -1, a0: 346 },
  ring: { x: C + 44, y: C - 28, size: 384, periodS: 72, dir: -1, a0: 166 },
  big: { x: C - 66, y: C + 38, size: 352, periodS: 72, dir: -1, a0: 166 },
  middle: { x: C + 194.4, y: C + 109.6, size: 216, periodS: 48, dir: 1, a0: 290.25 },
  topRight: { x: C + 94, y: C - 207, size: 120, periodS: 32, dir: -1, a0: 158.5 },
  small: { x: C, y: C, size: 112, periodS: 32, dir: -1, a0: 80.5 },
};
/** The face shows inside the dial's track: radius in dial pixels. */
const FACE_R = 201;

/** The arc's glow ring: a 256 texture whose solid band runs from radius 120 to 126.5, drawn so the band
 * lies just inside the face's rim (dial radius 192 to 201.5), as in the game. */
const ARC_SIZE = (256 * FACE_R) / 126.5;

/**
 * The hand: sprite size, pivot (in sprite pixels) and how large it's drawn against the dial. It turns
 * about the centre of the ring at its foot (found in the sprite), so the ring sits round the dial's
 * cream centre as in the game; its size matches the ring's in the game's frames (inner radius 24.5).
 */
const HOUR = { w: 100, h: 250, px: 49.5, py: 200.5, scale: 0.888 };

/** The game's hour at an angle on the dial (noon at the top, clockwise). */
const hourAt = (deg: number) => (((12 + deg / 15) % 24) + 24) % 24;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/**
 * How lit a mark is with the hand `swept` degrees round. As in the game, a mark is full within 3 hours of
 * its own and fades to nothing 6 hours away (measured frame by frame). The sun is the exception: it
 * stands for time's up, so it stays dark until the last quarter and brightens through it, full at the end.
 */
function glow(mark: (typeof MARKS)[number], swept: number): number {
  if (mark.key === 'noon') return clamp01((swept - 270) / 90);
  const d = Math.abs(hourAt(swept) - mark.hour);
  return clamp01((6 - Math.min(d, 24 - d)) / 3);
}
/** The largest step between two frames that still counts as the hand passing a mark (not a jump). */
const MAX_STEP = 30;
/**
 * A mark the hand reaches swells and glows in its own colour (glow sizes in the clock's width, cqw).
 * Run with the Web Animations API on the mark as it stands, so it never has to remount or compete with
 * a screen's own animations; with reduced motion it only glows.
 */
function popMark(el: HTMLElement, tone: string) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rest = { transform: 'scale(1)', filter: 'drop-shadow(0 0 0 transparent) brightness(1)' };
  const peak = { transform: still ? 'scale(1)' : 'scale(1.16)', filter: `drop-shadow(0 0 1.2cqw ${tone}) brightness(1.15)`, offset: 0.18 };
  el.animate([rest, peak, rest], { duration: 800, easing: 'ease-out' });
}

function Hand({ hand, src, deg, className }: { hand: typeof HOUR; src: string; deg: number; className: string }) {
  const w = hand.w * hand.scale;
  const h = hand.h * hand.scale;
  // Place the sprite so its pivot is on the dial's centre, and turn it about that point.
  const style: CSSProperties = {
    left: `${((C - hand.px * hand.scale) / D) * 100}%`,
    top: `${((C - hand.py * hand.scale) / D) * 100}%`,
    width: `${(w / D) * 100}%`,
    height: `${(h / D) * 100}%`,
    transformOrigin: `${(hand.px / hand.w) * 100}% ${(hand.py / hand.h) * 100}%`,
    transform: `rotate(${deg}deg)`,
  };
  return <img className={`pc-hand ${className}`} src={src} alt="" draggable={false} style={style} />;
}

type Part = (typeof FACE)[keyof typeof FACE];
const spinStyle = (part: Part): CSSProperties =>
  ({
    ...box(part.x, part.y, part.size, part.size),
    '--a0': `${part.a0}deg`,
    animationDuration: `${part.periodS}s`,
    animationDirection: part.dir > 0 ? 'normal' : 'reverse',
  }) as CSSProperties;

function Spin({ src, part, className }: { src: string; part: Part; className: string }) {
  return <img className={`pc-spin ${className}`} src={src} alt="" draggable={false} style={spinStyle(part)} />;
}

/**
 * The face's sparkles, as tracked frame by frame in the game's footage: each is born at the face's rim
 * (radius 192 of 201), at any angle, and flies straight in toward the centre at a steady 24 to 43 dial
 * pixels a second, as if into the distance. It shows for about 0.7 to 1.45 s: it appears already bright,
 * grows and brightens for the first 40% of its life, then shrinks and dims, going out about 35 pixels
 * in. About 22 are born a second. Colours: magenta for about half, sky cyan for a third, the rest
 * lavender. Each dot is reborn somewhere new when it dies, so the face never shows a pattern. (Lives
 * here run 1.1 to 1.75 s, since the dimmest ends of a life don't register, in the game or here.)
 */
const SPARKS = 50;
const SPARK_COLORS = [
  { c: 'rgb(244 128 251)', w: 0.54 },
  { c: 'rgb(120 196 252)', w: 0.33 },
  { c: 'rgb(166 137 245)', w: 0.13 },
];
const pickColor = () => {
  let x = Math.random();
  for (const k of SPARK_COLORS) if ((x -= k.w) < 0) return k.c;
  return SPARK_COLORS[0]!.c;
};
/** Sets a sparkle's angle, colour, size and how far it flies (in % of the face) for its next life. */
function placeSpark(dot: HTMLElement, lifeS: number) {
  const lane = dot.parentElement!;
  const speed = 24 + Math.random() * 19; // dial pixels a second
  lane.style.transform = `rotate(${Math.random() * 360}deg)`;
  dot.style.setProperty('--c', pickColor());
  dot.style.setProperty('--s', `${0.64 + Math.random() * 0.25}cqw`); // 2.6 to 3.6 dial pixels at full size: about 1.8 times the game's (asked for by the user)
  dot.style.setProperty('--d', `${((speed * lifeS) / (FACE_R * 2)) * 100}cqh`);
}
function Sparks() {
  // Each dot keeps its lifetime and is spread through it, so births come at an even rate.
  const lives = useMemo(() => Array.from({ length: SPARKS }, () => 1.1 + Math.random() * 0.65), []);
  return (
    <div className="pc-sparks">
      {lives.map((life, i) => (
        <i key={i}>
          <b
            ref={(el) => {
              if (el && !el.style.getPropertyValue('--c')) placeSpark(el, life);
            }}
            onAnimationIteration={(e: AnimationEvent<HTMLElement>) => placeSpark(e.currentTarget, life)}
            style={{ animationDuration: `${life}s`, animationDelay: `${-((i / SPARKS) * life)}s` }}
          />
        </i>
      ))}
    </div>
  );
}

interface Props {
  /** How much of the full circle is left, 1 (just set) to 0 (time's up). */
  left: number;
  className?: string;
  /** The hand has just reached a mark (dusk, night, morning, then noon at time's up), running forward. */
  onMark?: (mark: ClockMark) => void;
}

export function PaimonClock({ left, className = '', onMark }: Props) {
  // The hand, clockwise from the top: at the top at the start, a full turn on at the end.
  const swept = (1 - clamp01(left)) * 360;

  // A mark the hand reaches pulses (and the screen plays its sound). Only steady forward running
  // counts, so opening the screen part-way, a reset or a jump after a hidden tab stays quiet.
  const last = useRef(swept);
  const [pulse, setPulse] = useState<{ key: ClockMark; n: number } | null>(null);
  const lit = useRef<Partial<Record<ClockMark, HTMLImageElement | null>>>({});
  const markRef = useRef(onMark);
  useEffect(() => {
    markRef.current = onMark;
  });
  useEffect(() => {
    const from = last.current;
    last.current = swept;
    if (!(swept > from && swept - from < MAX_STEP)) return;
    const hit = MARKS.find((m) => from < m.at && m.at <= swept);
    if (!hit) return;
    setPulse((p) => ({ key: hit.key, n: (p?.n ?? 0) + 1 }));
    const el = lit.current[hit.key];
    if (el) popMark(el, hit.tone);
    markRef.current?.(hit.key);
  }, [swept]);

  return (
    <div className={`pc ${className}`} style={{ '--swept': `${swept}deg` } as CSSProperties} aria-hidden>
      {/* The starfield's tone: each channel scaled and lifted to match the game's open sky (quantiles of
          its uncovered patches): deep gaps, bright stars and nebula, a slight blue cast. */}
      <svg width="0" height="0" className="pc-defs">
        <filter id="pc-stars" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="2.2 0 0 0 -0.015  0 1.95 0 0 0  0 0 1.51 0 0.046  0 0 0 1 0" />
        </filter>
      </svg>
      <div className="pc-face" style={box(C, C, FACE_R * 2, FACE_R * 2)}>
        <div className="pc-face-in" style={{ left: `${(-(C - FACE_R) / (FACE_R * 2)) * 100}%`, top: `${(-(C - FACE_R) / (FACE_R * 2)) * 100}%`, width: `${(D / (FACE_R * 2)) * 100}%`, height: `${(D / (FACE_R * 2)) * 100}%` }}>
          <Spin src={starsUrl} part={FACE.stars} className="stars" />
          <Spin src={gearBigUrl} part={FACE.backLeft} className="back" />
          <Spin src={faceRingUrl} part={FACE.ring} className="ring" />
          {/* Over the ring, whose dark band would otherwise hide it. */}
          <Spin src={gearSmallUrl} part={FACE.backInner} className="back inner" />
          <Spin src={gearBigUrl} part={FACE.big} className="big" />
          <Spin src={gearMiddleUrl} part={FACE.middle} className="middle" />
          <Spin src={gearSmallUrl} part={FACE.topRight} className="top-right" />
          <Spin src={gearSmallUrl} part={FACE.small} className="small" />
        </div>
        <Sparks />
      </div>
      <img className="pc-dial" src={dialUrl} alt="" draggable={false} />
      <div className="pc-arc" style={{ ...box(C, C, ARC_SIZE, ARC_SIZE), '--arc-mask': `url("${arcUrl}")`, '--arc-color': `url("${arcColorUrl}")` } as CSSProperties} />
      {MARKS.map((m) => {
        const ring = pulse?.key === m.key;
        return [
          <img
            key={m.key}
            ref={(el) => {
              lit.current[m.key] = el;
            }}
            className={`pc-lit ${m.key}`}
            src={m.src}
            alt=""
            draggable={false}
            style={{ ...box(m.x, m.y, m.w, m.h), opacity: glow(m, swept) }}
          />,
          // Keyed by the pulse count, so each pass starts a new ring.
          ring && (
            <i
              key={`${m.key}-ring-${pulse.n}`}
              className={`pc-ring ${m.key}`}
              style={{ ...box(m.x, m.y, MARK_DISC, MARK_DISC), '--tone': m.tone } as CSSProperties}
            />
          ),
        ];
      })}
      <Hand hand={HOUR} src={hourHandUrl} deg={swept} className="hour" />
      {/* The dial's centre (a cream disc with a pinhole) sits over the hand, as in the game. */}
      <img className="pc-cap" src={dialUrl} alt="" draggable={false} />
    </div>
  );
}
