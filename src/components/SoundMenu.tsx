import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { playSfx } from '../audio/sfx';
import { playVoice, unblockVoice, useVoiceBlocked } from '../audio/voice';
import { PRESENTATION, setSfxPrefs, setVoicePrefs, useSfxPrefs, useVoicePrefs } from '../config/presentation';
import { GIcon } from './GIcon';
import { Glyph } from './Glyph';

/**
 * Voice-line settings for this device: language, volume, mute, and a test line for checking the
 * speakers. `floating` is the broadcast page's version: a corner button that stays out of the
 * picture until hovered, or until the browser is holding sound back and needs one click.
 */
export function SoundMenu({ floating = false }: { floating?: boolean }) {
  const prefs = useVoicePrefs();
  const blocked = useVoiceBlocked();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const off = prefs.muted || prefs.volume <= 0;

  return (
    <div ref={root} className={`sound-menu ${floating ? 'floating' : ''} ${blocked ? 'blocked' : ''} ${open ? 'open' : ''}`}>
      <button
        className={`sound-btn ${off ? 'off' : ''}`}
        title={blocked ? 'The browser is holding sound back: click to allow voice lines' : 'Voice lines on this device'}
        aria-expanded={open}
        onClick={() => {
          unblockVoice();
          setOpen(!open);
        }}
      >
        <GIcon name={off ? 'mute' : 'volume'} />
        {blocked ? <span>Click for sound</span> : floating ? null : <span>Voice</span>}
      </button>
      {open && (
        <div className="sound-pop" role="dialog" aria-label="Voice lines">
          <VoiceControls />
        </div>
      )}
    </div>
  );
}

/** Voice language, volume, mute and a test line: the sound menu's popover and the app settings. */
export function VoiceControls() {
  const prefs = useVoicePrefs();
  const off = prefs.muted || prefs.volume <= 0;
  const lines = PRESENTATION.voice.testLines;
  const next = useRef(0);
  // The caption shakes while the line plays, then fades. Keyed by the click, so a second click restarts it.
  const [shout, setShout] = useState<{ key: number; text: string; leaving: boolean } | null>(null);
  const test = () => {
    const line = lines[next.current++ % lines.length]!;
    const audio = playVoice(line.clips[prefs.lang] ?? line.clips.EN!, prefs.volume);
    const key = Date.now();
    setShout({ key, text: line.caption, leaving: false });
    const leave = () => {
      setShout((s) => (s?.key === key ? { ...s, leaving: true } : s));
      window.setTimeout(() => setShout((s) => (s?.key === key ? null : s)), 300);
    };
    audio.addEventListener('ended', leave, { once: true });
    audio.addEventListener('pause', leave, { once: true }); // stopped by the next line
    audio.addEventListener('error', leave, { once: true });
  };
  return (
    <div className="voice-controls">
      <div className="sp-head">
        <b>Voice lines</b>
        <label className="sp-mute">
          <input type="checkbox" checked={!prefs.muted} onChange={(e) => setVoicePrefs({ muted: !e.target.checked })} />
          {prefs.muted ? 'Off' : 'On'}
        </label>
      </div>
      <div className="lang-seg sp-lang">
        {PRESENTATION.voice.languages.map((l) => (
          <button key={l.code} className={prefs.lang === l.code ? 'on' : ''} onClick={() => setVoicePrefs({ lang: l.code })}>
            {l.label}
          </button>
        ))}
      </div>
      <label className="sp-vol">
        <GIcon name="volume" />
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(prefs.volume * 100)}
          style={{ '--p': prefs.volume } as CSSProperties}
          onChange={(e) => setVoicePrefs({ volume: Number(e.target.value) / 100, muted: false })}
          aria-label="Volume"
        />
        <span>{Math.round(prefs.volume * 100)}</span>
      </label>
      <div className="sp-test-row">
        <button className="action sp-test" data-sfx="none" disabled={off} onClick={test}>
          <Glyph name="play" />
          Test a line
        </button>
        {shout && (
          <span key={shout.key} className={`sp-shout ${shout.leaving ? 'leaving' : ''}`} aria-hidden>
            {shout.text}
          </span>
        )}
      </div>
    </div>
  );
}

/** Interface sounds: on/off and volume. */
export function SfxControls() {
  const prefs = useSfxPrefs();
  return (
    <div className="voice-controls">
      <div className="sp-head">
        <b>Interface sounds</b>
        <label className="sp-mute">
          <input type="checkbox" checked={!prefs.muted} onChange={(e) => setSfxPrefs({ muted: !e.target.checked })} />
          {prefs.muted ? 'Off' : 'On'}
        </label>
      </div>
      <label className="sp-vol">
        <GIcon name="volume" />
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(prefs.volume * 100)}
          style={{ '--p': prefs.volume } as CSSProperties}
          onChange={(e) => setSfxPrefs({ volume: Number(e.target.value) / 100, muted: false })}
          onPointerUp={() => playSfx('click')}
          aria-label="Interface sound volume"
        />
        <span>{Math.round(prefs.volume * 100)}</span>
      </label>
    </div>
  );
}
