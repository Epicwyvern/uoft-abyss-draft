import { useState } from 'react';
import { defaultRuleset, type BonusKind, type BonusTier, type DraftStepDef, type Ruleset } from '../config/ruleset';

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
