import type { ReactNode } from 'react';

/** In-progress text ("Waiting for the host") followed by three dots that pulse in turn. */
export function Waiting({ children }: { children: ReactNode }) {
  return (
    <span className="g-wait">
      {children}
      <span className="g-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}
