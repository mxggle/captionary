# Captionary store listing

The December 26, 2026 refresh targets the [Captionary Chrome Web Store item](https://chromewebstore.google.com/detail/captionary/imcclapmlgkhceckdmnhhcchmgjkcbci) and the features in [0.2.4](../release-0.2.4.md). This is a local draft. The refresh keeps the existing name and Education category and makes no claim about account sync in the published version.

## Copy and graphics

[Listing copy](listings.json) contains the short summary, opening copy, six feature bullets and three notes for every extension locale. The opening introduces dual subtitles, phrase lookup, review, the public source code and the choice of AI service. Optional word hints appear in the feature list. The notes cover dictionary queries, optional AI, data sharing, potential costs and subtitle availability.

The localized `extDescription` in [the extension catalogs](../../../public/_locales/) supplies the short summary and takes effect with a new extension package. The detailed description and screenshots are separate dashboard fields. [Chrome listing guidance](https://developer.chrome.com/docs/webstore/best-listing) and [dashboard field reference](https://developer.chrome.com/docs/webstore/cws-dashboard-listing).

The local package lives in `release/store-assets/v6/`. Open `preview.html` to compare localized copy and artwork in an interactive preview. Open `gallery.html` to see all 11 screenshot sets at a glance. Each locale directory contains `summary.txt`, `description.txt` and five 1280 × 800 PNGs in this order.

| File | Story                                     | Source                    |
| ---- | ----------------------------------------- | ------------------------- |
| 01   | Watch videos with dual subtitles          | Rendered subtitle example |
| 02   | Look up a word and hear its pronunciation | 02, Wiktionary lookup     |
| 03   | Jump to a timestamp and replay the line   | 01, transcript            |
| 04   | Save vocabulary in context                | 03, saved words           |
| 05   | Review with flashcards                    | 04, review card           |

The shared `promo-small.png` (440 × 280) and `promo-marquee.png` (1400 × 560) use the Captionary mark and orbital artwork without localized text. Keep the existing [homepage](https://captionary.nihongo.day/), [support](https://github.com/mxggle/captionary/issues) and [privacy policy](https://captionary.nihongo.day/privacy.html) links.

## Source material

The first slide renders the extension's [TokenizedText](../../../src/ui/TokenizedText.tsx) with the product styles over the site's AI-generated coastal still. It uses an authored subtitle and a [localized translation](subtitles.json). The English listing shows a Spanish original with an English translation. The other listings use an English original. The fixture bypasses extension storage and uses no translation provider.

Slides 02–05 use real captures from the extension's local video reader playing [NASA Goddard Earth Science Overview](https://svs.gsfc.nasa.gov/13523/). The film, English transcript and translated excerpts are described in the [multilingual release record](../release-0.2.4.md). Every product crop uses the original pixels at native size. The headings, illustrated keyboard key, pointer, arrows, orbital lines and card backing are editorial graphics. Sample definitions stay in English, and the review word varies with the original shuffle.

## Rebuild

The source capture archive is local and excluded from Git. Restore `release/store-assets/v5/screenshots.json` and `release/store-assets/v5/<locale>/01.png` through `04.png` to reproduce a build on another machine. Keep each short summary in sync with its locale catalog. Edit [the localized headings](captions.json), [frame template](frame.html) or [promo graphic](promo.svg) to revise the artwork.

The renderer was tested with Node 22, Playwright Core 1.63.0, WebKit 2359 and Sharp 0.35.5 on macOS. It uses the site's local fonts, PingFang, Hiragino Sans and Apple SD Gothic Neo. Install the extension's development dependencies first for React, Vitest and Vite. Run from the repository root. To keep the renderer dependencies separate from the extension, use an isolated directory.

```sh
renderer="$(mktemp -d)"
npm install --prefix "$renderer" --no-save playwright-core@1.63.0 sharp@0.35.5
node "$renderer/node_modules/playwright-core/cli.js" install webkit
NODE_PATH="$renderer/node_modules" node docs/chrome-web-store/storefront/render.cjs
```

The [renderer](render.cjs) checks source hashes, all locale names, summary parity and length, copy fit, font loading, output dimensions and 57 distinct opaque RGB PNGs. It writes the text files, artwork, preview, gallery and a PNG hash manifest with source filenames. The assembled artwork was checked at thumbnail size, including line breaks in Chinese, Japanese and Korean. Native-speaker review across every language and a live dashboard preview remain outstanding.
