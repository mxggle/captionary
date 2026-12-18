# Captionary 0.2.4 release candidate

Prepared for the Chrome Web Store. This build has not been submitted.

## Changes since 0.2.3

- Show Japanese readings above words in hiragana, katakana or romaji. Kana-only lines also support romaji. The extension includes a local Japanese dictionary and the accompanying notices.
- Group reading aids and vocabulary levels by language in Settings.
- Show definitions for difficult words and phrases. With hints enabled, underline words that have a visible definition. Improve frequency estimates for languages without spaces.
- Improve the lookup card layout and recover YouTube captions when the player supplies its token late.

## Package and validation

- `.output/captionary-0.2.4-chrome.zip` (17,163,202 bytes)
- SHA-256 `69af4e3861961d5d689383b5592b359933558b34bb73759062a4954c0d085d90`
- `pnpm check` passed TypeScript, 244 tests in 23 files and source formatting. `pnpm zip` produced the Chrome MV3 package.
- The manifest matches the 0.2.3 ZIP except for the version. All four localized descriptions fit within 132 characters. The archive contains the 12 dictionary files and both notices from kuromoji.
- Live playback, interactive settings and optional account sign-in remain untested in this build.
