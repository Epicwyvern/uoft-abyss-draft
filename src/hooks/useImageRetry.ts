import { useEffect, useRef, useState } from 'react';

const RETRY_MS = 3000;

/**
 * Hotlinked images can fail when the CDN is slow. Retry once after a few seconds, then give up
 * so the caller can show a fallback. `key` identifies the image set; a new key starts over.
 * Use `attempt` in the <img> key so the retry remounts it and re-requests the image.
 */
export function useImageRetry(key: string) {
  const [state, setState] = useState({ key, attempt: 0, failed: false });
  const cur = state.key === key ? state : { key, attempt: 0, failed: false };
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onError = () => {
    if (cur.failed) return;
    if (cur.attempt === 0) {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setState({ key, attempt: 1, failed: false }), RETRY_MS);
    } else {
      setState({ key, attempt: 1, failed: true });
    }
  };
  return { attempt: cur.attempt, failed: cur.failed, onError };
}
