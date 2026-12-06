# Draft Phase: Spec & Notes

This document defines and guides the implementation of **draft creation** (settings and coin flip) and the **draft** itself. Verification, clear times, winner and bracket are out of scope.

Sources: `Documentation/7.2a Abyss Tourney Rules.docx`, `Draft Sheet.xlsx`, `Cost and Point sheet.xlsx`, the wireframes and references in `Design Reference/`, and the user's answers on 2026-11-29. Asset research is in [ASSET_SOURCES.md](ASSET_SOURCES.md).

Markers: ✅ confirmed by the rules or the user · 🟡 my default, easy to change · ❓ open (§11)

---

## 1. Where this sits in the overall flow

| # | Phase | Status |
|---|---|---|
| **0** | **Draft creation**: settings, then the coin flip | **This doc** |
| **1** | **Draft**: prep timer, bonus bans, 20-step snake | **This doc** |
| 2 | Verification (constellations, weapons, cost; Traveler element is set here) | Built ([VERIFICATION_PHASE.md](VERIFICATION_PHASE.md)) |
| 3 | Clear times | Built ([CLEAR_TIMES_PHASE.md](CLEAR_TIMES_PHASE.md)) |
| 4 | Winner | Built ([CLEAR_TIMES_PHASE.md](CLEAR_TIMES_PHASE.md)) |

One host runs the app in a browser and screen-shares it over Discord, clicking what the players say. There's no networking. v1 has to **work correctly and be fast to operate**; visual polish comes later.

```
[0a Settings] → Start Draft → [0b Coin flip] → [1a Prep 5:00] → [1b Bonus bans] → [1c Snake, 20 steps] → [1d Complete]
                                                (skippable)       (skipped if none)
```

## 2. Design principle: every rule is data, not code ✅

Rules may change between tournaments, so **every rule parameter lives in one `Ruleset` object**. The draft engine only reads it, and nothing in the components hardcodes a rule. This covers the snake order, ban counts, bonus table, Traveler limit and timer lengths.

- **Default ruleset:** `defaultRuleset` in `src/config/ruleset.ts`, matching the 7.2a rules doc.
- **Set per match:** Match Setup's Rules has the values a host changes per match (draft clock, prep time, Traveler, bonus bans). The rest is the format's data. The in-app rules editor and its JSON import and export were removed in 0.1.6.
- **Recorded:** each match stores a copy of the ruleset it was played with, so history stays accurate when the rules change later.
- **Unit tests** run against the ruleset, so a rule edit that breaks the engine is caught.

```ts
interface Ruleset {
  id: string;                         // e.g. "7.2a"
  draftOrder: DraftStep[];            // the snake (§4.1): change the order or length here
  bonusBanTable: BonusTier[];         // §4.3
  bonusBanOrder: ('joker' | 'extra')[];  // ['joker', 'extra'] = all joker bans first, then extra
  timers: { perTeamSeconds: number; prepSeconds: number | null; overtime: 'freezeRed' };
  // Per-character rules (bannable, maxPerTeam, element choice) live on the character data,
  // so the engine never contains `if (name === 'Traveler')`.
  // Phase 2+ values (cost caps, reset penalty, …) are added to this same object later.
}
type DraftStep  = { team: 'T1' | 'T2'; kind: 'ban' | 'pick' };
type BonusTier  = { minDiff: number; joker: number; extra: number };   // tier applies when diff >= minDiff
```

## 3. Phase 0: Draft creation

### 3.1 Settings screen (0a)

| Field | Notes |
|---|---|
| Match label | Free text for the header ("Winners Bracket Semifinals") |
| **Team A / Team B** | Name + 2 player names each. These are **not yet Team 1/2**; the coin flip decides sides. |
| Points | Per player (summed) or team total. Drives the **suggested** bonus bans. |
| Bonus bans | Which team (A, B or none), joker count, extra count. Pre-filled from points via the ruleset table; the host can override everything. |
| Timers | Per-team clock (default 10:00), prep on/off + length (default 5:00) |
| Traveler display | `both` (default) or `byTeam` (§6) 🟡 |

**Start Draft** checks the settings, then goes to the coin flip.

### 3.2 Coin flip (0b) ✅

1. The app **randomly assigns Heads/Tails** to Team A and Team B and shows it.
2. The host clicks **Flip**. The coin animates and lands on a random result.
3. ✅ **The winner chooses their side.** The host clicks "Team 1" (left side, first ban) or "Team 2" for the winner, and the loser gets the other side.
4. A **Re-flip** button covers a do-over, and a **Set sides manually** button covers a flip done outside the app.
5. **Continue** goes to prep.

The bonus bans stay with the *team* chosen in settings, wherever that team ends up.

## 4. Phase 1: Draft rules

### 4.1 Snake order ✅ (rules doc; matches the Draft sheet) is `ruleset.draftOrder`

| # | Team | Action | Label | | # | Team | Action | Label |
|---|---|---|---|---|---|---|---|---|
| 1 | T1 | Ban | T1 Ban 1 | | 11 | T2 | Ban | T2 Ban 2 |
| 2 | T2 | Ban | T2 Ban 1 | | 12 | T1 | Ban | T1 Ban 2 |
| 3 | T1 | Pick | T1 Pick 1 | | 13 | T2 | Pick | T2 Pick 5 |
| 4 | T2 | Pick | T2 Pick 1 | | 14 | T1 | Pick | T1 Pick 5 |
| 5 | T2 | Pick | T2 Pick 2 | | 15 | T1 | Pick | T1 Pick 6 |
| 6 | T1 | Pick | T1 Pick 2 | | 16 | T2 | Pick | T2 Pick 6 |
| 7 | T1 | Pick | T1 Pick 3 | | 17 | T2 | Pick | T2 Pick 7 |
| 8 | T2 | Pick | T2 Pick 3 | | 18 | T1 | Pick | T1 Pick 7 |
| 9 | T2 | Pick | T2 Pick 4 | | 19 | T1 | Pick | T1 Pick 8 |
| 10 | T1 | Pick | T1 Pick 4 | | 20 | T2 | Pick | T2 Pick 8 |

Labels and per-team slot counts (2 bans, 8 picks) are **derived** from `draftOrder`, not stored separately. Back-to-back picks (e.g. #4–5) are locked one at a time, and the banner shows "Pick 1 of 2".

### 4.2 Availability ✅

| Rule | Source |
|---|---|
| A character can be picked or banned only once per match, counting picks, normal bans and extra bans. | Rules doc |
| A character with `maxPerTeam > 1` (Traveler = 2, one per player) can be picked up to that many times **per team**, by both teams. | User |
| A character with `bannable: false` (Traveler) can't receive any ban. | Rules doc |
| **Extra ban:** chosen by the bonus team; the character is unavailable to **both** teams. | Rules doc + user |
| **Joker ban:** chosen by the bonus team; only the **opponent** can't pick the character. The bonus team still can. | Rules doc + user |
| The opponent **can** spend a normal ban on a character it was joker-banned from, to deny it to the bonus team. | User |

```
canSelect(char, team, kind):              // the core rule, driven entirely by data
  if kind is a ban (normal/joker/extra) and not char.bannable → false
  if char.maxPerTeam > 1 and kind == 'pick'  → (copies of char on `team`) < char.maxPerTeam
  if char is picked by anyone, normally banned, or extra-banned → false
  if kind == 'pick' and char is joker-banned by the other team → false
  → true
```

### 4.3 Bonus bans ✅ uses `ruleset.bonusBanTable`

The team with fewer points gets bonus bans by point difference. Each tier is a **minimum** difference. Points come in multiples of 5, so "50–99, 100–179…" means *diff ≥ 50 → tier 1, diff ≥ 100 → tier 2*, and so on, with no gaps. A difference of exactly 50 gives 1 extra ban; a tie or anything under 50 gives none.

| minDiff | Joker | Extra |
|---|---|---|
| 50 | 0 | 1 |
| 100 | 0 | 2 |
| 180 | 1 | 1 |
| 280 | 1 | 2 |
| 360 | 1 | 3 |
| 440 | 2 | 3 |
| 520 | 3 | 3 |
| 620 | 3 | 4 |
| 720 | 3 | 5 |
| 820 | 4 | 6 |

✅ The numbers in the rules doc are authoritative (confirmed).

**Order** ✅: all bonus bans happen at the very start, before step 1: **all joker bans, then all extra bans** (`ruleset.bonusBanOrder`).

Checked against the sheet: 295 vs 460 → diff 165 → 2 extra bans for that team (Vesna, Flins). ✅

### 4.4 Timers ✅ uses `ruleset.timers`

- **Prep:** 5:00, its own screen; the host can skip it.
- **Draft:** a **chess clock, 5:00 per team**. Only the active team's clock runs, and it switches automatically on lock-in.
- **At 0:00:** the clock **stays at a red 0:00** and the draft continues. The rule for what happens after that is still to be decided, and is kept as a ruleset value (`overtime`).
- 🟡 The clocks don't run during bonus bans.
- The host can pause, resume and adjust time at any point.

## 5. State model

```ts
interface Match {
  ruleset: Ruleset;                       // copy of the rules used
  settings: {
    matchLabel: string;
    teams: Record<'A' | 'B', { name: string; players: [string, string]; points?: number }>;
    bonus: { team: 'A' | 'B' | null; joker: number; extra: number };
    travelerDisplay: 'both' | 'byTeam';
  };
  coinFlip: { calls: Record<'A' | 'B', 'heads' | 'tails'>; result: 'heads' | 'tails' } | null;
  sides: { T1: 'A' | 'B'; T2: 'A' | 'B' } | null;   // set by the coin flip or a swap
  log: DraftAction[];                                // append-only
}

type DraftAction =
  | { type: 'bonusBan'; kind: 'joker' | 'extra'; characterId: string }
  | { type: 'lockIn'; characterId: string }          // fills the next snake step
  | { type: 'undo' };

// Derived (never stored): current phase/step, active team, each team's picks/bans,
// availability, clock owner, isComplete. Hover state is UI-only.
```

- **Undo** removes the last lock-in or bonus ban, in either phase.
- **Autosave** to `localStorage` after every change, with a "Resume match?" prompt on load. Also **Reset** (with confirmation) and **Export JSON**.
- The **Traveler element** isn't stored at draft time. It defaults to the character's `element` (Cryo) and is changed per pick in Phase 2.

## 6. Traveler presentation ✅

| Where | `both` (default) | `byTeam` (option) |
|---|---|---|
| Selection grid tile | **Split tile:** Lumine and Aether halves, divided diagonally | Same split (the grid belongs to neither team) |
| Pane splash on hover | Both splash arts side by side, or the custom tall banner | Same |
| Pick slot (side bust) | Split bust, both twins | Team 1 → Lumine, Team 2 → Aether |
| Tall card / reveal | The custom twin banner (`Design Reference/Traveler Tall Banner.png`, Lumine + Aether) | Same |

- `both` is the default because `byTeam` gets awkward when one team picks Traveler twice (two Lumines), and the split is neutral.
- Data: every character has `assetNames: string[]` (normally 1; Traveler = `['PlayerGirl', 'PlayerBoy']`). The renderer **always** draws every name it's given, so Traveler isn't a special case in the components.
- Enka has **no tall card** for Traveler. The custom banner is used through `assetOverrides.gachaCard`, a local file at `public/assets/traveler/traveler-tall-banner.png`. The file in `Design Reference/` stays as the design reference, and a copy goes into `public/` when the project is set up. This is the **only** local image; everything else loads from Enka.
- Element badge: Cryo by default, for every Traveler tile.

## 7. Screen layout (wireframes; rough, not final)

```
┌───────────────┬──────┬──────────────────────┬──────┬───────────────┐
│ TEAM 1  P1/P2 │ 4:42 │ Winners Bracket SF   │ 5:00 │ P1/P2  TEAM 2 │
│               │      │ Team 1 Pick 1        │      │               │
├───────────────┴──────┴──────────────────────┴──────┴───────────────┤
│ (○) Pick 1  │                                         │  Pick 1 (○) │
│   … ×8      │   CHARACTER SELECTION PANE              │    … ×8     │
│             │   element tabs + search + card grid,    │             │
│             │   hovered character's splash behind     │             │
├─────────────┴─────────────────────────────────────────┴─────────────┤
│ Extra Bans [J][x]   [Ban][Ban]     BANS     [Ban][Ban]   Extra Bans │
└─────────────────────────────────────────────────────────────────────┘
```

| Element | Behaviour |
|---|---|
| Pick slots | One per pick step for that team, in order. The active slot is highlighted. Filled slots show the side bust and name. |
| Ban squares | One per ban step for that team. A filled square shows the portrait, greyed out. |
| Bonus ban box | Shown only under the bonus team. Joker squares are tagged "JOKER". |
| Grid | Card portraits with filters for the 7 elements and search-as-you-type. Unavailable characters are dimmed. Joker-banned characters are dimmed **only when the blocked team is active**. Traveler shows a count like "1/2" for the active team. |
| Hover / select | Shows the splash in the pane and a preview in the active slot. **Lock In** (button or Enter) commits it. |
| Host controls | Lock In, Undo (Ctrl+Z), Pause clock, Reset. Small and out of the way, since the screen is shared. |
| Complete | "Draft complete" banner and a "Continue to Verification" button (see [VERIFICATION_PHASE.md](VERIFICATION_PHASE.md)). |

## 8. Assets

Images load **directly from Enka**. Every character stores `enkaId` + `assetNames`, and one helper, `assetUrl(char, kind)`, builds the URLs (local `assetOverrides` take priority). All 494 URLs were verified. Splash art (2–3 MB) is **preloaded during settings**, and Enka's 180-day cache keeps it fast afterwards. Any image that fails falls back to an element-colored name tile. Details: [ASSET_SOURCES.md](ASSET_SOURCES.md).

## 9. Data status (`data/characters.json`)

| Item | Status |
|---|---|
| 123 characters: element, rarity, cost/points per constellation, allowed constellations | ✅ |
| `bannable`, `maxPerTeam`, `elementSelectable` on every character | ✅ |
| `enkaId` + `assetNames[]` + `assetOverrides{}` on every character (uniform) | ✅ |
| Traveler: one entry, `maxPerTeam 2`, unbannable, default element Cryo, both twins | ✅ |
| `Ninguang` → `Ningguang` | ✅ |
| Full display names (`Kazuha` → `Kaedehara Kazuha`…) with short-name search aliases | Later, cosmetic |
| `scripts/sync-enka.mjs` to fill and re-check Enka fields after each patch | To build |

## 10. Build plan

1. ✅ Set up Vite 6 + React 19 + TypeScript (pinned for Node 20.17). Traveler banner is in `public/assets/traveler/`.
2. ✅ `src/config/ruleset.ts` + the engine (`src/engine/`: draft, match reducer, bonus), with **50 unit tests** covering §4.
3. ✅ Settings screen (0a), including the advanced ruleset editor (draft order, bonus table, ban order, JSON import/export). Replaced by Match Setup in 0.1.6, without the editor.
4. ✅ Coin flip (0b): random calls, flip animation, winner picks a side, re-flip, manual sides.
5. ✅ Prep screen and draft screen: full flow, undo, chess clock (pause, ±10s, freezes red), autosave, reset and new match.
6. ✅ Enka images via `assetUrls()`: background preloading, fallback tile, Traveler split.
7. ⏳ Visual polish (fonts and UI from `Design Reference/`), later.

Verified 2026-11-29 in headless Chrome:
- Settings → coin flip → prep → draft, using the sheet's real match (295 vs 460 → 2 extra bans).
- Traveler ×2 per team.
- An extra-banned pick is rejected.
- All 139 on-screen images load from Enka.
- Undo works, and the match survives a refresh.
- No console errors.

**v1 is done when:** a host can create a match, flip for sides, run the bonus bans (joker then extra) and all 20 steps with correct availability (Traveler ×2, joker bans, deny-bans), undo any step, survive a page refresh, and see each team's clock freeze red at 0:00 while the draft continues. Changing a ruleset value changes the behaviour with no code edits.

## 11. Open questions

**Answered (2026-11-29):**
- Chess clock with 5:00 per team; freeze at red 0:00.
- EMC = Traveler. Traveler defaults to Cryo and is editable in verification. Show both twins.
- The opponent can normal-ban a joker-banned character.
- Bonus bans: joker first, then extra.
- Tiers are lower bounds (exactly 50 → 1 extra), using the rules doc's numbers.
- The coin flip is part of draft creation, and the winner chooses a side.
- Images load directly from Enka.
- Every 5★ weapon not on the standard list is exclusive.
- All rules are configurable.

- Traveler display: split Lumine/Aether (`both`) for now; `byTeam` may become the default later.
- Standard weapons received → `data/weapons.json` (76 5★: 10 standard, 66 exclusive).

**Still open:** nothing blocking the draft build.
