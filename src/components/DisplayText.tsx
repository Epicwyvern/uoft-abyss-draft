import { createElement, type ReactNode } from 'react';

/**
 * Text in the display font (Genshin Drip), which has letters only. Runs of anything else (digits,
 * punctuation) are set in the main font, scaled and lifted so they stand on the same baseline and
 * reach the same height as a Drip capital (styles.css, .dd). Plain text in a display heading gets
 * the right size from the @font-face fallback but sits slightly low; this fixes both.
 */
export function DisplayText({ text, as = 'span', className }: { text: string; as?: string; className?: string }) {
  const parts: ReactNode[] = text.split(/([^A-Za-z\s]+)/).map((run, i) =>
    i % 2 === 1 ? (
      <span key={i} className="dd">
        {run}
      </span>
    ) : (
      run
    ),
  );
  return createElement(as, { className }, parts);
}
