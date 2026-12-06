# Multiplayer: Discovery & Spec (initial)

This document is the first design pass at **networking the draft tool**. Each team would act from its own client, while the host keeps control from a console and streams a view-only broadcast. Nothing here is built yet. It records what exists today, what we decided on 2026-11-30, and what is still open.

It also gathers the earlier analysis of **what the ruleset controls** (§11), because networked play and other tournaments' rules both depend on the match format being complete.

Markers: ✅ decided · 🟡 my default, easy to change · ❓ open (§13)

---

## 1. Why: three Discord calls

An event runs in **three Discord calls**:

| Call | Who | Purpose |
|---|---|---|
| 1. Main | Host, viewing party | The host shares the board here |
| 2. Team 1 | Team 1's players | Private strategy |
| 3. Team 2 | Team 2's players | Private strategy |

The teams are kept apart on purpose, so they can talk strategy. Discord puts each person in one voice channel at a time, and you have to be in a call to watch its stream. So **the players can't see the board**. With teams in their own calls, the host also can't hear their picks directly.

So the teams need to **see the board without the stream**, and eventually **make their own picks and bans** ✅. That's option (b) from the discussion: team clients that act for their own side, with the host in charge.

## 2. What exists today (0.1.2)

- **One browser, no networking.** The host drives everything. The match autosaves to that browser's `localStorage`.
- **A pure, deterministic engine.**
  - `createReducer(lookup, catalog)` applies an `Action` to a `Match` and returns the new `Match`.
  - The draft is an ordered list of locked-in character ids. Everything on screen is derived from that list and the ruleset.
  - Clocks are stored as timestamps (`remainingMs`, `runningSide`, `since`), not ticks. So any client can compute the time left from the state plus the current time.
- **The match is already a versioned JSON document** (`Match`, `version: 1`), with `migrateMatch` for older saves. It contains:
  - the settings
  - a copy of the ruleset
  - the coin flip and sides
  - prep and clocks
  - the draft log
  - the verification state
- **Rules are data** (`Ruleset`): the draft order, bonus-ban table, timers and verification rules. §11 lists what isn't data yet.

The engine was built as one pure reducer, so it **can run unchanged on a server**. Most of the networking design follows from that.

## 3. Clients and roles ✅

| Client | Who opens it | Can do | Sees |
|---|---|---|---|
| **Broadcast** | The host, as a second window. **It is the host's stream** in the main call, which viewers tune into | Nothing. No controls, cursors or hover states of its own | Everything the console sees except host-only details: public state plus both teams' hovers (§5) |
| **Console** | The host (the "dev console") | Everything in today's app: undo, override, edit either side, confirm, lock, pause, settings, coin flip, clear times | Everything, including both teams' private state |
| **Team 1 / Team 2** | Each team's players, from their own call | Pick and ban on their own turns; edit their own side's verification and **Submit** it | Public state, plus their own team's private state |

- The **console** grows out of today's app, which already has every host control. The **broadcast** is today's screens, read-only and laid out for 16:9.
- So there are **three parties**: the host (console plus broadcast, on one machine), Team 1 and Team 2 ✅.
- Teams **never confirm**. Confirming and locking lineups stay with the host ✅.
- **Access by per-match secret links** ✅, pasted into each team's Discord text channel, e.g. `…/#room=ab12cd&team=A&key=…`. No accounts or Discord login. The console can re-issue a link.
- **Links identify the team, not the side ✅.** Sides aren't known until the coin-flip winner chooses, so a link names team A or B (as the engine already does), and the console maps each team to Team 1 or Team 2 after the side choice.
- **One console ✅.** The host opens exactly one console per room. The host is trusted, so there's no lock against a second console tab.
- **No deploys during an event ✅.** The app, ruleset and asset data are updated before an event, never during one, so all clients run the same version.
- **No spectator role ✅.** Viewers watch the host's stream. Archived matches have read-only links (§10).
- **One open client per team** ✅. Each team keeps exactly one link open, so there's no question of which teammate locks in. 🟡 If the same team link connects twice, the newer connection takes over, and the older one shows "Opened elsewhere".
- **One match runs at a time** ✅. There's one room and one console, with no switching between matches.

## 4. Architecture

### 4.1 Who runs the rules

Every client sends **requests**, and **one authority** checks them, applies them with the existing reducer, and publishes the result. The authority checks:
- **role:** may this client do this?
- **turn:** is it this team's step?
- **legality:** the existing `unavailableReason` and verification rules
- **freshness:** the log length the request was made against matches the current one

Freshness rejects out-of-date requests. If the host undoes while Team 1 clicks Lock in, the click arrives against an old log and is refused, and Team 1's client shows the new state.

After each change, the authority publishes **each role's own copy** of the state (§5). It sends the whole visible state, not individual changes, so reconnecting is simple: you get the latest version. A match is about 5 KB.

There are two ways to place the authority. **Option A is the plan for now** ✅:

**Option A: the host's console is the authority, over a hosted relay.**

```
 Team 1 client ──request──▶ ┌────────────────────┐ ──request──▶ Console (runs the reducer, decides)
 Team 2 client ──request──▶ │  Relay (hosted DB)  │ ◀──state───        │
 Team 1 client ◀──T1 copy── │  stores + pushes    │                    ▼
 Team 2 client ◀──T2 copy── └────────────────────┘             Broadcast window (same machine)
```

- The relay is a hosted realtime database. It only stores and pushes data; **no server code is written or deployed**. The site stays on GitHub Pages.
- The console runs the same reducer as today, so the rules are enforced by code that already exists and is tested.
- **"The host's tab must be open" isn't a real drawback here.** The match can't run without the host anyway: they stream the broadcast and run the event. If their browser reloads, the console reads the latest state back from the relay and carries on.
- The host is trusted, so enforcing the rules in the host's browser is fine. Team clients can only write requests, never state.

**Option B: a server room is the authority** (Cloudflare Durable Objects).

```
 Team 1 / Team 2 / Console ──request──▶ Match room (server, runs the same reducer) ──each role's copy──▶ all clients
```

- More robust: the match survives the host's browser, the server's clock is the reference, and role filtering happens on the server.
- More setup: a Cloudflare account, the `wrangler` CLI, and a small Worker to deploy and maintain.
- **The requests and per-role copies are identical in both options**, so moving from A to B later only replaces the transport.

### 4.2 Hosting options

Requirements: free, very easy to set up, realtime push, presence (for connection and ready checks), a server clock (§6.3), and no deploy step beyond GitHub Pages.

| Service | Free tier (verify before building) | Setup | Presence / server time | Fit |
|---|---|---|---|---|
| **Firebase Realtime Database** (Spark plan) | No card. 100 simultaneous connections (hard cap, can't be raised on Spark), 1 GB stored, 360 MB/day (~10 GB/month) downloaded. **Never pauses** | Create a project, enable Realtime Database and anonymous sign-in, paste the config into the app. No backend code | Built in: `.info/connected` + `onDisconnect` for presence, `.info/serverTimeOffset` for clock sync | **Chosen ✅ (2026-11-30).** Covers every requirement out of the box; our usage is tiny |
| Supabase (Realtime + Postgres) | No card. 200 peak realtime connections, 2M messages/month, 100 messages/s, 500 MB database, 5 GB egress, 2 active projects. Projects **pause after a week without "sufficient user database activity"**; restoring takes minutes, and a long-paused project may not be restorable | Easy (channels + presence) | Presence yes; server time needs a query | The main non-Google alternative. Considered, and set aside for the pause. Keep-alive pings (e.g. from a scheduled GitHub Action) are a common workaround, but Supabase doesn't promise they count, and reports are mixed |
| Ably / Pusher | Free tiers with message caps (ample for us) | Easy, but protecting team channels needs a token endpoint, i.e. some server code | Presence yes | Fine, but more setup than Firebase for no gain |
| Cloudflare Durable Objects (PartyKit/PartyServer) | The Workers free plan includes Durable Objects | Account + CLI + deploy a Worker | The server is the clock; presence is code we write | **Option B**, if we outgrow A |
| Peer-to-peer (PeerJS, Trystero) | Free | Easy | No | Rejected: fragile across home networks and school Wi-Fi, and it relies on public signalling servers |

**Firebase layout for Option A:**

```
rooms/{roomId}/
  requests/{pushId}        ← teams and console write requests (append-only)
  host/{hostKey}           ← console writes: full state (console reloads, broadcast)
  team/A/{aKey}            ← console writes: team A's copy (public + team A private)
  team/B/{bKey}            ← console writes: team B's copy
  presence/{role}          ← each client, removed automatically on disconnect
```

- Security rules allow reading a copy only by its exact path, which contains that role's secret key. Listing parent paths is denied, so a team can't discover the other team's key. That matches "per-match secret links are good enough" ✅.
- Only the console (identified by its anonymous sign-in) may write state paths. Teams may only append requests, and each request carries the team's key, which the console checks.

**Why Firebase, and the trade-off we accepted.** It needs no server code, never pauses, and has presence and a server clock built in. It is a Google product. Concerns raised about Google (its advertising business, antitrust rulings, the Project Nimbus contract, emissions, product shutdowns) were weighed on 2026-11-30. None affects whether Firebase works, and the club chose it as the least-effort option. If the club later prefers not to depend on Google, Supabase is the fallback; the requests and per-role copies don't change (§4.1).

### 4.2.1 Firebase setup and data handling

- **Ownership ✅:** the project starts under the developer's own Google account. To hand it over later: in Firebase console → Project settings → **Users and permissions**, add the new account as **Owner**; once they've accepted, remove the old owner. A project must always have at least one Owner. With no billing account attached, there's nothing else to move. Optionally add a second organizer as Owner early, so access doesn't depend on one person.
- **Plan:** stay on the free Spark plan with **no billing account**, so it can never charge anyone.
- **Analytics:** **decline Google Analytics** when Firebase offers it during project creation. The tool doesn't need it.
- **Location ✅: US** (`us-central1`). It's chosen at creation and can't be moved later.
- **No student data ✅:** the tool stores no UofT student data (no names, student numbers or school emails), so school data rules don't apply.
- **Minimal data:** store Discord handles, not real names, and no emails or contact details. Players never create accounts; anonymous sign-in only identifies browsers.
- **Tell players:** the event rules or Discord announcement should say that match data (handles, picks, lineups, clear times) is stored in Firebase to run matches and keep history, and how to ask for removal.
- **Retention ✅:**
  - **Live room data** (role keys, requests, per-role copies, presence) is deleted when the host archives the match, or about 48 hours after the room's last activity, whichever comes first.
  - **Archived matches have no time limit.** Storage isn't a constraint (about 5 KB per match). The announcement says records are kept and how to ask for removal; a removal request can be met by blanking the player's handle and keeping the draft.
  - **End-of-season export:** the free plan has no automatic backups, so the host downloads the season's matches (§10) as the durable copy.
- **Config:** the Firebase config in the app's code is public by design; the security rules and per-match secret keys do the protecting.

### 4.3 Offline fallback ✅

Today's single-browser mode stays. If the service is down on match day, the host opens the console in **local mode** and runs the match as now, streaming the board in the main call. Every networked feature has to degrade to this.

## 5. Visibility

Three levels of information:

| Level | Examples | Who sees it |
|---|---|---|
| **Public** | Locked-in picks and bans, clocks, the current step, confirmed lineups, clear times | Everyone |
| **Team-private** | A team's hover | That team and the host (console and broadcast). The opposing team only if the match setting allows (§5.1) |
| **Team-only** | A team's verification lineup before it's submitted, when the lineup setting is "On submit" | That team only: **not** the opposing team, the console or the broadcast (§5.2) |
| **Host-only** | Role keys, the audit log, server/connection details | Console |

The server sends each role **its own filtered copy** of the match. A team client never receives the other team's private data, so it can't be read from the browser's dev tools either.

### 5.1 Hover ✅

- While it's their turn, a team can **hover** a character before locking in, like LoL's pre-lock.
- The hover is always visible to **that team** and to **the host**: the console and the broadcast. The broadcast is the host's stream, so viewers in the main call follow the hovers too ✅.
- The **opposing team** is set per match:
  - **Hidden from enemy** (🟡 default): the enemy sees only locked-in picks.
  - **Visible to enemy:** everyone sees the hover.

  It's a **draft setting at match creation**.
- Hovers are temporary and are never written to the draft log.
- The opposing team's client **never receives** the other team's hover. Teams are in their own calls and don't watch the host's stream, so the setting holds in practice ✅.

### 5.2 Verification lineups ✅

- Each team edits its own side, then **Submits**. The host **Confirms**, as now, or sends a lineup back by un-submitting it.
- Lineup visibility is a **draft setting at match creation** ✅. Unlike hover, it applies to **everyone except the team itself**: the opposing team, the host's console and the broadcast.
  - **On submit** (✅ default): a team's lineup is hidden from everyone until **that team** submits it, then revealed to all at once. It doesn't wait for both teams. This keeps the surprise, which matters most when a flex pick could go in either chamber.
  - **Live:** everyone watches the lineup being entered, as on today's single board.
- In "On submit" mode the host can't see or edit a team's lineup before it's submitted, but can **force-submit** it from the console if something goes wrong (§9). After submission the host can edit or un-submit it as usual; un-submitting hides it again until the team resubmits.
- **Trust note:** in Option A the host's console is the authority, so a team's unsubmitted edits pass through the host's browser. The console doesn't display them, but they're not cryptographically hidden from the host. The host is trusted, so this is acceptable; Option B would keep them on the server.
- Local (offline) mode has a single board, so this setting doesn't apply there.
- A team can't edit after it submits; it presses **Take back to edit** first (until the host confirms). A host edit after submission un-confirms the team but keeps it submitted, so the lineup doesn't disappear from the host's view. **Send back** un-submits it.
- **The team client** shows only the team's own two chambers until the host confirms its lineup, then switches to the full board the broadcast sees (2026-11-30).

### 5.3 New settings

```ts
interface MatchSettings {
  // …existing…
  visibility: {
    /** Can the opposing team see a team's hover? (The team itself, console and broadcast always do.) */
    hoverToEnemy: 'hidden' | 'visible';             // ✅ default 'hidden'
    /** When can anyone other than the team itself (enemy, console, broadcast) see its verification lineup? */
    lineupVisibility: 'onSubmit' | 'live';          // ✅ default 'onSubmit' (per team, not both)
  };
}
```

These are per-match settings, not ruleset rules. They change what people see, not what's legal.

## 6. Match flow when networked

```
Console creates the match (settings, ruleset, visibility) → room + role links
  → Connection Check: each team connects and presses Ready; everyone sees who has joined and who is ready
  → Coin flip: the host's console flips (random in the host's browser; the host is trusted) ✅
  → Side choice: the winning team picks Team 1 or Team 2 on its own client ✅ (the console can override)
  → Prep timer
  → Draft: bonus bans → snake. On its turn a team hovers, then locks in; the console can do anything
  → Draft complete → Verification: teams edit their own side → Submit → host Confirms → host Locks
  → Clear times: the host enters times; teams see them ✅
  → Winner (later)
  → Match saved to the archive (§10)
```

### 6.1 Connection Check: ready and connection status ✅

- Each client shows its **connection status**. The console shows for each team whether it's connected, and whether it's ready.
- **Ready check:** both teams press Ready before the console can start the prep timer or draft. The host can override this.
- **Reconnecting** reloads the latest state for that role. Hovers are kept for a short grace period 🟡.

### 6.2 Draft input

- A team client offers the same grid as today, limited to legal characters: search, filter, hover, **Lock in**. It's active only on that team's turns, including bonus bans when the team has them.
- The console keeps every current control: lock in for either side, undo, reset. An override is just another request, sent with the host's role.
- Each team has one open client ✅, so whoever is at that team's keyboard hovers and locks in.

### 6.3 Clocks: reminder only ✅

- **The server's time is the only time.** Each client measures how far its own clock is off from the server's when it connects and adjusts for it, so all clocks agree.
- **Running out has no effect, and should stay that way.** At 0:00 the clock freezes red (`overtime: 'freezeRed'`, as now), and the draft goes on. The clock reminds teams to finish on time. Organizers nudge late teams over Discord.

### 6.4 Pause ✅

- **Pause** (console only) stops the clocks and rejects team requests until it's lifted. Every client shows a "Paused by host" banner.
- It extends today's clock pause to cover team input as well.
- **Host disconnect auto-pauses ✅.** If the console drops, every client shows a "Host disconnected" banner and the clocks stop. The console's presence entry records the server time it went offline (via `onDisconnect`), so clients freeze their clocks at that moment. When the console comes back, it applies a pause covering the gap, logged as `by: 'server'`, so no team loses time.

### 6.5 Clear times ✅

The host enters the clear times in the console, and teams and the broadcast see them live. **No dispute features.** Disputes are handled in Discord.

## 7. Audit log ✅

Every accepted request is recorded with who sent it and when, using the server's time:

```ts
interface LogEntry {
  seq: number;              // position in the room's history
  at: number;               // server time (ms)
  by: 'console' | 'A' | 'B' | 'server';   // teams by link (A/B), since sides change per match
  action: Action;           // the reducer action as applied
}
```

- The console can show the log, e.g. "12:04:31 · Team 1 · lock in Furina (step 7)" and "12:05:02 · Host · undo".
- Replaying the log through the reducer rebuilds the match exactly. This is what makes the archive (§10) and the draft replay work after the fact.
- Rejected requests are not logged 🟡 (they could be logged for debugging).

## 8. Match format

Today's `Match` stays the core and gets a version bump:

```ts
interface MatchDocument {
  schemaVersion: 2;
  id: string;                      // room / archive id
  createdAt: number;
  ruleset: Ruleset;                // full copy, including the per-character rules from §11
  settings: MatchSettings;         // + visibility (§5.3)
  state: Match;                    // the current state, as today
  log: LogEntry[];                 // the audit log (§7)
  private: {                       // never sent to the opposing team
    hover: Record<Side, string | null>;
    // Unsubmitted verification edits are part of state.verification and are filtered by role.
  };
}
```

- **Draft lock-ins** gain a timestamp and who made them, from the log entry. The `Match.log` of character ids stays as it is, so the engine doesn't change.
- **Verification** gains `submitted: boolean` per team, next to `confirmed`.
- **Import validation:** a match or ruleset loaded from a file, or sent by a client, is checked properly against the format. Today's import only checks the basic structure.
- `migrateMatch` grows into a migration for each version, so archived matches always load.

## 9. Requests: who can send what

| Request | Console | Team (own side) | Notes |
|---|---|---|---|
| `hover` | ✅ | ✅ on its turn | Never logged; filtered per §5.1 |
| `lockIn` | ✅ any step | ✅ on its turn | Legality and freshness checks |
| `undo`, `resetDraft` | ✅ | — | |
| `ready` | override | ✅ | Connection Check |
| `flipCoin` | ✅ | — | Random in the host's console |
| `chooseSide` | ✅ override | ✅ coin-flip winner only | |
| `prepToggle/Reset/Skip`, `clockAdjust`, `pause/resume` | ✅ | — | |
| `swapPicks`, `swapChamberPlayers`, `setLoadout` | ✅ either side (in "On submit" mode, only after that team submits) | ✅ own side, until host confirms | |
| `submitLineup` / `unsubmitLineup` | ✅ | ✅ own side | |
| `forceSubmit` | ✅ | — | Emergency only ✅: submits a team's lineup as it stands (revealing it in "On submit" mode) if something goes wrong. Logged |
| `confirmTeam`, `lockLineups` | ✅ | — | Teams never confirm |
| `setClearTime` (later) | ✅ | — | |
| `updateSettings`, `updateRuleset` | ✅ before the draft starts | — | Frozen once the draft starts ✅. Rules never change mid-match: the app and ruleset are updated before tournament matches, so there's no mid-match override |

## 10. Match archive (separate from networking) ✅

Storing finished matches to view later is useful **with or without** networking:

- **Local first:** export and import a `MatchDocument` as a JSON file, and keep an archive list in the browser. This replaces the sheet's Draft History tab.
- **Networked:** rooms persist their documents. The console lists past matches, and a read-only link opens any of them, with the draft replay.
- The audit log makes the archive complete: the order, timestamps and overrides are all there.
- **Download and upload at will ✅**, whatever the retention policy. The download is a **compact format** the app can read back:
  - It stores only the inputs: the settings, the ruleset (or a preset's id and version, if it's an unmodified preset), the coin flip and sides, the clear times, and the action log with who sent each action and when.
  - Everything else (the board, clocks, recap) is rebuilt by replaying the log through the reducer, so it isn't stored.
  - It's plain JSON with no hovers, connection data or role keys.

## 11. Rules as data: what is and isn't configurable

Supporting other tournaments relies on the same match format, so it's planned together.

**Configurable today (`Ruleset`):**
- the pick/ban order (any length or pattern)
- the bonus-ban table and the order of bonus bans
- players per team
- timers: the per-team clock, prep, and whether clocks run during bonus bans
- verification: chambers, characters per chamber, the chamber and team caps, weapon costs by category, weapon cost exceptions, and levels

**Still tied to 7.2a:**
1. **Character costs and points are in `data/characters.json`, not the ruleset.** So are `bannable`, `maxPerTeam` and the allowed constellations. A new cost sheet means editing shared data, and archived matches would show the new costs.
2. **What each step kind means is code:** ban, pick, joker and extra. That includes joker bans blocking only the opponent and deny-bans being allowed.
3. **No mirror picks:** a character can be picked once per match across both teams.
4. **Bonus bans** go to one team, before the snake, from the points the host enters for each player. **Calculating points is out of scope ✅:** the host is responsible for entering correct per-player points at setup, so the sheet's level bonus (+5 at level 95, +10 at 100) won't be implemented.
5. **Levels** are breakpoints in the ruleset (`[1, 20, 40, 50, 60, 70, 80, 90, 95, 100]`, display only), and the level popover also takes any level 1–100. ✅ Done.
6. **Structure:** exactly two teams, sides from a coin flip, the chess clock, the 2-chamber mirrored board, and the 8-column recap.

**Plan:**
- **Split game facts from tournament rules.** `characters.json` keeps the facts: element, rarity, weapon type and art. The ruleset gains a per-character table of costs, points, allowed constellations, `bannable` and `maxPerTeam`, plus weapon pools. Each match then carries everything it was played under.
- **Ruleset presets as versioned files** (e.g. `rulesets/7.2a.json`), selectable in Settings.
- **Named options for likely variations**, not a rules language. Each is an engine option with tests:
  - `allowMirrorPicks`
  - where bonus bans happen
  - clock style (per team or per step; reminder only, per §6.3)

  A genuinely new mechanic is a code change in the engine, with tests.

## 12. Build plan

Each step ships on its own and keeps the offline mode working.

1. **Format first:** `MatchDocument` v2, per-version migrations, import validation, file export/import, and the local archive (§8, §10). Move character costs and points into the ruleset (§11). *No networking.*
2. **Split console and broadcast** into two pages on one machine, kept in sync through the browser (e.g. `BroadcastChannel`). The host streams the broadcast and drives from the console. This tests the two-window setup before any server work. *No networking.*
3. **Relay with read-only team views (Option A):** a Firebase project; the console publishes each role's copy; team links are view-only; presence and connection status. **This solves the three-call viewing problem.**
4. **Team draft input:** lobby and ready check, team hover and lock-in, the visibility settings (§5), pause, the audit log, and the freshness check.
5. **Team verification:** edit own side, Submit, host Confirm, hidden-until-submitted.
6. **Clear times** (host entry, team view) and the networked archive. *Clear times built (2026-12-02); the archive isn't.*

**Status (2026-11-30):** steps 2–5 are built, ahead of step 1 (the archive isn't needed to play online). Step 3 waits only on the Firebase project; until it's configured, online play runs in **same-browser test mode** (tabs of one browser share the room through `localStorage`).

| Piece | Where |
|---|---|
| Rules of online play: request checks, per-viewer filtering, pause, outage credit | `src/net/authority.ts` |
| Console side of a room (reads requests, publishes copies, audit log, re-issue links, end/sweep) | `src/net/host.ts` |
| Team / broadcast side | `src/net/client.ts` |
| Relay interface + in-memory test relay; same-browser relay; Firebase relay | `src/net/relay.ts`, `localRelay.ts`, `firebaseRelay.ts` |
| Links, paths, request and view types | `src/net/protocol.ts` |
| Console bar (status, Pause, Links, Log, End online) | `src/net/ConsoleBar.tsx` |
| Connection Check (links, Joined → Ready, Ready button) | `src/screens/MatchSetup.tsx` |
| Security rules | `database.rules.json` |

**Notes from the build:**
- Match state and views are stored in the relay as JSON strings, because Firebase drops empty arrays and `null`s.
- The 48-hour cleanup (§4.2.1) has no server to run it. Whenever a console opens a room, it deletes any room idle for 48 hours; the security rules allow exactly that.
- "Opened elsewhere" for a second copy of a team link (§3) isn't built; both copies would work.

### 12.2 Firebase setup (one time)

1. Sign in to the Firebase console with the owning Google account and **create a project** (decline Google Analytics).
2. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable.**
3. **Build → Realtime Database → Create database**, location **United States (us-central1)**, start in **locked mode**.
4. In the database's **Rules** tab, paste the contents of `database.rules.json` and **Publish**.
5. **Project settings → Your apps → Web (`</>`)** → register the app (no hosting) → copy the `firebaseConfig` object into `src/net/firebaseConfig.ts`, replacing `null`.
6. Push. The site rebuilds, and online matches now use Firebase: team links work from any device.

### 12.1 Testing ✅

Automated tests (layers 1–2) plus a manual rehearsal (layer 3). The automated tests run entirely in code and never touch Firebase.

1. **Pure logic, no Firebase (Vitest, as today).** The authority's checks (role, turn, legality, freshness) and the per-role filtering are plain functions, tested like the reducer. Tests here cover most bugs, including visibility leaks: e.g. "team B's copy never contains team A's hover or unsubmitted lineup".
2. **Fake relay, no Firebase (Vitest).** The transport sits behind a small interface (send request, publish copies, subscribe, presence). An in-memory fake runs a console and two team clients in one test to script scenarios: the undo vs. lock-in race, a reconnect, a host disconnect and auto-pause, force submit.
3. **Manual rehearsal on the real Firebase project.** Test rooms are separate from real matches and are deleted about 48 hours after their last activity (§4.2.1).
   - On one machine, open the console, broadcast and both team links (separate browser profiles or a private window per team).
   - **Check the security rules by hand:** from team A's link, confirm you can't see team B's hover or unsubmitted lineup, and that team A can't act on team B's turn.
   - Then hold a dress rehearsal with real people in three Discord calls before the first networked event.

There's **one Firebase project** ✅ and no Firebase Emulator ✅; the security rules are covered by the manual check above.

## 13. Open questions

**Answered (2026-11-30):**
- One link open per team, so there's no captain question.
- The coin-flip winner chooses the side on its own client.
- The broadcast is the host's stream, so it shows hovers. A team's hover reaches that team and the host, never the opposing team.
- One match runs at a time.
- Per-match secret links are enough.
- Start with Option A: the host's console is the authority, over a hosted relay (§4.1).
- The relay is **Firebase Realtime Database** (§4.2).

**Answered (2026-11-30, second pass):**
- Firebase owner: the developer's own account to start, transferable later. Location: US. No UofT student data is stored.
- Lineup visibility is a match setting that applies to everyone but the team itself (enemy, host, broadcast): live, or on submit (default; per team, not both).
- Retention: live room data is deleted after the match; archived matches are kept with no time limit, with removal on request and an end-of-season export.
- Rules don't change mid-match.
- Points calculation is out of scope; add an "any level" option.
- Matches can always be downloaded and uploaded in a compact format.

**Answered (2026-11-30, third pass):**
- Links identify the team (A/B); the console maps teams to sides after the choice.
- A host disconnect shows a banner and auto-pauses the clocks.
- One console per room, by trust; no lock.
- No deploys during events.
- The host can force-submit a lineup from the console.
- The coin flip runs in the host's console.
- No spectator role; the stream is enough.
- Character ids are fixed.

- Testing: automated tests in code alongside a manual rehearsal (§12.1). One Firebase project, no Emulator.

**Still open:** none as of 2026-11-30.
