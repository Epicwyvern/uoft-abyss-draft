# Verification Phase: Discovery & Spec

This document covers **Phase 2, Verification**: the step after the draft, where each team arranges its 8 picks into two chambers of 4, records what each character brings (level, constellation, weapon, artifacts, Traveler element), and proves the lineup fits the cost cap. Clear times are a **separate view, built later** (§10 lists what it needs from here). Winner, bracket, abyss cards and box links are out of scope.

Sources: `Documentation/7.2a Abyss Tourney Rules.docx`, `Documentation/Draft Sheet.xlsx` (Draft tab, notes in rows 23–31), `Documentation/Cost and Point sheet.xlsx`, `Design Reference/Verification stage reference.PNG`, `Design Reference/Weapon selection reference.PNG`, `Design Reference/Artifact selection reference.PNG`, `data/characters.json`, `data/weapons.json`, Yatta's weapon/avatar/artifact lists, [DRAFT_PHASE.md](DRAFT_PHASE.md), [ASSET_SOURCES.md](ASSET_SOURCES.md), and the user's answers on 2026-11-29.

Markers: ✅ confirmed by the rules, the sheet or the user · 🟡 my default, easy to change · ❓ open (§12)

---

## 1. Where this sits in the flow

| # | Phase | Status |
|---|---|---|
| 0 | Draft creation (settings, coin flip) | Built |
| 1 | Draft (prep, bonus bans, 20-step snake) | Built; ends on "Continue to Verification" |
| **2** | **Verification**: arrange chambers, level/cons/weapon/artifacts/element, cost check | **This doc. Built in 0.1.2 (2026-11-30)** |
| 3 | Clear times (**its own view**) ✅ | Built ([CLEAR_TIMES_PHASE.md](CLEAR_TIMES_PHASE.md)) |
| 4 | Winner | Later |

```
[1d Draft complete] → Continue → [2 Verification board: both teams at once] → both teams confirmed ✓✓ → Continue to Clear Times
                                  ├ swap characters between Chamber 1 / Chamber 2
                                  ├ level · constellation · weapon · artifacts · element per character
                                  ├ live cost: x / 6 per chamber, x / 8 per team
                                  └ draft recap underneath, for viewers who missed the draft
```

The host drives everything by clicking what players say over Discord. **No timer** in this phase ✅.

### 1.1 Terminology ✅

The UI says **Chamber 1 / Chamber 2**. The rules doc calls these the "top half" and "bottom half" (one player takes each). The rules' "max cost of 6 per half" therefore reads in the app as **6 per chamber**. Code and the ruleset use `chamber`.

## 2. What verification is for (from the rules and sheet)

| # | Requirement | Source |
|---|---|---|
| R1 | "You may distribute your picks amongst your team however you wish … One player will do the top half while the other will do the bottom half." Each team splits its 8 picks into **Chamber 1 (4)** and **Chamber 2 (4)**, one player per chamber, **exactly 4 each**. | Rules + user ✅ |
| R2 | "No character(s) can be repeated across your own team" (Traveler excepted, handled in the draft). | Rules ✅ |
| R3 | "**Cost cap of 8 per team total** … **max cost of 6 per half**" = 6 per chamber. Shown **live** while characters and weapons are set; over the cap **blocks Confirm** and is shown visually. | Rules + user ✅ |
| R4 | Character cost depends on **constellation** (Cost sheet). Greyed-out constellations are not permitted. | Rules + Cost sheet ✅ |
| R5 | "**5 star weapons cost 1, 5 star standard weapons cost 0.**" 4★ and below cost 0. Refinement doesn't matter. | Rules + user ✅ |
| R6 | "Traveler and their signature is 0 cost." Traveler's signature is **Exaiphanes Blade**, and it is **free for everyone**, like a standard weapon, because every player gets it for free. | Rules + user ✅ |
| R7 | Players may only use characters and constellations on their submitted box. Checked by people, not the app. | Rules ✅ |
| R8 | Traveler's element is chosen here (defaults to Cryo). | DRAFT_PHASE §5 ✅ |
| R9 | Each character's **artifact set(s)** are recorded, with names and icons from the CDN. **Optional**, no cost. | User ✅ |
| R10 | **Level and constellation are selectable on the card itself.** | User ✅ |

**In one sentence:** verification = *arrange 8 picks into 2 chambers of 4 → set each character's level, constellation, weapon and (optionally) artifacts, plus Traveler's element → costs update live against 6/chamber and 8/team → both teams confirm → lock.*

### 2.1 What the sheet does today

Verification lives as free-text notes under the draft (Draft tab rows 23–31), one block per chamber:

| Team 1, Ch 1 | Cost | Team 1, Ch 2 | Cost | | Team 2, Ch 1 | Cost | Team 2, Ch 2 | Cost |
|---|---|---|---|---|---|---|---|---|---|
| c2 mitya widsith | 4 | navia wgs | 0 | | c0 skirk r1 | 2 | c0 sandrone wgs | 1 |
| c0 cyno pjws | 1 | linnea skyward | 2 | | furina | 0 | c1 yae lost prayer | 2 |
| dions sac | – | bina pamber | 1 | | escoffier | 1 | c6 alyosha | – |
| valeriy fav | – | illuga fav | 0 | | chongyun | 0 | c6 sucrose | – |
| **= 5** | | **= 3** | | | **= 3** | | **= 3** | |

Team 1 = **8 / 8**, Team 2 = **6 / 8**. Every line checks against our data (e.g. Mitya C2 (4) + The Widsith 4★ (0) = 4; Skirk C0 (1) + Azurelight, exclusive (1) = 2; Yae Miko C1 (2) + Lost Prayer, standard (0) = 2). These become unit tests (§11).

What the notes show: chambers mix early and late picks freely (Team 1 Chamber 1 = picks 1, 8, 6, 7), so **rearranging is the main job of this screen** ✅. Constellations and weapons are often omitted when they cost 0. The app uses **real weapon names only** ✅.

## 3. Reference screens

**`Verification stage reference.PNG`** is from a different tournament format and is a loose guide ✅. We emulate its **two-chamber lineup**: tall gacha cards with a `level · C#` badge, equipment tiles directly underneath, a green ✓ per confirmed team, and costs beside the team name. We also copy its **mirrored heights**: the outer chambers sit high and the two inner chambers sit low, so **Team 1 Chamber 1 lines up with Team 2 Chamber 2, and Team 1 Chamber 2 with Team 2 Chamber 1** ✅. Its timers, clear-time strip and restarts aren't used (clear times is a separate view).

**`Weapon selection reference.PNG` / `Artifact selection reference.PNG`** (a GI damage calculator's "Weapon Select" / "Artifact Select"): a centred modal with a title, search box, filter and close ✕, over a scrolling grid of square tiles. Each tile has a rarity-coloured background (gold 5★, purple 4★), the icon, and a light name strip with the name truncated with "…". We copy this for weapon and artifact selection ✅ (§7.4).

## 4. Rules as data (ruleset additions)

All verification rules go into the same `Ruleset` (DRAFT_PHASE §2):

```ts
interface Ruleset {
  // …existing draft fields…
  verification: {
    chambers: number;               // 2 ✅
    charactersPerChamber: number;   // 4 ✅ (every pick is used)
    costCapPerChamber: number;      // 6 ✅
    costCapPerTeam: number;         // 8 ✅
    weaponCost: {                   // ✅ R5; refinement is passed in but unused
      exclusive5: number;           // 1
      standard5: number;            // 0
      lowerRarity: number;          // 0  (4★ and below)
    };
    /** Weapon cost exceptions. characterId omitted = applies to everyone. */
    weaponCostOverrides: { weaponId: string; characterId?: string; cost: number }[];
    //   default: [{ weaponId: 'exaiphanes-blade', cost: 0 }]  ✅ R6, free for everyone
    levels: number[];               // [1, 20, 40, 50, 60, 70, 80, 90, 95, 100] 🟡 display only; any 1–100 can be typed
    defaultLevel: number;           // 90 🟡
  };
}
```

Exaiphanes Blade stays `pool: 'exclusive'` in `data/weapons.json` (that's a fact about the game). Being free is a **tournament rule**, so it lives in the ruleset, and a future rule change is a config edit.

```
characterCost(char, cons)  = char.costByCons[cons]                 // null ⇒ constellation not permitted
weaponCost(char, weapon)   = matching override (character-specific first, then general)
                           else weapon.rarity < 5          → weaponCost.lowerRarity
                           else weapon.pool == 'standard'  → weaponCost.standard5
                           else                            → weaponCost.exclusive5
chamberCost = Σ (characterCost + weaponCost) over the chamber
teamCost    = Σ chamberCost
```

Artifacts never affect cost. Traveler's `costByCons` is all 0, so "Traveler is 0 cost" needs no special case.

## 5. Validation

Checked live. Any error disables that team's **Confirm** button.

| # | Check | Notes |
|---|---|---|
| V1 | Each chamber has exactly 4 characters | True by construction: the board starts filled and you can only swap |
| V2 | No character twice **in the same chamber** | Generic rule; forces Traveler ×2 into different chambers with no special case ✅ |
| V3 | Constellation set and permitted | Non-permitted constellations can't be chosen. Characters whose cost changes with constellation start unset (red `C?`); the rest (4★s, Traveler, Aloy) start at C0, since it can't affect cost |
| V4 | Weapon set | Required because it changes cost 🟡. Empty = dashed red "+" tile |
| V5 | Weapon type matches | Weapon Select only lists the character's weapon type, so it can't fail through the UI |
| V6 | `elementSelectable` characters have an element | Defaults to Cryo |
| V7 | **Chamber cost ≤ 6** | Live chip; red when over ✅ |
| V8 | **Team cost ≤ 8** | Live chip; red when over ✅ |
| — | Artifacts | Optional ✅. Empty = dashed "+ Artifacts", never red |

### 5.1 Over-cap indication ✅

- Chamber chip `7 / 6` and team chip `9 / 8` turn red; the over-cap chamber gets a red outline and tint.
- Each card shows its own cost tag (`char + weapon`, e.g. `1+1`) so the culprit is visible.
- **Confirm Team N** is disabled with the reason next to it ("Chamber 1 over cap: 7 / 6").
- Totals update the moment a constellation or weapon changes, before anything is confirmed.

## 6. Layout

```
┌──────────────────────────────────────────────┬──────────────────────────────────────────────┐
│ (✓) TEAM 1                        [ 8 / 8 ]  │  [ 6 / 8 ]                        TEAM 2 (✓) │
│     Character costs 8 · Weapon costs 0       │       Character costs 5 · Weapon costs 1     │
│ Chamber 1 · Player A ⇄ 5/6                   │                        Chamber 2 · Player D 3/6
│ ┃card┃┃card┃┃card┃┃card┃  Chamber 2 · B 3/6  │ Chamber 1 · Player C 3/6  ┃card┃┃card┃┃card┃┃card┃
│ ┃90│C2┃ …               ┃card┃┃card┃…        │ ┃card┃┃card┃…             ┃90│C0┃ …         │
│ [w][a] …                ┃90│C0┃ …           │ ┃90│C0┃ …                 [w][a] …          │
│                         [w][a] …             │ [w][a] …                                     │
│ [Confirm Team 1]                             │                             [Confirm Team 2] │
├──────────────────────────────────────────────┴──────────────────────────────────────────────┤
│                                [Continue to Clear Times]                                    │
│                                       DRAFT RECAP                                           │
│                [ Step 7 / 20   Team 1 picks Linnea ]  [■ Stop]                              │
│ BANS  [ban][ban] │ [EXTRA][EXTRA]                                  [ban][ban]          BANS │
│ PICKS [p1][p2][p3][p4][p5][p6][p7][p8]               [p8][p7][p6][p5][p4][p3][p2][p1] PICKS │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **Mirrored heights** ✅: Team 1 = Chamber 1 high, Chamber 2 low; Team 2 = Chamber 1 low, Chamber 2 high. Chamber order stays 1 → 2 left to right for both teams, as in the reference. The two low chambers meet in the middle.
- **Column** = tall card, then **weapon and artifact side by side** underneath, each half the card's width ✅. At 1920 px: about 104 px per card and 50 px per tile.
  - **Badges use the same corners on both tiles** ✅: refinement (`R1`–`R5`) sits bottom right on the weapon tile, where the artifact tile shows `4` / `2+2`.
  - **No cost on the board's weapon tile** ✅. The character card's top-right badge (`char + weapon`, e.g. `1+1`) is the only cost shown per column. The weapon cost tags appear only inside Weapon Select.
  - An empty tile shows a plain **+**: dashed red for the required weapon, dashed grey for the optional artifacts. Its name is in the tooltip, because text labels get clipped at this size.
  - The card's ⇄ swap button only appears on hover (or while the card is the selected swap source).
- Team header, totals and the confirm row are mirrored for Team 2.

### 6.1 Draft recap (bottom) ✅

The board alone left the lower part of the screen empty, and viewers who joined after the draft had no context. A compact, read-only **draft recap** fills that space. It shows each team's bans and picks the normal way, in two rows per team:

- **Bans row:** the team's 2 normal bans (greyed, struck through), then a divider and its bonus bans tagged **EXTRA** or **JOKER**. A team without bonus bans shows only its 2.
- **Picks row:** all 8 picks **in draft order**, with no number or chamber labels on the faces ✅. The order already gives the pick number, and the board above shows the chambers.
- **Hovering a recap pick highlights its card** on the board, linking draft order to lineup.
- Mirrored like everything else: Team 2's rows read from the outer edge inwards (first pick at the far right).
- Both rows use the same 8-column grid, so bans and picks are the same size. Faces use the card portrait (`UI_AvatarIcon_`) on a rarity background, as in the draft grid. Face size scales with the screen: `clamp(64px, 4.6vw, 132px)`, about 66 px at 1440 px and 87 px at 1890 px wide. All 8 picks stay on one line.
- **Alignment** ✅: each team's rows are anchored to its outer edge. Team 1 starts at the left. Team 2 uses an RTL grid anchored with `justify-content: start`, which is the *right* side in RTL. `end` would push Team 2 toward the middle on wide screens, as happened in mockup v5.
- **Draft replay** ✅ shows the exact order without adding labels to the static view:
  - **Autoplays once** when the verification screen opens, about 0.8 s after load. It's skipped for viewers who have `prefers-reduced-motion` set.
  - Everything dims, then each ban and pick lights up in draft order, **1.2 s per step**: bonus bans first, then steps 1–20. The current face scales up with a gold glow, and earlier ones stay lit.
  - A **large caption panel** above the faces names the current step, e.g. "**Step 7** / 20 · Team 1 picks **Linnea**". The step number is in the acting team's colour, and the character name is gold. Bonus bans read "Bonus · Team 1 extra-bans Vesna".
  - **Loops** ✅: when a run finishes, the full draft stays lit for **5 s** with the caption "Draft complete · replaying in 5 s". Then it plays again, and keeps doing so until stopped.
  - **■ Stop** ends playback and the loop, leaving the static view. **▶ Replay draft** starts it again, looping included.
  - The replay position is kept outside the DOM, so a swap or edit on the board during playback doesn't restart it or lose the dimming. Each tick toggles classes in place, so no images are re-requested.
  - Duration: 24 entries × 1.2 s ≈ 29 s in the sheet's match, plus the 5 s hold, so a cycle of about 34 s. Step time, loop pause and autoplay on/off are presentation settings.
- *Tried and dropped (v3–v6):* a shared snake-order timeline with both teams on one axis (v3–v4), and four static layouts compared side by side (two lanes, single strip, snake, draft-sheet ladder). The user chose the per-team view plus replay.

## 7. Interaction

### 7.1 Arranging chambers (the main job) ✅

- **The board starts filled** 🟡: picks 1–4 in Chamber 1 and 5–8 in Chamber 2 (team pick order), so V1 always holds.
- **Drag a card onto another card to swap** them, within a chamber or across chambers. Weapon, constellation, level and artifacts travel with the character.
- **Click fallback:** ⇄ on one card, then ⇄ on another. Esc cancels.
- **Swap players:** ⇄ in the Chamber 1 header swaps which player takes which chamber.

### 7.2 On-card edits ✅

| Click | Opens | Notes |
|---|---|---|
| **Level badge** (`90`) | Small popover: 80 / 90 / 95 / 100 | Display only |
| **Constellation badge** (`C2`) | Small popover: C0–C6, each with its cost; non-permitted ones struck through | Unset 5★ shows a red `C?` |
| **Element dot** | 7 elements | Only for `elementSelectable` (Traveler) |
| **Weapon tile** | **Weapon Select** modal (§7.4) | |
| **Artifact tile** | **Artifact Select** modal (§7.4) | |

### 7.3 Confirming

- **Confirm Team N** turns the ✓ green; disabled while the team has any error or is over cap.
- Any edit or swap un-confirms that team.
- **Lock lineups** is enabled once both teams are confirmed. It freezes the board (no swaps, edits or Back to draft), and **Unlock** reopens it. **Continue to Clear Times** is enabled once the lineups are locked ([CLEAR_TIMES_PHASE.md](CLEAR_TIMES_PHASE.md)).
- **Back to draft** returns to the completed draft screen, which reads "Back to Verification". Undo works there as usual. On return, the arrangement and every unchanged pick's loadout are kept. A changed pick starts fresh, and a team with a changed pick is unconfirmed.

### 7.4 Weapon Select and Artifact Select modals (weapon / artifact) ✅

Modelled on the calculator references (§3): centred modal, dimmed board behind, closes with ✕, Esc or a click outside.

**Weapon Select**
- Title "Weapon Select **for Skirk · Sword**". Only the character's weapon type is listed.
- Header controls: **rarity filter** (5★ / 4★ / 3★ toggles, 3★ off by default 🟡), **refinement** R1–R5 (keeps the current one), **search** by real name.
- Grid: 5★ first, newest first. Each tile shows a **cost tag**: orange `1` for an exclusive 5★, dark `0` for free (standard 5★, Exaiphanes Blade, all 4★/3★). The current weapon is outlined.
- Click a tile → equips it at the selected refinement and closes. Enter picks the first search result. Changing the refinement with a weapon already equipped applies immediately.

**Artifact Select**
- Mode toggle: **4-piece** (one click picks the set and closes) or **2 + 2** (first click marks the set "1st", second click picks the other set and closes; picking the same set twice is ignored).
- **Clear** removes the artifacts (they're optional). Search by set name. 5★ sets first, newest first.
- The board tile shows one icon with a `4` badge, or the two icons split diagonally with a `2+2` badge (the Traveler split pattern from DRAFT_PHASE §6).

## 8. State model

Loadouts are **keyed by the team's pick number** (from `draftOrder`), so two Travelers on one team stay distinct. Placement is a separate ordering, so a swap just swaps two numbers.

```ts
interface Match {
  // …existing…
  stage: 'settings' | 'coinflip' | 'prep' | 'draft' | 'verification' | 'clearTimes';
  verification: VerificationState | null;      // created when leaving the draft
}

interface VerificationState {
  teams: Record<Side, TeamVerification>;
  locked: boolean;
}

interface TeamVerification {
  /** Pick indices (0–7) in board order: first `charactersPerChamber` = Chamber 1, next = Chamber 2. Starts [0..7]. */
  order: number[];
  loadouts: Loadout[];             // by pick index (8 entries)
  chamberPlayers: number[];        // chamberPlayers[c] = index into settings.teams[x].players; default [0, 1]
  confirmed: boolean;
}

interface Loadout {
  cons: number | null;
  level: number;
  weapon: { weaponId: string; refinement: 1 | 2 | 3 | 4 | 5 } | null;
  artifacts: ArtifactChoice | null;
  element: Element | null;         // only used when elementSelectable
}

type ArtifactChoice =
  | { kind: 'fourPiece'; setId: number }
  | { kind: 'twoTwo'; setIds: [number, number] };

// Derived, never stored: chamber of each pick (also shown in the recap), chamber/team costs,
// char vs weapon split, errors per team, canConfirm, canContinue.
```

Verification stores **current values**, not an action log, and autosaves to `localStorage` like the rest of the match. Characters, bans and pick order come from the draft log, so the recap and the board can't disagree.

## 9. Data

All images stay **hotlinked from Enka**, nothing downloaded ✅.

**Image resilience.** On 2026-11-29 Enka was intermittently very slow, and the mockup showed blank portraits. The hotlinked app has to cope with that:
- **Never rebuild image elements without need.** Hover and highlight states toggle classes; they don't re-render. React reconciliation does this by default as long as keys are stable (e.g. key cards by pick index, not by array position after a swap).
- **Retry once, then fall back.** On `onerror`, retry once after about 3 s. If that fails, hide the image and show the name over the rarity or element background, so the screen stays usable.
- **Lazy-load** the select-modal grids (`loading="lazy"`), so opening Weapon Select doesn't request 100+ icons at once.
- Enka sends `cache-control: max-age=15552000` (180 days), so after one good load the browser cache serves the images.

Sources checked 2026-11-29:

| Need | Status | Plan |
|---|---|---|
| Character `weaponType` | ❌ Not in `characters.json` | Add from Yatta `/api/v2/en/avatar` (`weaponType` on every character) |
| **All weapons** (5★ + 4★ + 3★) | ❌ `weapons.json` is 5★ only | Extend from Yatta `/api/v2/en/weapon`: **243 weapons** (76 5★, 143 4★, 24 3★). **Skins are excluded by Yatta's `isWeaponSkin: true` flag**, never by name. There are 26 skins: they have no passive (`affix`) and no stats (`upgrade.prop` is empty), verified 2026-11-29. They are:<br>• the 10 "Morph" pairs (Serpent Devourer, Golden Bough of Nemorensis, Ardent Storm, Silver Radiance of Gradlon, Shattered Moon, Starlight of Fylkir, Hallowed Fetters, Dawnstar of Shahar, Starpiercer, Yayu), each listed as a 4★ plus a 5★ "– Sublimation"<br>• Phantasmal Gift: Star Omen, Super Awesome Magic Key, A Touch of Frost in Scorching Summer!, Unbreakable: Durandarte<br>• two **skin** entries named "Exaiphanes Blade" (ids 390002/390003). The real Exaiphanes Blade is id 11521 (5★, CRIT Rate, has a passive), and it stays.<br>Skin names can match real weapons, so filtering by name is unsafe. `pool` stays on 5★s. `data/weapons.json` (5★ only) contains no skins. Enka icons for the real weapons verified 200 (`UI_EquipIcon_*`) |
| **Artifact sets** | ✅ Source ready | New `data/artifacts.json` from Yatta `/api/v2/en/reliquary`: **59 usable sets**, each with `id`, `name`, `maxRarity`, `assetName` (= Yatta's `icon`). The 4 **"Prayers for …" sets are circlet-only 1-piece sets** and are excluded (they can't be a 4-piece or 2 + 2, and have no flower icon). Store the icon name from Yatta; **don't** build it from the id, since that breaks for sets without a flower. Icons verified on Enka |
| Exaiphanes Blade free | ✅ Already in `weapons.json` | Ruleset override (§4), no data change |
| Tall card art (`gachaCard`) | ✅ Everyone except Traveler (custom banner) | — |
| Card portraits for the recap (`UI_AvatarIcon_`) | ✅ Already used by the draft grid | — |
| Element icons (card top left, draft grid, Traveler's element picker) | ✅ Added 2026-11-30 | `UI_Buff_Element_<Fire/Water/Wind/Electric/Grass/Ice/Rock>`. All seven are hotlinked from Yatta's mirror (`gi.yatta.moe/assets/UI/`). Enka serves the same files except Cryo (`Ice` is 404 there), so one source keeps them consistent. Built by `elementIconUrl` in `src/assets.ts`. A failed icon falls back to the old coloured dot |

The planned `scripts/sync-enka.mjs` can refresh characters, weapons and artifact sets after each patch.

## 10. What the Clear Times view needs from this phase

- Each chamber's **player** and **lineup**. The Chamber 1 player runs 12-1-1, 12-2-1, 12-3-1; the Chamber 2 player runs 12-1-2, 12-2-2, 12-3-2.
- Resets are tracked **per player = per chamber** (3 free, then +10s each).
- The locked lineups (level, cons, weapons, artifacts, costs) saved into match history.

## 11. Build plan

1. **Ruleset:** add `verification` (§4) to `defaultRuleset` and the ruleset editor.
2. **Data:** `weaponType` on characters; full weapon list; `data/artifacts.json`. Verify all Enka URLs.
3. **Engine** `src/engine/verification.ts`: cost functions, validation (V1–V8), derived view, swap. **Unit tests**: the sheet's real match (Team 1 5 + 3 = 8 ✓; Team 2 3 + 3 = 6 ✓), over-cap per chamber and per team, Traveler split (V2), forbidden constellation, Exaiphanes Blade = 0 on anyone.
4. **Match reducer:** `verification` state created when the draft completes; stage transitions draft → verification → clearTimes; autosave.
5. **Screen:** mirrored chamber board, drag/⇄ swap, level/cons popovers, Weapon and Artifact Select modals, live cost chips and over-cap styling, confirm ✓, draft recap with hover-highlight, continue. Enable "Continue to Verification" on the draft screen.
6. **Polish later:** fonts and frames from `Design Reference/`, swap animation.

**Mockup:** an interactive HTML mockup (v2, 2026-11-29) covers step 5's layout with the sheet's real match: mirrored chambers, recap, both select modals with the full weapon and artifact lists, live costs and over-cap. The user approved the v1 layout; v2 adds the recap, mirroring, the Chamber rename and the select modals. v3 redraws the recap as a timeline in snake order (§6.1). v4 tidies the tiles (refinement bottom right, plain "+" for empty tiles, ⇄ only on hover). v5 restores the per-team recap, removes the weapon cost tag from the board, and renames the modals Weapon Select and Artifact Select.

**Implementation (2026-11-30):**
- `src/config/ruleset.ts` holds the `verification` rules. Older saved matches get the defaults when loaded.
- The data comes from Yatta, with `weaponType` added to characters:
  - `data/weapons.json`: 243 weapons
  - `data/artifacts.json`: 59 sets
- `src/engine/verification.ts` holds costs, validation, building/reconciling and swaps. It has 16 tests, including the sheet's match. 3 more stage tests are in `match.test.ts`.
- `src/screens/VerificationScreen.tsx`, `DraftRecap.tsx`, `SelectModals.tsx` and `verification.css` are ported from mockup v5.
- The ruleset editor has a Verification section: caps, weapon costs, cost exceptions and levels.
- Images retry once after 3 s, then fall back to the name (`useImageRetry`).
- In React, the replay is a small state machine: idle, playing step i, then a hold. Ticks only change class names, so the faces' `<img>` elements are never rebuilt.
- Walked through in headless Edge on the sheet's match. Every flow worked, with no console errors:
  - equip with Weapon Select, set C6 on Chongyun, confirm both teams, lock, unlock
  - swap Mitya ↔ Illuga (Chamber 2 → 7 / 6, Confirm blocked)
  - choose 2 + 2 artifacts
  - change the refinement (unconfirms the team)
  - recap hover highlight
  - lower the team cap in the editor (both teams blocked)
  - Back to draft and return

**v1 is done when:** after the draft, the host can rearrange each team's picks between Chamber 1 and Chamber 2 by swapping; set level, constellation, weapon (via Weapon Select), refinement, optional artifacts (4-piece or 2 + 2) and Traveler element; see character/weapon/chamber/team costs update live against 6 and 8; see a red indication and a disabled Confirm when over cap or incomplete; see the draft recap underneath; confirm both teams; survive a refresh; and continue. Changing a cap or weapon cost in the ruleset changes the result with no code edits.

## 12. Open questions

**Answered (2026-11-29):**
- Clear times is a separate view, later. Abyss cards and box links are out of scope.
- Real weapon names only. Exactly 4 characters per chamber. No verification timer.
- Emulate the reference's two-chamber design, mirrored so the inner chambers line up. Swapping is the main purpose of the screen.
- Wider cards with the weapon and artifact side by side underneath.
- "Half" is renamed "Chamber".
- Exaiphanes Blade (Traveler's signature) costs 0 for everyone.
- Artifacts are optional, picked from the CDN list. Level and constellation are selectable on the cards.
- Weapon and artifact selection uses Weapon Select and Artifact Select modals like the GI calculator.
- Over the cap blocks Confirm, with a visual indication; 6 / chamber and 8 / team are shown live.
- A draft recap fills the bottom of the screen.

**Still open:**
1. **Hidden or open entry?** Built as open: both teams are visible as they're entered, matching the open sheet.

Mockup v5 was approved for implementation on 2026-11-30.
