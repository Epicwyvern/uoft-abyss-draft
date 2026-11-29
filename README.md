# UofT Spiral Abyss Draft

A browser app the host runs to facilitate the 2v2 Spiral Abyss draft tournament: draft setup and coin flip, then the pick/ban draft. Verification, clear times and the winner screen come later.

## Run it

Requires Node 20+.

```bash
npm install
npm run dev        # open http://localhost:5173
npm test           # rules engine unit tests
npm run build      # static build in dist/ (deployable to any static host)
```

Character art loads directly from Enka.Network, so the app needs internet.

## Where things live

| Path | What |
|---|---|
| `src/config/ruleset.ts` | **All tournament rules** (draft order, bonus ban table, timers…). Also editable in the app under *Advanced: tournament rules*. |
| `src/engine/` | Pure rules engine (draft order, availability, chess clock), plus unit tests |
| `src/screens/` | Settings, Coin flip, Prep, Draft screens |
| `data/characters.json` | Roster: cost, points, Enka asset names |
| `data/weapons.json` | 5★ weapons with standard/exclusive pool (for verification, later) |
| `docs/` | Specs and research: start with `docs/DRAFT_PHASE.md` |

## Host controls (draft screen)

- Click a portrait to select it, then **Lock in** (or double-click it).
- Type to search; **Enter** selects the first match, and Enter again locks it in.
- **Esc** clears the selection; **Ctrl+Z** undoes.
- Clocks: pause/resume and ±10s per team. A clock that runs out turns red, and the draft continues.
- The match autosaves in the browser, so a refresh resumes where you were.
