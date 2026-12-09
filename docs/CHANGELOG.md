# Version history

What changed in each version of UofT Spiral Abyss Draft, newest first. The [README](../README.md) describes the current version.

## 0.1.7

Released December 9, 2026.

- **Main menu, format picker and Settings** revisited after Match Setup. Settings is now a screen like Rules (voice lines, interface sounds, a test line, and the About card with **Credits and thanks**) instead of a dialog. Back buttons are consistent: a labelled back pill leaves a step, the corner arrow returns from a screen opened on top, and the X only cancels.
- **Coin flip:** a Mora coin that spins on its edge and drops flat, with each team's call on a side card. Its controls sit in a footer like Match Setup's, and every screen sees the same flip.
- **Prep Time** is the game's clock counting down: a full turn is the prep time, with the game's art and sounds and a cue at each quarter. The time panel shows the prep time and the time left.
- **Easter eggs:** 4 coin flips in 10 have a character's sticker pop up beside the coin with a line about Mora (Zhongli, Zhongli with Hu Tao, Mona, Kaveh, Dori or Childe). On 2 prep timers in 5, Istaroth rises beside the clock: "I had to find some way to pass the time, did I not?". The host rolls both, so every screen sees the same thing. Details in [EASTER_EGGS.md](EASTER_EGGS.md).
- **Credits and thanks** lists fan art (magentadayo's Istaroth sticker) and thanks the UofT Gacha Game Club.

## 0.1.6

Released December 6, 2026.

- **Match Setup** replaces Draft Setup. The two teams sit side by side with the bonus bans the points give between them, one line says what's still needed, and **Start match** stays off until it's all in. **Rules** slides down to the game's settings list (draft clock, prep time, Traveler, bonus bans, and the online options) with a card explaining the selected rule.
- **Local or online** is a switch in the footer. Online, **Start match** opens the **Connection Check**: each team's card with its link and a Joined → Ready track, and the broadcast link with **Open**. Teams and the broadcast see the same screen instead of the old lobby, and teams press **Ready** there.
- **Draft clock** defaults to 10:00 a team (was 5:00), settable from 1:00 to 20:00. **New match** on the results screen now starts from the format's rules instead of copying the last match's.
- **Removed: the tournament rules editor** (draft order, points table, the other per-format numbers, and ruleset JSON import and export). A format's rules are set in its data.
- **New controls** from the Match Setup design work, for the screens still to be reviewed: the star switch for choices between named options, and the settings list with its detail card ([DESIGN_GUIDELINES.md](DESIGN_GUIDELINES.md) §7). Their animations use the Motion library.

## 0.1.5

Released December 3, 2026.

- **New look (first pass):** the game's own fonts, the Spiral Abyss as the background, and Genshin-style buttons, panels, toggles and dialogs on the draft, Team Verification, Clear Times and online screens. The rules that keep it consistent are in [DESIGN_GUIDELINES.md](DESIGN_GUIDELINES.md).
- **Main menu:** the app now opens on **Start a draft** and **Load a draft**, with **Continue** above them when a match is in progress (its name and stage). Buttons follow the game's: cream pills whose mark says what they do (yellow goes forward, green helps, blue cancels, red throws away), and round icon buttons for Settings and closing. Draft Setup can go back to it.
- **Formats:** each match names its format, which sets its screens and starting rules. The picker leads with how many players a side (2 VS 2). There is one so far, **7.2 Spiral Abyss Tourney**, and older saves and match files open as it.
- **Pick and ban cut-ins:** each lock-in plays a short animation with the character's splash art and their in-game voice line ("Joining Party" for picks, "Fallen" for bans) in English, Japanese, Chinese or Korean. The sound menu on the draft screen sets language, volume and mute for that device.
- **Draft details:** namecards behind pick cards, Traveler shown as a full figure that flips between the twins per pick, and the Omni element for Traveler, set in Team Verification.
- **Settings** (the round button at the top right of the main menu): voice lines, interface sounds, version and credits.
- **Interface sounds:** the game's own UI sounds for buttons, lock-in, choices that aren't available, dialogs and toggles. A clock sound plays when a team's time bank reaches 10 seconds.
- **In-app dialogs:** confirmations are the app's own dialogs instead of the browser's. Replacing a saved match shows both matches side by side as cards: label, teams, format, and which step each is on.
- **Levels 1–100:** the level picker in Team Verification covers every level and takes a custom one. Rulesets saved with 0.1.4's level list are upgraded.
- **Draft recap:** long ban lists wrap onto extra rows.

## 0.1.4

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

## 0.1.3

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
  - **Relay:** Firebase Realtime Database (free plan, US region), with security rules in [database.rules.json](../database.rules.json). Rooms idle for 48 hours are deleted.
- **Renamed:** character verification is now **Team Verification** throughout the app.
- **Offline mode is unchanged:** without going online, everything works as in 0.1.2. Saved matches from 0.1.2 still load.

## 0.1.2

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

## 0.1.1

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

## 0.1.0

The **0.1.0** stage was discovery: studying the tournament rules and Excel sheets, extracting the character and weapon data, researching image sources, and writing the draft-phase spec. Version 0.1.1 is the first usable app.
