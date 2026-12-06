# UofT Spiral Abyss Draft

UofT Spiral Abyss Draft is a browser tool for hosting the University of Toronto's 2v2 Genshin Impact Spiral Abyss draft tournament. It replaces the shared Excel sheet the host used to run each match.

The tournament flow has five steps: **draft creation**, **draft**, **Team Verification**, **clear times**, and **winner announcement**. Version **0.1.6** covers all five. What changed in each version: [docs/CHANGELOG.md](docs/CHANGELOG.md).

**Live:** [epicwyvern.github.io/uoft-abyss-draft](https://epicwyvern.github.io/uoft-abyss-draft/)

A match can run two ways:
- **Offline:** the host drives everything in one browser and shares their screen.
- **Online** (in testing): each team picks, bans and enters its lineup from its own link, while the host runs the match from a console and streams a read-only broadcast window. See [Online play](docs/GUIDE.md#online-play-in-testing).

## What it does

- **Main menu and formats:** continue the saved match, start a draft in a format (one so far, **7.2 Spiral Abyss Tourney**), or load a match file.
- **Match Setup (draft creation):** teams, players and points with the bonus bans they earn, the draft clock and prep timer, local or online, then the coin flip. Online, both teams and the broadcast check in on the same screen.
- **Draft:** the full pick/ban order with bonus, joker and extra bans, per-team chess clocks, undo, and a cut-in with the character's voice line on every lock-in.
- **Team Verification:** both lineups on one board, weapons, constellations, levels and artifacts, with live cost checks.
- **Clear times and winner:** every run's time and resets, the real abyss enemies, a fair running lead, and the winner reveal. Matches download and reload as files.
- **Online play** (in testing): each team works from its own link while the host runs a console and streams a broadcast window.

Step by step, and how the rules work: [docs/GUIDE.md](docs/GUIDE.md).

## Data and assets

- **[data/characters.json](data/characters.json):** 123 characters with element, rarity, weapon type, cost and points per constellation (including disallowed constellations), ban and pick limits, and their Enka IDs and image names. It was extracted from the tournament's cost and point sheets and matched against Enka's character data.
- **[data/weapons.json](data/weapons.json):** all 243 real 3★–5★ weapons from Yatta. Each 5★ is marked standard (the 10 standard-banner weapons) or exclusive. Cosmetic weapon skins are excluded by Yatta's `isWeaponSkin` flag. Costs live in the ruleset, and refinement doesn't affect cost.
- **[data/artifacts.json](data/artifacts.json):** the 59 artifact sets that can be worn as a 4-piece or 2 + 2. The circlet-only "Prayers" sets are excluded.
- **Images** are hotlinked from `enka.network/ui/`. When a game update adds characters, only their data entries need adding. The only images stored in the repository are a custom Lumine-and-Aether tall banner, which Enka doesn't have, the author's logo in Settings, the favicon (the game's Spiral Abyss map icon), and the 7.2 format's picker art (a crop of the tournament poster). The Spiral Abyss background, which Enka lacks too, is hotlinked from an extracted-texture repository through jsDelivr.
- **Sounds:** cut-in voice lines stream from Yatta, like the art. The interface sounds are the game's own, extracted from an install by [scripts/build-sfx.py](scripts/build-sfx.py) and stored in the repository, as are the voice clips for Settings' test line; nowhere hosts them to link to.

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

The 123 unit tests cover the rules engine, clocks, costs, clear times, match files and online play's checks, not the visual layout. Full list and the end-to-end online tests: [docs/TESTING.md](docs/TESTING.md).

## Deployment and limitations

Every push to `main` runs the tests, builds the app, and publishes `dist/` to GitHub Pages ([.github/workflows/deploy.yml](.github/workflows/deploy.yml)).

- **Offline storage:** offline, the match lives in one browser's local storage, and clearing site data erases it.
- **Online play is new:** it has been tested end to end but not yet at a live event, on phones, or across different networks. Offline mode is the fallback if anything goes wrong on match day.
- **One console browser:** online, the room belongs to the browser that went online. Clearing that browser's site data mid-match locks the host out of the room.
- **Same link twice:** opening a team's link in two places isn't blocked; both copies work.
- **Image dependency:** art depends on Enka's CDN being available. Images that fail show element-coloured tiles, and the draft keeps working.
- **First load:** background caching downloads roughly 250 MB of splash art the first time. Browsers then cache it for up to 180 days.
- **Visual design:** the Genshin-style redesign is in progress, screen by screen ([docs/DESIGN_GUIDELINES.md](docs/DESIGN_GUIDELINES.md) logs the review).
- **Layout:** built for a 16:9 desktop or stream view; smaller screens haven't been tested.

## Remaining work

- A live online test of Clear Times and the winner screen with real teams.
- Revisit the main menu, Settings and the format picker with the design work from Match Setup: Settings as a screen laid out like Rules, the star switch for the voice language, detail-card pop-ups such as Load a draft, and the format card's open item ([docs/DESIGN_GUIDELINES.md](docs/DESIGN_GUIDELINES.md), "Next").
- Finish the screen-by-screen design review: the coin flip onwards ([docs/DESIGN_GUIDELINES.md](docs/DESIGN_GUIDELINES.md)).
- Match export and a match archive, to replace the spreadsheet's Draft History tab ([docs/MULTIPLAYER.md](docs/MULTIPLAYER.md) §10).
- A weekly GitHub Action that checks image links and adds new characters, weapons and artifact sets.
- A per-patch script to fill in Enka IDs and image names for new characters.
- Element sounds in the draft: the first click on a character plays the game's sound for their element. Wwise event 1991263608 holds the seven element sounds; extract them with [scripts/build-sfx.py](scripts/build-sfx.py).
- Character themes on lock-in: a snippet of the character's theme plays under the cut-in, quieter than the voice line, with its own volume in Settings. Source: the 30-second previews from Apple's free iTunes Search API, hotlinked. It covers every Genshin album HOYO-MiX has released (at least 50, about 1,900 tracks), and the six Stellar Moments albums (152 tracks, 2021 to January 2026) hold most themes. Each character stores an iTunes track ID, filled in by a script like `fetch-quotes.mjs`. The albums don't say which character a track belongs to, so that mapping is done by hand. Characters with no album track yet (Illuga's "Serenada Soloveyechka", from his character trailer, released after Vol. 6 and likely on Vol. 7) use a bundled clip until an album has the track. The user supplies the clip, or has it cut from the official trailer or extracted with [scripts/build-sfx.py](scripts/build-sfx.py). Characters with no theme get a fallback track from another Genshin album.

### Easter eggs

Details in [docs/EASTER_EGGS.md](docs/EASTER_EGGS.md).

- Zhongli on the coin flip, which will become a Mora coin: on a random chance, one of his voice lines about Mora with one of his emotes.
- Venti when time is added to a team's clock during the draft: his emote pops up and says "Ehe!".
- Istaroth during the prep timer. The form is still undecided.

## Docs

- [docs/GUIDE.md](docs/GUIDE.md): running a match, step by step, and how the rules work.
- [docs/CHANGELOG.md](docs/CHANGELOG.md): version history, what changed in each release.
- [docs/TESTING.md](docs/TESTING.md): what the tests cover.
- [docs/DRAFT_PHASE.md](docs/DRAFT_PHASE.md): the draft creation and draft spec, with every rule and decision.
- [docs/VERIFICATION_PHASE.md](docs/VERIFICATION_PHASE.md): the Team Verification spec.
- [docs/CLEAR_TIMES_PHASE.md](docs/CLEAR_TIMES_PHASE.md): the Clear Times and Winner spec.
- [docs/MULTIPLAYER.md](docs/MULTIPLAYER.md): online play: design, decisions, build status, and Firebase setup (§12.2).
- [docs/FORMATS.md](docs/FORMATS.md): formats: what one is and how to add one.
- [docs/EASTER_EGGS.md](docs/EASTER_EGGS.md): planned easter eggs.
- [docs/Modularity.md](docs/Modularity.md): how screens could become modular parts that formats switch off or extend (analysis, not built yet).
- [docs/DESIGN_GUIDELINES.md](docs/DESIGN_GUIDELINES.md): the design system and the UI/UX review log.
- [docs/ASSET_SOURCES.md](docs/ASSET_SOURCES.md): image and data source research.
- [docs/DISCOVERY.md](docs/DISCOVERY.md): initial discovery across all five steps.

## License

No license has been chosen yet, so all rights are reserved until one is added. Genshin Impact character art and names belong to HoYoverse; this is a non-commercial fan tool for a university club event.
