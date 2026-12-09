# Testing

```sh
npm run typecheck
npm test
```

The 123 unit tests cover:
- the 7.2a pick/ban order and per-team slot counts
- bonus ban order and tier boundaries (including exactly 50 and 179/180)
- availability: picked and banned characters, Traveler ×2, extra bans for both teams, joker bans for the opponent only, deny-bans
- the coin flip and side choice
- prep and chess clock behaviour (switching, pausing, adjusting, freezing at 0); the coin flip and prep easter eggs belong to one flip or timer, and a prep roll survives a pause but not a reset
- undo, reset, new match (keeping the rules, or starting from the format's), and automatic bonus bans from points
- verification costs against the sheet's real match (Team 1 5 + 3 = 8, Team 2 3 + 3 = 6), chamber and team caps, weapon cost rules (Exaiphanes Blade free for everyone), Traveler in both chambers, missing or forbidden constellations, wrong weapon types, swaps, confirm and lock, and returning to the draft
- the data files: 243 weapons, no skins, and a usable weapon for every character
- clear times: the sheet's numbers, reset penalties per player (3 + 3 is still free), ruleset-driven penalties, the like-for-like lead, ties, missing runs, time parsing (`53`, `1:05`), Floor-Chamber-Room numbering, and the stage flow (locked lineups only, times kept when going back, announce only when complete, edits frozen on the winner screen, old saves still load), and loading match files (exact round trip, clock paused, bad files refused)
- the alioth.wiki parser on a trimmed copy of the real 7.2 data: Chamber 1 = first halves, P1/P2 disorder split, markup stripped, "7.2" not confused with "7.1-7.2", and "latest" skipping rotations that haven't opened
- online play: turn and legality checks on team requests, refusing out-of-date lock-ins, hover and lineup visibility for each viewer (nothing hidden leaks into another viewer's copy), submit, confirm, send back and force submit, pause, clock credit after a host outage, wrong-key requests, connection tracking, and deleting ended and idle rooms

They check the rules engine, not the visual layout. The 0.1.3 online flow was also run end to end in headless Edge against the live Firebase project, with each team in its own browser profile: lobby, coin flip, a full 20-step draft from the team links, Team Verification with submit and confirm, pause, and ending the session. The security rules were probed separately: a second user holding only one team's link could not read the full state, list or find the other team's copy, write any match data, read the request queue, or delete the room.
