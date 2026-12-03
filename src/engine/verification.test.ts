import { describe, expect, it } from 'vitest';
import { defaultRuleset, type VerificationRules } from '../config/ruleset';
import { CHARACTER_BY_ID } from '../data/characters';
import { WEAPON_BY_ID, WEAPONS } from '../data/equipment';
import {
  buildVerification,
  consMatters,
  deriveTeam,
  patchLoadout,
  swapChamberPlayers,
  swapPositions,
  weaponCost,
  type Catalog,
  type TeamVerification,
} from './verification';

// The real data, so these tests also check the data files.
const catalog: Catalog = { character: (id) => CHARACTER_BY_ID.get(id), weapon: (id) => WEAPON_BY_ID.get(id) };
const rules = defaultRuleset.verification;

type Row = [id: string, cons: number, weapon: string];

/** A team whose board order is the given rows (Chamber 1 first). */
function team(rows: Row[], r: VerificationRules = rules): TeamVerification {
  const v = buildVerification(r, { T1: rows.map((x) => x[0]), T2: [] }, catalog);
  let t = v.teams.T1;
  rows.forEach(([, cons, weaponId], i) => {
    t = patchLoadout(t, i, { cons, weapon: { weaponId, refinement: 1 } });
  });
  return t;
}

// The sheet's real match (Draft Sheet.xlsx, Draft tab rows 23-31).
const team1: Row[] = [
  ['mitya', 2, 'the-widsith'],
  ['cyno', 0, 'primordial-jade-winged-spear'],
  ['diona', 0, 'sacrificial-bow'],
  ['valeriy', 0, 'favonius-sword'],
  ['navia', 0, 'wolfs-gravestone'],
  ['linnea', 0, 'skyward-harp'],
  ['columbina', 0, 'prototype-amber'],
  ['illuga', 0, 'favonius-lance'],
];
const team2: Row[] = [
  ['skirk', 0, 'azurelight'],
  ['furina', 0, 'favonius-sword'],
  ['escoffier', 0, 'favonius-lance'],
  ['chongyun', 0, 'favonius-greatsword'],
  ['sandrone', 0, 'wolfs-gravestone'],
  ['yae-miko', 1, 'lost-prayer-to-the-sacred-winds'],
  ['alyosha', 6, 'favonius-lance'],
  ['sucrose', 6, 'sacrificial-fragments'],
];

describe('the sheet match', () => {
  it('Team 1: 5 + 3 = 8 / 8, confirmable', () => {
    const v = deriveTeam(rules, team(team1), catalog);
    expect(v.chambers.map((c) => c.cost)).toEqual([5, 3]);
    expect(v.total).toBe(8);
    expect(v.errors).toEqual([]);
    expect(v.canConfirm).toBe(true);
  });

  it('Team 2: 3 + 3 = 6 / 8, with the character / weapon split', () => {
    const v = deriveTeam(rules, team(team2), catalog);
    expect(v.chambers.map((c) => c.cost)).toEqual([3, 3]);
    expect(v.characterCost).toBe(5);
    expect(v.weaponCost).toBe(1); // Azurelight
    expect(v.canConfirm).toBe(true);
  });
});

describe('caps', () => {
  it('a chamber over 6 blocks confirm even when the team is under 8', () => {
    const rows: Row[] = [
      ['mitya', 3, 'the-widsith'], // 5
      ['cyno', 0, 'staff-of-homa'], // 1 + 1
      ['diona', 0, 'sacrificial-bow'],
      ['valeriy', 0, 'favonius-sword'],
      ['navia', 0, 'wolfs-gravestone'],
      ['bennett', 6, 'favonius-sword'],
      ['xingqiu', 6, 'sacrificial-sword'],
      ['sucrose', 6, 'sacrificial-fragments'],
    ];
    const v = deriveTeam(rules, team(rows), catalog);
    expect(v.chambers.map((c) => c.cost)).toEqual([7, 0]);
    expect(v.over).toBe(false);
    expect(v.chambers[0]!.over).toBe(true);
    expect(v.errors).toEqual(['Chamber 1 over cap: 7 / 6']);
    expect(v.canConfirm).toBe(false);
  });

  it('a team over 8 blocks confirm even when each chamber is under 6', () => {
    const rows = [...team1];
    rows[6] = ['columbina', 1, 'prototype-amber']; // 2 instead of 1
    const v = deriveTeam(rules, team(rows), catalog);
    expect(v.chambers.map((c) => c.cost)).toEqual([5, 4]);
    expect(v.total).toBe(9);
    expect(v.over).toBe(true);
    expect(v.errors[0]).toBe('Team over cap: 9 / 8');
  });

  it('caps are ruleset data', () => {
    const loose = { ...rules, costCapPerTeam: 10 };
    const rows = [...team1];
    rows[6] = ['columbina', 1, 'prototype-amber'];
    expect(deriveTeam(loose, team(rows, loose), catalog).canConfirm).toBe(true);
  });
});

describe('weapon cost', () => {
  const w = (id: string) => WEAPON_BY_ID.get(id);
  it('exclusive 5-star 1, standard 5-star 0, 4-star 0', () => {
    expect(weaponCost(rules, 'skirk', w('azurelight'))).toBe(1);
    expect(weaponCost(rules, 'navia', w('wolfs-gravestone'))).toBe(0);
    expect(weaponCost(rules, 'valeriy', w('favonius-sword'))).toBe(0);
    expect(weaponCost(rules, 'valeriy', undefined)).toBe(0);
  });

  it('Exaiphanes Blade is free for everyone', () => {
    expect(weaponCost(rules, 'traveler', w('exaiphanes-blade'))).toBe(0);
    expect(weaponCost(rules, 'skirk', w('exaiphanes-blade'))).toBe(0);
  });

  it('a character-specific override beats the general one', () => {
    const r = { ...rules, weaponCostOverrides: [...rules.weaponCostOverrides, { weaponId: 'exaiphanes-blade', characterId: 'skirk', cost: 2 }] };
    expect(weaponCost(r, 'skirk', w('exaiphanes-blade'))).toBe(2);
    expect(weaponCost(r, 'furina', w('exaiphanes-blade'))).toBe(0);
  });
});

describe('validation', () => {
  it('two Travelers must be in different chambers', () => {
    const rows: Row[] = [...team1];
    rows[0] = ['traveler', 0, 'exaiphanes-blade'];
    rows[1] = ['traveler', 0, 'favonius-sword'];
    let t = team(rows);
    expect(deriveTeam(rules, t, catalog).errors).toContain('Chamber 1 has Traveler twice');
    t = swapPositions(t, 1, 4);
    expect(deriveTeam(rules, t, catalog).errors.some((e) => e.includes('twice'))).toBe(false);
  });

  it('missing constellation, weapon, and a forbidden constellation', () => {
    let t = team(team1);
    t = patchLoadout(t, 0, { cons: null });
    t = patchLoadout(t, 1, { weapon: null });
    t = patchLoadout(t, 5, { cons: 6 }); // Linnea C6 is greyed out
    const errors = deriveTeam(rules, t, catalog).errors;
    expect(errors).toContain('Mitya: constellation not set');
    expect(errors).toContain('Cyno: no weapon');
    expect(errors).toContain('Linnea: C6 not permitted');
  });

  it('wrong weapon type', () => {
    const t = patchLoadout(team(team1), 0, { weapon: { weaponId: 'favonius-sword', refinement: 1 } });
    expect(deriveTeam(rules, t, catalog).errors).toContain("Mitya can't use a sword");
  });
});

describe('Traveler element', () => {
  it('must be chosen before the lineup can be confirmed', () => {
    const rows: Row[] = [...team1.slice(0, 7), ['traveler', 0, 'favonius-sword']];
    let t = team(rows);
    let v = deriveTeam(rules, t, catalog);
    expect(v.errors).toContain('Traveler: element not set');
    expect(v.canConfirm).toBe(false);
    t = patchLoadout(t, 7, { element: 'Anemo' });
    v = deriveTeam(rules, t, catalog);
    expect(v.errors).not.toContain('Traveler: element not set');
  });
});

describe('building and editing', () => {
  it('starts filled in pick order, cons unset only where it changes the cost', () => {
    const v = buildVerification(rules, { T1: ['mitya', 'diona', 'traveler'], T2: [] }, catalog);
    const t = v.teams.T1;
    expect(t.order).toEqual([0, 1, 2]);
    expect(t.loadouts.map((l) => l.cons)).toEqual([null, 0, 0]);
    expect(t.loadouts[2]!.element).toBeNull(); // Traveler: the team picks the element
    expect(t.loadouts[0]!.level).toBe(90);
    expect(consMatters(CHARACTER_BY_ID.get('aloy')!)).toBe(false);
  });

  it('swaps keep loadouts with their character and unconfirm', () => {
    let t = { ...team(team1), confirmed: true };
    t = swapPositions(t, 0, 7);
    expect(t.order[0]).toBe(7);
    expect(t.order[7]).toBe(0);
    expect(t.confirmed).toBe(false);
    expect(deriveTeam(rules, t, catalog).chambers.map((c) => c.cost)).toEqual([0 + 1 + 0 + 0, 0 + 2 + 1 + 4]);
    expect(swapChamberPlayers(t).chamberPlayers).toEqual([1, 0]);
  });

  it('returning from the draft keeps unchanged picks and resets changed ones', () => {
    const picks = { T1: team1.map((r) => r[0]), T2: team2.map((r) => r[0]) };
    const v1 = buildVerification(rules, picks, catalog);
    v1.teams.T1 = { ...team(team1), confirmed: true };
    v1.teams.T2 = { ...v1.teams.T2, confirmed: true };
    const changed = { ...picks, T1: [...picks.T1.slice(0, 7), 'bennett'] };
    const v2 = buildVerification(rules, changed, catalog, v1);
    expect(v2.teams.T1.loadouts[0]).toBe(v1.teams.T1.loadouts[0]);
    expect(v2.teams.T1.loadouts[7]).toMatchObject({ characterId: 'bennett', weapon: null });
    expect(v2.teams.T1.confirmed).toBe(false);
    expect(v2.teams.T2.confirmed).toBe(true);
  });
});

describe('data', () => {
  it('has every real weapon and no skins', () => {
    expect(WEAPONS.length).toBe(243);
    expect(WEAPONS.filter((w) => w.name === 'Exaiphanes Blade')).toHaveLength(1);
    expect(WEAPONS.some((w) => /Sublimation|Phantasmal Gift|Unbreakable/.test(w.name))).toBe(false);
  });

  it('every character has at least one weapon of its type', () => {
    for (const c of CHARACTER_BY_ID.values()) {
      expect(WEAPONS.some((w) => w.type === c.weaponType), c.id).toBe(true);
    }
  });
});
