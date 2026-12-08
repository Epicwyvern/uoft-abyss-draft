# Asset & Data Sources (research, 2026-11-29)

The question: which public source gives us an up-to-date character list and the graphics we want (side busts, card portraits, banner/splash art, weapon icons)?

Every endpoint below was tested live from this machine on 2026-11-29. Statuses are what came back, not what the docs claim.

## Decision

**Load images directly from Enka.Network's CDN** (user decision, 2026-11-29). Nothing is downloaded or stored in the repo. Each character record holds a pointer to its Enka entry, and the app builds the image URL from it. When the game updates, we only update or add those pointers.

Checks behind this (2026-11-29):
- **494 / 496** image URLs for the 123-character roster return 200. The only two that 404 are the Traveler's tall gacha card, which doesn't exist since Traveler has no wish banner. The app falls back for those.
- **No hotlink protection.** Images load with a `localhost` or `github.io` Referer.
- `Access-Control-Allow-Origin: *`, so canvas effects are possible later.
- Served by Cloudflare with `Cache-Control: max-age=15552000` (180 days). After the first load, the browser serves images from its cache.

## Source comparison

| Source | Status | Character list | Images | Verdict |
|---|---|---|---|---|
| **Enka.Network** | ✅ Live. Data repo updated 2026-11-04 (patch 7.2) | `store/gi/avatars.json` + `store/gi/locs.json` (names) on GitHub | ✅ `https://enka.network/ui/<TextureName>.png`: side bust, icon, gacha card, splash, weapon icons | **Chosen** |
| **Ambr / Yatta** (`gi.yatta.moe`) | ✅ Live | `/api/v2/en/avatar` (138), `/api/v2/en/weapon` (279) with clean names, rarity, element, weapon type, release date | ✅ `https://gi.yatta.moe/assets/UI/<TextureName>.png`, same texture names | Backup image host (same `assetName` works). Best **weapon list** source. |
| genshin.dev (`api.genshin.dev`, `genshin.jmp.blue`) | ❌ Down (502 / 521) | — | — | Dead |
| Genshin Wizard | ❌ No public API | — | — | A Discord bot, not a data source |
| AnimeGameData2 (Dimbreath, GitLab) | ✅ Updated 2026-11-12 (7.2) | Raw `ExcelBinOutput` / `TextMap` | ❌ No images | The upstream raw data Enka and Yatta are built from. Not needed directly. |
| Hakush.in | ❌ Domains don't resolve from here | — | — | Skip. It's a leak-data site and a legally shaky dependency. |

## How these tools do it

They **datamine the game client**, extract the UI textures under their internal names, and host them on their own CDN. Their JSON maps each character to its texture name:

```
character → enkaId → (avatars.json: SideIconName) → assetName → https://enka.network/ui/<prefix><assetName>.png
```

The internal name often **differs from the display name** (26 of our 122 non-Traveler characters):

| Display | `assetName` | | Display | `assetName` |
|---|---|---|---|---|
| Jean | `Qin` | | Noelle | `Noel` |
| Xianyun | `Liuyun` | | Kirara | `Momoka` |
| Raiden Shogun | `Shougun` | | Yae Miko | `Yae` |
| Sandrone | `MarionetteNew` | | Skirk | `SkirkNew` |
| Alhaitham | `Alhatham` | | Baizhu | `Baizhuer` |
| Lyney / Lynette | `Liney` / `Linette` | | Thoma | `Tohma` |
| Yanfei | `Feiyan` | | Ororon | `Olorun` |
| Kuki Shinobu | `Shinobu` | | Amber | `Ambor` |

…and more. The full set is in `data/characters.json`.

**Architecture decision:** every character stores `enkaId` and `assetName` explicitly, including the ones whose names match. That keeps the structure uniform with no special-case aliases. The fields are generated from Enka's data, not typed by hand, and `enkaId` lets a script re-check or refresh them after a patch. Deriving names from display names would silently break on irregular cases like the ones above.

## Asset types, mapped to the references in `Design Reference/`

| Reference | URL prefix (`https://enka.network/ui/` + prefix + `assetName` + `.png`) | Size | Use |
|---|---|---|---|
| `Character Side Bust Reference.PNG` | `UI_AvatarIcon_Side_` | 128×128, transparent, ~17 KB | Pick-slot circles, ban squares |
| `Character Card Reference.PNG` | `UI_AvatarIcon_` | 256×256 face, ~95 KB | Selection grid. The card background and element badge are built in CSS from rarity and element. |
| `banner art referencel.webp` | `UI_Gacha_AvatarImg_` | 2048×1024, **1.7–3.3 MB** | Selection-pane background |
| (bonus) | `UI_Gacha_AvatarIcon_` | 320×1024, ~560 KB (**missing for Traveler**) | Lock-in reveal / tall card |
| Weapons (Phase 2) | `UI_EquipIcon_<Type>_<Name>` (name from Yatta's weapon list) | 512×512 | Verification |

**Traveler:** `assetNames: ['PlayerGirl', 'PlayerBoy']` (Lumine, Aether). Both twins are shown so neither is favoured (see DRAFT_PHASE §6). The art is the same for every element; only the badge changes. Enka has **no tall card** for Traveler, so a custom twin banner (`Design Reference/Traveler Tall Banner.png`) is served locally through `assetOverrides.gachaCard`. It's the only local image.

## Handling in the app

- **One helper builds every URL:** `assetUrl(char, 'sideBust' | 'card' | 'splash' | 'gachaCard')`. The base URL is a single constant, so switching to Yatta, or adding it as a fallback, is a one-line change.
- **Splash art is heavy (2–3 MB).** Preload all splashes in the background while the host is on the setup screen, so they're cached before the draft starts.
- **Never break on a missing image.** `<img onError>` falls back to an element-colored tile with the character's name. This covers the Traveler tall card and any future Enka hiccup.
- **New character patch:** add the cost and points rows, run `scripts/sync-enka.mjs` (to be written; reads Enka's `avatars.json` + `locs.json` from GitHub and fills `enkaId`/`assetName`). Nothing to download.
- Caveat: the event needs internet (it does anyway, for Discord).

## Weapons (Phase 2, noted so it isn't lost)

- ✅ **Done: `data/weapons.json`** holds all **76** 5★ weapons (from Yatta, weapon skins excluded), each with `type`, `pool`, `yattaId` and `assetName`.
- `pool: 'standard'` covers the 10 standard-banner weapons the user supplied: Aquila Favonia, Skyward Blade, Wolf's Gravestone, Skyward Pride, Primordial Jade Winged-Spear, Skyward Spine, Lost Prayer to the Sacred Winds, Skyward Atlas, Skyward Harp, Amos' Bow. `pool: 'exclusive'` covers the other 66.
- Cost per pool (exclusive 1, standard 0, 4★ and below 0) belongs in the **ruleset**, not the data, so it stays configurable.
- ✅ **Refinement doesn't affect cost** (user, 2026-11-29): any 5★ exclusive at R1–R5 costs 1, and any 4★ at any refinement costs 0. The verification UI records refinement for display only. The ruleset cost function takes `(pool, rarity, refinement)`, so a future refinement-based rule is a config change, not a rewrite.
- Icons load from `https://enka.network/ui/<assetName>.png`; all 76 were verified on 2026-11-29.

## Fonts (2026-12-03)

The fonts are the only assets bundled in the repo besides the Traveler banner the author logo (`src/assets/epicwyvern-logo.webp`, a 192px copy of `Design Reference/Epicwyvern Logo.png`, shown in Settings), and the favicon (`public/favicon.png`, the game's Spiral Abyss map icon, 64×64, from the Genshin wiki file `UI Spiral Abyss.png`; Enka, Yatta and gsgametextures don't have it). They are subsets the user supplied from the game's two fonts:

| File | Source | Contents |
|---|---|---|
| `src/assets/fonts/genshin-main.woff2` (15 KB) | `Genshin-Impact-Main-Regular.ttf` (HYWenHei 85W, 7.2 MB) | Basic Latin, Latin-1, `ı Œ œ`, dashes, quotes and ellipsis, `‰ ‹ ›`, arrows, `★ ☆ ™ −` |
| `src/assets/fonts/genshin-drip.woff2` (9 KB) | `Genshin-Impact-Drip-Marketing-Regular.ttf` | Letters only (the font has no digits or punctuation). Used for display headings, with the main font as fallback. |

To rebuild them (for example, to add characters for another language), install `fonttools` and `brotli` and run:

```
pyftsubset Genshin-Impact-Main-Regular.ttf --flavor=woff2 --output-file=genshin-main.woff2 \
  --unicodes="U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+2010-2027,U+2030-203A,U+2190-2193,U+2605-2606,U+2122,U+2212"
```

HYWenHei is a commercial typeface by Hanyi Fonts. The full TTFs stay in the gitignored `Design Reference/` folder. Only the small web subsets are committed.

## Pick / ban quotes

`data/quotes.json` holds the voice lines shown in the cut-ins. It is generated by `node scripts/fetch-quotes.mjs` from Yatta's voice-over data, `https://gi.yatta.moe/api/v2/en/avatarFetter/<enkaId>`:

- **Pick** lines come from "Joining Party". If a character has none, the Elemental Burst lines are used.
- **Ban** lines come from "Fallen". If a character has none, the Low HP lines are used.
- One-word grunts are dropped. If a character has no lines at all, a line from the `fallback` block is used.

To customise a character, edit their entry and add `"edited": true`. A normal rerun refetches every other character and keeps edited ones. `--overwrite` refetches edited ones too. The line shown is picked from a hash of the character and the draft step, so every viewer sees the same quote.

### Voice-overs (2026-12-03)

Each line is stored as `{ "text", "audio" }`, where `audio` is the game's voice-over id. The app hotlinks the clip from Yatta, the same way it hotlinks images:

```
https://gi.yatta.moe/assets/Audio/<LANG>/<avatarId>/<audio>.ogg
```

- `LANG` is `EN`, `JP`, `CHS` or `KR` (`CN` is 404).
- `avatarId` is the character's `enkaId`. The Traveler has `voiceIds: ["10000007", "10000005"]` (Lumine, Aether). Both twins use the same audio ids, so whichever twin is on screen speaks.
- Files are Ogg, about 80 KB each. The server allows cross-origin requests (`Access-Control-Allow-Origin: *`) and caches for 186 days.
- All 713 English clips for the roster returned 200 on 2026-12-03.
- The URL pattern comes from Yatta's own site script (its avatar page plays these files). It is not a documented API, so recheck it if voices go silent after a site update.
- Lines typed by hand (a plain string, or no `audio`) and the fallback lines are shown silently.
- Each device has its own language, volume and mute settings (the Voice button in the draft's bottom bar).
- The draft fetches a line as soon as a character is selected, so it plays without a gap at lock-in.
- Ogg plays in Chrome, Edge, Firefox and OBS. Older Safari may stay silent.

## Traveler art

Enka's Traveler splash (`UI_Gacha_AvatarImg_PlayerGirl` / `PlayerBoy`, 1031×1200 / 1198×1350) is a standing full-body figure, not the 2048×1024 wish scene other characters have. Cropping it to fill like a scene blows it up about 2×.

`splashStyle: "figure"` on the character tells the app to show it whole, scaled like the wish art. When both twins are shown, they stand side by side. On grid cards (front-facing portraits), each twin gets their own half with the face centred. The side busts are profiles, so there the twins are staggered: one in front, the other just behind.

**Which twin leads:** Team 1 defaults to Lumine and Team 2 to Aether. Each Traveler pick card has a flip button, usable by the host or the team that owns the pick. The choice is stored per pick in `match.twins` through the `setTwin` action. It controls the twin in front on the card, in the cut-in and in the voice line. It is display only, so the audit log ignores it.

## Omni element (Traveler, 2026-12-03)

In the draft the Traveler's element is `"Omni"`. They appear under every element filter and sort first. The element is chosen per pick in Team Verification: the lineup starts with none, and "element not set" blocks confirming the team until it is chosen.

The icon is the Genius Invokation omni die, `https://gi.yatta.moe/assets/UI/UI_Gcg_DiceS_Any.png` (60×64). It is the only copy online I found: Enka has none, and Yatta's card-game pages list just the blank small dice. The game draws the knot symbol on top of the blank die, so `ElementIcon` draws its own triquetra in SVG over the image.

## Namecards (pick card backgrounds, 2026-12-03)

A filled pick card shows the character's namecard behind their side bust, as on an in-game profile:

```
https://enka.network/ui/UI_NameCardPic_<nameCard>_P.png
```

The images are about 100 KB each. `nameCard` in `data/characters.json` is filled by `node scripts/fetch-namecards.mjs`, which reads `nameCard.icon` from Yatta's avatar data (`gi.yatta.moe/api/v2/en/avatar/<enkaId>`) and checks every URL. All 123 resolved on 2026-12-03. The Traveler has no character namecard, so it is set by hand to `"Ysxf7"`: "Achievement: Resplendence", the twins' crossed swords. The script keeps hand-set values when Yatta has none. A new character needs the script run again, or `nameCard` set by hand.

## Spiral Abyss background (2026-12-03)

Every screen sits on the **Abyssal Moon Spire** background, the one behind floors 9–12 in game: `UI_Tower_Bg3`, 1024×576. It turns slowly back and forth around its eye, at full strength on the menus and dimmed behind the match. The format picker's art for the 7.2 tourney is the top of the tournament's announcement poster (title, dates, side portraits), bundled as `src/assets/formats/abyss72-poster.webp` (769×595). The user made the poster for the Discord and web announcement and reuses it here.

Enka and Yatta don't mirror any `UI_Tower*` or `UI_DungeonPic_*` texture (all 97 Tower names checked, all 404). It comes from an extracted-texture repository, [PandaLeei/gsgametextures](https://github.com/PandaLeei/gsgametextures) (`Texture2D/UI/…`), hotlinked through jsDelivr and pinned to a commit:

```
https://cdn.jsdelivr.net/gh/PandaLeei/gsgametextures@c908d67b…/Texture2D/UI/Tower/Bg3/UI_Tower_Bg3.png
```

Pinning makes the file immutable, so jsDelivr serves it with a one-year cache. The URL is `ABYSS_SPIRE_BG_URL` in `src/assets.ts`. Nothing is stored in this repository. The same repo has `UI_Tower_Bg2` (the Abyss Corridor, floors 1–8) and the `UI_TowerPic_<n>` floor pictures if a format ever wants them.

## Interface sounds (2026-12-03)

The game's own UI sounds, extracted from a local install and **bundled** in `src/assets/sfx/<event>.ogg` (7 files, about 95 KB). This is the one exception to "game assets are hotlinked": no site hosts HoYoverse's UI sounds (Enka, Yatta, the texture repo and the wiki carry voice-overs only). The user chose this over the CC0 and synthesized trial packs, and accepted the risk of bundling game audio.

**How they were found.** The sounds live in Wwise packages (`GenshinImpact_Data/StreamingAssets/AudioAssets/*.pck`): about 85,000 sounds in 43,500 banks, numbered, never named.
- **Wwise ids are FNV-1 hashes of lowercase names.** The start-up bank's id is the hash of `minimum`, which confirmed the scheme.
- **Guessing names.** Guessed UI event names (`Play_UI_Button_Click`, `Play_UI_Button_General_Confirm`, `Play_UI_Button_Menu_Open`, …) were checked against the 59,625 event hashes in the banks' HIRC tables.
- **Following the graph.** Each hit was followed event → play action → container → sound file. Every sound reachable from the 16 UI banks those events live in (381, including all 25 in `Minimum.pck`) was decoded with vgmstream for listening. The user picked by ear.

| Event | Sound id | Game event | Plays on |
|---|---|---|---|
| click | 11640759 | `Play_UI_Button_Bag_Switch` | any ordinary button |
| confirm | 281711533 | unnamed, start-up bank | the ring button (`button.primary`) |
| lock | 149984322 | `Play_UI_Button_Item_Equip` | Lock in |
| invalid | 1007092043 | unnamed, UI bank | the one "no": clicking a choice that isn't available (a banned, taken or over-cost character), a file that won't open |
| open | 277422939 | `Play_UI_Menu_Focus` | a dialog opening |
| toggle | 842327441 | unnamed, start-up bank | toggles |
| clock | 555340891 | `Play_UI_Menu_Clock` | the running team's time bank dropping to 10 s |

**After a game patch.** `scripts/build-sfx.py` rebuilds the files from an install: it finds the ids in the packages, decodes them with vgmstream, trims silence and sets each to its level (peaks from -3 dBFS for lock to -9 for click). Change the id or level there. Sound ids can move or change in a patch; if one is missing, the script stops.

**Test lines.** Settings' "Test a line" plays Pierro's two lines from the Archon Quest "Black Feathers Scattered at Parting" in turn, in the chosen voice language: "Ronova!!!" and "Eye of the Fatui... Awaken!". They're bundled in `src/assets/voice/` (about 420 KB in all) because the wiki answers 404 to any request carrying another site's Referer.
- **English:** the wiki's `Vo dialog zdaq020 pierro 02.ogg` and `Vo zdaq020 29160101 skill02.ogg`, untouched. They're clean voice-over at about -15.8 LUFS.
- **JP, CN, KR:** cut from a four-language comparison video (youtube.com/watch?v=r6U9LAjEYM4), using the user's timestamps trimmed to the voice. They have 40 ms / 150 ms fades and plain gain to -16 LUFS. The game's music is under them.
- **Level:** the cut-in lines from Yatta measure -15.6 to -20.4 LUFS (median about -16.5), so all eight clips sit at the same loudness as a pick line.

### Coin flip easter egg (2026-12-08)

- **Voice:** Zhongli's "Do you have any Mora on you?", the wiki's `Vo lyaq103 1 zhongli 14.ogg` (Archon Quest "Three Poignant Perfumes"), his "Just put it on Wangsheng Funeral Parlor's tab.", `Vo eqtj005 2 zhongli 18.ogg` (event quest "Surrounded by the Aroma of Tea", played from 3.45 s to 7.15 s), Mona's "R—Rent?" and "I... I mean...", `Vo mnlq003 10 mona 07.ogg` and `09.ogg` (Story Quest "A Bewildering Fate"), and Dori's "Help! I'm being robbed!", `VO Dori Low HP 02.ogg` (a combat line), all **streamed, not bundled**. Two more are edited, so bundled: Kaveh's "One Mora" and Childe's "take this money", below. The wiki answers 404 to a request with another site's Referer, but serves one without a Referer, with `Access-Control-Allow-Origin: *`. An `<audio>` element always sends one, so the app fetches the clip with `referrerPolicy: 'no-referrer'` and plays it from memory (`fetchUnreferred` in `src/audio/voice.ts`). The same would work for Pierro's English test lines.
- **Zhongli's emote:** by pengu-li on Reddit (credited in Settings, Credits and thanks), supplied by the user as a transparent PNG, **bundled** as `src/assets/emotes/zhongli.webp` (39 KB) since it has no known host to link to. It carries its artist's watermark, kept. Edited: its Chinese lettering "什么摩拉?" ("What Mora?") was taken off (it was separate from the drawing) and replaced with "What's Mora?" in Ink Free (Windows' marker-style font, in the original's ink colour, tilted 8°), on a canvas widened to the left so it clears his hair; then a white sticker border (about 4 px) so the lettering reads on the dark screen.
- **Zhongli's second emote:** with Hu Tao and a gift box, supplied by the user as a 340×340 transparent PNG, **bundled** as `src/assets/emotes/zhongli-tab.webp` (33 KB), with a 2 px sticker border. It's one of the game's own emotes, credited to Genshin Impact in Settings, Credits and thanks.
- **Mona's emote:** the game's own (face-down by a dropped Mora coin), credited to Genshin Impact in Settings, Credits and thanks, supplied by the user as a 640×640 PNG on white, **bundled** as `src/assets/emotes/mona.webp` (50 KB). The white outside her outline was removed (only the white connected to the edges, so the whites inside her stay), then the same 4 px sticker border.
- **Kaveh's "One Mora":** cut from his "1 million Mora for a card!?", the wiki's `Vo xyjeq005 2 kaveh 06.ogg` (event quest "The Arc of Intellect"), and **bundled** as `src/assets/voice/kaveh-one-mora.ogg` (17 KB, 1.1 s, Vorbis at 48 kHz like the Pierro lines). The words run together with no gaps, so it's a splice: 0 to 0.57 s ("One", up to the "m" of "million"), then from 0.866 s ("Mora", from its "m", the start moved 4 ms so the waveforms line up), with a 20 ms crossfade at the joint. Both sides of the joint are the hum of an "m", so it doesn't click. Its last vowel (1.20 to 1.36 s, ending before the "f" of "for") ran straight into the next word, so it sounded cut short: it's stretched to 1.4 times as long one vocal-cord cycle at a time (pitch-synchronous overlap-add: each cycle cut on its peak and repeated as needed), keeping its pitch, then faded over 70 ms. Tried first: 1.8 times with 30 ms slices (WSOLA), which sounded robotic, since each slice spans several cycles of a rising pitch. It keeps its upward lilt, so it reads as shocked. Checked by running speech recognition on the result, which hears "One Mora?"; with a pause at the joint it heard "One more".
- **Childe's "Oh, by the way, take this money.":** cut from his "Oh, by the way, take this bag of money.", the wiki's `Vo lyaq105 1 tartaglia 06.ogg` (Archon Quest "Downtown"), and **bundled** as `src/assets/voice/childe-take-this-money.ogg` (29 KB, 2 s, Vorbis at 48 kHz): 0 to 1.515 s (to the end of the "s" of "this"), then 1.81 to 2.25 s ("money", from its "m"), with a 10 ms crossfade and a 50 ms fade at the end. The joint is from a hiss to a hum, so pitch can't jump there. Speech recognition hears "Oh, by the way, take this money."
- **Kaveh's emote:** shocked, hands up, with a "!" on a yellow burst, supplied by the user as a 340×340 transparent PNG, **bundled** as `src/assets/emotes/kaveh-shocked.webp` (38 KB), with a 2 px sticker border. It's one of the game's own emotes, credited to Genshin Impact in Settings, Credits and thanks.
- **Dori's emote:** crying while a winged Mora coin flies off, supplied by the user as a 340×340 transparent PNG, **bundled** as `src/assets/emotes/dori.webp` (38 KB), with a 2 px sticker border. It's one of the game's own emotes, credited to Genshin Impact in Settings, Credits and thanks.
- **Childe's emote:** a grin and a thumbs-up, supplied by the user as a 1000×1000 transparent PNG, **bundled** as `src/assets/emotes/childe.webp` (28 KB), scaled down to the others' size (360 px tall) with a 2 px sticker border. It's one of the game's own emotes, credited to Genshin Impact in Settings, Credits and thanks.

## Sources
- Enka API docs: https://github.com/EnkaNetwork/API-docs (store data under `store/gi/`)
- Ambr / Yatta: https://gi.yatta.moe
- genshin.dev: https://github.com/genshindev/api
- AnimeGameData2: https://gitlab.com/Dimbreath/animegamedata2
- Genshin Wizard listing: https://top.gg/bot/782099719718699009
- hakushin-py (third-party Hakush client): https://seria.is-a.dev/hakushin-py/
- HoYoverse v. homdgcat (April 2026): https://tribune.com.pk/story/2591992/hoyoverse-seeks-us-court-order-to-close-homdgcat-genshin-impact-wiki-over-alleged-leaks
