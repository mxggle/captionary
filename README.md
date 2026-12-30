<p align="center">
  <a href="https://captionary.nihongo.day/"><img src="public/icon/128.png" width="80" height="80" alt="Captionary logo"></a>
</p>

<h1 align="center">Captionary</h1>

<p align="center">
  Learn languages on <strong>YouTube, Netflix and Apple TV+</strong>.<br>
  Get a hint for the phrase you missed, replay the line and save it for review.
</p>

<p align="center">
  <strong><a href="https://chromewebstore.google.com/detail/captionary/imcclapmlgkhceckdmnhhcchmgjkcbci">Add to Chrome</a></strong>
  &nbsp; · &nbsp; <a href="https://captionary.nihongo.day/#demo">Try the demo</a>
  &nbsp; · &nbsp; <a href="https://captionary.nihongo.day/privacy.html">Privacy</a>
  &nbsp; · &nbsp; <a href="https://github.com/mxggle/captionary/issues">Report an issue</a>
  &nbsp; · &nbsp; <a href="LICENSE">MIT license</a>
</p>

<p align="center">
  <img src="docs/screenshots/word-hints.png" width="48%" alt="Word hints in the demo. Only “ran into” has a Chinese hint, 偶遇.">
  <img src="docs/screenshots/dual-subtitles.png" width="48%" alt="Dual subtitles in the demo. The full Chinese translation appears under “I ran into Maya on the beach.”">
</p>

**“I ran into Maya on the beach.”** If *ran into* is the only part you missed, a short hint may be enough.
In the [interactive demo](https://captionary.nihongo.day/#demo), click the phrase, then switch to **Dual subtitles** to check the whole sentence.

## Try it on a video

1. [Install Captionary](https://chromewebstore.google.com/detail/captionary/imcclapmlgkhceckdmnhhcchmgjkcbci) in desktop Chrome. Choose the language you're learning and the language you want translations in. You can skip AI setup.
2. Open a video with subtitles. On YouTube, turn **CC** on. Open **Captionary** in the player controls to pick a track and turn on **Definition hints**.
3. Click a word or drag across a phrase. Listen to its pronunciation, check the meaning and choose **Save** to keep the line and timestamp.
4. Open **Saved words → Review now** to practice with the original sentence. Export your list to Anki or CSV, or save a JSON backup.

Subtitle availability depends on the video. Hints use Chrome's on-device translator where supported or an AI provider you choose. You can watch with two subtitle tracks, look up words and review flashcards without an AI account.

## Practice at your own pace

| While watching | Default keys |
| --- | --- |
| Previous line · replay · next line | <kbd>A</kbd> · <kbd>S</kbd> · <kbd>D</kbd> |
| Pause after each line | <kbd>Q</kbd> |
| Show or hide the translation · original | <kbd>X</kbd> · <kbd>Z</kbd> |
| Search the subtitle list or jump to a timestamp | <kbd>W</kbd> to open the list |
| Slow down · speed up | <kbd>[</kbd> · <kbd>]</kbd> |
| Explain the line with AI · save the line | <kbd>E</kbd> · <kbd>G</kbd> |

Change these in **Settings → Keyboard shortcuts**. For Japanese, choose hiragana, katakana or romaji above the words. Chinese learners can turn on pinyin with tone marks.

### Bring your own video or text

Open **Reader → Local video** and choose a video with an `.srt` or `.vtt` file. Add a second subtitle file for a translation. For reading practice, paste text, open a file or right-click a web page and choose **Open this page in the Captionary reader**.

| Follow the transcript | Review a saved word |
| :---: | :---: |
| [![Captionary Reader playing a NASA video with English and Spanish subtitles and a timed transcript](docs/screenshots/reader.png)](docs/screenshots/reader.png) | [![A flashcard for “Earth” with the same sentence and Spanish translation](docs/screenshots/review.png)](docs/screenshots/review.png) |

The video and original transcript in these screenshots come from [NASA Goddard's Earth Science Overview](https://svs.gsfc.nasa.gov/13523/).

## AI and privacy

- **By default**, saved words and notes stay in your browser. Wiktionary receives the terms you look up when its dictionary is enabled. Definitions are in English.
- **With a tutor**, ask what a phrase means in this scene, break down the grammar or use *In the show* to find earlier mentions of a character. Choose a local model or connect a cloud provider.
- **Before using cloud AI**, check **Privacy & cost**. Your provider can receive subtitle text, nearby lines and the title, and may charge for requests. Local video files stay on your device.

See the [user guide](docs/guide.md) for the 11 interface languages, translation options, Anki import and AI setup. The [privacy policy](https://captionary.nihongo.day/privacy.html) explains what each feature shares.

## Build from source

Captionary is a Manifest V3 extension built with TypeScript, React and WXT. The following steps were tested with Node.js 24 and pnpm 12.

```sh
git clone https://github.com/mxggle/captionary.git
cd captionary
pnpm install --frozen-lockfile
pnpm build
```

In a test Chrome profile, open `chrome://extensions`, enable **Developer mode**, select **Load unpacked** and choose `.output/chrome-mv3`. Reload any video tabs you already had open.

Use `pnpm dev` for hot reload, `pnpm test` for the Vitest suite, `pnpm compile` for type checking and `pnpm zip` to package the extension. See the [code map](docs/guide.md#code-map) and [website guide](site/README.md).

## License

Captionary's original code and documentation are available under the [MIT License](LICENSE). Third-party fonts, dictionaries, datasets and media retain their own terms. See [third-party notices](docs/guide.md#third-party-notices).
