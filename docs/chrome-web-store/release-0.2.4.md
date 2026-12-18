# Captionary 0.2.4 release candidate

Prepared for the Chrome Web Store. This build has not been submitted.

## Changes since 0.2.3

- Show Japanese readings above words in hiragana, katakana or romaji. Kana-only lines also support romaji. The extension includes a local Japanese dictionary and the accompanying notices.
- Group reading aids and vocabulary levels by language in Settings.
- Show definitions for difficult words and phrases. With hints enabled, underline words that have a visible definition. Improve frequency estimates for languages without spaces.
- Improve the lookup card layout and recover YouTube captions when the player supplies its token late.
- Keep doubled consonants in Japanese romaji and align multi-word furigana with the full compound. Read long documents in batches.
- Keep readings and word lookup available in subtitle search results. Improve narrow-screen romaji spacing and match saved lines to the current local file.
- Stop automatic translation and hint work when Captionary is turned off. Hide the original to suspend definition hints. Automatic AI on local videos requires permission for each file.

## Package and validation

- Source commit `168f1a1`. ZIP `.output/captionary-0.2.4-chrome.zip` (17,169,222 bytes).
- SHA-256 `684324840abd86b8532f27fdbbf64140e07144c8d495b12f143fb1470224aeb6`.
- `pnpm check` passed TypeScript, 268 tests in 27 files and source formatting. `pnpm zip` produced a Chrome MV3 package. All 66 archived files match the tested build byte for byte.
- The manifest matches 0.2.3 except for the version. All four localized descriptions fit within 132 characters. The archive contains 12 dictionary files and both kuromoji notices.
- Chromium 153.0.8010.12 in an isolated profile passed local WebM and dual SRT playback, previous/next, repeat, all three reading scripts, compound alignment, gemination, search with keyboard and mouse lookup, saved lines, 1,024 px layout, sentence 5,001 in a Japanese document, and automatic AI permission reset on file replacement.
- Mocked AI tests confirmed cancellation and no additional translation batches after switch-off. No paid provider or account sign-in was tested.
- Live playback worked on YouTube videos `LKrwhjOI8Nc` and `iG9CE55wbtY`. The caption endpoint returned empty responses, including in a native control run without the extension on the TED video. The real YouTube player with a synthetic 10-line caption response passed the panel, overlay and seek checks. Live caption retrieval, Netflix and Apple TV+ remain unverified.
