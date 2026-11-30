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

## Sources
- Enka API docs: https://github.com/EnkaNetwork/API-docs (store data under `store/gi/`)
- Ambr / Yatta: https://gi.yatta.moe
- genshin.dev: https://github.com/genshindev/api
- AnimeGameData2: https://gitlab.com/Dimbreath/animegamedata2
- Genshin Wizard listing: https://top.gg/bot/782099719718699009
- hakushin-py (third-party Hakush client): https://seria.is-a.dev/hakushin-py/
- HoYoverse v. homdgcat (April 2026): https://tribune.com.pk/story/2591992/hoyoverse-seeks-us-court-order-to-close-homdgcat-genshin-impact-wiki-over-alleged-leaks
