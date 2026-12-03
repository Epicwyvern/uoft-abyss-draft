import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { VerificationRules } from '../config/ruleset';
import type { Character } from '../data/characters';
import { ARTIFACT_BY_ID, ARTIFACT_SETS, WEAPONS, iconUrl, type Weapon } from '../data/equipment';
import { useImageRetry } from '../hooks/useImageRetry';
import { GIcon } from '../components/GIcon';
import { weaponCost, type ArtifactChoice, type EquippedWeapon, type Loadout, type Refinement } from '../engine/verification';

/** An equipment icon from Enka: retried once, then replaced by its name. */
export function Icon({ assetName, name, lazy = false, className = '' }: { assetName: string; name: string; lazy?: boolean; className?: string }) {
  const url = iconUrl(assetName);
  const { attempt, failed, onError } = useImageRetry(url);
  if (failed) return <span className={`v-fb ${className}`}>{name}</span>;
  return (
    <img
      key={attempt}
      className={className}
      src={url}
      alt=""
      draggable={false}
      loading={lazy ? 'lazy' : undefined}
      onError={onError}
    />
  );
}

interface ShellProps {
  title: string;
  forText: string;
  controls: ReactNode;
  sub: ReactNode;
  search: string;
  onSearch: (s: string) => void;
  /** Enter in the search box. */
  onEnter: () => void;
  onClose: () => void;
  children: ReactNode;
}

/** Centred modal like the calculator references. Esc is handled by the screen. */
function SelectShell({ title, forText, controls, sub, search, onSearch, onEnter, onClose, children }: ShellProps) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="v-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="v-selmodal" role="dialog" aria-label={title}>
        <div className="v-fhead">
          <h3>
            {title}
            <span className="v-for">for {forText}</span>
          </h3>
          {controls}
          <input
            ref={ref}
            type="search"
            placeholder="Search…"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onEnter()}
          />
          <button className="v-xbtn" title="Close (Esc)" aria-label="Close" onClick={onClose}>
            <GIcon name="close" />
          </button>
        </div>
        <div className="v-fsub">{sub}</div>
        <div className="v-fgrid">{children}</div>
      </div>
    </div>
  );
}

const REFINEMENTS: Refinement[] = [1, 2, 3, 4, 5];

export function WeaponSelect(props: {
  char: Character;
  loadout: Loadout;
  rules: VerificationRules;
  onEquip: (w: EquippedWeapon) => void;
  /** Refinement changed while a weapon is equipped: applies at once, modal stays open. */
  onRefine: (r: Refinement) => void;
  onClose: () => void;
}) {
  const { char, loadout, rules, onEquip, onRefine, onClose } = props;
  const [rarity, setRarity] = useState<Record<number, boolean>>({ 5: true, 4: true, 3: false });
  const [refinement, setRefinement] = useState<Refinement>(loadout.weapon?.refinement ?? 1);
  const [search, setSearch] = useState('');

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return WEAPONS.filter((w) => w.type === char.weaponType && rarity[w.rarity] && (!q || w.name.toLowerCase().includes(q))).sort(
      (a, b) => b.rarity - a.rarity || b.yattaId - a.yattaId,
    );
  }, [char.weaponType, rarity, search]);

  const equip = (w: Weapon) => onEquip({ weaponId: w.id, refinement });

  return (
    <SelectShell
      title="Weapon Select"
      forText={`${char.name} · ${char.weaponType}`}
      search={search}
      onSearch={setSearch}
      onEnter={() => list[0] && equip(list[0])}
      onClose={onClose}
      controls={
        <>
          <div className="v-seg">
            {[5, 4, 3].map((r) => (
              <button key={r} className={rarity[r] ? 'on' : ''} onClick={() => setRarity({ ...rarity, [r]: !rarity[r] })}>
                {r}★
              </button>
            ))}
          </div>
          <div className="v-seg">
            {REFINEMENTS.map((n) => (
              <button
                key={n}
                className={n === refinement ? 'on' : ''}
                onClick={() => {
                  setRefinement(n);
                  if (loadout.weapon) onRefine(n);
                }}
              >
                R{n}
              </button>
            ))}
          </div>
        </>
      }
      sub={
        <>
          Only <b>{char.weaponType}s</b> are shown · cost tag: <b className="v-accent">1</b> = exclusive 5★, <b>0</b> = free · pick a
          refinement, then a weapon
        </>
      }
    >
      {list.length === 0 && (
        <div className="v-empty-msg">
          No {char.weaponType.toLowerCase()} matches “{search}”
        </div>
      )}
      {list.map((w) => {
        const cost = weaponCost(rules, char.id, w);
        return (
          <button key={w.id} className={`v-fitem r${w.rarity} ${loadout.weapon?.weaponId === w.id ? 'cur' : ''}`} title={w.name} onClick={() => equip(w)}>
            <div className="v-fart">
              <Icon assetName={w.assetName} name={w.name} lazy />
            </div>
            <span className={cost ? 'v-cost1' : 'v-cost0'}>{cost}</span>
            <div className="v-nm">{w.name}</div>
          </button>
        );
      })}
    </SelectShell>
  );
}

export function ArtifactSelect(props: {
  char: Character;
  loadout: Loadout;
  onSet: (a: ArtifactChoice | null) => void;
  onClose: () => void;
}) {
  const { char, loadout, onSet, onClose } = props;
  const [mode, setMode] = useState<'fourPiece' | 'twoTwo'>(loadout.artifacts?.kind ?? 'fourPiece');
  const [first, setFirst] = useState<number | null>(null);
  const [search, setSearch] = useState('');

  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ARTIFACT_SETS.filter((a) => !q || a.name.toLowerCase().includes(q));
  }, [search]);

  const current = !loadout.artifacts ? [] : loadout.artifacts.kind === 'fourPiece' ? [loadout.artifacts.setId] : loadout.artifacts.setIds;

  const pick = (id: number) => {
    if (mode === 'fourPiece') return onSet({ kind: 'fourPiece', setId: id });
    if (first === null) {
      setFirst(id);
      setSearch('');
      return;
    }
    if (first === id) return; // the same set twice is a 4-piece
    onSet({ kind: 'twoTwo', setIds: [first, id] });
  };

  return (
    <SelectShell
      title="Artifact Select"
      forText={char.name}
      search={search}
      onSearch={setSearch}
      onEnter={() => list[0] && pick(list[0].id)}
      onClose={onClose}
      controls={
        <>
          <div className="v-seg">
            {(['fourPiece', 'twoTwo'] as const).map((m) => (
              <button
                key={m}
                className={mode === m ? 'on' : ''}
                onClick={() => {
                  setMode(m);
                  setFirst(null);
                }}
              >
                {m === 'fourPiece' ? '4-piece' : '2 + 2'}
              </button>
            ))}
          </div>
          <button title="Artifacts are optional" onClick={() => onSet(null)}>
            Clear
          </button>
        </>
      }
      sub={
        mode === 'fourPiece' ? (
          <>
            Pick <b>one</b> set (4-piece)
          </>
        ) : (
          <>
            Pick <b>two</b> sets (2-piece each) ·{' '}
            {first === null ? (
              'pick the first set'
            ) : (
              <>
                first: <b>{ARTIFACT_BY_ID.get(first)?.name}</b> · now pick the second
              </>
            )}
          </>
        )
      }
    >
      {list.length === 0 && <div className="v-empty-msg">No set matches “{search}”</div>}
      {list.map((a) => {
        const cur = first === null ? current.includes(a.id) : first === a.id;
        return (
          <button key={a.id} className={`v-fitem r${Math.min(a.maxRarity, 5)} ${cur ? 'cur' : ''}`} title={a.name} onClick={() => pick(a.id)}>
            <div className="v-fart">
              <Icon assetName={a.assetName} name={a.name} lazy />
            </div>
            {first === a.id && <span className="v-sel">1st</span>}
            <div className="v-nm">{a.name}</div>
          </button>
        );
      })}
    </SelectShell>
  );
}
