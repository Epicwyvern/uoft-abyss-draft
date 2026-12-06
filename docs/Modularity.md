# Modular screens: feasibility and architecture

Status: analysis only, nothing built yet (2026-12-03). Companion to [FORMATS.md](FORMATS.md).

## 1. Summary

**The goal.** A new tournament format should never need a second version of a screen that already exists (no Draft2, no Verification2). A format gets what it needs in three ways:
- **Disable** parts of an existing screen.
- **Configure** parts through options.
- **Extend** a screen with new parts.

A brand-new screen is built when a format needs a different arrangement or a different core interaction, not just more or fewer parts (§4.1). That new screen is assembled from the same shared parts and is reusable by later formats.

**Verdict: feasible, in two layers of very different size.**

| Layer | What it gives formats | Difficulty | Confidence |
|---|---|---|---|
| **Presentation:** screens split into parts, laid out in named regions, configured per format | Remove, reorder, swap and configure anything on screen. Add display-only parts. | Medium. A refactor with no visible change. | High. The screens already have natural seams. |
| **Behaviour:** the engine, online rules and match data split into *features* | Add parts that do new things: new actions, new rules, new state. | Larger. It touches the reducer, the online authority and the save format. | Medium. Straightforward, but it changes the core. |

Most format differences are already handled by the rules, because screens draw whatever the ruleset produces (§3.1). The presentation layer covers nearly all of the rest. The behaviour layer is only needed when a format invents a mechanic the app has never had.

**Recommendation:**
1. Do the presentation layer screen by screen, starting with Draft.
2. Build the behaviour layer when the first format needs a new mechanic, following the shape in §5.7, so the presentation work doesn't paint us into a corner.

## 2. Vocabulary

- **Screen type:** one per kind of stage: Setup, Coin flip, Prep, Draft, Team Verification, Clear Times, Result. It is built once and shared by every format that has that stage.
- **Part:** a self-contained piece of a screen, such as the ban bar, character grid, team clocks, cut-in or host bar.
- **Region:** a named place in a screen's layout where parts go, such as `header.center`, `side.T1` or `footer`.
- **Layout:** how a screen type arranges its regions. Exactly one per screen type; a different arrangement is a different screen type (§4.1).
- **Screen config:** a format's instructions for one screen type: which parts to remove, add or swap, and their options.
- **Controller:** a screen's shared state and commands (selection, search, drag state; "lock in", "undo"). Parts read it from context instead of receiving it as props.
- **Feature:** a vertical slice of behaviour, made of match state, actions, reducer logic, online permissions, view redaction and parts (§5.7).

## 3. What exists today

### 3.1 Already modular

- **Rules are data.** The ruleset (`src/config/ruleset.ts`) holds the draft order, bonus ban table, timers, cost caps, weapon costs and clear-time penalties. Each screen derives its content from it:
  - pick and ban slots, turn labels and double-turn hints come from `buildSteps`;
  - chamber counts come from `verification.chambers`;
  - run counts come from `clearTimes.roomsPerChamber`.

  A draft with no bans, or 3 chambers, mostly needs no screen change.
- **Pure, tested engine.** Draft availability (`engine/draft.ts`), verification costs (`engine/verification.ts`) and clear times (`engine/clearTimes.ts`) are pure functions covered by 122 tests.
- **Shared components:**
  - `CharacterArt`, `ElementIcon`, `GIcon`, `CutIn` and `SoundMenu` in `src/components`;
  - `DraftRecap` (a standalone part already reused by Verification), and the weapon and artifact pickers in `SelectModals.tsx`.
- **A context for "who is looking".** `RoomContext` (`net/RoomContext.tsx`) gives every screen its role (local, console, team, broadcast), hover, ready, pause, hidden lineups and `send`. Screens don't take these as props. This is the pattern the controllers would copy.
- **A format registry.** `src/formats/` maps a format to its stages and to a component that picks the screen for each stage.

### 3.2 Not modular yet

**The screens are monoliths.** Each big screen is one component holding all of its state, with private sub-components fed by props.

| Screen | Lines | State in the top component | Private pieces |
|---|---|---|---|
| `DraftScreen.tsx` | 644 | selected, hovered, element filter, search, confirm, cut-in; keyboard handler; voice prefetch | header (team plates, clocks, step banner, step track), team columns (pick cards, twin flip), splash, complete banner, search and filters, grid, ban bar, bonus box, team bar, host bar, cut-in toggle |
| `VerificationScreen.tsx` | 664 | swap source, drag, drop target, recap highlight, popover, weapon or artifact picker | header, team panel (chamber columns, cost badges, weapon and artifact tiles), lock and continue bar, popover menu, custom level, pickers, recap |
| `ClearTimesScreen.tsx` | 515 | abyss fetch status, editing run, note editor | info chips, scoreboard with lead, chamber lanes (ley line disorder, player cards, time boxes, resets, notes, enemies), footer actions |
| `WinnerScreen.tsx` | 196 | count-up | head, team cards, final totals, margin, run table, actions |
| `MatchSetup.tsx` | 732 | view, phase, Local/Online, selected rule, ruleset dialog | header, team cards (form, then detail card), bonus bans, status line, rules pill, rules list and detail card, footer, Connection Check links and tracks |
| Coin flip / Prep | 144 / 68 | small | small |

In each big screen the parts depend on each other through the top component's state. In Draft, for example:
- hovering a grid tile previews it in the current pick slot and the splash;
- Enter selects or locks in from the grid's filtered list;
- a lock-in triggers the cut-in and clears the search.

Removing a part today means editing that 600-line file, and a format-specific change means copying it. That is the Draft2 problem.

**The layouts are positional.** `draft.css` lays out the screen as a grid of rows (header, body, ban bar, action bar) and the body as columns of fixed width (19.5rem, 1fr, 19.5rem). Layout knows which parts exist, so removing one leaves a gap or a mis-sized track.

**Every screen repeats the role logic.** Each one repeats `host ? dispatch(action) : room.send(request)` and decides for itself who may see or press what.

**The engine has fixed assumptions:**
- `Match` has fixed fields: `verification`, `clearTimes`, `coinFlip`, `sides`, `twins`. There is nowhere for a format to keep new state.
- One reducer handles every action of every stage. `Action` is a closed union.
- **The flow is in the reducer, not the format.** Each action names the next stage: `startCoinFlip → coinflip`, `beginDraft → prep or draft`, `startVerification`, `startClearTimes`, `announceWinner`. `FormatDef.stages` is only used to validate loaded files.
- **Online rules are a closed switch.** `net/authority.ts` decides which team may send which request; `protocol.ts` `TeamRequest` is a closed union; `viewFor` redacts hidden lineups with code specific to verification.
- **Per-character rules are global.** `bannable` and `maxPerTeam` come from `data/characters.json`, not from the ruleset, so formats can't differ there.
- **Two teams and two sides** (A/B, T1/T2) run through everything. That is a reasonable constant, not something to abstract now.
- **The ruleset is a single fixed shape.** Draft fields sit at the top level (`draftOrder`, `bonusBanTable`, `timers`), while verification and clear-time rules have their own sections.

**Screens import each other's helpers.** `chamberLineup` and `formatAbyssDates` come from `ClearTimesScreen`.

**No UI tests.** Only the engine and online layers are tested. A refactor of the screens has to be checked visually (§7, phase 0).

## 4. The rule that decides where a difference goes

Each kind of difference between formats has one home:

| The difference is… | It goes in… | Example |
|---|---|---|
| A rule or number | the ruleset (data) | no bans; 3 chambers; a different cost cap |
| A rule about one character | ruleset character overrides (new, §5.7) | Traveler bannable, or only 1 per team |
| Whether something is shown | the screen config: disable a part | hide the step track; no cut-ins |
| How something is shown | a part option | grid filters by element and weapon; clock style |
| A new thing to show | a new display-only part, added to a region | a "series score" chip in the header |
| A new thing to do | a feature: state, actions, permissions and parts (§5.7) | a per-pick shot clock; a pick vote |
| A different arrangement, or a different core interaction | a new screen type, assembled from shared parts (§4.1) | a vertical stream layout; an auction draft |
| A new kind of stage | a new screen type, built from parts, registered once | group-stage standings |

A new screen type is only ever on the last two lines.

### 4.1 Modify an existing screen, or build a new one?

Changing an existing screen and building a new one are both legitimate. The line between them is drawn on purpose: only similar screens are modified, and not too far, because past a point bending a screen costs more than assembling a new one.

**Modify the existing screen (screen config)** when both are true:
- **The change fits the screen's regions.** Parts are switched off, added, reordered or configured inside regions the screen already has. Region sizes and placement stay as they are.
- **The core interaction is the same.** For Draft: two teams take turns filling steps from one shared character grid, with lock-ins and clocks. For Team Verification: each team arranges its picks into chambers and sets loadouts under caps. For Clear Times: run times and resets are entered per chamber.

Examples: no bans; more or fewer pick slots; no step track; a weapon filter on the grid; an extra info chip in the header; a shot clock beside the step banner.

**Build a new screen type** when either is true:
- **It needs a different arrangement:** regions that don't exist, or that sit or size differently. Examples: a vertical layout for a mobile stream; the grid at the bottom with picks across the top; three team columns.
- **It changes the core interaction:** an auction where teams bid instead of taking turns; simultaneous blind picks; a draft from separate pools per team.

A new screen type is still mostly assembly:
- It writes its own layout, and its own controller where the interaction differs.
- It reuses every shared part that still fits: pick cards, the character grid, team plates and clocks, cut-ins, the recap, the host bar.
- It is then available to any later format.

**Warning signs that a modification has gone too far,** and it should be a new screen:
- the screen config disables more than about half of the screen's parts;
- a format needs an option whose only purpose is to rearrange the layout;
- the controller grows branches like "if this format…".

### 4.2 What controls how the UI changes

When parts change, three things decide what the screen looks like, and each has a fixed job:

1. **The screen type's layout is fixed and owns the structure.** It defines the regions, where they sit and how big they are (CSS `grid-template-areas` and track sizes).
   - A region whose parts are all hidden isn't rendered, and its neighbours take the space. For example, with no ban bar, the board grows into the footer's height.
   - Formats can't change the layout. That is what keeps a modified screen recognisably the same screen.
2. **The format's screen config decides the contents.** It can only:
   - disable parts;
   - add parts to existing regions;
   - reorder parts within a region;
   - swap one part's component in place;
   - set part options.

   It can't create regions or resize them.
3. **The rules decide what each part shows.** A part reads the ruleset and the match: how many slots it shows, labels, and whether it has anything to show at all (`when`, §5.3).

Parts never size themselves from their neighbours; each fills the region it's placed in (§5.6). So adding or removing a part changes only the contents of its own region, and a region's other parts reflow inside it, for example spreading across the space a removed part leaves. The rest of the screen keeps its structure. The per-format test (§5.5) catches the one unsafe case: removing a part the rules still need.

## 5. Target architecture

### 5.1 A screen is a controller, parts and a layout

```
screens/draft/
  controller.ts      useDraftController(): state + commands (the logic that's in DraftScreen today)
  context.ts         DraftContext + useDraft()
  parts/             one file per part: TeamPlates.tsx, StepBanner.tsx, StepTrack.tsx, PickColumn.tsx,
                     Splash.tsx, CompleteBanner.tsx, GridTools.tsx, CharacterGrid.tsx, BanBar.tsx,
                     BonusBox.tsx, TeamActionBar.tsx, HostBar.tsx, CutInLayer.tsx, …
  parts.ts           the registry: id → { component, default region, order, when, requires, roles }
  layout.tsx         the regions and where they sit
  DraftScreen.tsx    ~40 lines: build the controller, resolve the format's config, render the layout
  draft.css          per-part styles + the layout's grid areas
```

The **controller** owns everything shared:
- the derived draft view;
- selection, hover, filter and search;
- the cut-in queue;
- role checks (`canAct`, `myTurn`, `mySide`);
- commands (`select`, `lockIn`, `undo`, `flipTwin`, `adjustClock`). Each command does the right thing per role: dispatch for the host, `room.send` for a team.

**Parts** take no props from the screen (only their options) and read `useDraft()`. A part therefore works in any region, and doesn't know which other parts exist. The keyboard shortcuts become a part too (`KeyboardShortcuts`, rendering nothing), so a format can drop them with the rest.

Today's logic moves into the controller nearly unchanged. Most of the work is moving code, not rewriting it.

### 5.2 Regions

Each screen type declares named regions. Its CSS places them with `grid-template-areas`, and a region with no visible parts isn't rendered, so the grid closes up. That fixes the positional-layout problem in §3.2.

Draft, for example:

```
header.T1 | header.center | header.T2        team plates · match label, step banner, step track
side.T1   | pane          | side.T2          pick columns · tools + grid (or complete banner)
footer                                       ban bar, bonus boxes
actions                                      team bar / host bar
overlay                                      cut-in (full), splash, toasts
```

`pane` has sub-regions (`pane.tools`, `pane.main`, `pane.overlay`), because the grid area is where formats are most likely to add things.

### 5.3 The part registry

```ts
interface PartDef<O = unknown> {
  id: string;                       // 'banBar'
  component: ComponentType<{ options: O }>;
  region: RegionId;                 // default region
  order: number;                    // default order inside the region
  defaults?: O;                     // default options
  /** Hide by itself when there is nothing to show (e.g. no ban steps). */
  when?: (ctx: DraftCtx) => boolean;
  /** Which viewers get it. Default: everyone. */
  roles?: ('host' | 'team' | 'broadcast')[];
  /** Ruleset problems this part solves; see §5.5. */
  provides?: string[];              // e.g. ['ui:bans']
}
```

The built-in parts of each screen type are listed once. The 7.2 Draft screen is simply "all of them, with defaults".

### 5.4 Format screen config

```ts
// in FormatDef
screens?: {
  draft?: ScreenConfig<DraftPartId>;
  verification?: ScreenConfig<VerificationPartId>;
  // …
};

interface ScreenConfig<Id extends string> {
  disable?: Id[];                                       // remove built-in parts
  options?: Partial<Record<Id, object>>;                // per-part options
  move?: Partial<Record<Id, { region?: RegionId; order?: number }>>;
  replace?: Partial<Record<Id, ComponentType<any>>>;    // swap one part's component, keep its place
  add?: { id: string; component: ComponentType<any>; region: RegionId; order?: number; options?: object }[];
}
```

Resolving a screen is a small pure function, `resolveParts(builtins, config, ctx)`, and easy to unit test:
1. Take the built-ins.
2. Drop the disabled parts.
3. Apply moves and replacements.
4. Append the added parts.
5. Filter by `roles` and `when`.
6. Group by region and sort by order.

Two possible formats:

```ts
// a format without bans: nothing to configure. The ban bar hides itself (when: no ban steps).
screens: {}

// a format that wants a calmer draft for streaming, and a weapon filter on the grid
screens: {
  draft: {
    disable: ['stepTrack', 'splash'],
    options: { gridTools: { filters: ['element', 'weaponType'] } },
  },
}
```

**Typing.** Built-in part ids are a union per screen type, so a typo in `disable` is a compile error. Format-specific parts are referenced by component, not by id.

### 5.5 Safety: a format can't hide what its rules need

Hiding the ban bar in a format whose rules have bans would let bans happen invisibly. So:
- Each ruleset feature declares what the UI must provide. For example, any ban step requires `ui:bans`; bonus tables require `ui:bonus`.
- Each part declares what it `provides`.
- **A test per format** resolves every screen config against the format's default ruleset and fails if a requirement has no visible part.
- The same check runs in Match Setup when the host edits the rules, as a warning ("this format hides bans, but the rules now have 2").

### 5.6 Styling

- Each part owns its CSS (or a block of the screen's CSS with the part's own class prefix). Each layout owns only `grid-template-areas` and sizes.
- The global tokens stay as they are (`--team-rgb`, `--el`, fonts, panel and button styles).
- Parts must not assume their neighbours. For example, pick cards shouldn't size themselves from the column's 19.5rem; they size from the container (a container query, or simply 100% width).

### 5.7 Extending behaviour: features

Display parts can be added freely. A part that *does* something new also needs match state, an action, rules for who may send it online, and maybe redaction. Today each of those lives in a closed switch or union. The behaviour layer turns them into pluggable **features**:

```ts
interface Feature<S = unknown, A extends { type: string } = any> {
  id: string;                                   // 'shotClock'
  /** Its slice of the match, stored at match.features[id]. */
  init(match: Match, rules: Ruleset): S;
  /** Its actions. Return null for actions it doesn't handle. */
  reduce(match: Match, state: S, action: A): { match?: Match; state?: S } | null;
  /** Online: which team requests it accepts, and how a request becomes an action (or a refusal). */
  team?: Record<string, (ctx: TeamCtx, req: any) => A | { refuse: string }>;
  /** Online: what a viewer may not see. */
  redact?(state: S, viewer: Viewer): S;
  /** Audit-log text. */
  describe?(action: A): string | null;
  /** Its parts, by screen type. */
  parts?: { [screen: string]: PartDef[] };
}
```

**Formats list their features** (`features: [bonusBans, twinFlip, shotClock]`), and the shared reducer runs each feature's `reduce` after the core.

**Migrate the existing behaviour into features one at a time,** each one checked by the existing tests. Good first candidates:
- bonus bans;
- the Traveler twin flip (already small and self-contained: `match.twins`, the `setTwin` action and request, and the flip button);
- clear-time notes and resets.

**Per-character overrides** become a ruleset field, `characterRules: { [id]: { bannable?, maxPerTeam? } }`. The draft lookup merges them over `characters.json` using the match's own rules, instead of one lookup made at startup (`state/useMatch.ts`, `authority.ts` `Deps.lookup`, and the grid's `unavailableReason` calls).

**The core stays core.** The draft log, clocks, sides and the stage machine remain plain `Match` fields. Features are for what formats vary, not for everything.

**Saves:**
- `match.features` is optional, and old saves have none.
- Each feature's `init` must cope with a match that predates it, like `migrateMatch` does now.
- `Match.version` stays 1 unless the core shape changes.

### 5.8 Flow from the format

The flow should come from `FormatDef.stages`, not from the reducer:
- Replace `startVerification`, `startClearTimes`, `announceWinner` and the "back" actions with `advance` and `goBack`. These move along the format's stage list.
- Each stage type declares `canEnter(match)` (e.g. "the draft is complete") and `enter(match)` (e.g. build the lineups).
- Buttons read their label from the next stage's name ("Continue to Team Verification").

This lets a format skip Team Verification, or put a new stage between Draft and Clear Times, without new actions. It's a moderate change to `match.ts`, with test coverage already in place.

### 5.9 Roles

Each part declares `roles`, and each controller exposes `can.*` flags (`can.lockIn`, `can.edit(side)`, `can.flip(side)`) computed once from `RoomContext`. This replaces the role checks scattered through each screen today. Host-only parts (the host bar, lock controls) become ordinary parts with `roles: ['host']`.

## 6. Worked examples

### 6.1 Disable only: a 7.3 format with no bans and its own Traveler rules
- Ruleset: a draft order with no ban steps, an empty bonus table, and `characterRules.traveler`.
- Screens: nothing. The ban bar and bonus box hide themselves, and the step track and recap draw what the steps say.
- New code: the format file. If character overrides already exist, that's all.

### 6.2 Extend: a per-pick shot clock (30 s per pick on top of the time bank)
- A feature, `shotClock`:
  - ruleset field `shotClockSeconds`;
  - state `{ startedAt }`, reset on each lock-in;
  - reducer: when it expires, either auto-skip or charge the time bank (a rules choice);
  - no new team requests.
- A part, `ShotClock`, in `header.center` after the step banner.
- Format: `features: [..., shotClock]`. The part comes with the feature, so there is no screen config.
- Draft2 count: 0.

### 6.3 A layout that really differs: a vertical broadcast layout for a mobile stream
- A different arrangement, so a new screen type (§4.1), e.g. `draftVertical`: one column of regions instead of three.
- It reuses the Draft controller (the interaction is the same) and every Draft part. Only the layout file and its CSS are new.
- A format chooses it by mapping its `draft` stage to `draftVertical`.

### 6.4 A new stage: group-stage standings between matches
- A new screen type, `standings`, built the same way (controller, parts, layout), with a stage entry and a feature holding the standings.
- After that, any format can include `standings` in its stages.
- This is the only case that builds a screen, and it builds it once.

## 7. Work plan

The sizes are rough guesses for one developer, to compare the phases with each other. They are not commitments.

| Phase | Work | Size | Verified by |
|---|---|---|---|
| **0. Safety net** | A Playwright script that walks a scripted match through every stage and role (local, console, team, broadcast) at 1920×1080 and 1280×720, saving screenshots. These scripts already exist in rough form from earlier checks, so this makes them a repeatable `npm run shots`. | S (≤1 day) | Run before and after each phase and compare. |
| **1. Draft screen** | Controller + context, one file per part, region layout with grid areas, the registry, `resolveParts` and its tests, `screens.draft` config in `FormatDef`. No visible change. | M (2–3 days) | Same screenshots; existing tests; new `resolveParts` tests. |
| **2. Shared helpers** | Move `teamLabel`, `chamberLineup` and similar out of screen files, into `src/ui/` or the engine. | S | Type check. |
| **3. Team Verification** | Same pattern. Drag-and-drop state and the pickers move into the controller; the team panel becomes parts (chamber column, cost badge, weapon tile, artifact tile, status, footer actions). | M (2–3 days) | Screenshots, drag test in Playwright. |
| **4. Clear Times + Winner** | Same pattern. The Enter-to-next-run focus chain lives in the controller. | M (2 days) | Screenshots. |
| **5. Setup** | Sections become parts (team cards, bonus bans, timers, online, rules). Formats then disable the sections that don't apply, e.g. bonus bans for a format with none. | S–M | Screenshots. |
| **6. Requirement checks** | `requires`/`provides`, a test per format, and the Setup warning (§5.5). | S | Tests. |
| *Later, when first needed* | | | |
| **7. Character overrides** | `characterRules` in the ruleset; the lookup takes the match's rules. | S | Engine and online tests. |
| **8. Flow from the format** | `advance`/`goBack`, stage `canEnter`/`enter` (§5.8). | M | Existing match tests, rewritten for the new actions. |
| **9. Features** | The `Feature` interface, `match.features`, a pluggable reducer, authority, protocol and redaction. Move bonus bans and the twin flip over first as proof. | L (4–6 days) | Existing tests must pass unchanged; new tests per feature. |

Phases 1–6 deliver "disable and configure anything, add display parts" with no risk to the online play or save files. Phases 7–9 deliver "add new behaviour" and should start with a concrete format that needs them, so the interfaces are shaped by a real case.

Coin flip, Prep and Lobby are small. Splitting them can wait until a format needs to change one.

## 8. Risks and how to contain them

- **Over-abstraction.** A layout system configurable for everything turns into a second, worse UI language. To contain it:
  - keep regions fixed per screen type;
  - one layout per screen type, and a different arrangement is a new screen type (§4.1);
  - keep formats in TypeScript, not JSON;
  - add an option only when a real format asks for it.
- **Hidden coupling between parts** (selection, cut-ins, focus, keyboard). It all moves into the controller, and parts never talk to each other directly. The keyboard handler is a part that reads the controller.
- **Re-render cost.** One context per screen re-renders every part on each match change; that's fine at this size. The ticking clock must stay inside its own part (`useNow`), as it does today, so a tick doesn't re-render the grid. If needed, split the context into "match" and "local UI".
- **Visual regressions.** There are no UI tests, so phase 0 comes first, and every phase is compared against its screenshots.
- **Online behaviour drifting from the screens.** Role checks live once in the controller (`can.*`), and the authority stays the final word. A part that shows a button the authority refuses is a bug that is visible, not a security hole.
- **Old saves.** Phases 1–6 don't touch the match. Phases 8–9 add optional data with defaults, following the existing `migrateMatch` pattern, and are tested with saved files from 0.1.3 and 0.1.4.

## 9. Decisions to make before starting

Settled: one layout per screen type; a different arrangement or core interaction is a new screen type assembled from shared parts (§4.1).

1. **Part ids:** keep the built-in ids as a typed union per screen (recommended), or as free strings?
2. **Features:** build the interface now (with phase 1), or wait for the first format that needs one (recommended)?
3. **Order:** Draft first (recommended, because it's the largest and most likely to vary), then Team Verification, then Clear Times?
4. **Online roles:** may a format hide a part from the host only (e.g. a team-only hint), or must the host always see everything on screen?
