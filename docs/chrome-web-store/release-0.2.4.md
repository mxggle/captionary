# Captionary 0.2.4 release candidate

Submitted the multilingual build from `8b9e01d` for Chrome Web Store review on December 19, 2026 (JST). Automatic publishing was disabled. The dashboard showed 0.2.4 awaiting review and 0.2.3 still published. The receipt gives 30 days after approval to publish manually.

Before submission, all 11 saved listings were reopened to verify the localized descriptions and the order of five distinct screenshots per language. The multilingual build below supersedes the initial draft.

## Changes since 0.2.3

- Show Japanese readings above words in hiragana, katakana or romaji. Kana-only lines also support romaji. The extension includes a local Japanese dictionary and the accompanying notices.
- Group reading aids and vocabulary levels by language in Settings.
- Show definitions for difficult words and phrases. With hints enabled, underline words that have a visible definition. Improve frequency estimates for languages without spaces.
- Improve the lookup card layout and recover YouTube captions when the player supplies its token late.
- Keep doubled consonants in Japanese romaji and align multi-word furigana with the full compound. Read long documents in batches.
- Keep readings and word lookup available in subtitle search results. Improve narrow-screen romaji spacing and match saved lines to the current local file.
- Stop automatic translation and hint work when Captionary is turned off. Hide the original to suspend definition hints. Automatic AI on local videos requires permission for each file.

## Initial four-language build

- Source commit `168f1a1`. ZIP `.output/captionary-0.2.4-chrome.zip` (17,169,222 bytes).
- SHA-256 `684324840abd86b8532f27fdbbf64140e07144c8d495b12f143fb1470224aeb6`.
- `pnpm check` passed TypeScript, 268 tests in 27 files and source formatting. `pnpm zip` produced a Chrome MV3 package. All 66 archived files match the tested build byte for byte.
- The manifest matches 0.2.3 except for the version. All four localized descriptions fit within 132 characters. The archive contains 12 dictionary files and both kuromoji notices.
- Chromium 153.0.8010.12 in an isolated profile passed local WebM and dual SRT playback, previous/next, repeat, all three reading scripts, compound alignment, gemination, search with keyboard and mouse lookup, saved lines, 1,024 px layout, sentence 5,001 in a Japanese document, and automatic AI permission reset on file replacement.
- Mocked AI tests confirmed cancellation and no additional translation batches after switch-off. No paid provider or account sign-in was tested.
- Live playback worked on YouTube videos `LKrwhjOI8Nc` and `iG9CE55wbtY`. The caption endpoint returned empty responses, including in a native control run without the extension on the TED video. The real YouTube player with a synthetic 10-line caption response passed the panel, overlay and seek checks. Live caption retrieval, Netflix and Apple TV+ remain unverified.

## Multilingual rebuild

- Added Spanish, French, German, Brazilian Portuguese, Korean, Italian and Indonesian to the extension interface and Chrome locale catalogs. Seven additional listing descriptions are in `additional-listings-0.2.4.json`. The translations received automated checks and targeted editing. A native-speaker review of every string is still outstanding.
- The release ZIP is `.output/captionary-0.2.4-chrome.zip` (17,803,627 bytes). Its SHA-256 is `1e1d3489a80ede7db2f0acf7ae10458ebb9a31b3d7f10eb301d0a1273d697d35`. All 73 archived files match the build. The manifest is unchanged from the initial 0.2.4 build. No new permissions.
- `npm run check` passed TypeScript, 299 tests in 28 files and Prettier. In an isolated Chromium profile all 11 UI-language choices persisted after reload, with no overflowing buttons detected on General at 1280 × 800.
- The local screenshot set in `release/store-assets/v5/` uses [NASA Goddard Earth Science Overview](https://svs.gsfc.nasa.gov/13523/) and its English SRT. The additional subtitle files are translations of an excerpt for the local-video demonstration. The English UI uses Spanish translations. All others use their own interface language for the second track. The lookup uses English Wiktionary. Saving four words via the actual lookup controls populates review. Cards are shuffled. The previous generated stills are excluded.
