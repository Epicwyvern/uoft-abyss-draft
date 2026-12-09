# Design guidelines

Status: **draft v2** (2026-12-03). Built up screen by screen during the UI/UX review. Rules marked **Open** are not decided yet. Every decision is logged at the end with the review item that produced it.

## 1. Identity

The app looks like a Genshin Impact menu used as a tournament broadcast: dark Abyss navy, cream and gold, the game's two fonts, the game's button and card shapes. It should look like something a person made for this game, not like a template.

- **Borrow the game's vocabulary, not the game's screens.** Shapes, colours and fonts the player already reads as "Genshin": the cream confirm pill with its ring, the cancel pill with its X, the rarity-gradient card with one rounded corner, the four-point star rule. Layouts are our own, built for a draft.
- **It is a stage first.** The broadcast and the host console are watched on a 16:9 screen, often from a distance. Legibility and clear state ("whose turn, what's locked") beat density.
- **No generic UI kits.** No Tailwind, component libraries or stock icon sets. Icons are drawn for the app (`components/GIcon.tsx`) or come from the game.

## 2. Words

Text is design. Every line on screen has to earn its place.

- **Say the specific thing.** "Cost cap 6 per chamber, 8 per team", not "Build your team under a cost cap". Numbers and names beat descriptions.
- **No filler sub-lines.** A button or card doesn't get a second line unless that line tells the user something they can't see (Continue's match name and stage: yes; "Choose a format, then set up the teams": no).
- **Don't restate what's implied.** A format picker doesn't need to say formats have rules; a tourney doesn't need to say it has two teams.
- **No generic kickers.** A kicker (the small gold line over a title) names something real (the format, the stage), or there is no kicker.
- **No ellipsis in labels.** The Genshin font draws `…` as centred dots that read as "loading".
- **In-progress text gets moving dots, not a typed `…`.** `<Waiting>Waiting for the host</Waiting>` (`components/Waiting.tsx`) adds three dots that pulse in turn (static under reduced motion).
- **Buttons say what happens.** "Start new", "Open file", "Clear and start new"; never "OK" or "Yes".

## 3. The stage (scaling)

`html { font-size: clamp(9px, min(0.8333vw, 1.4815vh), 48px) }`: 1rem = 16px on a 1920×1080 window and scales with the smaller of width/1920 and height/1080. Every size is in `rem`, so a layout is one fixed 16:9 composition at any resolution.

- **The app always runs at 16:9.** Design at **1920×1080**. The floor is **1280×720**.
- Size everything in `rem` (or `em` inside a component). No `px` except 1–2px hairlines.
- **Windows display scaling is covered by the same maths.** At 125% or 150% the browser reports a smaller window, the stage shrinks to fit, and each CSS pixel is drawn with 1.25–1.5 device pixels. The result is the same physical size as 100%, only sharper. Measured: 1080p at 150% and 720p at 100% both give 1rem ≈ 9.4px (with browser chrome).
- **The real worst case is a 720p screen in a browser window:** 1rem ≈ 9.4px. So:
  - Nothing anyone must read is smaller than **0.8rem** (about 7.5px at the worst case, 12.8px at 1080p).
  - Anything a broadcast viewer must read is at least **0.95rem**.
- Check every screen at 1920×1080 and at 1280×635 (720p minus browser chrome).

## 4. Colour

All colours live as tokens in `:root` (`src/styles.css`). Use the token, never the hex.

| Role | Tokens |
|---|---|
| Surfaces, darkest to lightest | `--void`, `--bg`, `--inset`, `--panel` / `--panel-solid`, `--panel-2`, `--panel-3` |
| Lines | `--line` (default), `--line-2` (stronger), `--line-gold` (featured) |
| Text | `--text` (body), `--muted` (secondary), `--faint` (disabled, hints), `--on-cream` (text on cream buttons) |
| Brand accents | `--cream`, `--cream-2`, `--gold`, `--gold-hi`, `--amber`, `--accent` |
| Status | `--danger`, `--ok` |
| Teams | `--t1` / `--t1-deep` (blue), `--t2` / `--t2-deep` (red) |
| Rarity | `--r5`, `--r4`, `--r3`, gradients `--r5bg` … `--r3bg`, glows `--r5glow`, `--r4glow` |
| Elements | `--Pyro`, `--Hydro`, … `--Omni` |

- **Gold means "featured or interactive", not decoration.** Kickers, the star rule, featured borders, links, icon discs.
- **Team colours mean a team.** Never use blue or red for anything else.
- **Errors are never colour alone.** `--danger` is close to Team 2's red, so an error always comes as a notice (§7) with an icon and a label.

**As built (audit):** about 70 raw hex values and about 40 distinct `rgba()` values outside `:root`, mostly tints of `--void`, `--panel` and `--gold` at different alphas, plus hover shades (`#fff8ea`, `#fffaf0`, `#fff3ef`) and a reddish family in the draft (`#ff5a4a`, `#ff6e5f`, `#ff8a7c`, `#ff9a8c`). **Open:** name the repeats (scrims, hover-cream, ban-red) as tokens.

## 5. Typography

Two fonts, both subsets of the game's own (see `docs/ASSET_SOURCES.md`):

- `--font` (Genshin, HYWenHei): everything.
- `--font-display` (Genshin Drip): display headings only, the uppercase "SP✦RAL" look. Drip has letters only, so digits and punctuation come from the main font. The main font's digits are taller (about 81 units against Drip's 70) and sit about 0.05em below the baseline. Two layers fix that:
  - a second `@font-face` for 'Genshin Drip' that maps those characters to the main font at `size-adjust: 86.4%` (right height everywhere);
  - **`<DisplayText text="…" />`** (`components/DisplayText.tsx`), which wraps each non-letter run in `.dd` to lift it onto Drip's baseline. Use it for any display text that can contain digits or punctuation (format names, dialog titles).

**Both fonts have a single weight.** `font-weight` does nothing. Hierarchy comes only from **size, colour, case and letter-spacing**. Never design a state that depends on bold. A `<b>` is a colour change (see the notice label).

Recurring patterns:

| Pattern | As built |
|---|---|
| Hero title (main menu) | display, 5.4rem, cream, soft blue glow, one line |
| Screen title (`.screen-head h1`) | display, 3rem, cream, gold glow |
| Dialog title (`.g-modal-head h2`) | display, 1.7rem, cream |
| Kicker | gold, uppercase, 0.75–0.95rem, letter-spacing 0.2–0.4em |
| Section label (`.sp-head b`, `.g-compare dt`) | gold, uppercase, 0.78–0.8rem, letter-spacing 0.18em |
| Body | 0.95rem, `--text` |
| Secondary | 0.85rem, `--muted` |
| Fine print | 0.8rem minimum (§3) |

**Type scale (decided).** Tokens in `:root`. New and reviewed CSS uses them; the rest of the app moves over screen by screen (the audit found about 60 distinct sizes, many near-duplicates such as `.8 / .82 / .85`).

| Token | Size | Use |
|---|---|---|
| `--fs-xs` | 0.8rem | fine print, sub-labels, section labels |
| `--fs-sm` | 0.85rem | secondary text |
| `--fs-md` | 0.95rem | body, buttons |
| `--fs-lg` | 1.2rem | big buttons, section heads |
| `--fs-xl` | 1.5rem | panel titles |
| `--fs-2xl` | 2rem | card titles |
| `--fs-3xl` | 3rem | screen titles |
| hero / numerals | free | the main-menu title, clocks, winner totals: one-offs on purpose |

## 6. Space, shape, depth, motion

**Spacing (Open).** About 40 distinct `gap` values and no scale. Proposed: 0.25, 0.5, 0.75, 1, 1.5, 2, 3 rem as `--sp-1` … `--sp-7`.

**Layout.** The main menu and the format picker centre their content vertically on the spiral's eye. Settings and working screens (setup, draft, verification…) start at the top.

**Radius.**

| Shape | Use |
|---|---|
| `999px` pill | every button, chips, segmented controls |
| `50%` | discs (icon discs, the confirm and cancel marks), avatars |
| `--radius` (0.375rem) | panels, cards, inputs, dialogs, notices |
| Card corner (`.4rem .4rem 1.4rem .4rem`) | character and item cards, the game's one-rounded-corner card. Written three slightly different ways today. **Open:** make it a token. |

`--radius-lg` is defined and never used. Seven other one-off radii exist.

**No accent stripes.** No coloured bar down one edge of a panel, card, quote or notice (`border-left`, `inset 0.2rem 0 0` shadows, edge `::after` bars). They don't belong to the game's look. Team ownership is already clear from layout (Team 1 left, Team 2 right) and the team-tinted gradients. All existing ones were removed (team plates, pick slots, Clear Times player cards, the cut-in quote, the bonus-ban summary, notices).

**Stars and diamonds.** A four-point star (the gold sparkle's shape) marks a status or a headline fact: Complete / Incomplete, Joined → Ready, the broadcast window open, the segmented control. Grey when off, gold when on (green for ready); it pops in as it lights. A small gold diamond is only for secondary bullets: the "why" note on a detail card, lists of facts under a headline.

**Depth.**

| Level | Look |
|---|---|
| flat | 1px inset `--line` |
| raised | `--line` + `--shadow` |
| featured | `--line-gold` + `--shadow` |
| dialog | `--panel-solid`, `--line-gold`, a second hairline 0.3rem inside the edge (the game's double frame), over a blurred dark scrim |

**Motion.** `--ease-out` for anything entering. Durations range freely from 0.1s to 0.8s today. **Open:** duration tokens (proposed `--dur-fast` 0.15s for hover and press, `--dur` 0.3s for state changes, `--dur-slow` 0.6s for reveals), and a rule that every animation has a reduced-motion fallback.

**Tweening.** Motion (`motion`, and `motion/react` in the app) runs anything CSS transitions can't do cleanly: heights to and from auto, values that slide in the direction they changed, shape morphs. Lists update in place instead of being rebuilt, so every animation starts from what's on screen and can be interrupted.

## 7. Components

### Buttons (`src/styles.css`, "buttons"; glyphs in `components/Glyph.tsx`)

**Buttons are always cream; dark is for controls.** Toggles, segmented pickers, sliders, inputs and read-outs sit on dark surfaces. A button never does. There are two kinds:

| Kind | Look | Use | In the game |
|---|---|---|---|
| **Action pill** (`button.primary`, `.cancel`, `.danger`, `.action`) | cream pill, a dark disc (`#2f3036`) at the left edge holding a coloured mark, the label in dark ink centred in the rest | anything that does something: a screen's actions, a dialog's answers, menu choices | Confirm, Cancel, Refine, Destroy, Description, Quick Setup |
| **Icon button** (`button.round`) | a cream rim round the same dark disc and coloured mark (`<Glyph>`, the disc 76% of the button), no label; `title` and `aria-label` say what it does | the return arrow on a view one level down | the back arrow, the close X, the character list (the game's are plain cream with a dark glyph; ours carry the colour code, our own decision, MM-22) |

**The colour code.** The mark's colour says what pressing a button does, pill or icon button:

| Colour | Means | Mark | Class | Examples |
|---|---|---|---|---|
| Yellow (`--amber`) | **forward**: accept, advance, start | the ring (Confirm, the game's own) or a yellow glyph | `.primary`, or `.action` + `<Glyph tone="forward">` | Continue, Start the match, Lock in; Start a draft (star) |
| Green (`--action`) | **help**: a useful option that commits nothing | a green glyph | `.action` or `.round` + `<Glyph>` | Load a draft, Settings, Rules, Test a line |
| Blue (`#6fb6ec`) | **back out**: cancel, go back; nothing changes | the X for Cancel (only blue is ever an X); the back arrow for going back | `.cancel` (X), or `.action` / `.round` + `<Glyph name="back" tone="cancel">` | Cancel in a dialog, Not ready; Main menu, Back to setup, the corner return arrow |
| Red (`#ff7a6b`) | **destroy**: throw something away | a glyph for what's lost (the bin) | `.danger`, or `<Glyph tone="destroy">` | Reset draft, New match |

- Any yellow mark means going forward. The ring is the game's Confirm. A yellow glyph is a forward option that isn't a confirmation, such as starting something new. Yellow glyphs play the confirm sound.
- The ring is never decoration. A list of choices has at most one ring, and may have none (main menu with no match in progress).
- A button's mark never changes with the state of the page.
- **Back out is one colour.** Cancel and back are both blue. The X answers "no" (Cancel, in a dialog, beside Confirm's ring, as in the game); the back arrow goes somewhere you've been. Red never uses an X (it's the bin), so an X never reads as destroy (MM-29).
- **Glyphs** are flat, filled silhouettes in one colour, about 58% of the disc, with no outline and no inner detail. Use one glyph per meaning: star = new, page = file, party = the match or a team, play = hear it, bin = throw away, two passing arrows = swap, heart = thanks, sliders = settings, X = close, box-arrow = opens in a new window or tab (the broadcast window, links out of the app). Where a button goes is told by its glyph, not its colour: opening something elsewhere commits nothing, so it stays green.
- **Sizes:** discs are 1.8rem (2.4rem on `button.big`). Pills are 2.5rem tall (3.2rem big; 3.6rem on the main menu), padded 1.4rem on the right. Icon buttons are 2.6rem (3rem as the corner return arrow, `button.round.corner`). Dialog footer buttons are at least 9.5rem wide.
- `button.big` takes an optional `<small>` sub-line (0.8rem), centred under the label.
- **Being replaced:** the dark default and `ghost` buttons, and line icons (`GIcon`) on buttons. Each moves to one of the two kinds as its screen is reviewed. `button.link` (gold text) is a link inside a sentence, not a button.
- Focus: `2px solid --gold-hi` outline, offset 2px, on `:focus-visible`. Never remove it.
- Disabled: opacity 0.4 (0.45 on action pills). **Open:** one value.

### Headers

`.screen-head`: kicker (only if it names something, §2), display title, star rule (`.g-rule`), optional meta row.

### Going back (MM-30)

Two kinds of back, told apart by whether they carry a label:

| | Looks like | Where | Means |
|---|---|---|---|
| **Labelled** | a blue back-arrow action pill naming the destination ("Main menu", "Back to setup") | the footer, bottom left, across from what moves forward | **leave this step** for another screen. The label says where you land, because you can't see it from here. |
| **Icon only** | the blue back arrow as an icon button (`button.round.corner`) | top right | **return** from an extended screen to the screen it extends. You know where that is, so there's nothing to name. |

- **An extended screen** isn't a step of the match: a bridge between steps or a place to configure something. Match Setup's Rules; the main menu's format picker and Settings.
- **A step** is its own screen: Match Setup, the Connection Check, the coin flip, the draft…
- **Extended doesn't mean it slides.** Only Rules slides down from the overview, because it holds more of the same screen (§6, animation as navigation). The format picker and Settings simply replace the menu, their content rising in as the menu's does.
- The top-right corner is kept for the return arrow: no other corner tool goes there (MM-24's clash with Settings ended when Settings became a menu choice).

### Dialogs (`components/Modal.tsx`)

- **No native `alert` / `confirm` / `prompt`.** They show the site address, can't be styled, and break the look on a captured window. Use `askConfirm({ title, body, confirm })`, which returns a promise of true or false.
- Layout: display-font title, star rule, body, then **Cancel (left) and Confirm (right)**, as in the game. Escape and a backdrop click cancel. Focus goes to Confirm and returns on close.
- Titles are short questions ("Replace saved match?"). When a confirm replaces one thing with another, show both with `.g-compare` (Opens / Replaces).

### Notices (`.g-notice`)

A message the user has to read is the game's toast: a dark band that fades out at both ends, centred text, an icon and a coloured label: `<b>Couldn't open that file.</b> This isn't a match file.` `.g-notice.error` uses `--danger`. No box, no border, no stripe.

- **A notice never moves the layout.** It sits in reserved space or is positioned over empty space (the main menu's hangs below the buttons with `position: absolute`).
- **Open:** the draft's inline confirm (`.problem` text in the bottom bar) and other bare `.problem` text get reviewed per screen.

### Toggles

Every checkbox is the game's toggle (CSS on `input[type='checkbox']`, no markup): a dark pill track with a pale knob; on, the track turns cream and the knob dark. Pair it with an On / Off word when the label alone doesn't say which state is which. Radio groups are segmented controls (below).

### Segmented control (`.seg`)

The app's radio group: a choice between a few named options, all visible at once. Designed in the Match Setup review (Local / Online). Built as `components/Seg.tsx` (`seg.css`).

- **Track:** a dark pill (`rgba(9, 11, 23, 0.62)`) with a 30% cream hairline and 0.25rem padding. The options share the width equally, so the switch balances around its middle.
- **Thumb:** a cream pill under the chosen option, inside the track, and a gold four-point star fixed on the line between the options. At rest the pill's inner end stops flat under the star, so the star's outer half is the pill's edge, pointing at the option you'd switch to. The star is the pill's full height (its points touch the pill's edges) and has the sparkle's gradient (`#f6e1aa` to `#d4ab62`).
- **Trail:** up to two smaller, fainter stars run back into the chosen pill (78% size at 50% opacity, then 56% at 25%): the game's value-bar motif. Only stars that fit between the main star and the label are drawn, so a narrow switch shows one or none.
- **Labels** sit toward the outer ends (inner padding about twice the outer), leaving the middle to the stars. The chosen label is dark ink; the others are `--muted`.
- **Switching (0.6 s):** the pill eases across without overshoot and slides through the star. An end is flat under the star and rounds off gradually with distance from it, the same leaving as arriving, so the pill peels away and docks flush with no gap or notch beside the star. The trail folds into the star, rests behind it a moment, then fans out on the new side. The star pulses gold in step with the trail: the light grows as the trail folds in, peaks exactly when the trail is hidden behind the star, and fades as it fans out. A star with no trail (too narrow) pulses on a timer instead, peaking as the pill sets off and fading by 0.9 s. Nothing grows past the track.
- **Sound:** toggle.
- **Open:** more than two options. Settings steps the voice language in a row instead; the draft's sound menu still uses the old pill picker, to be decided when the draft is reviewed.

### Settings rows

A list of settings in the style of the game's settings screen (`SettingsList` in `components/SettingsRows.tsx`, `settings.css`). First used for Match Setup's Rules. Every list of settings uses it, including the planned Settings screen.

- **Group heading:** plain white words, normal case, `--fs-xl` ("Draft", "Bonus bans"), like the game's "Controls" and "Camera".
- **Row:** a cream pill (`rgba(236, 229, 216, 0.88)`, 3.3rem tall, fully rounded) with the setting's name in dark ink at `--fs-lg`. Rows sit 0.45rem apart.
- **Value area:** the right 24rem of the row. A warm gradient from clear to `rgba(196, 164, 104, 0.32)`, the gold sparkle at its start, and the value centred between two dark triangle arrows. Arrows grow (1.2×, gold) on hover, shrink when pressed, and dim to 20% at either end of the list.
- **Selected:** hovering selects a row. It brightens, gets the game's white ring breathing slowly (2.6 s), and its sparkle twinkles.
- **Changing a value:** the old value slides out the way the arrow points and the new one springs in from the other side. A value that changes because of another setting rises into place instead.
- **Decided by another setting** (Goes to, Joker and Extra bans while Bonus bans is Auto): the row stays in place, turns a greyer cream, loses its arrows, and a small tag beside the name says why ("Auto").
- **Not part of this kind of match** (Online settings in a local match): the whole group closes, its height tweened and its rows fading out where they stand, bottom row first, and opens the same way. Only the height is clipped, so no row is ever cut off at the sides. Dim when another setting decides it; hide when it belongs to the other mode.
- **Slider rows** (volumes): the value area holds a thin track, gold up to a **four-point star knob**, and the number after it. Drag anywhere on the bar; the arrows still step it to the next multiple of 10. While dragging, the number and the card follow the pointer without sliding. Decided by another setting, the track and knob go grey (MM-34).
- A **detail card** next to the list explains the selected setting (below).
- Mouse first: no key hints on screen. Arrow keys still work.

### Detail card

A read-only card in the style of the game's item card: a dark title band over a cream body (`DetailCard` in `components/SettingsRows.tsx`).

- **Band:** gradient `#363d50` → `#4b5270` → `#66667d`, with a large faint four-point star at the right and a 0.15rem gold line underneath. A gold kicker (normal case) sits over the title, which is white at `--fs-2xl`.
- **Body:** `#ece5d8` with dark ink. A large value with the sparkle before it, the description in `#4f566b`, and at the bottom, above a hairline, a brown note saying why, when there's something to add.
- **Motion:** a new subject slides its title in and the body follows. When the same subject changes, only the part that changed moves.
- **One action, at most:** a card may hold a pill for doing something about its subject, under the description (Settings' **Test a line**, with Pierro's caption beside it). The pill gets a firmer shadow on cream.
- **Used by:** the Rules and Settings explanations, Settings' credits card, the Replace saved match? cards (the teams on the band; the step and format on cream), and the Connection Check's team cards: the team name on the band; the roster and the Joined → Ready track (four-point stars, gold for joined, green for ready) on cream; the host's link tools on a dark band underneath.
- **Not for forms.** Anything editable keeps dark fields, so it still reads as something to type into. Match Setup's team cards stay as they are until the Connection Check, where they become detail cards.

### Settings (`screens/MenuSettings.tsx`)

A main-menu choice (green sliders, like Rules) that opens a screen laid out like Rules, returning from the corner arrow: settings rows on the left; on the right, the card explaining the selected setting and, under it, the credits card. It replaces the old dialog so new options are only more rows (MM-32, MM-33).

- **Audio** (the game's own group name): Voice lines (On / Off), Voice language, Voice volume, Interface sounds (On / Off), Interface volume. With Voice lines or Interface sounds Off, the rows under it dim with an "Off" tag, as Auto does in Rules.
- The voice rows' card holds **Test a line** (MM-35).
- **Credits card:** a detail card, "About" over the app name; the logo, Made by, Source on GitHub and the version on cream, and the sources as the card's note.
- **Card text says what you can do** ("Choose whether or not character voice lines play during pick and ban.", "Set how loud…"). The on/off rows' note says the setting is per device, which matters online: each team and the broadcast keep their own.
- Everything here is per device and never saved with a match. The app name, kicker, repo and author are data in `PRESENTATION.app` (`config/presentation.ts`).

### Sounds (`audio/sfx.ts`)

The game's own UI sounds (sources and ids: ASSET_SOURCES.md). Few and quiet, like the game's menus. One listener on the document gives every button its sound from its class, so no component wires sounds by hand:
- `button.primary` → confirm;
- a choice that isn't available (`.unavailable`: a banned, taken or over-cost character) → invalid;
- a checkbox → toggle;
- anything else → click, Cancel and Close included;
- tiles in a grid that isn't yours to use (`.grid.readonly`, the other team's turn) → silent;
- a dialog opening → open;
- a failed file load → invalid too: the app has one "no" sound.

Two moments get their own sound: Lock in plays the item-equip sound (`data-sfx="lock"`, the draft's big moment), and the running team's time bank dropping to 10 s plays the clock (`PRESENTATION.sfx.clockWarnSeconds`).

Prep Time uses the game clock's own three: the clock opening as the screen opens, the time-change confirm as the timer starts (every client), and the clock closing as the screen is left. Its buttons that start something are `data-sfx="none"` so the confirm isn't doubled.

`data-sfx="none"` silences an element and `data-sfx="<event>"` overrides the guess. Volume and on/off are per device (Settings). 100 on a slider is `maxGain` in `PRESENTATION.sfx` / `.voice`, not full scale. No hover sounds: they were tried and dropped as too much for a screen people browse for minutes.

### Favicon

`public/favicon.png`: the game's Spiral Abyss map icon (64×64, from the Genshin wiki's `UI Spiral Abyss.png`; Enka, Yatta and the texture repo don't have it). Bundled, not hotlinked: it's app chrome, not game data.

---

## Review log

Verdicts: **changed**, **kept**, or **open**.

### Main menu and format picker (screens/MainMenu.tsx, menu.css)

| # | Finding | Verdict |
|---|---|---|
| MM-1 | Menu labels started at two different x positions (ring on the primary only). | **changed:** every choice has a 2.4rem disc; the primary's is the ring, the others carry an icon (play, plus, file). |
| MM-2 | Primary hover was nearly invisible. | **changed:** strong white halo plus warm glow (also on cancel and danger). |
| MM-3 | "TOURNAMENT DRAFT" kicker says nothing. | **changed:** kicker "Genshin Impact", title stays "Spiral Abyss Draft" (both in `PRESENTATION.app`). |
| MM-4 | Load error: small red text on the busy background, and it pushed the layout up. | **changed:** `.g-notice.error` as a toast band, absolutely positioned under the buttons. The first version (a panel with a red left edge) was rejected, which led to the no-stripes rule (§6). |
| MM-5 | Native `confirm()` in 3 places. | **changed:** `askConfirm` dialog (main menu, format picker, winner screen). The user had never seen the native ones; the in-app dialog stays. |
| MM-6 | Format picker pinned to the top; card too tall; filler copy. | **changed:** centred like the main menu, thinner card, "Rules: … adjustable in Draft Setup" removed, facts cut to cost caps and reset penalty, summary shortened. |
| MM-7 | Fixed 16:9 stage on other aspect ratios. | **decided:** 16:9 only, 720p floor; display scaling is covered (§3). Text-size floors added. |
| MM-8 | Format card has no explicit "start" affordance. | **kept:** a single selectable card is clear enough. |
| MM-9 | `…` renders as centred dots. | **changed:** dropped from "Load a draft"; in-progress text uses `<Waiting>` (8 places). |
| MM-10 | "7.2" in Drip headings fell back to a larger main-font digit, sitting low. Format card too wordy. | **changed:** digits at 86.4% and lifted 0.052em (`DisplayText`); format name 1.7rem; summary at `--fs-sm` (final wording in MM-13); reset fact "Resets past a player's third add +10 s to the total" (from the ruleset). |
| MM-11 | No settings, version or credits. | **changed:** Settings dialog (voice, sounds, about); favicon is the Abyss map icon. |
| MM-12 | "Main menu" back buttons were invisible until hover (`button.ghost`). | **changed:** back buttons are default buttons; `ghost` now has a visible resting pill. |
| MM-13 | Format card reused the Abyss art behind every screen; summary could say more. | **changed:** art is the top of the tournament's announcement poster, title and dates included (`src/assets/formats/abyss72-poster.webp`), in a 19rem column; text spaced out (gap 0.7rem, bullets 0.45rem apart). Chosen over a full-width banner layout and a figure-only crop: the user reuses the announcement art on purpose, even though its type and small details don't follow this guideline; summary "Snake draft with a points system to determine extra and joker bans alongside the usual cost system. Teams of 2 for each chamber compete to clear Floor 12 the fastest." |
| MM-14 | The confirm ring was too thick and too far out compared with the game's. | **changed:** ring at 37–47% of the disc radius (`closest-side` gradient). |
| MM-15 | Continue showed for any saved match, even an empty Draft Setup, so a draft always looked in progress. | **changed:** Continue only for a match with something typed or past setup (the rule that already decided when to ask before replacing). |
| MM-16 | The secondary menu buttons were dark outlined pills with line icons; the game puts its other actions in the same cream pill as Start, with a filled green glyph (Party Setup's Quick Setup). | **changed:** `button.action` + `<Glyph>` (spark for Start a draft, page for Load a draft); added to the button family above. |
| MM-17 | Start a draft switched to the ring when there was no match to continue, so its mark changed with the page's state. | **changed:** Start a draft always has a yellow star; yellow means forward. Colour code for marks added (yellow forward, green side action, blue leave, red destroy). |
| MM-18 | Continue's sub-line wrapped onto two lines at 1080p, splitting "Draft Setup". | **changed:** one line; only the match name is shortened (…), and only when it doesn't fit. The format and step always show; the full line is in the tooltip. Menu buttons widened from 36rem to 40rem, the width of the gold rule above them, so default names fit. |
| MM-19 | Settings' Close: the disc sat inset from the pill's edge, because dialog buttons are wider than their label and the content was centred as a group. Is blue right? | **changed:** dialog buttons keep the disc at the left edge and centre the label in the rest. **Kept blue:** closing Settings leaves without changing anything (settings apply as you set them), which is what blue means. |
| MM-20 | The blue X was bigger and heavier than the yellow ring, plain to see side by side in Replace saved match?. The red X's disc was also smaller (1.6rem) than the others. | **changed:** both Xs 40% of the disc (the ring is 47%) with a thinner stroke; every disc in the family is 1.8rem (2.4rem on `big`). |
| MM-21 | Settings (corner) and Test a line were dark pills, and the guideline split buttons into cream and dark by importance. The game has no dark buttons (Refine, Party Setup, Artifacts, a character's screen and a dialog): they're always cream, and dark is for toggles, pickers and read-outs. Red Destroy uses a bin, not an X; labels are centred; back and close are icon buttons, not blue pills. | **changed:** two kinds, action pill and icon button, with the colour code on action pills only. Settings is an icon button; its dialog closes from a corner X (supersedes MM-19's blue Close); Test a line is a green action pill; `button.danger` has a red bin and a dark label; action-pill labels are centred, the main menu included. Dark default and `ghost` buttons are replaced screen by screen. The game's text-only and icon-and-text pills were left out to keep to two kinds. |
| MM-22 | Icon buttons were plain cream with a dark glyph, as in the game, so Settings and the dialog's close carried no meaning. Compared: plain cream; a dark disc alone; a cream rim round the dark disc. | **changed:** the cream rim round the action pill's dark disc and coloured mark (picked by the user), so every button follows the colour code: Settings green, close blue. Blue now covers all backing out (cancel, close, back). A deliberate step away from the game's plain icon buttons, for one mark language everywhere. |
| MM-23 | Replace saved match? ran both matches together as two sentences ("Team A vs Team B, 7.2 Spiral Abyss Tourney, at the winner screen"). | **changed:** a wider dialog (46rem) with two cards, the saved match, an arrow, then what replaces it: match label, teams, format with its 2 VS 2, stage. |
| MM-24 | (Superseded by MM-30.) The format picker and Draft Setup still had the old dark "Main menu" back button. A blue return arrow in the top-right corner was tried on the format picker and dropped: it sat exactly where Settings is on the main menu, so the change of screen didn't show. | **changed:** the format picker, a step you can back out of, ends with a blue **Cancel** pill under its cards. Draft Setup has the corner arrow for now; decided in its review. |
| MM-25 | The format card never said how many players a side, the first thing to know about a format. A boxed tag in the display font was tried and looked out of place. | **changed:** "2 VS 2" in the stages line's own style, louder: bold, `--fs-lg`, `--gold-hi` with a soft glow, then a gold diamond before the stages. From the ruleset's `playersPerTeam`; also on the Replace cards. |
| MM-26 | The picker's Cancel sat tight under the card, and every action pill ran long on the right (the empty `::after` that centres the label added a gap of its own). | **changed:** Cancel 1rem lower; the `::after` cancels its gap and pills pad 1.4rem on the right (was 1.6rem). |
| MM-27 | The Replace cards said where a match was as a sentence ("At the winner screen") and ran the teams into the sentence. | **changed:** the step instead ("Step 7 of 7 · Winner", from the format's `stageTitles`), and the two team names in columns with "vs" between, cut short (…) when too long, whole on hover. Players were tried and dropped: stored matches will always have real team names. |
| MM-28 | Stars now mark statuses and headline facts, diamonds only secondary bullets (§6). The card's top line also ran on into the stages ("Draft · Team Verification · Clear Times"). | **changed:** the top line holds only what kind of match it is: players a side and the game mode ("2 VS 2 ✦ SPIRAL ABYSS"), both at the old "2 VS 2" emphasis, a four-point star between. The mode is the format's `endgame` (data); the stages line (`tagline`) is gone. The diamonds on the facts stay. |
| MM-29 | Labelled back pills ("Main menu", "Back to setup") drew the cancel X, but leaving a step cancels nothing: the match stays saved. | **changed:** they carry the blue back arrow. The X stays on Cancel: it's the game's Cancel beside Confirm's ring, and red never uses an X, so it doesn't read as destroy. |
| MM-30 | The format picker ended in a centred Cancel pill, while Match Setup leaves for the same place from a labelled pill in its footer. | **changed:** the picker extends the main menu rather than being a step, so it returns from the corner arrow. Labelled pills leave a step; the icon-only arrow returns from an extended screen (§7, Going back). Supersedes MM-24. A slide down from the menu, like Rules, was tried and dropped: only Rules needs it. |
| MM-31 | Should the format card take the detail-card look? | **kept** dark: detail cards are read-only, and a cream format card would read like the Rules explanation. |
| MM-32 | Settings was a cramped dialog (the language picker at 0.78rem, under the floor), opened from a corner button. | **changed:** a main-menu choice that opens a screen laid out like Rules, extending the menu; the corner is free for the return arrow. |
| MM-33 | What Settings holds. | **changed:** everything the dialog had (voice on/off, language, volume, test line; interface sounds on/off, volume; credits), as rows in one Audio group. The point is room to grow: a new option is a new row. |
| MM-34 | Volume needs a slider; rows only stepped. | **changed:** slider rows, the knob a four-point star (§7, Settings rows). |
| MM-35 | Where Test a line and the credits go. | **changed:** Test a line on the voice rows' card, with room for Pierro's caption; the credits in their own detail card under it, chosen over a strip at the bottom. |
| MM-36 | Replace saved match? used dark boxes. | **changed:** detail cards: the kicker and the teams on the band; the label, the step's title (sparkle) with "Step n of 7" under it, and the format on cream. |

### Match Setup follow-ups (screens/MatchSetup.tsx, setup.css)

| # | Finding | Verdict |
|---|---|---|
| MS-1 | The match label sat tight on the team cards, though the rules pill below them stands apart. | **changed:** 2.2rem more space under the label (setup only; the Connection Check keeps its tight title), and the field a size up (1.45rem text, 52rem wide). |
| MS-2 | Four-digit points were cramped in the points column. | **changed:** the column is 9.5rem (was 7.5rem); 9999 PTS fits with room. |

### Coin flip (screens/CoinFlipScreen.tsx, components/MoraCoin.tsx)

| # | Finding | Verdict |
|---|---|---|
| CF-1 | The coin was a drawn gold disc with a star and "Heads"/"Tails" written on it. | **changed:** the game's Mora icon (hotlinked) on both faces. Heads is the face as struck; tails is the same face turned over, knot down, so its light falls from below and the knot reads as sunken. Tried and dropped: a Zhongli bust on heads (looked pasted on), and gold against jade, antique or both. Letters on the coin were ruled out. Each call shows a small coin face beside "Calls Heads" so the faces are learnt on the spot. |
| CF-2 | The flip was a flat 1.4 s turn, and only the host saw it: team links and the broadcast got a short turn when the result arrived. | **changed:** the table spin, chosen from four prototypes (toss, table spin, snap, hang time): it spins on its edge, slows, drops flat with a wobble, and a gold ring echoes outwards as it lands (taken from snap). The coin has a real edge and per-frame shading. The result is sent at once and every client plays the spin; the winner shows when the coin lands. Timing in `PRESENTATION.coinFlip`. |
| CF-3 | Host controls sat on the stage under the coin, so the stage changed shape for teams and the broadcast. | **changed:** a footer like Match Setup's: Back to setup bottom left; the tools and the one forward action bottom right. The stage holds only the teams, the coin and what happened. |
| CF-4 | The bottom third was empty and the coin sat above the spiral's eye. | **changed:** the coin is 15rem and centred in the eye. |
| CF-5 | Re-flip, Set sides manually and Back to setup were the old dark pills. | **changed:** Back to setup is the blue back-arrow pill; the tools are green action pills. |
| CF-6 | Re-flip before the flip silently reshuffled the faces. | **changed:** Re-flip shows only once the coin has been flipped, keeps the faces and flips at once. |
| CF-7 | Re-flip after the side choice threw it away without asking. | **changed:** "Flip again?" asks first, only when sides are set. |
| CF-8 | The Flip coin button changed to "Flipping" with dots while the coin spun. | **changed:** it stays Flip coin, disabled. |
| CF-9 | The forward action moved around the screen. | **changed:** one slot, bottom right, the screen's only ring: Flip coin, then Continue to prep time (off until sides are set). |
| CF-10 | The side choice was two small pills, both with the ring. | **changed:** two side cards (detail cards, the band in the team's colour) either side of the coin, Team 1 left and Team 2 right. Clicking one chooses it, so no ring; the white selection ring on hover. |
| CF-11 | "Left side · bans first" was typed in, and Team 2's card only said "Right side". | **changed:** built from `draftOrder` (`draftRounds`): "Bans and picks first in round 1" / "… in round 2". Left and right go: the cards' places say it. |
| CF-12 | Sides chosen showed as two coloured sentences. | **changed:** the teams trade places if needed (Motion layout) and gain "Team 1" / "Team 2" in their team's colour, and the line under the coin says "Liyue Harbor takes Team 2". |
| CF-13 | Set sides manually opened a row of dark pills with no sign it was open. | **removed** (asked for by the user): no way to set sides without a flip. The host can still choose a side for the winner. |
| CF-14 | The call panels were dark boxes. | **changed:** no cards (asked for by the user). Each team is its name with its coin face under it, large (4.6rem), and "Heads" or "Tails" under that; "Team 1" / "Team 2" in the team's colour once sides are set. |
| CF-15 | "Calls Heads" said the team chose, but the app assigns the faces. | **changed:** the chip and "Heads" only. |
| CF-16 | The losing team's coin chip turned grey. | **changed:** the losing team fades; nothing desaturates. The winner's coin gets the white ring while sides are chosen. |
| CF-17 | "Tails! Wangshu Inn wins the flip and chooses a side." | **changed:** "Wangshu Inn wins the flip", then "Choose a side" (local, and the winner's link), "Wangshu Inn chooses on its own link. Choosing here overrides it." (console), or "Waiting for Wangshu Inn to choose". |
| CF-18 | Kicker and title. | **kept:** the kicker is the match label. |
| CF-19 | The broadcast showed "Waiting for the host to flip / to start". | **changed:** "Coin flip next" before the flip; nothing once sides are set. Team links keep their waiting lines. |
| CF-20 | No sound on landing. | **changed:** the lock sound as the coin lands, on every client that sees it land. |
| CF-21 | No way to give the teams the other faces (asked for by the user). | **changed:** **Swap Heads and Tails** (green, a new swap glyph). It trades the faces and clears the result, so the host flips again with Flip coin; it never flips by itself (asked for by the user). It asks first if sides are set. The engine's old `reflip` (which reshuffled the faces) is gone: `flipCoin` again is the re-flip, and `swapCalls` the swap. |

### Prep Time (screens/PrepScreen.tsx, components/PaimonClock.tsx, prep.css)

| # | Finding | Verdict |
|---|---|---|
| PT-1 | The timer was a thin SVG ring with a large m:ss in it and "Ready" / "Preparing" / "Time" under it. | **changed:** the game's time-change clock from the Paimon menu (asked for by the user), its own art and animation (ASSET_SOURCES.md): the dial, the turning star chart and gears, the four time-of-day marks and the coloured arc. A full turn is the prep time in Rules. The big hand stays at the top (the end); the small hand starts a full turn away and runs clockwise back to it, and the arc between them drains. A mark lights as the small hand nears it. |
| PT-2 | No way to change the length on the clock. | **kept** (asked for by the user): the hands can't be dragged; the length is set in Rules. |
| PT-3 | The time was a lone number. | **changed:** the game's time panel left of the clock, between its two ornaments: "Prep Time" over the length, an arrow, "Time Left" over the countdown (red at 0:00). |
| PT-4 | The screen appeared at once. | **changed:** the dialog's own opening: the clock slides in 90 px from the right over 0.5 s with its parts fading in turn, and the panel's ornaments spread from the centre. |
| PT-5 | Silent. | **changed:** the clock's own sounds: opening, the time-change confirm on start, closing on leave. |
| PT-6 | The controls sat under the ring: Start prep / Pause / Resume with the ring, Reset beside it, and "Start the draft now" under them. | **changed:** the Match Setup footer. Bottom left: Back to coin flip (new). Bottom right: Reset (off until started), then before the start Skip to the draft and the ring on Start prep time; once started Pause or Resume (neither at 0:00) and the ring on Start the draft. |
| PT-7 | There was no way back to the coin flip. | **changed:** Back to coin flip keeps the flip and the sides and resets the timer (`backToCoinFlip`). |
| PT-8 | Team links read "The host starts the draft when prep is over." | **changed:** nothing while the timer runs (the clock says it); "Waiting for the host to start the draft" at 0:00. |
| PT-9 | First pass of the clock beside the user's recordings: grey gears, a pale arc out on the track, short hands, a white ring at the pivot, a flat black face, icons lit only right at their hour. | **changed:** gold gears with a dark halo, the face ring's band near-black. The arc is the game's own ring and colour map, inside the face's rim. Hands sized to the game's. The pivot is the dial's cream disc and pinhole over the hands. The starfield is see-through over navy, with twinkling sparkles. Each mark is fully lit within 3 hours of the small hand, fading out by 6. |
| PT-10 | Second pass: the user counted 6 turning gears in the game and 3 here, some out of place. | **changed:** every layer of the game's face found in the idle recording and placed: the big gear (larger, moved down-left), the middle gear meshing with it at the lower right, the small gear at the centre, a second small gear at the top right, and two dim gears in the background (bottom left, and inside the middle gear). The ring with the scale turns with the big gear about its own centre, up and right, not about the dial's. Directions follow the game's clips; speeds and starting angles follow the recording. |
| PT-11 | The big and middle gears met tooth tip to tooth tip, and the gear inside the middle one barely showed. | **changed:** the middle gear moved 2 dial pixels closer to the big one and turned so the teeth interlock as they spin, sizes taken from the footage's tooth bands. The inner background gear is drawn over the ring and stronger, so it shows as much as the bottom-left one (asked for by the user). |
| PT-12 | The ring with the scale (the turning dial) was too saturated and too dark: its band near-black, its lines bright gold. | **changed:** no more darkening filter; the ring is toned to the game's frame (lower contrast, brightness and saturation), so its band is a see-through grey and its lines a dull beige. |
| PT-13 | Two hands, with the big one parked at the top; the big hand's ring sat 3 dial pixels above the cream centre. | **changed:** one hand, the big one, since the clock only counts down: it starts at the top with the arc full and runs clockwise, the arc ahead of it draining, until it's back at the top (asked for by the user). It turns about its ring's centre, found in the sprite, so the ring sits round the cream centre as in the game, and it's 2% larger to match the ring's size in the game. |
| PT-14 | Sparkles twinkled in place at random spots. | **changed:** as in the game (tracked frame by frame): each is born at the face's rim and flies straight in toward the centre, as if into the distance, growing and brightening, then shrinking and going out after about a second; about 22 a second, in magenta, sky cyan and lavender. Drawn about 1.8 times the game's size and a little brighter (asked for by the user). |
| PT-15 | The open sky between the gears looked dull: a see-through starfield over navy, its gaps grey-blue and its stars faint. | **changed:** the starfield at full strength, toned channel by channel to the game's open sky: near-black gaps, bright stars and nebula, so it's darker where it's empty and brighter where it isn't. |
| PT-16 | The lit marks didn't sit on the dial's grey ones: the grey sun's rays showed between the lit sun's, and the lit morning sat 6 pixels low. | **changed:** each lit mark placed and sized on its grey twin, fitted pixel by pixel, so lighting one is a clean crossfade. |
| PT-17 | The sun was lit at the start, though the start and the end are both the top. | **changed** (asked for by the user): the sun stays dark until the last quarter and brightens through it, full at time's up, so its light means time's nearly up. The other marks keep the game's rule. |
| PT-18 | Nothing happened as the hand passed a mark. | **changed** (asked for by the user): at dusk, night, morning and time's up the mark swells and glows in its colour, a ring spreads from it, and that time of day's confirm sound from the game plays (the day one at time's up). Only steady running counts: opening the screen part-way, a reset or a jump stays quiet. Reduced motion keeps the glow and drops the swell and ring. |
| PT-19 | The time panel had small arrows between its rows, and its two ornaments were grey and the same way up. | **changed** (asked for by the user): no arrows, the rows closer together, both ornaments in the app's gold, the bottom one upside down. |

## Decisions

- 2026-12-03: The app runs at 16:9 only; 1280×720 is the smallest target (MM-7).
- 2026-12-03: Kicker "Genshin Impact" over the title "Spiral Abyss Draft" (MM-3).
- 2026-12-03: No accent stripes anywhere (MM-4).
- 2026-12-03: Type scale adopted (`--fs-*`). Checkboxes are game toggles. In-progress text uses animated dots.
- 2026-12-03: Interface sounds are the game's own, bundled (not hotlinkable). Lock in has its own sound; the clock warns at 10 s. No hover sound.
- 2026-12-03: Cut-ins are always full: the per-device Full / Compact / Off setting was removed.
- 2026-12-03: No native browser dialogs (MM-5).
- 2026-12-03: The confirm ring means confirm and appears once per view (MM-1).
- 2026-12-03: Buttons are always cream, in two kinds: action pill and icon button. Both carry a coloured mark in a dark disc: yellow forward, green help, blue back out, red destroy (MM-17, MM-21, MM-22).
- 2026-12-03: Copy rules in §2 apply to every screen (MM-3, MM-6).
- 2026-12-07: Back buttons: a labelled blue back-arrow pill leaves a step; the icon-only arrow in the top-right corner returns from an extended screen (Rules, the format picker, Settings). The X is only Cancel (MM-29, MM-30).
- 2026-12-07: The format picker and Settings extend the main menu without sliding; only Rules slides. Settings is a screen of settings rows (MM-32).
- 2026-12-07: The coin flip uses a Mora coin: struck heads, sunken tails (the same face turned over), and the table spin with an outward ring on landing (CF-1, CF-2). Its controls sit in a Match Setup footer; the stage is the same for everyone (CF-3–CF-21).
- 2026-12-08: The coin flip easter egg: 4 flips in 10 (first 1 in 10), played while the coin spins (the spin stretches to fit). An emote pops up beside the coin with a line about Mora: Zhongli's "What's Mora?" with "Do you have any Mora on you?", Zhongli with Hu Tao and "Just put it on Wangsheng Funeral Parlor's tab.", Mona's with "R—Rent? ...I... I mean...", Kaveh shocked with "One Mora" (cut from "1 million Mora for a card!?"), Dori's with "Help! I'm being robbed!", or Childe's with "Oh, by the way, take this money." (cut from "take this bag of money"). Kaveh's "Living with debt is miserable." was dropped. No meme frames, no sound effect (both tried and dropped). It blocks nothing.
- 2026-12-08: Settings' About card gets **Credits and thanks** (heart glyph, green), a dialog of who made what beyond the card's one-line sources, grouped, from `PRESENTATION.app.credits`; a group with no entries is hidden.
- 2026-12-08: Prep Time is the game's time-change clock counting down: a full turn is the Rules prep time, the hands can't be dragged, and its art and sounds are the game's, bundled (PT-1–PT-19).
- 2026-12-09: Zhongli's coin flip sticker is now the official one (lettering and background removed); Credits and thanks keeps only fan art and special thanks, since the About card covers the game's stickers.
- 2026-12-09: The prep time easter egg: on 2 timers in 5, Istaroth (magentadayo's sticker) rises slowly from behind an unseen edge in the lower right, her halo bobbing, says "I had to find some way to pass the time, did I not?" and sinks away. Slow and quiet to suit the screen, not the coin flip's bounce.
- 2026-12-06: Radio groups are the star segmented control (§7). Lists of settings are settings rows with a detail card. Read-only cards are detail cards; forms keep dark fields. Settings will become a screen laid out like Rules.
- 2026-12-06: Motion is the tweening library (§6).
- 2026-12-06: Match Setup replaces Draft Setup and the online lobby; teams and the broadcast see its Connection Check. The in-app tournament rules editor is gone: a format's rules are data (`config/ruleset.ts`), and Rules only holds what a host sets per match. The background stays still while the view slides to Rules and back.
