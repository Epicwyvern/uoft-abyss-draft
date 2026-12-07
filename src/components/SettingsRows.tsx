import { animate, stagger, type AnimationPlaybackControls } from 'motion';
import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { playSfx } from '../audio/sfx';
import './settings.css';

/**
 * Settings rows and the detail card (docs/DESIGN_GUIDELINES.md §7): the game's settings list, each
 * setting a cream pill with its value between two arrows, and a card beside it explaining the
 * selected one. Values, groups and the card are tweened with Motion; the list is updated in place,
 * never rebuilt, so a change only moves what changed.
 */
export interface SettingRow {
  id: string;
  label: string;
  /** The value as shown. */
  value: string;
  canPrev: boolean;
  canNext: boolean;
  /** Decided by another setting: the row dims, loses its arrows, and this tag says why ("Auto"). */
  locked?: string | false;
  /** A slider row (a volume): the level from 0 to 1. The bar is dragged; the arrows still step it. */
  level?: number;
}

export interface SettingGroup {
  name: string;
  /** Belongs to the other kind of match: the group closes up. */
  hidden?: boolean;
  rows: SettingRow[];
}

const EASE_OUT = [0.2, 0.8, 0.2, 1] as const;
const EASE_IN = [0.4, 0, 1, 1] as const;
const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The sparkle's twinkle when its row is selected or its card gets a new subject. */
export const twinkle = (el: Element | null | undefined) =>
  el && !reduced() && animate(el, { scale: [0.3, 1.3, 1], rotate: [-90, 0] }, { duration: 0.55, ease: EASE_OUT });

/** The gold four-point sparkle. */
export const Spark = () => <i className="g-spark" aria-hidden />;

/**
 * A value that slides when it changes: out the way the arrow pointed (dir -1 / 1), the new one in
 * from the other side with a little spring. dir 0 (changed by something else) rises into place.
 */
export function SlideValue({ text, dir, instant }: { text: string; dir: number; instant?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const box = ref.current!;
    const cur = box.lastElementChild as HTMLElement | null;
    if (cur && cur.textContent === text) return;
    const nb = document.createElement('b');
    nb.textContent = text;
    if (instant || !cur || !cur.textContent || reduced()) {
      box.replaceChildren(nb);
      return;
    }
    box.append(nb);
    const dx = dir * rem() * 1.6;
    const dy = rem() * 0.6;
    void animate(cur, dir ? { x: -dx, opacity: 0 } : { y: -dy, opacity: 0 }, { duration: 0.18, ease: EASE_IN }).finished.then(() => cur.remove());
    animate(nb, dir ? { x: [dx, 0], opacity: [0, 1] } : { y: [dy, 0], opacity: [0, 1] }, { type: 'spring', visualDuration: 0.34, bounce: dir ? 0.3 : 0 });
  }, [text, dir, instant]);
  return <span className="slide-v" ref={ref} />;
}

/** Which row the user just stepped, and which way, so its value (and the card's) slides that way. */
export interface LastStep {
  id: string;
  d: number;
  at: number;
}
export const stepDir = (last: LastStep | null, id: string) => (last && last.id === id && performance.now() - last.at < 600 ? last.d : 0);

const chevron = (d: number) => (
  <svg viewBox="0 0 10 10" aria-hidden>
    <path d={d < 0 ? 'M7.6 1L1.6 5L7.6 9Z' : 'M2.4 1L8.4 5L2.4 9Z'} fill="currentColor" />
  </svg>
);

interface ListProps {
  groups: SettingGroup[];
  sel: string;
  onSelect: (id: string) => void;
  onStep: (id: string, d: number) => void;
  /** Shared with the detail card: the last step, for the slide direction. */
  last: RefObject<LastStep | null>;
  /** The list is on screen: arrow keys work and the selected row takes focus. */
  active: boolean;
  /** Escape. */
  onBack?: () => void;
  /** A slider row's bar was dragged to `level` (0 to 1); `done` when it's let go. */
  onSlide?: (id: string, level: number, done: boolean) => void;
}

export function SettingsList({ groups, sel, onSelect, onStep, last, active, onBack, onSlide }: ListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const shown = groups.filter((g) => !g.hidden).flatMap((g) => g.rows);
  const rowById = (id: string) => groups.flatMap((g) => g.rows).find((r) => r.id === id);

  const step = (id: string, d: number) => {
    const r = rowById(id);
    if (!r || r.locked || (d < 0 ? !r.canPrev : !r.canNext)) {
      playSfx('invalid');
      return;
    }
    playSfx('click');
    last.current = { id, d, at: performance.now() };
    onStep(id, d);
  };

  // The latest props for the key handler, without re-binding it on every render.
  const keys = useRef({ shown, sel, step, onSelect, onBack });
  keys.current = { shown, sel, step, onSelect, onBack };
  useEffect(() => {
    if (!active) return;
    const t = setTimeout(() => listRef.current?.querySelector<HTMLElement>('.set-row.sel')?.focus({ preventScroll: true }), 60);
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as Element | null;
      if (e.defaultPrevented || el?.closest('input, textarea, select, [role="dialog"]')) return;
      const k = keys.current;
      if (e.key === 'Escape' && k.onBack) {
        e.preventDefault();
        playSfx('click');
        k.onBack();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const at = k.shown.findIndex((r) => r.id === k.sel);
        const next = k.shown[(at + (e.key === 'ArrowDown' ? 1 : -1) + k.shown.length) % k.shown.length];
        if (next) {
          playSfx('click');
          k.onSelect(next.id);
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        k.step(k.sel, e.key === 'ArrowRight' ? 1 : -1);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey);
    };
  }, [active]);

  // Keyboard focus follows the selection while it's in the list.
  useEffect(() => {
    const row = listRef.current?.querySelector<HTMLElement>('.set-row.sel');
    if (active && row && listRef.current?.contains(document.activeElement)) row.focus({ preventScroll: true });
  }, [sel, active]);

  return (
    <div className="set-list" ref={listRef}>
      {groups.map((g) => (
        <SettingSection key={g.name} name={g.name} hidden={!!g.hidden}>
          {g.rows.map((r) => (
            <Row key={r.id} row={r} sel={r.id === sel} dir={stepDir(last.current, r.id)} onSelect={onSelect} onStep={step} onSlide={onSlide} />
          ))}
        </SettingSection>
      ))}
    </div>
  );
}

function SettingSection({ name, hidden, children }: { name: string; hidden: boolean; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const was = useRef<boolean | null>(null);
  const anims = useRef<AnimationPlaybackControls[]>([]);
  useLayoutEffect(() => {
    const el = ref.current!;
    const rows = [...el.querySelectorAll<HTMLElement>('.set-group, .set-row')];
    if (was.current === null || reduced()) {
      // First render (or no motion): just be in the right state.
      was.current = hidden;
      el.style.height = hidden ? '0px' : '';
      el.style.overflowY = hidden ? 'clip' : '';
      rows.forEach((x) => (x.style.opacity = hidden ? '0' : ''));
      return;
    }
    if (was.current === hidden) return;
    was.current = hidden;
    // The height is tweened from wherever it is now; the rows fade out or in where they stand, drifting a
    // little with the collapse. Only the height is clipped (overflow-y: clip leaves x visible), so a row's
    // rounded ends and glow are never cut off.
    const h0 = el.getBoundingClientRect().height;
    anims.current.forEach((a) => a.stop());
    const dy = rem() * 0.5;
    el.style.overflowY = 'clip';
    el.style.height = `${h0}px`;
    if (hidden) {
      anims.current = [
        animate(rows, { opacity: 0, y: -dy }, { duration: 0.24, ease: EASE_IN, delay: stagger(0.03, { from: 'last' }) }),
        animate(el, { height: [`${h0}px`, '0px'] }, { duration: 0.5, delay: 0.08, ease: EASE_IN_OUT }),
      ];
    } else {
      el.style.height = 'auto';
      const h1 = el.offsetHeight;
      el.style.height = `${h0}px`;
      const open = animate(el, { height: [`${h0}px`, `${h1}px`] }, { duration: 0.55, ease: [0.22, 1, 0.36, 1] });
      anims.current = [
        open,
        animate(rows, { opacity: [0, 1], y: [-dy, 0] }, { duration: 0.42, ease: EASE_OUT, delay: stagger(0.055, { startDelay: 0.05 }) }),
      ];
      void open.finished.then(() => {
        if (was.current === false) {
          el.style.height = '';
          el.style.overflowY = '';
        }
      });
    }
  }, [hidden]);
  return (
    <section className={`set-sec ${hidden ? 'off' : ''}`} ref={ref} inert={hidden}>
      <div className="set-group">{name}</div>
      <div className="set-rows">{children}</div>
    </section>
  );
}

function Row({ row, sel, dir, onSelect, onStep, onSlide }: { row: SettingRow; sel: boolean; dir: number; onSelect: (id: string) => void; onStep: (id: string, d: number) => void; onSlide?: (id: string, level: number, done: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const wasSel = useRef(sel);
  useEffect(() => {
    if (sel && !wasSel.current) twinkle(ref.current?.querySelector('.g-spark'));
    wasSel.current = sel;
  }, [sel]);
  const arrow = (d: number) => (
    <button
      type="button"
      className="set-arr"
      data-sfx="none"
      aria-label={d < 0 ? `Previous ${row.label}` : `Next ${row.label}`}
      disabled={d < 0 ? !row.canPrev : !row.canNext}
      tabIndex={-1}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(row.id);
        const svg = e.currentTarget.firstElementChild;
        if (svg && !reduced()) animate(svg, { x: [0, d * rem() * 0.35, 0] }, { duration: 0.28, ease: EASE_OUT });
        onStep(row.id, d);
      }}
    >
      {chevron(d)}
    </button>
  );
  return (
    <div
      ref={ref}
      className={`set-row ${sel ? 'sel' : ''} ${row.locked ? 'dim' : ''}`}
      tabIndex={sel ? 0 : -1}
      role="group"
      aria-label={`${row.label}: ${row.value}`}
      onMouseEnter={() => !sel && onSelect(row.id)}
      onClick={() => onSelect(row.id)}
    >
      <span className="nm">
        {row.label}
        {row.locked && <span className="set-tag">{row.locked}</span>}
      </span>
      <span className={`set-val ${row.locked ? 'locked' : ''}`}>
        <Spark />
        {arrow(-1)}
        {row.level === undefined ? (
          <SlideValue text={row.value} dir={dir} />
        ) : (
          <LevelBar row={row} onGrab={() => onSelect(row.id)} onSlide={(v, done) => onSlide?.(row.id, v, done)} />
        )}
        {arrow(1)}
      </span>
    </div>
  );
}

/**
 * A slider row's bar: a gold fill up to a four-point star knob, and the number beside it. Dragging
 * follows the pointer at once; a step from the arrows glides there.
 */
function LevelBar({ row, onGrab, onSlide }: { row: SettingRow; onGrab: () => void; onSlide: (level: number, done: boolean) => void }) {
  const track = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const at = (x: number) => {
    const r = track.current!.getBoundingClientRect();
    return Math.round(Math.min(1, Math.max(0, (x - r.left) / r.width)) * 100) / 100;
  };
  const p = `${(row.level ?? 0) * 100}%`;
  return (
    <span
      ref={bar}
      className="set-bar"
      role="slider"
      aria-label={row.label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round((row.level ?? 0) * 100)}
      onPointerDown={(e) => {
        if (row.locked || e.button !== 0) return;
        e.stopPropagation();
        onGrab();
        e.currentTarget.setPointerCapture(e.pointerId);
        bar.current!.classList.add('drag');
        onSlide(at(e.clientX), false);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && onSlide(at(e.clientX), false)}
      onPointerUp={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        bar.current!.classList.remove('drag');
        onSlide(at(e.clientX), true);
      }}
      onLostPointerCapture={() => bar.current?.classList.remove('drag')}
    >
      <span className="set-track" ref={track}>
        <i className="set-fill" style={{ width: p }} />
        <i className="set-knob" style={{ left: p }} />
      </span>
      <b className="set-num">{row.value}</b>
    </span>
  );
}

interface CardProps {
  /** Changing it is a new subject: the title slides in and the body follows. */
  subject: string;
  kicker: string;
  title: string;
  /** The large value with the sparkle before it. */
  value?: string;
  /** Slide direction for the value (stepDir). */
  dir?: number;
  body: string;
  /** The note at the bottom: why, when there's something to add. */
  why?: string;
  /** The value follows a drag: no slide on each change. */
  live?: boolean;
  /** Something to do about the subject, under the description (Settings' Test a line). */
  children?: ReactNode;
  className?: string;
}

/** The game's item card: a dark title band over a cream body. Read-only, apart from an optional action. */
export function DetailCard({ subject, kicker, title, value, dir = 0, body, why = '', live = false, children, className = '' }: CardProps) {
  const ref = useRef<HTMLElement>(null);
  const prev = useRef<{ subject: string; body: string; why: string } | null>(null);
  const fresh = prev.current !== null && prev.current.subject !== subject;
  useLayoutEffect(() => {
    const el = ref.current!;
    const p = prev.current;
    prev.current = { subject, body, why };
    if (!p || reduced()) return;
    const q = (s: string) => el.querySelector(s);
    if (p.subject !== subject) {
      animate([q('.d-k'), q('.d-t')].filter(Boolean) as Element[], { opacity: [0, 1], x: [rem() * 0.9, 0] }, { duration: 0.34, ease: EASE_OUT, delay: stagger(0.04) });
      animate([q('.d-v'), q('.d-p'), q('.d-act'), q('.d-why')].filter(Boolean) as Element[], { opacity: [0, 1], y: [rem() * 0.5, 0] }, { duration: 0.34, ease: EASE_OUT, delay: stagger(0.05, { startDelay: 0.05 }) });
      twinkle(q('.g-spark'));
    } else {
      if (p.body !== body && q('.d-p')) animate(q('.d-p')!, { opacity: [0, 1] }, { duration: 0.3 });
      if (p.why !== why && q('.d-why')) animate(q('.d-why')!, { opacity: [0, 1] }, { duration: 0.3 });
    }
  }, [subject, body, why]);
  return (
    <aside className={`d-card ${className}`} ref={ref}>
      <div className="d-hd">
        <span className="d-k">{kicker}</span>
        <span className="d-t">{title}</span>
      </div>
      <div className="d-bd">
        {value !== undefined && (
          <div className="d-v">
            <Spark />
            <SlideValue text={value} dir={dir} instant={fresh || live} />
          </div>
        )}
        <p className="d-p">{body}</p>
        {children && <div className="d-act">{children}</div>}
        {why && <p className="d-why">{why}</p>}
      </div>
    </aside>
  );
}
