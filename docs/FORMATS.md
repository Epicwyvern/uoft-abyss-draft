# Formats

A **format** is what a match is played under, for example **7.2 Spiral Abyss Tourney**. The format sets two things:
- **The flow:** which stages the match has, in order, and the screen for each stage.
- **The starting rules:** a ruleset, which the host can still change in Match Setup.

Formats can differ in almost everything: the draft and bans, points and costs, penalties, and how the winner is decided. The goal is to build a new one mostly from parts that already exist.

## Where a match names its format

- `Match.format` holds the format id (e.g. `abyss-7.2`). It is set when **Start a draft** creates the match and is saved with it, in this browser and in downloaded match files. Online rooms carry it inside the match.
- **Loading** refuses a file for a format this version doesn't have, or one at a stage its format lacks.
- **Older saves and files** have no format. They were all played under the first format, so they open as `abyss-7.2` (`LEGACY_FORMAT_ID`).
- **Never rename or reuse a format id:** saved files name it.

## The pieces

| File | What it holds |
|---|---|
| `src/formats/types.ts` | `FormatDef`: id, name, end-game mode ("Spiral Abyss"), summary, picker art, default ruleset, stages, stage names, and the facts the picker shows (computed from the rules so they stay true). |
| `src/formats/index.ts` | The data registry, `FORMATS`. The engine uses it, for example to validate files. It holds no React. |
| `src/formats/screens.ts` | The UI registry, `FORMAT_SCREENS`: format id → a component that draws the screen for `match.stage`. |
| `src/formats/abyss72/` | The 7.2 tourney: `format.ts` (data) and `Screens.tsx` (its stage → screen switch). |

`App.tsx` knows no format. The offline app, the host console, and team and broadcast links all render `FORMAT_SCREENS[match.format]`.

## Reusable parts

- **Engine:** the draft snake and bonus bans (`engine/draft.ts`, `engine/bonus.ts`), lineup verification with costs and caps (`engine/verification.ts`), clear times and the result (`engine/clearTimes.ts`). All of them read their numbers from the ruleset.
- **Screens:** Match Setup, coin flip, prep, draft, Team Verification, Clear Times and Winner. Each takes `{ match, dispatch }`.
- **Online play** (`src/net`) works on whatever the match holds, so it needs no change for a new format that reuses these stages.

## Adding a format

1. Make `src/formats/<name>/format.ts` with a new `FormatDef` and a new id. Start from an existing ruleset (e.g. `cloneRuleset(defaultRuleset)` with changes), or a new one.
2. Make `src/formats/<name>/Screens.tsx`. A format that reuses the 7.2 flow can reuse `Abyss72Screens` directly. One with a different flow writes its own switch over its stages.
3. Add it to `FORMATS` (`src/formats/index.ts`) and to `FORMAT_SCREENS` (`src/formats/screens.ts`).
4. If the format needs a rule that doesn't exist yet, add it to `Ruleset` as data, read it in the engine, and give old rulesets a default in `withRulesetDefaults`.
5. If it needs a stage that doesn't exist yet, add it to `Stage` and `STAGES` in `engine/match.ts`, with its actions in the reducer.

The reducer is still shared by every format. A format whose rules can't be expressed as ruleset data is the point to give `FormatDef` its own reducer.

For how screens could be split into parts that formats switch off, configure or extend, instead of each format building its own versions of screens, see [Modularity.md](Modularity.md).
