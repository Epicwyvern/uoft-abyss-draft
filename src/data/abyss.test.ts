import { describe, expect, it } from 'vitest';
import { pickPhase, splitDisorder, stripMarkup, toSnapshot, type AliothDetail, type AliothIndex } from './abyss';

// Trimmed from json.alioth.wiki/data/gi/en/abyss.json and abyss/59.json (fetched 2026-12-02).
const index: AliothIndex = {
  Phases: [
    { _id: 60, Ver: '7.3', Time: '2026/12/16 - 2027/01/16' },
    { _id: 59, Ver: '7.2', Time: '2026/11/16 - 2026/12/16' },
    { _id: 58, Ver: '7.1-7.2', Time: '2026/10/16 - 2026/11/16' },
  ],
};

const chamber = (Index: number, Half: number, Level: number, ID: number, HP: number) => ({
  Index,
  Half,
  Level,
  Waves: [{ Monsters: [{ ID, HP, Num: 1 }] }],
});

const detail72: AliothDetail = {
  Blessings: [
    {
      Name: 'Resounding Moon',
      Desc: "When a character triggers Superconduct or Stellar-Conduct reaction on an opponent, they gain 1 stack count, and when the stack count reaches 3, <color style='color:var(--alioth-highlight-color)'>a shockwave is unleashed</color> at the opponent's position.",
    },
  ],
  Floors: [
    { Index: 11, Disorder: 'All party members gain a 60% Electro DMG Bonus.', Chambers: [] },
    {
      Index: 12,
      Disorder:
        "<b class='text-(--alioth-highlight-color)'>P1</b> Lunar-Crystallize DMG is increased by 75%.<br><b class='text-(--alioth-highlight-color)'>P2</b> All party members have their Elemental Mastery increased by 200.",
      Chambers: [
        chamber(1, 1, 95, 123, 6646213),
        chamber(1, 2, 95, 51346, 6257798),
        chamber(2, 1, 98, 810, 5381812),
        chamber(2, 2, 98, 51352, 6604951),
        chamber(3, 1, 100, 63021, 5532137),
        chamber(3, 2, 100, 40211, 4214961),
      ],
    },
  ],
  Monsters: {
    '123': { Name: 'Battle-Hardened Prism Slime', Icon: 'UI_MonsterIcon_Slime_Moon_01' },
    '51346': { Name: 'Wavebinder', Icon: 'UI_MonsterIcon_Volkodlak_Whale' },
    '810': { Name: 'Frostnight Herra', Icon: 'UI_MonsterIcon_HerraFrost' },
    '51352': { Name: 'Guardian Blade of Drifting Snow', Icon: 'UI_MonsterIcon_Snegurochka_Contessa_02' },
    '63021': { Name: 'Radiant Moongecko', Icon: 'UI_MonsterIcon_Magbeast_Gecko' },
    '40211': { Name: 'Perpetual Mechanical Array', Icon: 'UI_MonsterIcon_Apparatus_Perpetual' },
  },
};

describe('alioth.wiki abyss data', () => {
  it('maps 7.2 Floor 12 onto chambers: Chamber 1 = first halves, room r = alioth chamber r', () => {
    const snap = toSnapshot(index.Phases[1]!, detail72, 12, 2, 3)!;
    expect(snap).toMatchObject({ source: 'alioth.wiki', phaseId: 59, version: '7.2', floor: 12 });
    const names = snap.rooms.map((rooms) => rooms.map((r) => r.enemies.map((e) => e.name).join()));
    expect(names).toEqual([
      ['Battle-Hardened Prism Slime', 'Frostnight Herra', 'Radiant Moongecko'], // 12-1-1 … 12-1-3
      ['Wavebinder', 'Guardian Blade of Drifting Snow', 'Perpetual Mechanical Array'], // 12-2-1 … 12-2-3
    ]);
    expect(snap.rooms[0]!.map((r) => r.level)).toEqual([95, 98, 100]);
    expect(snap.rooms[1]![1]!.enemies[0]).toEqual({ name: 'Guardian Blade of Drifting Snow', icon: 'UI_MonsterIcon_Snegurochka_Contessa_02', count: 1, hp: 6604951 });
  });

  it('splits the disorder into P1 / P2 and strips markup', () => {
    const snap = toSnapshot(index.Phases[1]!, detail72, 12, 2, 3)!;
    expect(snap.disorder).toEqual(['Lunar-Crystallize DMG is increased by 75%.', 'All party members have their Elemental Mastery increased by 200.']);
    expect(snap.blessing!.name).toBe('Resounding Moon');
    expect(snap.blessing!.description).toContain('a shockwave is unleashed at the opponent\'s position');
    expect(snap.blessing!.description).not.toContain('<');
  });

  it('applies unmarked disorder lines to every chamber', () => {
    expect(splitDisorder('Pyro DMG +50%.<br>P2 Anemo DMG +75%.', 2)).toEqual(['Pyro DMG +50%.', 'Pyro DMG +50%. Anemo DMG +75%.']);
    expect(splitDisorder(undefined, 2)).toEqual(['', '']);
  });

  it('strips colour tags out of enemy names', () => {
    expect(stripMarkup("<color style='color:var(--a);'>Cryo</color> <color style='color:var(--b);'>Primo Geovishap</color>")).toBe('Cryo Primo Geovishap');
  });

  it('counts an enemy that appears in several waves once, with the total number', () => {
    const d: AliothDetail = {
      Floors: [{ Index: 12, Chambers: [{ Index: 1, Half: 1, Level: 95, Waves: [{ Monsters: [{ ID: 1, HP: 10, Num: 2 }] }, { Monsters: [{ ID: 1, HP: 10, Num: 3 }] }] }] }],
      Monsters: { '1': { Name: 'Slime', Icon: 'X' } },
    };
    expect(toSnapshot(index.Phases[1]!, d, 12, 2, 3)!.rooms[0]![0]!.enemies).toEqual([{ name: 'Slime', icon: 'X', count: 5, hp: 10 }]);
  });

  it('picks a phase by exact version, or the newest one already open', () => {
    expect(pickPhase(index, '7.2')!._id).toBe(59); // not the "7.1-7.2" rotation
    expect(pickPhase(index, '6.0')).toBeNull();
    expect(pickPhase(index, 'latest', new Date('2026-12-02'))!._id).toBe(59); // 7.3 hasn't opened yet
    expect(pickPhase(index, 'latest', new Date('2026-12-20'))!._id).toBe(60);
  });

  it('has no snapshot for a missing floor', () => {
    expect(toSnapshot(index.Phases[1]!, detail72, 13, 2, 3)).toBeNull();
  });
});
