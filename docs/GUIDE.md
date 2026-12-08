# Running a match

How to run a match in UofT Spiral Abyss Draft, step by step, and how the rules work underneath. The [README](../README.md) has the overview and setup.

## Main menu and formats

The app opens on a main menu over the Spiral Abyss:
- **Continue** reopens the match saved in this browser, showing its name, format and stage.
- **Start a draft** asks for a format, then opens Match Setup with that format's rules. There is one format so far: **7.2 Spiral Abyss Tourney**.
- **Load a draft** opens a downloaded match file.
- **Settings** sets voice lines (on or off, language, volume, and **Test a line**) and interface sounds for this device, and shows the version and credits.

The arrow at the top right of the format picker and Settings returns to the menu. Starting or loading over a match in progress asks first. A refresh stays where it was, and **Main menu** on Match Setup goes back without losing the match.

A format decides a match's flow (stages and screens) and its starting rules. Every match and match file names its format. See [docs/FORMATS.md](FORMATS.md).

## Draft creation

1. Enter the match label, team names, player names, and each player's points. Team points are summed automatically.
2. Review the suggested bonus bans, or switch to **Manual** and set the bonus team, joker count, and extra count.
3. **Rules** sets the draft clock (10:00 a team by default), prep time, Traveler art and bonus bans. The rest of a format's rules (draft order, points table, Team Verification and Clear Times) are fixed by the format.
4. Press **Start match**, then **Flip coin**. When the coin lands, click the side the winner chooses: **Team 1** or **Team 2**, each card saying when that side bans and picks first. **Swap Heads and Tails** trades the teams' faces and puts the coin back to be flipped, and **Re-flip** flips again with the same faces.
5. **Prep Time** shows the time left on the game's clock: the hand goes once round from the top, and time's up when it's back there. Each mark it passes (dusk, night, morning) chimes, and the sun at the top lights up through the last quarter. Press **Start prep time**, or **Skip to the draft**. While it runs: **Pause** / **Resume**, **Reset** (back to the full time, stopped), and **Start the draft** at any point. **Back to coin flip** keeps the flip and the sides and resets the timer. The length is prep time in Rules.

## Draft

1. The bonus team makes its bonus bans first: all joker bans, then all extra bans.
2. The 20-step snake follows: T1 ban, T2 ban, six picks, T2 ban, T1 ban, then eight more picks. Each team ends with 2 bans and 8 picks.
3. For each step, the host selects the character a player names (click, or type and press Enter) and locks it in.
4. When all steps are filled, the screen shows **Draft complete**. Choose **Continue to Team Verification**.

## Team Verification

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

## Online play (in testing)

Each team can play from its own link while the host runs the match and streams a broadcast window. Design and setup: [docs/MULTIPLAYER.md](MULTIPLAYER.md).

1. On **Match Setup**, set **Match** to **Online** in the footer. **Rules** then shows the two online options (draft hover: hidden from or visible to the other team; lineups: hidden until each team submits, or live). **Start match** makes the page the **console**, with a bar along the bottom, and opens the **Connection Check**.
2. Each team's card has its link (post it in that team's Discord text channel), and the row under them has the **broadcast** link (**Open** it on the host's machine and share it in the main call). **New link** replaces a team's link if it leaks. **Back to setup** goes back to editing with the room still open; setting **Match** back to **Local** ends the room.
3. Teams open their links, see the same Connection Check, and press **Ready**. Each card shows its team going from Joined to Ready. The host presses **Coin flip** (or **Start anyway** before both are ready), and the winning team chooses its side on its own link.
4. In the draft, the team on the clock clicks a character (its hover) and presses **Lock in**. The console can still do everything, including undo.
5. In Team Verification, each team edits only its own two chambers and presses **Submit lineup**. The host **Confirms** it, or **Sends it back**; **Force submit** is for emergencies. After confirmation, the team sees the full board.
6. **Pause** stops the clocks and team input. If the host disconnects, teams see a banner and the clocks stop until the host is back. **Log** lists every action with who made it and when. **End online** deletes the room; the match stays in the host's browser.

The host must run the console from the same browser the whole match (not a private window): the console link only works in the browser that started the room. Reloading the console tab is safe.

Setting `firebaseConfig` to `null` in [src/net/firebaseConfig.ts](../src/net/firebaseConfig.ts) switches online play to a **test mode** where links only work in other tabs of the same browser.

## Clear times

One row per chamber, each a matchup: Team 1's player on the left, Team 2's on the right, and that chamber's three runs between them. Runs are numbered Floor-Chamber-Room, so Chamber 1's player runs 12-1-1 to 12-1-3 (the first halves) and Chamber 2's runs 12-2-1 to 12-2-3 (the second halves). Spec: [docs/CLEAR_TIMES_PHASE.md](CLEAR_TIMES_PHASE.md).

1. Each run shows its enemy (icon, name, HP) and level, and each chamber shows its half's ley line disorder. The Blessing of the Abyss Moon sits underneath. This comes from [alioth.wiki](https://alioth.wiki/en/gi/abyss) when Clear Times opens (the 7.2 rotation by default) and is saved with the match. If alioth can't be reached, the screen still works with plain run numbers and a **Retry**.
2. Click a time and type `53` or `1:05`. **Enter** saves and jumps to the next empty run, **Esc** cancels. The faster time on each run gets a gold frame.
3. **−** / **+** on each player card count their resets. Three are free; each one after that adds 10 s, shown as a red badge (`4 over · +40 s`).
4. Hover a time and press **⚑** to add a note, e.g. "game crashed, rerun" (technical errors don't count as resets).
5. The scoreboard shows each team's total so far. The lead in the middle compares only the runs both teams have finished, so a team with fewer times in never looks ahead because of it.
6. **Announce winner →** is enabled once all 12 times are in.

## Winner

Both totals count up, then the winning team's name drops in, with its players and their 8 character cards by chamber. Underneath: the margin, and a run-by-run table with each chamber's resets and penalties. Equal totals show **TIE**, and the host settles it. **Download match** saves the match as JSON; **New match** clears it. **Back to clear times** reopens editing.

**Load a draft** on the main menu opens a downloaded file. The match reopens where it was saved, e.g. on the winner screen, and replaces the saved one (after a confirm, if one is in progress). Use it to move a match to another computer or to recover one if the browser's storage is cleared. A match saved mid-draft comes back with its clock paused. Files that aren't matches, are from another file version, are for a format this version doesn't have, or name characters it doesn't know are refused with the reason. Files from before formats existed open as 7.2 Spiral Abyss Tourney.

Online, only the host enters times; teams and the broadcast see them live, and the winner screen appears on every link.

## How the rules work (for developers)

- **Ruleset:** [src/config/ruleset.ts](../src/config/ruleset.ts) defines the default 7.2a rules as plain data. A match copies it at creation, and edits in the app change only that match's copy.
- **Steps:** the full list of draft steps is built from the ruleset (bonus bans, then the draft order). Slot counts, labels and double-turn hints are all derived from that list, so a different order changes the screen without code changes.
- **Availability:** one function decides whether a character can fill the current step, using the ruleset and per-character data (`bannable`, `maxPerTeam`) rather than checks on names like "Traveler".
- **State:** a match is its settings, its ruleset copy, the coin flip, the sides, the clocks, and an ordered list of locked-in characters. Undo removes the last entry; everything shown on screen is calculated from that list.
- **Bonus tiers:** each tier is a minimum point difference (50, 100, 180, …). The highest tier reached applies, and a difference under 50 gives no bonus bans.
