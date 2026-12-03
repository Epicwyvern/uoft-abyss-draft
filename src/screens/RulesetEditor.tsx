import { useState } from 'react';
import { defaultRuleset, type BonusKind, type BonusTier, type ClearTimesRules, type DraftStepDef, type Ruleset, type VerificationRules } from '../config/ruleset';
import { loadAbyssIndex, type AliothPhase } from '../data/abyss';
import { CHARACTERS } from '../data/characters';
import { WEAPONS } from '../data/equipment';

interface Props {
  ruleset: Ruleset;
  onChange: (r: Ruleset) => void;
}

/** Edits every rule value. Changes apply to the current match's ruleset copy. */
export function RulesetEditor({ ruleset, onChange }: Props) {
  const [json, setJson] = useState<string | null>(null);
  const [jsonError, setJsonError] = useState<string | null>(null);

  const setOrder = (draftOrder: DraftStepDef[]) => onChange({ ...ruleset, draftOrder });
  const setTable = (bonusBanTable: BonusTier[]) => onChange({ ...ruleset, bonusBanTable });

  const order = ruleset.draftOrder;
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j]!, next[i]!];
    setOrder(next);
  };

  return (
    <div className="ruleset-editor">
      <div className="row">
        <label className="field">
          <span>Ruleset name</span>
          <input value={ruleset.name} onChange={(e) => onChange({ ...ruleset, name: e.target.value })} />
        </label>
        <label className="field points">
          <span>Players per team</span>
          <input
            type="number"
            min={1}
            value={ruleset.playersPerTeam}
            onChange={(e) => onChange({ ...ruleset, playersPerTeam: Math.max(1, Number(e.target.value) || 1) })}
          />
        </label>
        <button onClick={() => onChange(structuredClone(defaultRuleset))}>Reset to {defaultRuleset.id} defaults</button>
      </div>

      <div className="editor-cols">
        <div>
          <h3>Draft order ({order.length} steps)</h3>
          <ol className="order-list">
            {order.map((s, i) => (
              <li key={i}>
                <select
                  value={s.team}
                  onChange={(e) => setOrder(order.map((x, j) => (j === i ? { ...x, team: e.target.value as DraftStepDef['team'] } : x)))}
                >
                  <option value="T1">Team 1</option>
                  <option value="T2">Team 2</option>
                </select>
                <select
                  value={s.kind}
                  onChange={(e) => setOrder(order.map((x, j) => (j === i ? { ...x, kind: e.target.value as DraftStepDef['kind'] } : x)))}
                >
                  <option value="ban">Ban</option>
                  <option value="pick">Pick</option>
                </select>
                <button className="icon" title="Move up" onClick={() => move(i, -1)}>↑</button>
                <button className="icon" title="Move down" onClick={() => move(i, 1)}>↓</button>
                <button className="icon" title="Remove" onClick={() => setOrder(order.filter((_, j) => j !== i))}>✕</button>
              </li>
            ))}
          </ol>
          <button onClick={() => setOrder([...order, { team: 'T1', kind: 'pick' }])}>+ Add step</button>
        </div>

        <div>
          <h3>Bonus ban table</h3>
          <table className="tier-table">
            <thead>
              <tr>
                <th>Min diff</th>
                <th>Joker</th>
                <th>Extra</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {ruleset.bonusBanTable.map((t, i) => (
                <tr key={i}>
                  {(['minDiff', 'joker', 'extra'] as const).map((f) => (
                    <td key={f}>
                      <input
                        type="number"
                        min={0}
                        value={t[f]}
                        onChange={(e) =>
                          setTable(ruleset.bonusBanTable.map((x, j) => (j === i ? { ...x, [f]: Math.max(0, Number(e.target.value) || 0) } : x)))
                        }
                      />
                    </td>
                  ))}
                  <td>
                    <button className="icon" onClick={() => setTable(ruleset.bonusBanTable.filter((_, j) => j !== i))}>✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button onClick={() => setTable([...ruleset.bonusBanTable, { minDiff: 0, joker: 0, extra: 0 }])}>+ Add tier</button>
          <p className="muted small">A tier applies when the point difference is at least its min diff.</p>

          <h3>Bonus ban order</h3>
          <select
            value={ruleset.bonusBanOrder.join(',')}
            onChange={(e) => onChange({ ...ruleset, bonusBanOrder: e.target.value.split(',') as BonusKind[] })}
          >
            <option value="joker,extra">Joker bans first, then extra</option>
            <option value="extra,joker">Extra bans first, then joker</option>
          </select>
          <label className="radio">
            <input
              type="checkbox"
              checked={ruleset.timers.runDuringBonusBans}
              onChange={(e) => onChange({ ...ruleset, timers: { ...ruleset.timers, runDuringBonusBans: e.target.checked } })}
            />
            Clock runs during bonus bans
          </label>
        </div>
      </div>

      <VerificationEditor rules={ruleset.verification} onChange={(verification) => onChange({ ...ruleset, verification })} />
      <ClearTimesEditor rules={ruleset.clearTimes} onChange={(clearTimes) => onChange({ ...ruleset, clearTimes })} />

      <div className="json-io">
        <button onClick={() => { setJson(JSON.stringify(ruleset, null, 2)); setJsonError(null); }}>Export / import JSON</button>
        {json !== null && (
          <>
            <textarea value={json} onChange={(e) => setJson(e.target.value)} rows={10} spellCheck={false} />
            <div className="row">
              <button
                onClick={() => {
                  try {
                    const parsed = JSON.parse(json) as Ruleset;
                    if (!Array.isArray(parsed.draftOrder) || !Array.isArray(parsed.bonusBanTable) || !parsed.timers) {
                      throw new Error('Missing draftOrder, bonusBanTable or timers');
                    }
                    onChange(parsed);
                    setJson(null);
                  } catch (err) {
                    setJsonError(String(err));
                  }
                }}
              >
                Apply JSON
              </button>
              <button onClick={() => setJson(null)}>Close</button>
              {jsonError && <span className="problem">{jsonError}</span>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const FIVE_STARS = WEAPONS.filter((w) => w.rarity === 5).sort((a, b) => a.name.localeCompare(b.name));
const BY_NAME = [...CHARACTERS].sort((a, b) => a.name.localeCompare(b.name));

function NumberField(props: { label: string; value: number; min?: number; onChange: (n: number) => void }) {
  const min = props.min ?? 0;
  return (
    <label className="field points">
      <span>{props.label}</span>
      <input type="number" min={min} value={props.value} onChange={(e) => props.onChange(Math.max(min, Number(e.target.value) || 0))} />
    </label>
  );
}

/** Verification rules: lineup shape, caps and weapon costs (docs/VERIFICATION_PHASE.md §4). */
function VerificationEditor({ rules, onChange }: { rules: VerificationRules; onChange: (r: VerificationRules) => void }) {
  const set = (patch: Partial<VerificationRules>) => onChange({ ...rules, ...patch });
  const setCost = (patch: Partial<VerificationRules['weaponCost']>) => set({ weaponCost: { ...rules.weaponCost, ...patch } });
  const overrides = rules.weaponCostOverrides;
  const setOverride = (i: number, patch: Partial<VerificationRules['weaponCostOverrides'][number]>) =>
    set({ weaponCostOverrides: overrides.map((o, j) => (j === i ? { ...o, ...patch } : o)) });
  const [levels, setLevels] = useState(rules.levels.join(', '));

  return (
    <div>
      <h3>Team Verification</h3>
      <div className="row">
        <NumberField label="Chambers" min={1} value={rules.chambers} onChange={(chambers) => set({ chambers })} />
        <NumberField label="Characters per chamber" min={1} value={rules.charactersPerChamber} onChange={(charactersPerChamber) => set({ charactersPerChamber })} />
        <NumberField label="Cost cap per chamber" value={rules.costCapPerChamber} onChange={(costCapPerChamber) => set({ costCapPerChamber })} />
        <NumberField label="Cost cap per team" value={rules.costCapPerTeam} onChange={(costCapPerTeam) => set({ costCapPerTeam })} />
      </div>
      <div className="row">
        <NumberField label="Exclusive 5★ weapon" value={rules.weaponCost.exclusive5} onChange={(exclusive5) => setCost({ exclusive5 })} />
        <NumberField label="Standard 5★ weapon" value={rules.weaponCost.standard5} onChange={(standard5) => setCost({ standard5 })} />
        <NumberField label="4★ and below" value={rules.weaponCost.lowerRarity} onChange={(lowerRarity) => setCost({ lowerRarity })} />
        <label className="field">
          <span>Level breakpoints (1–100, display only)</span>
          <input
            value={levels}
            onChange={(e) => {
              setLevels(e.target.value);
              const list = e.target.value.split(/[,\s]+/).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 100);
              if (list.length) set({ levels: list, defaultLevel: list.includes(rules.defaultLevel) ? rules.defaultLevel : list[0]! });
            }}
          />
        </label>
        <label className="field">
          <span>Default level</span>
          <select value={rules.defaultLevel} onChange={(e) => set({ defaultLevel: Number(e.target.value) })}>
            {rules.levels.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <h3>Weapon cost exceptions</h3>
      <table className="tier-table">
        <thead>
          <tr>
            <th>Weapon</th>
            <th>For</th>
            <th>Cost</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {overrides.map((o, i) => (
            <tr key={i}>
              <td>
                <select value={o.weaponId} onChange={(e) => setOverride(i, { weaponId: e.target.value })}>
                  {FIVE_STARS.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </td>
              <td>
                <select value={o.characterId ?? ''} onChange={(e) => setOverride(i, { characterId: e.target.value || undefined })}>
                  <option value="">Everyone</option>
                  {BY_NAME.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </td>
              <td>
                <input type="number" min={0} value={o.cost} onChange={(e) => setOverride(i, { cost: Math.max(0, Number(e.target.value) || 0) })} />
              </td>
              <td>
                <button className="icon" onClick={() => set({ weaponCostOverrides: overrides.filter((_, j) => j !== i) })}>✕</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button onClick={() => set({ weaponCostOverrides: [...overrides, { weaponId: FIVE_STARS[0]!.id, cost: 0 }] })}>+ Add exception</button>
      <p className="muted small">A character-specific exception beats an “Everyone” one. Refinement never changes cost.</p>
    </div>
  );
}

/** Clear Times rules: runs, resets and the abyss shown (docs/CLEAR_TIMES_PHASE.md §3). */
function ClearTimesEditor({ rules, onChange }: { rules: ClearTimesRules; onChange: (r: ClearTimesRules) => void }) {
  const set = (patch: Partial<ClearTimesRules>) => onChange({ ...rules, ...patch });
  // alioth.wiki's rotation list, fetched the first time the field is used.
  const [phases, setPhases] = useState<AliothPhase[] | null>(null);
  const loadPhases = () => {
    if (phases === null) void loadAbyssIndex().then((i) => setPhases(i.Phases), () => setPhases([]));
  };
  const known = phases?.find((p) => p.Ver === rules.abyssPhase);

  return (
    <div>
      <h3>Clear Times</h3>
      <div className="row">
        <NumberField label="Floor" min={1} value={rules.floor} onChange={(floor) => set({ floor })} />
        <NumberField label="Runs per chamber" min={1} value={rules.roomsPerChamber} onChange={(roomsPerChamber) => set({ roomsPerChamber })} />
        <NumberField label="Free resets per player" value={rules.freeResetsPerPlayer} onChange={(freeResetsPerPlayer) => set({ freeResetsPerPlayer })} />
        <NumberField label="Seconds per extra reset" value={rules.resetPenaltySeconds} onChange={(resetPenaltySeconds) => set({ resetPenaltySeconds })} />
        <label className="field">
          <span>Abyss rotation (alioth.wiki)</span>
          <input list="abyss-phases" value={rules.abyssPhase} onFocus={loadPhases} onChange={(e) => set({ abyssPhase: e.target.value })} />
          <datalist id="abyss-phases">
            <option value="latest">Whatever is live on match day</option>
            {phases?.map((p) => (
              <option key={p._id} value={p.Ver}>{p.Time}</option>
            ))}
          </datalist>
        </label>
      </div>
      <p className="muted small">
        Runs are numbered {rules.floor}-1-1 … {rules.floor}-2-{rules.roomsPerChamber}. The rotation only changes the enemies shown, never the scoring.
        {known && ` ${known.Ver} ran ${known.Time}.`}
        {phases && rules.abyssPhase !== 'latest' && !known && ' alioth.wiki has no rotation with that name.'}
      </p>
    </div>
  );
}
