import { useRef, useState } from 'react';
import { version } from '../../package.json';
import { playSfx } from '../audio/sfx';
import logo from '../assets/epicwyvern-logo.webp';
import { GIcon } from '../components/GIcon';
import { Glyph } from '../components/Glyph';
import { Modal } from '../components/Modal';
import { DetailCard, SettingsList, stepDir, type LastStep, type SettingGroup } from '../components/SettingsRows';
import { useTestLine } from '../components/SoundMenu';
import { PRESENTATION, setSfxPrefs, setVoicePrefs, useSfxPrefs, useVoicePrefs } from '../config/presentation';

/**
 * Settings, one level down from the main menu (docs/DESIGN_GUIDELINES.md §7, App settings): this
 * device's sounds as settings rows, a card explaining the selected one, and the credits card under it.
 * Nothing here is saved with a match. A new setting is one more entry in `items`.
 */

interface Item {
  id: string;
  group: string;
  label: string;
  /** Stepped settings: the choices in order, and the current one. */
  values?: readonly (string | boolean)[];
  value?: string | boolean;
  show?: (v: string | boolean) => string;
  set?: (v: string | boolean) => void;
  /** Slider settings: 0 to 1. */
  level?: number;
  setLevel?: (v: number) => void;
  locked?: string | false;
  desc: string;
  why?: string;
  /** The card offers Test a line. */
  test?: boolean;
}

const onOff = (v: string | boolean) => (v ? 'On' : 'Off');
const pct = (x: number) => String(Math.round(x * 100));
/** The next multiple of 10 that way, so the arrows land on round numbers after a drag. */
const stepLevel = (x: number, d: number) => {
  const p = Math.round(x * 100);
  const n = d > 0 ? Math.floor(p / 10) * 10 + 10 : Math.ceil(p / 10) * 10 - 10;
  return Math.min(100, Math.max(0, n)) / 100;
};

export function MenuSettings({ active, onBack }: { active: boolean; onBack: () => void }) {
  const voice = useVoicePrefs();
  const sfx = useSfxPrefs();
  const [sel, setSel] = useState('voice');
  const [dragging, setDragging] = useState(false);
  const last = useRef<LastStep | null>(null);
  const { test, caption, off } = useTestLine();
  const languages = PRESENTATION.voice.languages;
  const voiceOff = voice.muted && 'Off';
  const sfxOff = sfx.muted && 'Off';
  const device = 'Applies to this device only. In online play, each team and the broadcast keep their own setting, so the broadcast can play sound while teams turn theirs off.';

  const items: Item[] = [
    {
      id: 'voice', group: 'Audio', label: 'Voice lines', values: [false, true], value: !voice.muted, show: onOff,
      set: (v) => setVoicePrefs({ muted: !v }),
      desc: 'Choose whether or not character voice lines play during pick and ban.',
      why: device, test: true,
    },
    {
      id: 'lang', group: 'Audio', label: 'Voice language', values: languages.map((l) => l.code), value: voice.lang,
      show: (v) => languages.find((l) => l.code === v)?.label ?? String(v),
      set: (v) => setVoicePrefs({ lang: String(v) }),
      locked: voiceOff, why: voiceOff ? 'Turn Voice lines on first.' : undefined,
      desc: 'Choose the language characters speak in during pick and ban.', test: true,
    },
    {
      id: 'vvol', group: 'Audio', label: 'Voice volume', level: voice.volume, setLevel: (v) => setVoicePrefs({ volume: v }),
      locked: voiceOff, why: voiceOff ? 'Turn Voice lines on first.' : undefined,
      desc: 'Set how loud character voice lines play.', test: true,
    },
    {
      id: 'sfx', group: 'Audio', label: 'Interface sounds', values: [false, true], value: !sfx.muted, show: onOff,
      set: (v) => setSfxPrefs({ muted: !v }),
      desc: 'Choose whether to turn interface sounds on or off.',
      why: device,
    },
    {
      id: 'svol', group: 'Audio', label: 'Interface volume', level: sfx.volume, setLevel: (v) => setSfxPrefs({ volume: v }),
      locked: sfxOff, why: sfxOff ? 'Turn Interface sounds on first.' : undefined,
      desc: 'Set how loud interface sounds play.',
    },
  ];

  const byId = (id: string) => items.find((i) => i.id === id)!;
  const shown = (i: Item) => (i.level !== undefined ? pct(i.level) : i.show!(i.value!));
  const groups: SettingGroup[] = [];
  for (const i of items) {
    let g = groups.find((x) => x.name === i.group);
    if (!g) groups.push((g = { name: i.group, rows: [] }));
    const at = i.values ? i.values.indexOf(i.value!) : -1;
    g.rows.push({
      id: i.id,
      label: i.label,
      value: shown(i),
      level: i.level,
      canPrev: i.level !== undefined ? i.level > 0 : at > 0,
      canNext: i.level !== undefined ? i.level < 1 : at >= 0 && at < i.values!.length - 1,
      locked: i.locked,
    });
  }

  const step = (id: string, d: number) => {
    const i = byId(id);
    if (i.level !== undefined) return i.setLevel!(stepLevel(i.level, d));
    const v = i.values![i.values!.indexOf(i.value!) + d];
    if (v !== undefined) i.set!(v);
  };
  const slide = (id: string, v: number, done: boolean) => {
    byId(id).setLevel!(v);
    setDragging(!done);
    // Let go of the interface volume: one click at the new level.
    if (done && id === 'svol') playSfx('click');
  };

  const it = byId(sel);
  return (
    <>
      <header className="screen-head">
        <h1>Settings</h1>
        <div className="g-rule" />
      </header>
      <div className="st-body">
        <div className="st-wrap">
          <SettingsList groups={groups} sel={sel} onSelect={setSel} onStep={step} onSlide={slide} last={last} active={active} onBack={onBack} />
          <div className="st-side">
            <DetailCard
              subject={it.id}
              kicker={it.group}
              title={it.label}
              value={shown(it)}
              dir={stepDir(last.current, it.id)}
              live={dragging}
              body={it.desc}
              why={it.why}
            >
              {it.test && (
                <>
                  <button className="action" data-sfx="none" disabled={off} onClick={test}>
                    <Glyph name="play" />
                    Test a line
                  </button>
                  {caption}
                </>
              )}
            </DetailCard>
            <Credits />
          </div>
        </div>
      </div>
    </>
  );
}

/** Who made it, where the source is, the version, and where the art and sounds come from. */
function Credits() {
  const { name, repo, author } = PRESENTATION.app;
  const [open, setOpen] = useState(false);
  return (
    <aside className="d-card credits">
      <div className="d-hd">
        <span className="d-k">About</span>
        <span className="d-t">{name}</span>
      </div>
      <div className="d-bd">
        <div className="cr-row">
          <img src={logo} alt="" width={56} height={60} />
          <div className="cr-links">
            <a href={author.url} target="_blank" rel="noreferrer">
              Made by {author.name}
            </a>
            <a href={repo} target="_blank" rel="noreferrer">
              Source on GitHub <GIcon name="external" />
            </a>
          </div>
          <span className="cr-ver">v{version}</span>
        </div>
        <div className="d-act">
          <button className="action" onClick={() => setOpen(true)}>
            <Glyph name="heart" />
            Credits and thanks
          </button>
        </div>
        <p className="d-why">Fan-made, not affiliated with HoYoverse. Art from Enka.Network, voices from Yatta and the Genshin wiki, sounds and stickers from the game.</p>
      </div>
      {open && <CreditsDialog onClose={() => setOpen(false)} />}
    </aside>
  );
}

/** Everyone else whose work is in the app, and thanks (PRESENTATION.app.credits). */
function CreditsDialog({ onClose }: { onClose: () => void }) {
  const groups = PRESENTATION.app.credits.filter((g) => g.items.length > 0);
  return (
    <Modal
      title="Credits and thanks"
      className="cr-dialog"
      onClose={onClose}
      actions={
        <button className="cancel" data-autofocus onClick={onClose}>
          Close
        </button>
      }
    >
      {groups.map((g) => (
        <section key={g.group} className="cr-group">
          <h3>{g.group}</h3>
          <ul>
            {g.items.map((it) => (
              <li key={it.what}>
                <span className="cr-what">{it.what}</span>
                <span className="cr-by">
                  {it.url ? (
                    <a href={it.url} target="_blank" rel="noreferrer">
                      {it.by} <GIcon name="external" />
                    </a>
                  ) : (
                    it.by
                  )}
                </span>
                {it.note && <span className="cr-note">{it.note}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Modal>
  );
}
