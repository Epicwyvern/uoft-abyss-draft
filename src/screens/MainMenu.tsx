import { useEffect, useRef, useState } from 'react';
import { playSfx } from '../audio/sfx';
import { AppSettings } from '../components/AppSettings';
import { GIcon } from '../components/GIcon';
import { Glyph, type GlyphName, type GlyphTone } from '../components/Glyph';
import { DisplayText } from '../components/DisplayText';
import { askConfirm } from '../components/Modal';
import { PRESENTATION } from '../config/presentation';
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

/** "2 VS 2": how many players a side, the first thing to know about a format. */
export function versus(r: { playersPerTeam: number }): string {
  return `${r.playersPerTeam} VS ${r.playersPerTeam}`;
}

/** "Step 4 of 7 · Draft": where a match is in its format's flow. */
function stepOf(formatId: string, stage: Match['stage']): string {
  const f = formatById(formatId);
  const title = f?.stageTitles[stage] ?? f?.stageNames[stage] ?? stage;
  const i = f ? f.stages.indexOf(stage) : -1;
  return i < 0 ? title : `Step ${i + 1} of ${f!.stages.length} · ${title}`;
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

/** One side of Replace saved match?: what a match is, as a card. Long team names are cut short (…), whole on hover. */
function MatchCard(props: { kicker: string; label?: string; title?: string; teams?: [string, string]; format: string; at: string; incoming?: boolean }) {
  const { kicker, label, title, teams, format, at, incoming = false } = props;
  return (
    <div className={`g-match ${incoming ? 'in' : 'out'}`}>
      <span className="g-match-kicker">{kicker}</span>
      {label && <span className="g-match-label">{label}</span>}
      {title && <span className="g-match-teams">{title}</span>}
      {teams && (
        <div className="g-match-vs">
          <span className="g-match-teams" title={teams[0]}>{teams[0]}</span>
          <span className="g-match-x">vs</span>
          <span className="g-match-teams" title={teams[1]}>{teams[1]}</span>
        </div>
      )}
      <span className="g-match-meta">{format}</span>
      <span className="g-match-meta">{at}</span>
    </div>
  );
}

function cardFor(m: Match, kicker: string, incoming = false) {
  const f = formatById(m.format);
  return (
    <MatchCard
      kicker={kicker}
      label={m.settings.matchLabel || undefined}
      teams={[teamLabel(m.settings, 'A'), teamLabel(m.settings, 'B')]}
      format={`${f?.name ?? m.format} · ${versus(m.ruleset)}`}
      at={stepOf(m.format, m.stage)}
      incoming={incoming}
    />
  );
}

/** Asks before a new or loaded match replaces one in progress: the saved match on the left, what replaces it on the right. */
async function okToReplace(saved: Match | null, incoming: Match | FormatDef, confirm: string): Promise<boolean> {
  if (!inProgress(saved)) return true;
  const next =
    'stage' in incoming ? (
      cardFor(incoming, 'From the file', true)
    ) : (
      <MatchCard kicker="New draft" title="New match" format={`${incoming.name} · ${versus(incoming.ruleset)}`} at={stepOf(incoming.id, incoming.stages[0]!)} incoming />
    );
  return askConfirm({
    title: 'Replace saved match?',
    body: (
      <div className="g-swap">
        {cardFor(saved, 'Saved now')}
        <GIcon name="arrowRight" />
        {next}
      </div>
    ),
    confirm,
    wide: true,
  });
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
  const [settingsOpen, setSettingsOpen] = useState(false);

  const loadFile = async (file: File) => {
    setLoadError(null);
    const result = parseMatchFile(await file.text(), (id) => CHARACTER_BY_ID.has(id));
    if (!result.ok) {
      playSfx('invalid');
      return setLoadError(result.reason);
    }
    const m = result.match;
    if (await okToReplace(saved, m, 'Open file')) onLoad(m);
  };

  return (
    <div className="screen main-menu">
      <button className="round corner" title="Settings" aria-label="Settings" onClick={() => setSettingsOpen(true)}>
        <Glyph name="sliders" />
      </button>

      <header className="menu-title">
        <span className="kicker">{PRESENTATION.app.kicker}</span>
        <h1>{PRESENTATION.app.name}</h1>
        <div className="g-rule" />
      </header>

      <nav className="menu-actions">
        {inProgress(saved) && <MenuButton mark="ring" label="Continue" sub={[matchName(saved), whereAt(saved)]} onClick={onContinue} />}
        <MenuButton mark={{ glyph: 'spark', tone: 'forward' }} label="Start a draft" onClick={onStart} />
        <MenuButton mark={{ glyph: 'page' }} label="Load a draft" onClick={() => fileInput.current?.click()} />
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
        {loadError && (
          <p className="g-notice error menu-error" role="alert">
            <GIcon name="alert" />
            <span>
              <b>Couldn't open that file.</b> {loadError}
            </span>
          </p>
        )}
      </nav>

      {settingsOpen && <AppSettings onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}

/**
 * A main-menu choice. Each has a disc at the left so the labels line up: the confirm ring
 * (button.primary draws it) for Continue, a glyph for the rest. A forward glyph confirms like the ring.
 * `sub` is [match name, where it's at]: only the name is cut short when the line is too long.
 */
function MenuButton(props: { mark: 'ring' | { glyph: GlyphName; tone?: GlyphTone }; label: string; sub?: [string, string]; onClick: () => void }) {
  const { mark, label, sub, onClick } = props;
  const ring = mark === 'ring';
  return (
    <button
      className={`big menu-btn ${ring ? 'primary' : 'action'}`}
      data-sfx={!ring && mark.tone === 'forward' ? 'confirm' : undefined}
      onClick={onClick}
    >
      {!ring && <Glyph name={mark.glyph} tone={mark.tone} />}
      <span>
        {label}
        {sub && (
          <small className="menu-sub" title={`${sub[0]} · ${sub[1]}`}>
            <span className="menu-sub-name">{sub[0]}</span>
            <span className="menu-sub-where">&nbsp;· {sub[1]}</span>
          </small>
        )}
      </span>
    </button>
  );
}

interface FormatProps {
  saved: Match | null;
  onPick: (f: FormatDef) => void;
  onBack: () => void;
}

export function FormatSelect({ saved, onPick, onBack }: FormatProps) {
  useMenuBackdrop();
  const pick = async (f: FormatDef) => {
    if (await okToReplace(saved, f, 'Start new')) onPick(f);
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
          <button key={f.id} className="format-card" onClick={() => void pick(f)}>
            {f.art && <img className="format-art" src={f.art} alt="" draggable={false} />}
            <span className="format-body">
              <span className="format-top">
                <span className="format-mode">{versus(f.ruleset)}</span>
                <span className="format-tagline">{f.tagline}</span>
              </span>
              <DisplayText className="format-name" text={f.name} />
              <span className="format-summary">{f.summary}</span>
              <ul className="format-facts">
                {f.facts(f.ruleset).map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </span>
          </button>
        ))}
      </div>

      <div className="menu-foot">
        <button className="cancel" onClick={onBack}>
          Cancel
        </button>
      </div>
    </div>
  );
}
