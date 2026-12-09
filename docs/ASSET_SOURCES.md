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
- **Zhongli's emote:** the official Zhongli sticker from Genshin Impact's Twitter (the one captioned "It's a shame that I forgot..."), supplied by the user without its lettering, **bundled** as `src/assets/emotes/zhongli.webp` (56 KB). Edited: the black background cut away, cropped and scaled to 640 px tall.
- **Istaroth's emote:** fan art by magentadayo (credited in Settings, Credits and thanks), supplied by the user on a black background, **bundled** as `src/assets/emotes/istaroth.webp`. Edited: the black cut away (including inside her halo, whose dark brown inner shade was keyed out), the gold edges un-blended from the black and the red specks round them removed, cropped and scaled to 640 px wide.
- **Istaroth's line:** "I had to find some way to pass the time, did I not?", from a YouTube video of the Archon Quest scene the user supplied (https://www.youtube.com/watch?v=jvXVmvW8ZQw, 3:00.85 to 3:04.35, timed against its captions). The user took the music out with an online vocal separator (`src/assets/voice/Istaroth.mp3`); it's **bundled** as `src/assets/voice/istaroth-pass-the-time.ogg`, mono Vorbis.
- **Zhongli's second emote:** with Hu Tao and a gift box, supplied by the user as a 340×340 transparent PNG, **bundled** as `src/assets/emotes/zhongli-tab.webp` (33 KB), with a 2 px sticker border. It's one of the game's own emotes, credited to Genshin Impact in Settings, Credits and thanks.
- **Mona's emote:** the game's own (face-down by a dropped Mora coin), credited to Genshin Impact in Settings, Credits and thanks, supplied by the user as a 640×640 PNG on white, **bundled** as `src/assets/emotes/mona.webp` (50 KB). The white outside her outline was removed (only the white connected to the edges, so the whites inside her stay), then the same 4 px sticker border.
- **Kaveh's "One Mora":** cut from his "1 million Mora for a card!?", the wiki's `Vo xyjeq005 2 kaveh 06.ogg` (event quest "The Arc of Intellect"), and **bundled** as `src/assets/voice/kaveh-one-mora.ogg` (17 KB, 1.1 s, Vorbis at 48 kHz like the Pierro lines). The words run together with no gaps, so it's a splice: 0 to 0.57 s ("One", up to the "m" of "million"), then from 0.866 s ("Mora", from its "m", the start moved 4 ms so the waveforms line up), with a 20 ms crossfade at the joint. Both sides of the joint are the hum of an "m", so it doesn't click. Its last vowel (1.20 to 1.36 s, ending before the "f" of "for") ran straight into the next word, so it sounded cut short: it's stretched to 1.4 times as long one vocal-cord cycle at a time (pitch-synchronous overlap-add: each cycle cut on its peak and repeated as needed), keeping its pitch, then faded over 70 ms. Tried first: 1.8 times with 30 ms slices (WSOLA), which sounded robotic, since each slice spans several cycles of a rising pitch. It keeps its upward lilt, so it reads as shocked. Checked by running speech recognition on the result, which hears "One Mora?"; with a pause at the joint it heard "One more".
- **Childe's "Oh, by the way, take this money.":** cut from his "Oh, by the way, take this bag of money.", the wiki's `Vo lyaq105 1 tartaglia 06.ogg` (Archon Quest "Downtown"), and **bundled** as `src/assets/voice/childe-take-this-money.ogg` (29 KB, 2 s, Vorbis at 48 kHz): 0 to 1.515 s (to the end of the "s" of "this"), then 1.81 to 2.25 s ("money", from its "m"), with a 10 ms crossfade and a 50 ms fade at the end. The joint is from a hiss to a hum, so pitch can't jump there. Speech recognition hears "Oh, by the way, take this money."
- **Kaveh's emote:** shocked, hands up, with a "!" on a yellow burst, supplied by the user as a 340×340 transparent PNG, **bundled** as `src/assets/emotes/kaveh-shocked.webp` (38 KB), with a 2 px sticker border. It's one of the game's own emotes, credited to Genshin Impact in Settings, Credits and thanks.
- **Dori's emote:** crying while a winged Mora coin flies off, supplied by the user as a 340×340 transparent PNG, **bundled** as `src/assets/emotes/dori.webp` (38 KB), with a 2 px sticker border. It's one of the game's own emotes, credited to Genshin Impact in Settings, Credits and thanks.
- **Childe's emote:** a grin and a thumbs-up, supplied by the user as a 1000×1000 transparent PNG, **bundled** as `src/assets/emotes/childe.webp` (28 KB), scaled down to the others' size (360 px tall) with a 2 px sticker border. It's one of the game's own emotes, credited to Genshin Impact in Settings, Credits and thanks.

## Prep Time clock (2026-12-08)

Prep Time is the game's time-change clock from the Paimon menu (the `InLevelClockDialog` prefab), turned into a countdown. Its art and two more of its sounds are **bundled**, with the user's approval: no site hosts the clock's UI sprites or its animation data.

**Art** (`src/assets/clock/`, 14 WebP files, about 380 KB): extracted from the install's asset blocks with AnimeStudio (`--game GI`), as Sprites cut from their atlases.

| File | Game sprite | Plays the part of |
|---|---|---|
| dial | the clock face's dial | the dial, with its hour marks |
| hand-hour | the big hand | the one hand: it runs clockwise from the top, and the countdown ends when it's back there. The small hand isn't used, since a countdown needs only one |
| arc, arc-color | `TimeZone` ring, `TimeZoneColor` (a 32 px colour map) | the coloured arc between the hands: the ring's shape in the map's colours, stretched over the ring |
| icon-noon, icon-dusk, icon-night, icon-morning | the four time-of-day marks, lit | lit over the dial's grey ones as the hand passes them |
| face-stars, face-ring, gear-big, gear-middle, gear-small | `HoroscopeBg`, `Horoscope03`–`06` | the turning star chart inside the dial |
| ornament | `UI_Clock_TimeArrow` | the ornaments above and below the time panel |

**Animation.** The dialog's AnimationClips (`Ani_InLevelClockDialog_*`) were exported as Unity YAML and read directly: the 0.5 s slide-in and staggered fades, the panel's 0.467 s ornament spread, and which layers each gear clip turns and which way (BigGear 90 s: three layers anticlockwise, one clockwise; MiddleGear 60 s: one clockwise; SmallGear 40 s: two anticlockwise). The user's recording runs them 1.25 times as fast (72, 48 and 32 s a turn) and the stars once in about 82 s; the app uses the recording's speeds. Every keyframe in them has flat tangents, which is the CSS curve `cubic-bezier(1/3, 0, 2/3, 1)`. The marks' lighting is driven by code, not clips, so it was measured frame by frame from the user's recordings (`Design Reference/Genshin_Clock_moving.mp4` and `Genshin_Clock_Idle.mp4`): a mark is fully lit while the small hand is within 3 hours of it (in the app, the one hand), fading to nothing at 6 hours. The sun is the app's own exception: it marks time's up, so it stays dark until the last quarter and brightens through it, full at the end.

**Layout and look.** The dialog's prefab wasn't found: a scan of all 2,031 blocks found no GameObject from it, though its sprites and clips are there. So the layout was fitted to recordings of the clock, scaled by the dial's marker discs (radius 222 in the dial texture):
- **Gears:** each layer was found in the idle recording by stacking its frames turned back at a trial speed about a trial centre. The layer turning that way comes out sharp, and the rest blurs. Its sprite was told by its teeth (48 on the big gear, 32 on the others, square on the small ones and round on the middle one), then its size and starting angle were fitted to the sharp picture. In dial pixels from the centre (right and down):

  | Layer | Sprite | Centre | Size | Turns |
  |---|---|---|---|---|
  | big gear | `Horoscope04` | (-66, 38) | 352 | anticlockwise, 72 s |
  | ring with the scale | `Horoscope03` | (44, -28) | 384 | anticlockwise, 72 s |
  | middle gear (meshes with the big one) | `Horoscope05` | (194.4, 109.6) | 216 | clockwise, 48 s |
  | small gear | `Horoscope06` | (0, 0) | 112 | anticlockwise, 32 s |
  | top-right gear | `Horoscope06` | (94, -207) | 120 | anticlockwise, 32 s |
  | dim gear, bottom left | `Horoscope04` | (-100, 268) | 340 | clockwise, 72 s |
  | dim gear inside the middle one | `Horoscope06` | (194.4, 109.6) | 114 | anticlockwise, 72 s |
  | stars | `HoroscopeBg` | (0, 0) | 416 | anticlockwise, 82 s |

  The big, middle and inner gears' sizes come from their tooth bands in the footage (the radii where a 48- or 32-fold pattern shows). The middle gear sits 270 from the big one, 2 closer than the fit put it, with its angle chosen so no tooth touches another as they turn: the teeth interlock, 6 of their 7.5 pixels deep. The inner gear is drawn over the ring, at 0.7 opacity to the bottom-left gear's 0.35, since the ring's dark band behind it would otherwise hide it.

  The fits agree with how the clips work: layers one clip turns share its angle, and all the BigGear layers stand at 166° in the recording's first frame (the clockwise one at -166°).
- **Hands:** fitted to the game's frames. The minute hand turns about a point above its sprite.
- **Arc:** its solid band sits just inside the face's rim, as in the game.
- **Marks:** the dial texture draws the four marks in grey, and the lit sprites go over them. Each lit sprite's centre and size were fitted to its grey twin's pixels (in dial pixels: noon (512, 192) at 111.4 square, 87% of its sprite; dusk (832, 510); night (512, 833.5); morning (192, 506), 6 above the others' line), so lighting one is a clean crossfade with no grey edge showing.
- **Reaching a mark** is the app's own: the mark swells by a sixth and glows in its colour for 0.8 s while a ring of that colour spreads from its disc and fades, and plays that time of day's confirm sound. At time's up the sun sends two rings.
- **Tones** matched to the game's frames:
  - The starfield is its sprite at full strength, each channel scaled and lifted (red ×2.2, green ×1.95, blue ×1.51 plus a slight blue lift) so its brightness levels, from the darkest 5% to the brightest stars, match the game's open sky (the patches no gear or ring covers) within a few levels.
  - The gears' teeth get a dark halo.
  - The ring with the scale is a see-through grey with dull beige lines: contrast 0.87, brightness 0.63 and saturation 0.6, fitted to the game's frame where the ring lies alone over the stars (its band within 2 levels of the game's).
- **Sparkles:** a particle effect in the game, so rebuilt from the idle recording by tracking every one frame by frame (214 tracks). Each is born at the face's rim (radius 192 of 201) at any angle and flies straight in toward the centre at a steady 24 to 43 dial pixels a second, as if into the distance. It appears already bright, is largest and brightest 40% into its life, then shrinks and dims, going out about 35 pixels in, after about 0.7 to 1.45 s. About 22 are born a second, about 30 show at once. Colours, from their brightest pixels: magenta (244, 128, 251) for about half, sky cyan (120, 196, 252) for a third, lavender (166, 137, 245) for the rest. The app's 50 dots were checked with the same tracker against the recording: lifetime, speed, end radius, size, brightness over life and birth rate all agree within a few percent. The dots were then made about 1.8 times as large (a third larger, twice), a little brighter and with a stronger glow, at the user's request.

`UI_Clock_Circle`, `UI_Clock_TimeMask` and `UI_Clock_Dial_NoTag02` are in the same set but don't show in the footage, so they aren't used.

**Sounds** (`src/assets/sfx/`, found the same way as the interface sounds above, and built by `scripts/build-sfx.py`):

| Event | Sound id | Game event | Plays on |
|---|---|---|---|
| clock | 555340891 | `Play_UI_Menu_Clock` | Prep Time opening (already the time bank's 10 s warning) |
| clockConfirm | 821772770 | `Play_UI_Time_Adjust`, day | the prep timer starting, and the hand reaching the sun (time's up) |
| clockDusk | 555256564 | `Play_UI_Time_Adjust`, dusk | the hand reaching dusk |
| clockNight | 801221561 | `Play_UI_Time_Adjust`, night | the hand reaching night |
| clockMorning | 330739327 | `Play_UI_Time_Adjust`, morning | the hand reaching morning |
| clockClose | 428273051 | `Play_UI_Menu_Clock_Close` | leaving Prep Time |

`Play_UI_Time_Adjust` is a layer container that crossfades four sounds by the in-game hour: morning 330739327, day 821772770, dusk 555256564, night 801221561. The app plays the day one on start, and each mark's own as the hand reaches it, at the container's relative levels (dusk 2 dB under the rest). Not used: the hand-drag ticks (`Play_UI_Time_Adjust_Hand`, a random pick of 5), since the hands can't be dragged, and the loop that plays while the time is changing (94700416).

## Sources
- Enka API docs: https://github.com/EnkaNetwork/API-docs (store data under `store/gi/`)
- Ambr / Yatta: https://gi.yatta.moe
- genshin.dev: https://github.com/genshindev/api
- AnimeGameData2: https://gitlab.com/Dimbreath/animegamedata2
- Genshin Wizard listing: https://top.gg/bot/782099719718699009
- hakushin-py (third-party Hakush client): https://seria.is-a.dev/hakushin-py/
- HoYoverse v. homdgcat (April 2026): https://tribune.com.pk/story/2591992/hoyoverse-seeks-us-court-order-to-close-homdgcat-genshin-impact-wiki-over-alleged-leaks
