import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { playSfx } from '../audio/sfx';
import { DisplayText } from './DisplayText';
import { Glyph } from './Glyph';

/**
 * The game's dialog: a slate panel with a gold hairline frame, a display-font title over the star
 * rule, and its actions centred at the bottom. Escape and a click on the dimmed backdrop close it.
 * Focus moves into the panel and goes back where it was on close.
 */
export function Modal({
  title,
  onClose,
  actions,
  closeX = false,
  className = '',
  children,
}: {
  title: string;
  onClose: () => void;
  actions?: ReactNode;
  /** An X icon button in the corner, for a dialog with nothing to decide (Settings). It takes the focus. */
  closeX?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    playSfx('open');
    const before = document.activeElement as HTMLElement | null;
    const first = panel.current?.querySelector<HTMLElement>('[data-autofocus]') ?? panel.current;
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
    };
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, []);

  return createPortal(
    <div className="g-scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} className={`g-modal ${className}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        {closeX && (
          <button className="round g-modal-x" data-autofocus title="Close (Esc)" aria-label="Close" onClick={onClose}>
            <Glyph name="close" tone="cancel" />
          </button>
        )}
        <header className="g-modal-head">
          <DisplayText as="h2" text={title} />
          <div className="g-rule" />
        </header>
        {children && <div className="g-modal-body">{children}</div>}
        {actions && <footer className="g-modal-actions">{actions}</footer>}
      </div>
    </div>,
    document.body,
  );
}

// ---------- askConfirm: an in-app replacement for window.confirm ----------

export interface ConfirmOptions {
  title: string;
  body?: ReactNode;
  /** The confirm button's label. Say what happens ("Replace"), not "OK". */
  confirm: string;
  cancel?: string;
  /** A wider dialog, for a body with more than a sentence or two (Replace saved match?). */
  wide?: boolean;
}

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };
let pending: Pending | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Resolves true on confirm, false on cancel, Escape or a backdrop click. */
export function askConfirm(options: ConfirmOptions): Promise<boolean> {
  pending?.resolve(false);
  return new Promise((resolve) => {
    pending = { ...options, resolve };
    emit();
  });
}

function answer(ok: boolean) {
  const p = pending;
  pending = null;
  emit();
  p?.resolve(ok);
}

/** Mounted once (main.tsx). Draws the confirm that askConfirm is waiting on. */
export function ConfirmHost() {
  const p = useSyncExternalStore(subscribe, () => pending);
  if (!p) return null;
  return (
    <Modal
      key={p.title}
      title={p.title}
      className={`g-confirm ${p.wide ? 'wide' : ''}`}
      onClose={() => answer(false)}
      actions={
        <>
          <button className="cancel" onClick={() => answer(false)}>
            {p.cancel ?? 'Cancel'}
          </button>
          <button className="primary" data-autofocus onClick={() => answer(true)}>
            {p.confirm}
          </button>
        </>
      }
    >
      {p.body}
    </Modal>
  );
}
