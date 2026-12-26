# Captionary site

The homepage and privacy policy are static HTML, CSS and JavaScript. Serve the entire folder,
including `fonts/` and `media/`. No build step is needed.

## Production

- Homepage: https://captionary.nihongo.day/
- Privacy policy: https://captionary.nihongo.day/privacy.html
- Vercel project: `mxggles-projects/captionary`
- The Git source root is `site`. Vercel uses the Other preset with no install or build command and `.` as the output directory.

Preview locally:

```bash
python3 -m http.server 4178 --directory site
```

## Release checks

- **Store link.** Every "Add to Chrome" button points to
  `https://chromewebstore.google.com/detail/captionary/imcclapmlgkhceckdmnhhcchmgjkcbci` (`data-cta`
  marks them). Check the item ID on both pages.
- **Domain.** Canonical, Open Graph URL, and the absolute share-image URL use `captionary.nihongo.day`.
  The homepage and `privacy.html` URLs are saved in the Chrome Web Store submission.
- **Privacy policy.** Keep `docs/chrome-web-store/privacy-policy.md`, the English fallback in `privacy.html`,
  and all translations in `privacy.js` in sync. Change the date in each version when data practices change.
  The GitHub issues page is the public contact.

## Deploying to Vercel

Import the repo, set **Root Directory** to `site`, Framework Preset **Other**, no build command. `vercel.json`
adds security headers and long caching for fonts.

## Share image

`og.png` is a 1200 × 630 graphic rendered locally with WebKit. It combines the homepage headline,
brand, supported platforms and demo player with a bilingual subtitle and an open phrase lookup. Refresh it when the
headline or the demo changes. Keep `og:image:alt` and its translations aligned with the image.

## Keeping the comparison honest

The comparison in the final FAQ item reflects the sources reviewed on October 18, 2026.
Recheck the linked sources and [Language Reactor updates](https://www.languagereactor.com/help/updates)
when revising the table. Update the date after checking. Keep Captionary claims in sync with the
main README.

## Hero demo

`demo.js` uses Spanish and Japanese samples with hand-written glosses and explanations from `i18n.js`.
The two original scene illustrations in `media/` are static WebP images. Each sample starts in bilingual mode with the lookup for `startPhrase` open. The demo also offers
a word hints view, which hides the translation and shows one short gloss under the phrase. The extension controls these independently. Clicking a hint opens the phrase.
Marking it Known hides the hint until that action is undone. The visitor can also select any word
or phrase, try Save and Explain, and follow the suggested dictionary form. Demo selections last only
for this page visit. The sample does not call an AI provider. Keep it in step with
`src/ui/TokenizedText.tsx` and `src/content/ui/LookupCard.tsx`.

Check the demo at desktop and phone widths. At 540 px of player width or less, the card moves
below the scene to keep the captions visible. Check click, drag, Shift+click, keyboard selection,
Escape and both sample languages. Check the compact menu on both pages below 1041 px. Escape
should return focus to its toggle. Direct links to `#compare` and `#privacy` open their FAQ items.

## Localization

`i18n.js` provides 11 languages for the homepage, navigation, demo explanations and controls.
The supported locales are English (`en`), Simplified Chinese (`zh-CN`), Traditional Chinese (`zh-TW`),
Japanese (`ja`), Spanish (`es`), French (`fr`), German (`de`), Brazilian Portuguese (`pt-BR`),
Korean (`ko`), Italian (`it`) and Indonesian (`id`). The Spanish and Japanese study lines stay in
their original language. Keep `PAGE_STRINGS` and `DEMO_TRANSLATIONS` in sync for every locale.

Both pages load `language.js` before first paint. It checks the `?lang=` parameter, then the choice
saved in `localStorage` under `captionary-site-lang`, then `navigator.languages`, defaulting to English.
Regional variants such as `fr-CA`, `pt_PT`, and `zh-HK` map to the corresponding site language.
Non-English pages use `i18n-pending` until translated (2.5 seconds at most).

The homepage and privacy policy support the same 11 languages. Only `privacy.html` loads
`privacy.js`, before `i18n.js`. Each policy includes the page title, description and article text.
Keep the language selectors, `hreflang` and Open Graph alternates on both pages in sync with
`sitemap.xml`. Test a direct link, a language change, a reload and a round trip through the footer.

CJK headings use `word-break: keep-all`, so they only break at spaces, punctuation and the `<wbr>`s in
their strings. When you change a Chinese or Japanese heading, put a `<wbr>` between its phrases and check
it at 360 px.
