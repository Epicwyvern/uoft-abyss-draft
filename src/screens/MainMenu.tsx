import { useEffect, useRef, useState } from 'react';
import { playSfx } from '../audio/sfx';
import { GIcon } from '../components/GIcon';
import { Glyph, type GlyphName, type GlyphTone } from '../components/Glyph';
import { DisplayText } from '../components/DisplayText';
import { askConfirm } from '../components/Modal';
import { Spark } from '../components/SettingsRows';
import { PRESENTATION } from '../config/presentation';
import { CHARACTER_BY_ID } from '../data/characters';
import { teamLabel, parseMatchFile, type Match } from '../engine/match';
import { FORMATS, formatById, type FormatDef } from '../formats';
import { MenuSettings } from './MenuSettings';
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

/** Where a match is in its format's flow: the step's title ("Draft") and its place ("Step 4 of 7"). */
function stepOf(formatId: string, stage: Match['stage']): { title: string; place: string } {
  const f = formatById(formatId);
  const title = f?.stageTitles[stage] ?? f?.stageNames[stage] ?? stage;
  const i = f ? f.stages.indexOf(stage) : -1;
  return { title, place: i < 0 ? '' : `Step ${i + 1} of ${f!.stages.length}` };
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

/**
 * One side of Replace saved match?, as a detail card: what it is on the band (the kicker and the two
 * teams, or "New match"), where it's at on cream. Long team names are cut short (…), whole on hover.
 */
function MatchCard(props: { kicker: string; label?: string; title?: string; teams?: [string, string]; format: string; at: { title: string; place: string }; incoming?: boolean }) {
  const { kicker, label, title, teams, format, at, incoming = false } = props;
  return (
    <div className={`d-card g-match ${incoming ? 'in' : 'out'}`}>
      <div className="d-hd">
        <span className="d-k">{kicker}</span>
        {teams ? (
          <div className="g-match-vs">
            <span className="g-match-teams" title={teams[0]}>{teams[0]}</span>
            <span className="g-match-x">vs</span>
            <span className="g-match-teams" title={teams[1]}>{teams[1]}</span>
          </div>
        ) : (
          <span className="g-match-teams">{title}</span>
        )}
      </div>
      <div className="d-bd">
        {label && <span className="g-match-label">{label}</span>}
        <span className="g-match-at">
          <Spark />
          <span>{at.title}</span>
          {at.place && <small>{at.place}</small>}
        </span>
        <span className="g-match-meta">{format}</span>
      </div>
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
  /** A format was chosen (and replacing the saved match, if any, was confirmed). */
  onPick: (f: FormatDef) => void;
  onLoad: (m: Match) => void;
}

type MenuView = 'menu' | 'formats' | 'settings';

/**
 * The main menu and the two screens that extend it: the format picker and Settings. They aren't steps
 * of a match, so each returns to the menu from the arrow in the top-right corner (docs/DESIGN_GUIDELINES.md,
 * Going back). Choosing a format leaves the menu for Match Setup.
 */
export function MainMenu({ saved, onContinue, onPick, onLoad }: MenuProps) {
  useMenuBackdrop();
  const fileInput = useRef<HTMLInputElement>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [view, setView] = useState<MenuView>('menu');
  const go = (v: MenuView) => {
    setLoadError(null);
    setView(v);
    scrollTo(0, 0);
  };
  const back = () => go('menu');

  // Escape returns from the format picker (Settings' list handles its own).
  useEffect(() => {
    if (view !== 'formats') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('[role="dialog"]')) return;
      playSfx('click');
      back();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [view]);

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
  const pick = async (f: FormatDef) => {
    if (await okToReplace(saved, f, 'Start new')) onPick(f);
  };

  if (view !== 'menu') {
    return (
      <div className={`screen ${view === 'formats' ? 'format-select' : 'menu-settings'}`}>
        <button className="round corner" onClick={back} title="Back to the main menu" aria-label="Back to the main menu">
          <Glyph name="back" tone="cancel" />
        </button>
        {view === 'formats' ? <FormatPicker onPick={(f) => void pick(f)} /> : <MenuSettings active onBack={back} />}
      </div>
    );
  }

  return (
    <div className="screen main-menu">
      <header className="menu-title">
        <span className="kicker">{PRESENTATION.app.kicker}</span>
        <h1>{PRESENTATION.app.name}</h1>
        <div className="g-rule" />
      </header>

      <nav className="menu-actions">
        {inProgress(saved) && <MenuButton mark="ring" label="Continue" sub={[matchName(saved), whereAt(saved)]} onClick={onContinue} />}
        <MenuButton mark={{ glyph: 'spark', tone: 'forward' }} label="Start a draft" onClick={() => go('formats')} />
        <MenuButton mark={{ glyph: 'page' }} label="Load a draft" onClick={() => fileInput.current?.click()} />
        <MenuButton mark={{ glyph: 'sliders' }} label="Settings" sfx="open" onClick={() => go('settings')} />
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
    </div>
  );
}

/**
 * A main-menu choice. Each has a disc at the left so the labels line up: the confirm ring
 * (button.primary draws it) for Continue, a glyph for the rest. A forward glyph confirms like the ring.
 * `sub` is [match name, where it's at]: only the name is cut short when the line is too long.
 */
function MenuButton(props: { mark: 'ring' | { glyph: GlyphName; tone?: GlyphTone }; label: string; sub?: [string, string]; sfx?: string; onClick: () => void }) {
  const { mark, label, sub, sfx, onClick } = props;
  const ring = mark === 'ring';
  return (
    <button
      className={`big menu-btn ${ring ? 'primary' : 'action'}`}
      data-sfx={sfx ?? (!ring && mark.tone === 'forward' ? 'confirm' : undefined)}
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

/** The format picker: one card per format. The card's top line is what kind of match it is: players a side, and the game mode. */
function FormatPicker({ onPick }: { onPick: (f: FormatDef) => void }) {
  return (
    <>
      <header className="screen-head">
        <span className="kicker">Start a draft</span>
        <h1>Choose a Format</h1>
        <div className="g-rule" />
      </header>

      <div className="format-list">
        {FORMATS.map((f) => (
          <button key={f.id} className="format-card" onClick={() => onPick(f)}>
            {f.art && <img className="format-art" src={f.art} alt="" draggable={false} />}
            <span className="format-body">
              <span className="format-top">
                <span className="format-mode">{versus(f.ruleset)}</span>
                <i className="format-star" aria-hidden />
                <span className="format-mode">{f.endgame}</span>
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
    </>
  );
}
