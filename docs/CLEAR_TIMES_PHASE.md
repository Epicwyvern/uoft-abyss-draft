# Clear Times & Winner: Spec & Notes

This document covers **Phase 3, Clear Times** and **Phase 4, Winner**. Both are built together as the last two steps of a match. Bracket and abyss cards are out of scope.

Sources: `Documentation/7.2a Abyss Tourney Rules.docx`, `Documentation/Draft Sheet.xlsx` (the Clear Times block, D4:F13), `Design Reference/Draft and clear times.PNG`, [VERIFICATION_PHASE.md §10](VERIFICATION_PHASE.md), [MULTIPLAYER.md](MULTIPLAYER.md), [alioth.wiki/en/gi/abyss](https://alioth.wiki/en/gi/abyss), and the user's answers on 2026-12-02.

Markers: ✅ decided · 🟡 my default, easy to change · ❓ open (§11)

## 1. Where this sits in the overall flow

| # | Phase | Status |
|---|---|---|
| 0 | Draft creation | Built |
| 1 | Draft | Built |
| 2 | Verification | Built |
| **3** | **Clear Times**: 12 runs, resets, live standings | **This doc** |
| **4** | **Winner**: reveal, breakdown, download | **This doc** |

```
[Verification, lineups locked] → Continue to Clear Times → [3 Clear Times] → Announce winner → [4 Winner]
                                                                  ↑______________ Back ______________|
```

## 2. Rules

From the rules doc and the sheet:

| # | Rule | Source |
|---|---|---|
| C1 | Each team's Chamber 1 player runs the **first half** of the game's three Floor 12 chambers; the Chamber 2 player runs the **second halves**. That's 6 runs per team and 12 in all, each with its own time. | Rules, sheet ✅ |
| C1a | Runs are numbered **Floor-Chamber-Room**, with Chamber meaning the app's chamber (the player): Chamber 1 runs **12-1-1, 12-1-2, 12-1-3** and Chamber 2 runs **12-2-1, 12-2-2, 12-2-3**. So 12-1-2 is the first half of the game's second chamber. This replaces the sheet's numbering, where `12-2-1` meant the game's second chamber, first half. | User ✅ |
| C2 | Times are whole seconds and are **shown in seconds** (`352 s`), like the sheet. | Sheet, user ✅ |
| C3 | Each **player** gets 3 free resets. Each reset after that adds **10 s** to the team's total. | Rules ✅ |
| C4 | Technical errors (a crash, anything not the player's fault) don't count as resets. The host simply doesn't add one; a note can record it. | Rules ✅ |
| C5 | Team total = the 6 times + both players' reset penalties. **The lower total wins.** | Rules ✅ |
| C6 | **Equal totals are a tie, and the host settles it** outside the app. | User ✅ |
| C7 | Times are tracked by a referee, the player, a teammate or the opponent. The app records what they report; **it has no timer**. | Rules, user ✅ |

The sheet computes `total = Σ times + 10 × max(resets_first − 3, 0) + 10 × max(resets_second − 3, 0)`, and its Team 2 total cell is empty (a live bug the app removes). The `73*` in the sheet becomes a **note** on a run (§5.2).

## 3. Ruleset additions

All of these go into the same `Ruleset` (DRAFT_PHASE §2), so another tournament's numbers are a config change:

```ts
clearTimes: {
  floor: 12,
  roomsPerChamber: 3,     // runs per chamber: 12-<chamber>-1 … 12-<chamber>-3
  freeResetsPerPlayer: 3,
  resetPenaltySeconds: 10,
  abyssPhase: '7.2',      // alioth.wiki "Ver" label, or 'latest'
}
```

Ties always go to the host (C6), so there's no tie setting. `abyssPhase: '7.2'` pins the 7.2 abyss for this ruleset. `'latest'` follows whatever is live on match day, so a later tournament on the same rules needs no edit.

## 4. Abyss rotation data

### 4.1 What's shown

Per room and half: the enemy icon, name, count and HP, and the enemy level. Per chamber: that half's ley line disorder (alioth splits them into P1 = first halves and P2 = second halves, which matches the two chamber rows). For the floor: the Blessing of the Abyss Moon. It's display only; nothing in scoring reads it.

### 4.2 Source: alioth.wiki ✅

alioth.wiki serves its abyss data as plain JSON with `Access-Control-Allow-Origin: *`, so the app reads it **straight from the browser**, like the Enka images. Nothing is downloaded into the repo and no sync script is needed.

| URL | Contents |
|---|---|
| `https://json.alioth.wiki/data/gi/en/abyss.json` | `Phases`: every rotation, `{ _id, Ver, Time }`, newest first (e.g. `{60, "7.3", "2026/12/16 - 2027/01/16"}`, `{59, "7.2", "2026/11/16 - 2026/12/16"}`). Also `Latest` (the newest rotation's detail). |
| `https://json.alioth.wiki/data/gi/en/abyss/<_id>.json` | One rotation: `Blessings[{Name, Desc}]`, `Floors[{Index, Disorder, Chambers[{Index, Half, Level, Waves[{Monsters[{ID, HP, Num}]}]}]}]`, `Monsters{ID: {Name, Icon}}` |
| `https://transform.alioth.wiki/i/gi/MonsterIcon/<Icon>.png` | Enemy icons (hotlinked) |

Notes:
- Text contains a little markup (`<b>P1</b>`, `<color …>Cryo</color>`, `<br>`). The app strips the tags and splits the disorder on `P1` / `P2`.
- A phase's `Ver` can be a range (`"7.1-7.2"` is a different rotation from `"7.2"`), so `phase` matches `Ver` exactly.
- Yatta's tower feed (used for the first mockup) stops at ≈5.5 and isn't used.

**7.2, Floor 12 (id 59, 16 Nov – 16 Dec 2026):**

| Room | Chamber 1 (first halves) | Chamber 2 (second halves) | Level |
|---|---|---|---|
| 1 | **12-1-1** Battle-Hardened Prism Slime, 6.6M HP | **12-2-1** Wavebinder, 6.3M HP | 95 |
| 2 | **12-1-2** Frostnight Herra, 5.4M HP | **12-2-2** Guardian Blade of Drifting Snow, 6.6M HP | 98 |
| 3 | **12-1-3** Radiant Moongecko, 5.5M HP | **12-2-3** Perpetual Mechanical Array, 4.2M HP | 100 |

Mapping: room *r* of chamber *c* = alioth `Chambers[Index = r, Half = c]`.

Disorder: P1 Lunar-Crystallize DMG +75% · P2 Elemental Mastery +200. Blessing: Resounding Moon.

### 4.3 Snapshot and fallback

- **Continue to Clear Times** fetches the rotation and stores a trimmed copy in the match (rooms, enemies, disorder, blessing, source id). A finished match never changes when alioth.wiki updates, and the broadcast and team views read the copy from the match, not from alioth.
- If the fetch fails or the phase isn't found, Clear Times opens anyway with room labels only (`12-1-1`) and a **Retry** link. Enemy data is never required to play.

## 5. Clear Times screen

**Mockup:** `cleartimes-mockup.html` (v3, 2026-12-02), built on the sheet's real match (Mistique Shadow vs Maps Seucha, with the lineups from verification) and the real 7.2 floor. It's interactive: type times, add resets, add notes, switch scenarios and open the winner screen.

**v2 changes after review:** removed the "running now" marker (it looked like a timer), removed the lead bar under the scoreboard, collapsed extra resets into one badge so they can't overflow the card, switched to alioth.wiki's 7.2 data with enemy names and HP, and moved each half's ley line disorder into its chamber header.

**v3 changes after review:** runs renumbered Floor-Chamber-Room (C1a); player cards show only the player's name (team and chamber are already on the page); room cards show only the number and enemy level; element icons replace the coloured dots; the ley line disorder is a gold banner on each chamber header and the Moon blessing is a large card under the chambers.

### 5.1 Layout (16:9, mirrored like verification)

```
CLEAR TIMES                       [Semifinals] [Floor 12 · 7.2 · 16 Nov – 16 Dec] [alioth.wiki]
Mistique Shadow  294 s so far 5/6        ◀ 53 s         283 s so far 4/6  Maps Seucha
CHAMBER 1 ──────────────────────  [✦ LEY LINE DISORDER  Lunar-Crystallize DMG +75%]
┌ mistiquev6 ┐ ┌ 12-1-1   Lv 95 ┐ ┌ 12-1-2 ┐ ┌ 12-1-3 ┐ ┌ seucha ┐
│ 4 busts →  │ │ [icon] Prism   │ │ Herra  │ │ Gecko  │ │ ← 4 busts│
│ resets 2 ●●○│ │ 60 s │ 58 s    │ │ 53│61  │ │ 46│49  │ │ ○○● 1   │
│ 159 s      │ └────────────────┘ └────────┘ └────────┘ │   168 s │
CHAMBER 2 … 12-2-1 · 12-2-2 · 12-2-3 (same shape, P2 disorder)
[☾ BLESSING OF THE ABYSS MOON  Resounding Moon …        ]  [Penalty rule]
← Verification                                         Announce winner →
```

- **Two rows, one per chamber.** Each row is a matchup: Team 1's player on the left, Team 2's on the right, and the three rooms between them. Both players fight the same enemy, so it sits in the middle of the room card. ✅
- **Player cards:** the player's name only, their 4 side busts (Team 1's flipped so everyone faces the middle) with **element icons** (`ElementIcon`), the reset count and pips, and their half's subtotal. ✅
- **Room cards:** the run number (`12-1-2`) and enemy level only, the enemy icon, name, count and HP, and two time boxes: blue for Team 1, red for Team 2. The faster time gets a gold frame and `−Ns`. ✅
- **Ley line disorder:** a gold-framed banner on each chamber's header, in large text, showing that half's disorder (P1 on Chamber 1, P2 on Chamber 2). ✅
- **Blessing of the Abyss Moon:** a large card under the chambers with a moon glyph, the blessing's name and its effect. ✅
- **Scoreboard:** each team's total so far, grey with "so far · 5/6 runs" until all 6 runs are in, penalties included. The middle shows the **lead on the runs both teams have done**, so an unfinished team never looks ahead just because it has fewer times.

### 5.2 Entering times (host)

- Click a time box and type `53` or `1:05`. **Enter** (or Tab) saves and jumps to the next empty box, **Esc** cancels. Clearing the box removes the time.
- Jump order 🟡: Team 1 Chamber 1 (12-1-1 → 12-1-3), Team 1 Chamber 2, then Team 2. Any box can still be clicked in any order.
- **⚑ Note** (hover a box): free text, e.g. "Game crashed, rerun". Shown as a flag; it doesn't change the time.
- **Resets:** `−` / `+` per player, with the count shown. Three pips fill gold for the free resets. Anything past that is one red badge, e.g. `4 over · +40 s`, so the card never overflows.
- Times and resets can be changed until the winner is announced, and again after going back.

## 6. Winner screen

- Opens with **Announce winner**, enabled once all 12 times are in. No confirm dialog: going back is one click.
- **Reveal:** both totals count up together (1.4 s), then `<TEAM> WIN` drops in in the team colour, followed by the players' names and their 8 **tall character cards** (Enka gacha cards; Traveler uses the local banner), grouped by chamber.
- **Final line:** both totals, the margin ("by 19 s"), the loser dimmed.
- **Breakdown table:** each run side by side with the faster one in gold and the difference, each chamber's resets and penalty, and the totals.
- **Buttons:** Back to clear times · Download match (JSON, until the archive exists) · New match.
- **Tie:** "TIE" in gold with both teams' cards and "settled by the host" (C6).

## 7. Online play

- **Only the host enters** times, resets and notes 🟡. Teams don't submit times.
- Nothing is hidden: teams and the broadcast see every time as it's entered.
- The winner screen shows on every client when the host announces.

## 8. State

```ts
type Stage = … | 'clearTimes' | 'result';

interface ClearTimesState {
  abyss: AbyssSnapshot | null;             // copied from alioth.wiki at start (§4.3)
  /** times[side][chamber][room] in seconds; null = not run yet. */
  times: Record<Side, (number | null)[][]>;
  resets: Record<Side, number[]>;          // per chamber (= per player)
  notes: Record<string, string>;           // key `${side}-${chamber}-${room}`
}
```

- Created by **Continue to Clear Times** (only when lineups are locked). Going back to verification keeps it.
- Chamber players and lineups are read from the locked verification state, never copied, so there's one source.
- Totals, lead and winner are **derived**, never stored.
- Actions: `startClearTimes`, `setAbyss`, `setRunTime`, `setResets`, `setRunNote`, `announceWinner`, `backToClearTimes`, `backToVerification`.

## 9. Engine & tests

`src/engine/clearTimes.ts`: penalty, half and team totals, like-for-like lead, completeness, winner/tie, time parsing (`53`, `1:05`, rejects `1:75`). `src/data/abyss.ts`: turns alioth.wiki's JSON into an `AbyssSnapshot` (pick the phase, strip markup, split P1/P2).

Tests:
- the sheet's numbers (60 + 53 + 46, 2 resets = no penalty)
- 4 resets = +10 s, 7 = +40 s; resets don't cross between players
- the lead only uses runs both teams have finished
- winner only when all 12 are in; equal totals = tie
- changing `resetPenaltySeconds` or `freeResetsPerPlayer` in the ruleset changes the result with no code edits
- the alioth parser on a saved copy of `59.json`: right bosses, levels, disorder split, markup stripped; `'latest'` and a missing phase
- a saved match from before this phase still loads

## 10. Build plan

1. **Ruleset + data:** `clearTimes` in the ruleset and the editor (with a phase picker filled from alioth's list); the alioth loader and parser.

**Implementation (2026-12-02):** all five steps are built.
- `src/config/ruleset.ts` holds `clearTimes`; older saved rulesets get the defaults when loaded. (The in-app ruleset editor, which had a Clear Times section with a rotation field, was removed in the Match Setup redesign; the rotation is set in the format's data.)
- `src/data/abyss.ts` fetches and parses alioth.wiki; `monsterIconUrl` in `src/assets.ts`. The host's screen fetches once per match and stores the snapshot with `setAbyss`; teams and the broadcast never fetch.
- `src/engine/clearTimes.ts` holds scoring, the lead, the result, time parsing and run order: 12 tests. The parser has 7 tests on a trimmed copy of the real 7.2 data, and `match.test.ts` has 4 stage tests (114 in all).
- `src/screens/ClearTimesScreen.tsx`, `WinnerScreen.tsx` and `clearTimes.css` are ported from mockup v3. Element icons on the busts are 16 px (smaller than the mockup, per review).
- Online: no new team requests. The console's actions go through the reducer as usual, with audit lines such as `team A 12-1-2: 53s`.
- Walked through in headless Chrome at 1920×1080 and 1600×900 on the sheet's match, with no console errors: the real 7.2 floor loads from alioth; Enter-to-next entry across 10 runs; an invalid `1:75` stays open; resets (2, and 7 = `4 over · +40 s`); a note; a reload keeps everything; Announce stays disabled until all 12 are in; the winner screen shows Mistique Shadow by 49 s (352 vs 401); back to clear times and to verification. At 1600×900 the blessing card and footer sit just below the fold.
2. **Engine + tests** (§9), then the reducer actions and stages.
3. **Clear Times screen** from the mockup; enable **Continue to Clear Times**.
4. **Winner screen** with the reveal and Download match.
5. **Online:** host-only actions in `authority.ts`, views for teams and broadcast.

**v1 is done when:** after locking lineups, the host can enter all 12 times and each player's resets; see half totals, team totals and the lead update live; see the 7.2 floor's enemies and each half's disorder; announce the winner and see the reveal and breakdown; go back and correct a time; survive a refresh; and download the match. Changing the penalty or free resets in the ruleset changes the result with no code edits.

## 11. Open questions

**Answered (2026-12-02):**
- Data comes from alioth.wiki. The ruleset is pinned to 7.2, with 'latest' available for future tournaments.
- Runs are numbered Floor-Chamber-Room (12-1-1 … 12-2-3).
- Player cards show the player only; room cards show the level only; element icons, not dots.
- The disorder and blessing must stand out.
- A time per room is right ("what we have is good for now"). No timer and no "running now" marker.
- Ties: the host decides.
- Seconds, not minutes.
- The lead bar is removed.

**Still open:**
1. Should teams be able to see the enemy guides (alioth has mechanics notes per boss), or is name + HP enough? I've assumed name + HP.
