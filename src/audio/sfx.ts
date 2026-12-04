import { PRESENTATION, getSfxPrefs, type SfxEvent } from '../config/presentation';

/**
 * Interface sounds. Every button gets one without its component knowing: a click listener on the
 * document picks the sound from the button's class (primary → confirm, a choice that isn't
 * available, like a taken character → invalid, checkbox → toggle, anything else → click; tiles in a
 * grid that isn't yours to use stay silent). `data-sfx="none"` silences one element, and
 * `data-sfx="confirm"` (or any event) overrides the guess.
 *
 * The files are the game's own (src/assets/sfx/<event>.ogg, from scripts/build-sfx.py), played
 * through Web Audio, so a quick double click plays twice instead of cutting itself off.
 */
const FILES = import.meta.glob<string>('../assets/sfx/*.ogg', { eager: true, query: '?url', import: 'default' });
const urlFor = (event: SfxEvent) => FILES[`../assets/sfx/${event}.ogg`];

let ctx: AudioContext | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();

function load(url: string): Promise<AudioBuffer | null> {
  let b = buffers.get(url);
  if (!b) {
    b = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((data) => ctx!.decodeAudioData(data))
      .catch(() => null);
    buffers.set(url, b);
  }
  return b;
}

/** Plays one interface sound at the device's volume, unless this device has them off. */
export function playSfx(event: SfxEvent): void {
  const prefs = getSfxPrefs();
  if (prefs.muted || prefs.volume <= 0) return;
  const url = urlFor(event);
  if (!url) return;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume(); // allowed once the page has been clicked
  void load(url).then((buf) => {
    if (!buf || !ctx || ctx.state !== 'running') return;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = prefs.volume * PRESENTATION.sfx.maxGain;
    src.buffer = buf;
    src.connect(gain).connect(ctx.destination);
    src.start();
  });
}

const EVENTS = new Set<string>(PRESENTATION.sfx.events);
const PRESSABLE = 'button, a[href], input[type="checkbox"], [data-sfx]';

function eventFor(el: Element): SfxEvent | null {
  const asked = el.getAttribute('data-sfx');
  if (asked) return EVENTS.has(asked) ? (asked as SfxEvent) : null;
  if (el instanceof HTMLInputElement) return 'toggle';
  if (el.closest('.grid.readonly')) return null;
  if (el.matches('.unavailable')) return 'invalid';
  if (el.matches('.primary')) return 'confirm';
  return 'click';
}

/** Once, at start-up. */
export function installSfx(): void {
  document.addEventListener(
    'click',
    (e) => {
      const el = (e.target as Element | null)?.closest?.(PRESSABLE);
      if (!el || (el as HTMLButtonElement).disabled) return;
      const ev = eventFor(el);
      if (ev) playSfx(ev);
    },
    true,
  );
}
