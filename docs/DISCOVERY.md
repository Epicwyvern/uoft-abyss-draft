# Spiral Abyss Draft Tool: Discovery

> **Update 2026-11-29:** The draft phase now has its own spec in [DRAFT_PHASE.md](DRAFT_PHASE.md); it supersedes §0–1 below. That includes a new **Phase 0, Draft creation** (settings + coin flip) and the rule that **all rules are configurable data**. Asset/API research is in [ASSET_SOURCES.md](ASSET_SOURCES.md). The bracket is out of scope.

This is a browser app the host runs alone, with no networking. The host drives it while everyone talks on Discord. It replaces `Documentation/Draft Sheet.xlsx`.

Sources: `Documentation/7.2a Abyss Tourney Rules.docx`, `Draft Sheet.xlsx` (tabs: Draft, Character, Draft History, Brackets, Players and points), `Cost and Point sheet.xlsx`, `Design Reference/Draft and clear times.PNG`.

---

## 0. The flow

| # | Phase | Replaces in Excel | Output |
|---|---|---|---|
| 0 | **Match setup** (pre-draft) | Team names in A4/C4, "Players and points" tab, extra ban row 1 | Two teams, point totals, extra/joker ban allowance |
| 1 | **Draft** | Draft tab A5:C21 + pick/ban dropdowns + "Confirmed!" indicators | 4 bans + 16 picks (8 per team), plus the extra bans |
| 2 | **Verification** | The notes at the bottom (rows 23–31: "c2 mitya widsith 4") | Each team split into two halves of 4, each with constellations and weapons, inside the cost cap |
| 3 | **Clear times** | D4:F13 | Six chamber times and resets per team, totals with penalties |
| 4 | **Winner** | (nothing; announced by voice) | Winner screen, and the match saved to history |

Phase 0 isn't one of your four, but the draft needs its output (extra bans and team names), so it gets a small screen of its own.

---

## 1. Draft phase (priority)

### 1.1 Rules the app must encode

**The snake order (20 steps, fixed):**

| Step | Team | Action | | Step | Team | Action |
|---|---|---|---|---|---|---|
| 1 | T1 | Ban | | 11 | T2 | Ban |
| 2 | T2 | Ban | | 12 | T1 | Ban |
| 3 | T1 | Pick | | 13 | T2 | Pick |
| 4 | T2 | Pick | | 14 | T1 | Pick |
| 5 | T2 | Pick | | 15 | T1 | Pick |
| 6 | T1 | Pick | | 16 | T2 | Pick |
| 7 | T1 | Pick | | 17 | T2 | Pick |
| 8 | T2 | Pick | | 18 | T1 | Pick |
| 9 | T2 | Pick | | 19 | T1 | Pick |
| 10 | T1 | Pick | | 20 | T2 | Pick |

Each team makes 2 bans and 8 picks. Steps that come in pairs (like 4 and 5) are one team's turn with two picks; the sheet shows them as stacked cells under a single "Pick" label.

**Validation rules:**
- A character can't be picked or banned once anyone has picked or banned them, and that includes extra bans. **Exception:** Traveler can be picked by both teams and appear twice on one team, since the roster has `Traveler 1` and `Traveler 2`.
- Traveler can't be banned.
- No duplicates within a team (this follows from the first rule).
- The draft does **not** check cost or halves. Picks only get assigned to halves later, in Phase 2.
- Extra bans happen before step 1 and count as unavailable to both teams.

**Timers (rules doc):** 5 minutes of prep before the draft, then 10 minutes for the whole draft. The sheet doesn't track either, so the app adds both.

### 1.2 Data the draft needs

| Data | Status | Notes |
|---|---|---|
| Character roster: name, element | ✅ Extracted to `data/characters.json` (125 entries) | From the Character tab. Element sets the tile color, as in the sheet. |
| Rarity / cost / points per constellation | ✅ Same file | `costByCons[0..6]`, `pointsByCons[0..6]`; `null` = greyed-out (banned) constellation. The cost and point sheets agree on which ones are banned. |
| Traveler flags | ✅ Same file | `bannable: false`, `duplicatable: true` |
| **Character portraits** | ❌ Missing | Without them the UI looks like a fancier spreadsheet. See Q8. |
| Team names and players | Entered per match | Phase 0 form |
| Extra/joker ban count | Calculated in Phase 0 | See 1.5 |

Data cleanup already done: trailing space removed from `Escoffier `. Characters that aren't in the cost sheet (all the 4★s, plus Aloy and the Travelers) are 0 cost and 0 points.

### 1.3 Draft state model

Store the draft as an **ordered list of actions** rather than as cell values. Undo, replay, history and "whose turn is it" then all come from that one list.

```ts
type TeamId = 'T1' | 'T2';
type Step = { index: number; team: TeamId; kind: 'ban' | 'pick' };   // the 20-step table above, as a constant

type DraftAction =
  | { type: 'extraBan'; team: TeamId; characterId: string; joker?: boolean }
  | { type: 'select';   step: number; characterId: string }          // tentative ("In progress...")
  | { type: 'confirm';  step: number }                               // locks it ("Confirmed!")
  | { type: 'undo' };

// Derived on every render, never stored:
//   currentStep, activeTeam, available characters, each team's bans/picks, isComplete
```

The two dropdowns in B6/B9 ("In progress... / Confirmed!") become a **select → confirm** flow. The host hovers or clicks a character when the player names it, and locks it once the player says "confirm". The app then moves to the next step on its own.

### 1.4 Draft screen UI pieces

1. **Team panels (left = T1, right = T2):** team name, player names, 2 ban slots and 8 pick slots in snake order. The active slot pulses; filled slots show the portrait or element-colored tile.
2. **Turn banner:** "Team 1 — PICK (step 6/20)" in the team's color, plus a "2 picks this turn" hint on double turns.
3. **Character grid (center):** every character, filterable by element (7 tabs, as in the Character sheet) and searchable by text. Taken or banned characters are greyed out and can't be clicked. Traveler stays available.
4. **Extra bans strip** at the top, matching row 1 of the sheet, with joker bans labeled separately.
5. **Controls:** Confirm (Enter), Undo (Ctrl+Z), Reset draft (asks first), Next phase.
6. **Timer:** a 10:00 countdown the host can start, pause and reset, plus a 5:00 prep timer before it.
7. **Step tracker:** a row of 20 dots or cards showing progress through the snake order.

Shown on stream or screen-share, this is the screen that has to look good. Most of the "visually stimulating" budget goes here: lock-in animation, ban strike-through, team colors.

### 1.5 Extra bans (Phase 0, feeds the draft)

```
team points = sum of both players' points
player points = Σ pointsByCons[con] over their box + 5 per lvl95 char + 10 per lvl100 char
diff = |T1 points − T2 points|  → the weaker team gets:
```

| Diff | Joker | Extra |
|---|---|---|
| 0–49 | 0 | 0 |
| 50–99 | 0 | 1 |
| 100–179 | 0 | 2 |
| 180–279 | 1 | 1 |
| 280–359 | 1 | 2 |
| 360–439 | 1 | 3 |
| 440–519 | 2 | 3 |
| 520–619 | 3 | 3 |
| 620–719 | 3 | 4 |
| 720–819 | 3 | 5 |
| 820+ | 4 | 6 |

Example from the sheet: Team 1's players (175 + 120) = 295, and Team 2's players (290 + 170) = 460. The diff is 165, so Team 1 gets 2 extra bans (Vesna and Flins), which matches row 1. ✅

**Recommendation for v1:** the host types in each player's point total, as the "Players and points" tab does today. Working out box points inside the app would mean entering every player's whole box, which is a separate project.

---

## 2. Verification phase (summary; detailed later)

- Assign each team's 8 picks to **First half (4)** and **Second half (4)**. Each half is one player.
- For each character, enter **constellation** (only the allowed ones are offered, so greyed-out constellations can't be chosen) and **weapon**.
- Cost = `costByCons[con]` + weapon cost. A limited 5★ weapon costs 1; a standard 5★ or any 4★ costs 0; Traveler and their signature cost 0.
  - The sheet confirms this: "c0 skirk r1 = 2" (1 + 1), "c0 cyno pjws = 1" (1 + 0), "linnea skyward = 2" (2 + 0).
- Live checks: **≤ 6 per half**, **≤ 8 per team**, shown in red or green.
- **Needed: a weapon list** (all 5★ weapons, each tagged limited or standard). This isn't in the workspace yet.

## 3. Clear times (summary)

- Six times per team (12-1-1 … 12-3-2) in seconds, and a reset count per half/player.
- `total = Σ times + 10 × max(resets_first − 3, 0) + 10 × max(resets_second − 3, 0)`
- The sheet's Team 2 total (F13) has an empty formula, a live bug the app removes.
- Accept `mm:ss` or seconds, and allow a note or flag per time (the sheet has `73*`).

## 4. Winner (summary)

- Lower total wins. Show a breakdown of each chamber side by side, plus penalties.
- Save the full match to **history** (replaces the "Draft History" tab) and offer JSON export.

---

## 5. Cross-cutting needs

| Need | Why | Approach |
|---|---|---|
| **Autosave** | A browser refresh mid-draft can't wipe the match | Write state to `localStorage` on every action |
| **Undo** | The host will misclick | The action log (1.3) makes it trivial |
| **Edit after the fact** | Corrections during verification | Let the host change a past pick when the draft isn't live |
| **Export/import** | Records and backup | JSON download of the match |
| **Presenter-friendly layout** | Screen-shared over Discord | Large text, 16:9, high contrast |
| **Keyboard shortcuts** | Speed | Type to search, Enter to confirm, Ctrl+Z to undo |

## 6. Recommended stack

- **Vite + React + TypeScript**, a static site with no backend. Node 20 is already installed.
- Runs with `npm run dev`, or builds to static files to host free (GitHub Pages) or open locally.
- State: one `useReducer` over the action log, persisted to `localStorage`.
- Styling: plain CSS or Tailwind, with element colors as CSS variables.
- Data: `data/characters.json` (done), `data/weapons.json` (to build), `src/rules.ts` (snake order, ban table, cost caps, reset penalty).

```
src/
  rules.ts            // DRAFT_ORDER, BAN_TABLE, COST_CAP_TEAM=8, COST_CAP_HALF=6, RESET_FREE=3, RESET_PENALTY=10
  state/match.ts      // reducer + derived selectors
  phases/Setup.tsx  Draft.tsx  Verify.tsx  Times.tsx  Winner.tsx
  components/CharacterGrid.tsx  TeamPanel.tsx  Timer.tsx  ...
data/characters.json  weapons.json
public/portraits/<id>.png   // optional
```

## 7. Open questions

1. **Joker bans:** "Joker bans only apply to your opponent." Does a joker ban stop only the opponent from using the character, while the weaker team can still pick them? (I'm assuming yes.)
2. **Who picks extra bans:** the weaker team only, all before step 1?
3. **Timer:** is the 10-minute draft limit only shown, or should something happen at 0:00 (e.g. auto-skip)?
4. **Pick distribution:** confirm that picks are split freely into halves after the draft. The sheet's notes suggest yes: Team 1's halves mixed top-draft and bottom-draft picks.
5. ~~**Weapons:** does refinement ever change cost? Which 5★ weapons are standard?~~ **Answered:** refinement doesn't matter. The 10 standard 5★ weapons cost 0, all other 5★ weapons (exclusive) cost 1, and 4★ weapons cost 0. See `data/weapons.json`.
6. **"Your opponent will pick your abyss card":** should Phase 3 record that card?
7. **Bracket:** the rules say single elimination, but the Brackets tab is double elimination (winner and loser brackets). Is the bracket in scope for this app, or does it stay in Sheets?
8. **Portraits:** where do the character images come from? Options: (a) element-colored name tiles only, (b) the host drops images into `public/portraits/`, named by character id, and the app uses them when present. **Recommended: (b), with (a) as the fallback.**
9. **`73*` in Team 2's times:** what does the asterisk mean (technical error, recording, disputed)?
10. **Player points:** keep typing them in by hand (recommended for v1)?
