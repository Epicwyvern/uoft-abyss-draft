# UofT Spiral Abyss Draft

UofT Spiral Abyss Draft is a browser tool for hosting the University of Toronto's 2v2 Genshin Impact Spiral Abyss draft tournament. It replaces the shared Excel sheet the host used to run each match.

The tournament flow has five steps: **draft creation**, **draft**, **Team Verification**, **clear times**, and **winner announcement**. Version **0.1.4** covers all five.

**Live:** [epicwyvern.github.io/uoft-abyss-draft](https://epicwyvern.github.io/uoft-abyss-draft/)

A match can run two ways:
- **Offline:** the host drives everything in one browser and shares their screen, as in earlier versions.
- **Online** (new in 0.1.3, in testing): each team picks, bans and enters its lineup from its own link, while the host runs the match from a console and streams a read-only broadcast window. See [Online play](#online-play-in-testing).

## What's new in 0.1.4

Released December 2, 2026.

- **Clear Times:** after locking lineups, **Continue to Clear Times →** opens one row per chamber: Team 1's player on the left, Team 2's on the right, and their three runs between them, numbered Floor-Chamber-Room (12-1-1 … 12-2-3).
  - Type each run's time (`53` or `1:05`); **Enter** jumps to the next empty run. The faster time on each run gets a gold frame.
  - Resets per player with **−** / **+**: three free, then +10 s each, shown as one red badge so a long count never overflows the card.
  - Notes on any run (⚑), e.g. "game crashed, rerun".
  - A scoreboard with each team's total so far and a fair lead that only compares runs both teams have finished.
- **The real abyss on screen:** each run shows its boss (icon, name, HP) and level, each chamber shows its half's ley line disorder, and the Blessing of the Abyss Moon sits underneath. It comes from [alioth.wiki](https://alioth.wiki/en/gi/abyss) (the 7.2 rotation by default, or `latest`) and is saved with the match.
- **Winner screen:** the totals count up, the winning team's name drops in with its players and their 8 character cards, then a run-by-run breakdown with resets and the margin. Equal totals show **TIE** for the host to settle.
- **Download match** and **Load match…:** save a match as a file from the winner screen, and reopen it from Draft Setup (offline), at the stage it was saved.
- **Rules:** a Clear Times section in the advanced rules (floor, runs per chamber, free resets, seconds per extra reset, abyss rotation).
- **Online:** the host enters times; teams and the broadcast see them live, and the winner screen appears on every link.
- Saved matches and rulesets from 0.1.3 still load.

## What's new in 0.1.3

Released November 30, 2026.

- **Online play:** built for events that run in three Discord calls, where each team strategises in its own call and can't watch the host's stream.
  - **Go online →** on Draft Setup turns the host's tab into the **console** and creates three links: one per team, posted in each team's text channel, and a **broadcast** window the host shares in the main call.
  - **Lobby and ready check:** teams press Ready before the coin flip (the host can start anyway).
  - **Coin flip:** the winning team chooses its side on its own link.
  - **Draft:** the team on the clock clicks a character (its **hover**) and presses **Lock in**. The broadcast and console follow the hover live; the enemy team sees it only if the match allows. The console keeps every host control, including undo.
  - **Team Verification:** each team first sees only its own two chambers, edits them and presses **Submit lineup**. The host **Confirms** it or **Sends it back** (**Force submit** for emergencies). After confirmation the team sees the full board.
  - **Two new match settings:** draft hover hidden from or visible to the enemy team (default hidden), and Team Verification lineups hidden from everyone until that team submits, or live (default hidden).
  - **Console bar:** connection dots for each team and the broadcast, **Pause** (stops the clocks and team input), **Links** (copy, open, or replace a leaked link), **Log** (every action with who did it and when), and **End online** (deletes the room; the match stays in the host's browser).
  - **Resilience:** if the host disconnects, teams see a banner and the clocks stop; when the console reopens, the clocks get the time back. Requests that arrive after the board has changed, such as a lock-in right after an undo, are refused and the team is told why.
  - **Relay:** Firebase Realtime Database (free plan, US region), with security rules in [database.rules.json](database.rules.json). Rooms idle for 48 hours are deleted.
- **Renamed:** character verification is now **Team Verification** throughout the app.
- **Offline mode is unchanged:** without going online, everything works as in 0.1.2. Saved matches from 0.1.2 still load.

## What's new in 0.1.2

Released November 30, 2026.

- **Character verification:** after the draft, both teams' lineups are on one board, with Team 2 mirrored so the inner chambers line up. Each team's 8 picks are split into Chamber 1 and Chamber 2, four each. Drag a card onto another to swap them (or ⇄ then ⇄); the loadout moves with the character. A ⇄ in the Chamber 1 header swaps which player takes which chamber.
- **On-card edits:** level (80/90/95/100), constellation (forbidden ones struck through; a red `C?` until set when it changes the cost), and Traveler's element.
- **Weapon Select and Artifact Select:** calculator-style modals with search.
  - Weapon Select lists only the character's weapon type, with a cost tag on each weapon, rarity filters and R1–R5.
  - Artifacts are optional, as a 4-piece or 2 + 2.
- **Live costs:**
  - each card shows `character + weapon`
  - each chamber is checked against 6, and each team against 8
  - Exaiphanes Blade is free for everyone
  - anything over a cap turns red

  **Confirm** stays disabled while a team is over a cap or missing a constellation or weapon, and the reason is shown next to it. **Lock lineups** freezes both boards once both teams confirm.
- **Draft recap:** each team's bans and picks in draft order, under the board. It replays the draft step by step on a loop, until stopped. Hovering a pick highlights its card on the board.
- **Back to draft:** returning to the draft keeps the lineups. Only a pick that changed starts fresh.
- **Rules as data:** caps, weapon costs, cost exceptions and levels are in the ruleset and editable under *Advanced: tournament rules*. Saved matches and rulesets from 0.1.1 still load.
- **Data:** all 243 real weapons (3★–5★, cosmetic skins excluded), 59 artifact sets, and each character's weapon type, from Yatta.
- **Element icons:** the coloured element dots are now the game's element icons, on the draft grid and on the verification cards.
- **Image resilience:** a failed image is retried once after 3 seconds before falling back to its name.

## What's new in 0.1.1

Released November 29, 2026.

- **Draft creation:** a setup screen for the match label, both teams (name, two players, per-player points), bonus bans, timers, and Traveler art. Teams are entered as Team A and Team B, because the coin flip decides who becomes Team 1 and Team 2.
- **Automatic bonus bans:** the team with fewer points receives joker and extra bans from the rules table (e.g. a 165-point difference gives 2 extra bans). The host can switch to manual and set the team and counts directly.
- **Coin flip:** each team is randomly assigned heads or tails, the coin is flipped with an animation, and the winner chooses Team 1 or Team 2. Re-flip and manual side assignment cover do-overs and flips done outside the app.
- **Prep timer:** a 5:00 prep countdown before the draft. It can be paused, reset, or skipped.
- **Draft screen:** laid out from the tournament wireframes. Team plates and clocks run across the top, eight pick slots sit on each side, the character grid is in the centre, and ban and bonus-ban slots run along the bottom. The current step reads like "Team 1 Pick 3 (1 of 2)" on double turns.
- **Draft rules:**
  - A character can be picked or banned only once per match.
  - Traveler can't be banned, and each team may pick it twice (one per player).
  - Extra bans remove a character for both teams.
  - Joker bans block only the opponent's picks.
  - The opponent may spend a normal ban on a character it was joker-banned from, to deny it to the joker owner.
  - Illegal selections are greyed out, and hovering a greyed-out character shows the reason.
- **Chess clock:** each team has its own clock (5:00 by default), and only the active team's clock runs, switching automatically on lock-in. At 0:00 it freezes red and the draft continues. The host can pause, resume, and adjust each clock by ±10 seconds.
- **Host controls:** click or search to select, then lock in with the button, Enter, or a double-click. Esc clears the selection, and Ctrl+Z undoes the last step. Reset draft and New match both ask for confirmation.
- **Autosave:** the match is saved in the browser after every action, so a refresh or accidental close resumes where it left off.
- **Configurable rules:** every tournament rule lives in one ruleset. The pick/ban order, bonus ban table, bonus ban order, timer lengths, whether clocks run during bonus bans, and players per team can all be edited under *Advanced: tournament rules*. A ruleset can be exported or imported as JSON, and each match keeps a copy of the rules it was played under.
- **Character art from Enka.Network:** all 123 roster characters use Enka's card portraits, side busts, and splash art, loaded directly from its CDN rather than stored in the repository. All 494 image URLs were checked before release. Traveler shows Lumine and Aether together (split), with a per-team option. Art is cached in the background during setup, and any image that fails falls back to an element-coloured name tile.
- **Deployment:** GitHub Pages, deployed by GitHub Actions. Tests must pass before the site is published.

The earlier **0.1.0** stage was discovery: studying the tournament rules and Excel sheets, extracting the character and weapon data, researching image sources, and writing the draft-phase spec. Version 0.1.1 is the first usable app.

## Current capabilities

### Main menu and formats

The app opens on a main menu over the Spiral Abyss:
- **Continue** reopens the match saved in this browser, showing its name, format and stage.
- **Start a draft** asks for a format, then opens Draft Setup with that format's rules. There is one format so far: **7.2 Spiral Abyss Tourney**.
- **Load a draft…** opens a downloaded match file.

Starting or loading over a match in progress asks first. A refresh stays where it was, and **Main menu** on Draft Setup goes back without losing the match.

A format decides a match's flow (stages and screens) and its starting rules. Every match and match file names its format. See [docs/FORMATS.md](docs/FORMATS.md).

### Draft creation

1. Enter the match label, team names, player names, and each player's points. Team points are summed automatically.
2. Review the suggested bonus bans, or switch to **Manual** and set the bonus team, joker count, and extra count.
3. Adjust the draft clock, prep timer, or Traveler art if needed. Rule changes go under **Advanced: tournament rules**.
4. Choose **Start Draft → Coin flip**, flip the coin, and click the side the winner chooses.
5. Run or skip the prep timer, then start the draft.

### Draft

1. The bonus team makes its bonus bans first: all joker bans, then all extra bans.
2. The 20-step snake follows: T1 ban, T2 ban, six picks, T2 ban, T1 ban, then eight more picks. Each team ends with 2 bans and 8 picks.
3. For each step, the host selects the character a player names (click, or type and press Enter) and locks it in.
4. When all steps are filled, the screen shows **Draft complete**. Choose **Continue to Team Verification**.

### Team Verification

Both teams are on one board. Team 1 is on the left, Team 2 is on the right and mirrored, so the inner chambers line up.

1. Each team's 8 picks start in **Chamber 1** (picks 1–4) and **Chamber 2** (picks 5–8). Drag a card onto another card to swap them, or click ⇄ on one card and then ⇄ on another. The weapon, constellation, level and artifacts move with the character. The ⇄ in the Chamber 1 header swaps which player takes which chamber.
2. On each card, click the **level** badge (80/90/95/100) or the **constellation** badge. Constellations that cost differently start as a red `C?`, and constellations that aren't permitted are struck through. Click Traveler's element dot to change its element (Cryo by default).
3. Click the weapon tile to open **Weapon Select**. It lists only the character's weapon type, with a cost tag on each weapon, rarity filters, R1–R5 and search. Click the artifact tile to open **Artifact Select**, which offers 4-piece or 2 + 2 and is optional.
4. Costs update live:
   - each card shows its own cost (`character + weapon`)
   - each chamber has a chip against 6
   - each team has a total against 8
   - anything over a cap turns red

   **Confirm Team N** stays disabled while the team is over a cap or missing a constellation or weapon, and the reason is shown next to it.
5. When both teams are confirmed, **Lock lineups** freezes the board. **Unlock** reopens it. **Continue to Clear Times →** then opens the next step.
6. The **draft recap** underneath shows each team's bans and picks in draft order. It replays the draft step by step, looping with a 5-second hold, until stopped. Hovering a pick highlights its card on the board.

**Back to draft** keeps the lineups. If a pick is undone and changed, only that character's loadout starts fresh.

### Online play (in testing)

Each team can play from its own link while the host runs the match and streams a broadcast window. Design and setup: [docs/MULTIPLAYER.md](docs/MULTIPLAYER.md).

1. On **Draft Setup**, choose the two **Online play** options (draft hover: hidden from or visible to the enemy; Team Verification lineups: hidden until each team submits, or live), then **Go online →**. The page becomes the **console**, with a bar along the bottom.
2. **Links** gives a link for each team (post it in that team's Discord text channel) and one for the **broadcast** (open it on the host's machine and share it in the main call). **New link** replaces a team's link if it leaks.
3. Teams open their links and press **Ready**. The host starts with the coin flip, and the winning team chooses its side on its own link.
4. In the draft, the team on the clock clicks a character (its hover) and presses **Lock in**. The console can still do everything, including undo.
5. In Team Verification, each team edits only its own two chambers and presses **Submit lineup**. The host **Confirms** it, or **Sends it back**; **Force submit** is for emergencies. After confirmation, the team sees the full board.
6. **Pause** stops the clocks and team input. If the host disconnects, teams see a banner and the clocks stop until the host is back. **Log** lists every action with who made it and when. **End online** deletes the room; the match stays in the host's browser.

The host must run the console from the same browser the whole match (not a private window): the console link only works in the browser that pressed **Go online**. Reloading the console tab is safe.

Setting `firebaseConfig` to `null` in [src/net/firebaseConfig.ts](src/net/firebaseConfig.ts) switches online play to a **test mode** where links only work in other tabs of the same browser.

### Clear times

One row per chamber, each a matchup: Team 1's player on the left, Team 2's on the right, and that chamber's three runs between them. Runs are numbered Floor-Chamber-Room, so Chamber 1's player runs 12-1-1 to 12-1-3 (the first halves) and Chamber 2's runs 12-2-1 to 12-2-3 (the second halves). Spec: [docs/CLEAR_TIMES_PHASE.md](docs/CLEAR_TIMES_PHASE.md).

1. Each run shows its enemy (icon, name, HP) and level, and each chamber shows its half's ley line disorder. The Blessing of the Abyss Moon sits underneath. This comes from [alioth.wiki](https://alioth.wiki/en/gi/abyss) when Clear Times opens (the 7.2 rotation by default) and is saved with the match. If alioth can't be reached, the screen still works with plain run numbers and a **Retry**.
2. Click a time and type `53` or `1:05`. **Enter** saves and jumps to the next empty run, **Esc** cancels. The faster time on each run gets a gold frame.
3. **−** / **+** on each player card count their resets. Three are free; each one after that adds 10 s, shown as a red badge (`4 over · +40 s`).
4. Hover a time and press **⚑** to add a note, e.g. "game crashed, rerun" (technical errors don't count as resets).
5. The scoreboard shows each team's total so far. The lead in the middle compares only the runs both teams have finished, so a team with fewer times in never looks ahead because of it.
6. **Announce winner →** is enabled once all 12 times are in.

### Winner

Both totals count up, then the winning team's name drops in, with its players and their 8 character cards by chamber. Underneath: the margin, and a run-by-run table with each chamber's resets and penalties. Equal totals show **TIE**, and the host settles it. **Download match** saves the match as JSON; **New match** clears it. **Back to clear times** reopens editing.

**Load a draft…** on the main menu opens a downloaded file. The match reopens where it was saved, e.g. on the winner screen, and replaces the saved one (after a confirm, if one is in progress). Use it to move a match to another computer or to recover one if the browser's storage is cleared. A match saved mid-draft comes back with its clock paused. Files that aren't matches, are from another file version, are for a format this version doesn't have, or name characters it doesn't know are refused with the reason. Files from before formats existed open as 7.2 Spiral Abyss Tourney.

Online, only the host enters times; teams and the broadcast see them live, and the winner screen appears on every link.

## How the rules work

- **Ruleset:** [src/config/ruleset.ts](src/config/ruleset.ts) defines the default 7.2a rules as plain data. A match copies it at creation, and edits in the app change only that match's copy.
- **Steps:** the full list of draft steps is built from the ruleset (bonus bans, then the draft order). Slot counts, labels and double-turn hints are all derived from that list, so a different order changes the screen without code changes.
- **Availability:** one function decides whether a character can fill the current step, using the ruleset and per-character data (`bannable`, `maxPerTeam`) rather than checks on names like "Traveler".
- **State:** a match is its settings, its ruleset copy, the coin flip, the sides, the clocks, and an ordered list of locked-in characters. Undo removes the last entry; everything shown on screen is calculated from that list.
- **Bonus tiers:** each tier is a minimum point difference (50, 100, 180, …). The highest tier reached applies, and a difference under 50 gives no bonus bans.

## Data and assets

- **[data/characters.json](data/characters.json):** 123 characters with element, rarity, weapon type, cost and points per constellation (including disallowed constellations), ban and pick limits, and their Enka IDs and image names. It was extracted from the tournament's cost and point sheets and matched against Enka's character data.
- **[data/weapons.json](data/weapons.json):** all 243 real 3★–5★ weapons from Yatta. Each 5★ is marked standard (the 10 standard-banner weapons) or exclusive. Cosmetic weapon skins are excluded by Yatta's `isWeaponSkin` flag. Costs live in the ruleset, and refinement doesn't affect cost.
- **[data/artifacts.json](data/artifacts.json):** the 59 artifact sets that can be worn as a 4-piece or 2 + 2. The circlet-only "Prayers" sets are excluded.
- **Images** are hotlinked from `enka.network/ui/`. When a game update adds characters, only their data entries need adding. The only images stored in the repository are a custom Lumine-and-Aether tall banner, which Enka doesn't have, the author's logo in Settings, the favicon (the game's Spiral Abyss map icon), and the 7.2 format's picker art (a crop of the tournament poster). The Spiral Abyss background, which Enka lacks too, is hotlinked from an extracted-texture repository through jsDelivr.

Source research (Enka, Ambr/Yatta, and why genshin.dev and others weren't used) is in [docs/ASSET_SOURCES.md](docs/ASSET_SOURCES.md).

## Technology

- React 19 and TypeScript
- Vite 6 (pinned for Node 20.17 compatibility)
- Vitest 3 for the rules engine tests
- Plain CSS
- Enka.Network for character and weapon art
- Firebase Realtime Database and anonymous sign-in for online play (loaded only when a match goes online)
- GitHub Pages and GitHub Actions for hosting and deployment

## Local setup

Use Node.js 20 or newer, and npm.

```sh
git clone https://github.com/Epicwyvern/uoft-abyss-draft.git
cd uoft-abyss-draft
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). The app needs internet access to load character art.

For a production build:

```sh
npm run build      # outputs dist/
npm run preview
```

## Validation

```sh
npm run typecheck
npm test
```

The 117 unit tests cover:
- the 7.2a pick/ban order and per-team slot counts
- bonus ban order and tier boundaries (including exactly 50 and 179/180)
- availability: picked and banned characters, Traveler ×2, extra bans for both teams, joker bans for the opponent only, deny-bans
- the coin flip and side choice
- prep and chess clock behaviour (switching, pausing, adjusting, freezing at 0)
- undo, reset, and automatic bonus bans from points
- verification costs against the sheet's real match (Team 1 5 + 3 = 8, Team 2 3 + 3 = 6), chamber and team caps, weapon cost rules (Exaiphanes Blade free for everyone), Traveler in both chambers, missing or forbidden constellations, wrong weapon types, swaps, confirm and lock, and returning to the draft
- the data files: 243 weapons, no skins, and a usable weapon for every character
- clear times: the sheet's numbers, reset penalties per player (3 + 3 is still free), ruleset-driven penalties, the like-for-like lead, ties, missing runs, time parsing (`53`, `1:05`), Floor-Chamber-Room numbering, and the stage flow (locked lineups only, times kept when going back, announce only when complete, edits frozen on the winner screen, old saves still load), and loading match files (exact round trip, clock paused, bad files refused)
- the alioth.wiki parser on a trimmed copy of the real 7.2 data: Chamber 1 = first halves, P1/P2 disorder split, markup stripped, "7.2" not confused with "7.1-7.2", and "latest" skipping rotations that haven't opened
- online play: turn and legality checks on team requests, refusing out-of-date lock-ins, hover and lineup visibility for each viewer (nothing hidden leaks into another viewer's copy), submit, confirm, send back and force submit, pause, clock credit after a host outage, wrong-key requests, connection tracking, and deleting ended and idle rooms

They check the rules engine, not the visual layout. The 0.1.3 online flow was also run end to end in headless Edge against the live Firebase project, with each team in its own browser profile: lobby, coin flip, a full 20-step draft from the team links, Team Verification with submit and confirm, pause, and ending the session. The security rules were probed separately: a second user holding only one team's link could not read the full state, list or find the other team's copy, write any match data, read the request queue, or delete the room.

## Deployment and limitations

Every push to `main` runs the tests, builds the app, and publishes `dist/` to GitHub Pages ([.github/workflows/deploy.yml](.github/workflows/deploy.yml)).

- **Offline storage:** offline, the match lives in one browser's local storage, and clearing site data erases it.
- **Online play is new:** it has been tested end to end but not yet at a live event, on phones, or across different networks. Offline mode is the fallback if anything goes wrong on match day.
- **One console browser:** online, the room belongs to the browser that went online. Clearing that browser's site data mid-match locks the host out of the room.
- **Same link twice:** opening a team's link in two places isn't blocked; both copies work.
- **Image dependency:** art depends on Enka's CDN being available. Images that fail show element-coloured tiles, and the draft keeps working.
- **First load:** background caching downloads roughly 250 MB of splash art the first time. Browsers then cache it for up to 180 days.
- **Visual design:** the current dark theme is functional styling. The Genshin-style typeface and UI treatment from the design references haven't been applied yet.
- **Layout:** built for a 16:9 desktop or stream view; smaller screens haven't been tested.
- **Ruleset import:** imported JSON gets only basic structural checks.

## Remaining work

- A live online test of Clear Times and the winner screen with real teams.
- A visual design pass using the typeface, UI, and asset references (side busts, character cards, banner art).
- Saved ruleset presets, instead of JSON export and import only.
- Match export and a match archive, to replace the spreadsheet's Draft History tab ([docs/MULTIPLAYER.md](docs/MULTIPLAYER.md) §10).
- A Team Verification option for any level (1–100), not just 80 and above.
- A weekly GitHub Action that checks image links and adds new characters, weapons and artifact sets.
- A per-patch script to fill in Enka IDs and image names for new characters.

## Docs

- [docs/DRAFT_PHASE.md](docs/DRAFT_PHASE.md): the draft creation and draft spec, with every rule and decision.
- [docs/VERIFICATION_PHASE.md](docs/VERIFICATION_PHASE.md): the Team Verification spec.
- [docs/CLEAR_TIMES_PHASE.md](docs/CLEAR_TIMES_PHASE.md): the Clear Times and Winner spec.
- [docs/MULTIPLAYER.md](docs/MULTIPLAYER.md): online play: design, decisions, build status, and Firebase setup (§12.2).
- [docs/FORMATS.md](docs/FORMATS.md): formats: what one is and how to add one.
- [docs/Modularity.md](docs/Modularity.md): how screens could become modular parts that formats switch off or extend (analysis, not built yet).
- [docs/DESIGN_GUIDELINES.md](docs/DESIGN_GUIDELINES.md): the design system and the UI/UX review log.
- [docs/ASSET_SOURCES.md](docs/ASSET_SOURCES.md): image and data source research.
- [docs/DISCOVERY.md](docs/DISCOVERY.md): initial discovery across all five steps.

## License

No license has been chosen yet, so all rights are reserved until one is added. Genshin Impact character art and names belong to HoYoverse; this is a non-commercial fan tool for a university club event.
