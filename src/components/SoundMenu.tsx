import { useEffect, useRef, useState } from 'react';
import { playVoice, unblockVoice, useVoiceBlocked } from '../audio/voice';
import { PRESENTATION, setVoicePrefs, useVoicePrefs } from '../config/presentation';
import { CHARACTERS } from '../data/characters';
import { lineFor, voiceUrlFor } from '../data/quotes';
import { GIcon } from './GIcon';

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
  const test = () => {
    const char = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)]!;
    const seed = Math.floor(Math.random() * 100);
    const url = voiceUrlFor(char, lineFor(char, 'pick', seed), seed, prefs.lang);
    if (url) playVoice(url, prefs.volume);
  };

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
          <div className="sp-head">
            <b>Voice lines</b>
            <label className="sp-mute">
              <input type="checkbox" checked={!prefs.muted} onChange={(e) => setVoicePrefs({ muted: !e.target.checked })} />
              {prefs.muted ? 'Off' : 'On'}
            </label>
          </div>
          <div className="seg sp-lang">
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
              onChange={(e) => setVoicePrefs({ volume: Number(e.target.value) / 100, muted: false })}
              aria-label="Volume"
            />
            <span>{Math.round(prefs.volume * 100)}</span>
          </label>
          <button className="sp-test" disabled={off} onClick={test}>
            <GIcon name="play" /> Test a line
          </button>
        </div>
      )}
    </div>
  );
}
