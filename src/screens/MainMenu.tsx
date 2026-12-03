import { useEffect, useRef, useState } from 'react';
import { GIcon } from '../components/GIcon';
import { CHARACTER_BY_ID } from '../data/characters';
import { parseMatchFile, type Match } from '../engine/match';
import { FORMATS, formatById, type FormatDef } from '../formats';
import { teamLabel } from './SettingsScreen';
import './menu.css';

/** "Semis (Team A vs Team B)", or just the team names. */
function matchName(m: Match): string {
  const names = `${teamLabel(m.settings, 'A')} vs ${teamLabel(m.settings, 'B')}`;
  return m.settings.matchLabel ? `${m.settings.matchLabel} (${names})` : names;
}

/** "7.2 Spiral Abyss Tourney, at the draft" */
function whereAt(m: Match): string {
  const f = formatById(m.format);
  return `${f?.name ?? m.format}, at ${f?.stageNames[m.stage] ?? m.stage}`;
}

/** A match worth asking about before it's replaced: past setup, or with anything entered. */
function inProgress(m: Match | null): m is Match {
  if (!m) return false;
  const t = m.settings.teams;
  const typed = [t.A, t.B].some((x) => x.name || x.players.some(Boolean) || x.points.some((p) => p !== null));
  return m.stage !== 'settings' || typed || !!m.settings.matchLabel;
}

/** Shows the menu background at full strength while a menu screen is open. */
function useMenuBackdrop() {
  useEffect(() => {
    document.body.classList.add('at-menu');
    return () => document.body.classList.remove('at-menu');
  }, []);
}

interface MenuProps {
  /** The match saved in this browser, if any. */
  saved: Match | null;
  onContinue: () => void;
  onStart: () => void;
  onLoad: (m: Match) => void;
}

export function MainMenu({ saved, onContinue, onStart, onLoad }: MenuProps) {
  useMenuBackdrop();
  const fileInput = useRef<HTMLInputElement>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadFile = async (file: File) => {
    setLoadError(null);
    const result = parseMatchFile(await file.text(), (id) => CHARACTER_BY_ID.has(id));
    if (!result.ok) return setLoadError(result.reason);
    const m = result.match;
    const replaces = inProgress(saved) ? `\n\nIt replaces the match saved in this browser: ${matchName(saved)}, ${whereAt(saved)}.` : '';
    if (!replaces || confirm(`Open ${matchName(m)}?\n${whereAt(m)}.${replaces}`)) onLoad(m);
  };

  return (
    <div className="screen main-menu">
      <header className="menu-title">
        <span className="kicker">Tournament draft</span>
        <h1>Spiral Abyss Draft</h1>
        <div className="g-rule" />
      </header>

      <nav className="menu-actions">
        {saved && (
          <button className="primary big" onClick={onContinue}>
            <span>
              Continue<small>{matchName(saved)} · {whereAt(saved)}</small>
            </span>
          </button>
        )}
        <button className={saved ? 'big' : 'primary big'} onClick={onStart}>
          <span>
            Start a draft<small>Choose a format, then set up the teams</small>
          </span>
        </button>
        <button className="big" onClick={() => fileInput.current?.click()}>
          <span>
            Load a draft…<small>Open a match file saved with Download match</small>
          </span>
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = ''; // so choosing the same file again still fires
            if (f) void loadFile(f);
          }}
        />
        {loadError && <p className="problem">Couldn't load that file: {loadError}</p>}
      </nav>
    </div>
  );
}

interface FormatProps {
  saved: Match | null;
  onPick: (f: FormatDef) => void;
  onBack: () => void;
}

export function FormatSelect({ saved, onPick, onBack }: FormatProps) {
  useMenuBackdrop();
  const pick = (f: FormatDef) => {
    if (inProgress(saved) && !confirm(`Start a new ${f.name} draft?\n\nIt replaces the match saved in this browser: ${matchName(saved)}, ${whereAt(saved)}.`)) return;
    onPick(f);
  };
  return (
    <div className="screen format-select">
      <header className="screen-head">
        <span className="kicker">Start a draft</span>
        <h1>Choose a Format</h1>
        <div className="g-rule" />
      </header>

      <div className="format-list">
        {FORMATS.map((f) => (
          <button key={f.id} className="format-card" onClick={() => pick(f)}>
            {f.art && <img className="format-art" src={f.art} alt="" draggable={false} />}
            <span className="format-body">
              <span className="format-tagline">{f.tagline}</span>
              <span className="format-name">{f.name}</span>
              <span className="format-summary">{f.summary}</span>
              <ul className="format-facts">
                {f.facts(f.ruleset).map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              <span className="format-rules">Rules: {f.ruleset.name} · adjustable in Draft Setup</span>
            </span>
          </button>
        ))}
      </div>

      <div className="menu-foot">
        <button className="ghost" onClick={onBack}>
          <GIcon name="arrowLeft" /> Main menu
        </button>
      </div>
    </div>
  );
}
