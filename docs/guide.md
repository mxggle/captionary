# Using Captionary

[Back to the README](../README.md) · [Try the demo](https://captionary.nihongo.day/#demo) · [Privacy policy](https://captionary.nihongo.day/privacy.html)

## Choose your languages

In **Settings → General**, choose the language you're learning or let Captionary follow each video's language. Set a separate language for translations. Under **Appearance**, you can change the interface without changing either language.

The interface is available in English, Simplified Chinese, Traditional Chinese, Japanese, Spanish, French, German, Brazilian Portuguese, Korean, Italian and Indonesian. Automatic mode tries a supported non-English translation language first, then the browser language, then English.

## Watch with less help over time

1. **Start with two lines.** Choose the original and translation in the player. Captionary prefers a human subtitle track in your language. With the default translation setting, other sources include YouTube auto-translate, an installed Chrome translation pack and a configured AI provider.
2. **Try one line.** Press **X** to hide the translation. You can also blur it until you hover. Turn on **Definition hints** for short meanings under unfamiliar words or phrases. Keep the original line visible for hints.
3. **Tune the difficulty.** Use the vocabulary level in **Language features**. The scales are JLPT for Japanese, HSK for Chinese, TOPIK for Korean and CEFR for other languages. Word frequency gives a rough estimate of difficulty. Mark a word **Known** to stop seeing its hint.
4. **Listen again.** Press **Q** to pause after each line and **S** to repeat it. Press **W** to search the transcript, replay a particular line or download a bilingual SRT file.

For Japanese, select hiragana, katakana or romaji readings. Chinese supports pinyin with tone marks. Romanization is also available for Korean, Greek and several Cyrillic scripts. You can change text size and position under **Subtitles & playback**.

### If subtitles are missing

| Player | What to check |
| --- | --- |
| YouTube | Turn on the player's **CC** button. Captionary follows that setting. If the captions are slow to arrive, try the button again after the ad ends. |
| Netflix | Reload the video tab if the track list is empty. Check which languages the title offers. |
| Apple TV+ | Use [the web player](https://tv.apple.com/) and pick a track in Captionary. Turn off Apple's own subtitles if the lines overlap. |
| Local video | In **Reader**, choose **Local video**, then open the video and a matching SRT or WebVTT file. Check that the timestamps match this cut of the video. |

The transcript appears beside the player on YouTube. In fullscreen, on Netflix and on Apple TV+, it opens in a drawer.

## Look up a phrase and keep the example

Click a word. To select a phrase, drag across it or hold **Shift** and click its last word. If the tutor suggests a longer expression, select it to look up the whole phrase. For example, you can save *holds up* under *hold up*.

- **Save** marks the entry as **Learning**. You'll see it highlighted in subtitles, the transcript and the reader. **G** saves a whole line.
- **Saved words** lets you search, filter, add notes and edit the translation. Choose **Review now** for flashcards. Mark each card **Still learning** or **I know it**.
- Under **Export**, choose CSV for a spreadsheet, JSON for a backup or Anki for a tab-separated text file. In Anki, import the `.txt` file with tab separators and HTML enabled. The fields are Front, Back and Tags. The example sentence highlights the word in bold.

For reading practice, paste text into **Reader**, open a `.txt`, `.srt` or `.vtt` file, or use the page's right-click menu. Select a word to hear it, look it up or save it. The reader remembers the last document locally.

## Set up an optional tutor

Open **Settings → AI providers**. Choose a service and model, then test the connection. You can enter a model ID if it isn't in the list.

| Connection | Setup |
| --- | --- |
| Local model | Start Ollama or enable the local server in LM Studio. Point Captionary at the running server. If Ollama rejects the origin, allow your specific `chrome-extension://<extension-id>` origin in `OLLAMA_ORIGINS` and restart it. |
| Chrome built-in AI | Choose the built-in provider and download the model on a supported device. The translator uses separate language packs. |
| API key | Choose OpenAI, Anthropic, Google Gemini, OpenRouter, DeepSeek, Groq, Mistral or xAI. You can also configure an OpenAI-compatible endpoint. |
| ChatGPT | Choose **Sign in with ChatGPT**. This integration uses the Codex sign-in flow and counts against plan limits. It relies on an undocumented backend that may change. |

Press **E** for a sentence breakdown or ask a follow-up question on the lookup card. For text elsewhere, select it and choose **Explain with Captionary** from the context menu. **Alt+L** opens the tutor side panel.

If you enable **In the show**, look up a character and open the tab to find mentions in this episode. With spoiler avoidance on, the request includes excerpts only up to your playback position. Click a timestamp to replay the scene.

### Manage requests and costs

- **Models per task** can route lookups, explanations, chat, episode questions, hints and translation to different models. A fallback receives the same content if the primary provider fails. Check both providers before using private material.
- In **Privacy & cost**, choose how many nearby lines to send for explanations, whether to include the title and how many requests to allow per day. Check the usage counters when trying a new model. Automatic translation and AI hints can send batches of subtitle lines, including upcoming lines.
- A local video stays on your computer. Cloud providers can still receive its subtitle text. Automatic AI features require permission for each local video.
- API keys and sign-in tokens stay in local extension storage and are excluded from settings exports. Chrome requests provider host permissions when you connect. Removing the last connection using a host releases its permission.
- ChatGPT sign-in requests access to the authentication site, ChatGPT and a localhost callback. The settings page reads the redirect and closes the tab. It releases localhost access after sign-in unless a local server still uses it.

## Code map

| Area | Start here |
| --- | --- |
| Players | [Entrypoints](../src/entrypoints/) connect the player to [site adapters](../src/content/sites/). The [controller](../src/content/controller.ts) handles playback, track selection and translation. |
| Subtitles and text | [Parsers and alignment](../src/lib/subtitles/) handle YouTube JSON, WebVTT, SRT and TTML. [Text helpers](../src/lib/text/) handle tokenization, readings, frequency and hints. |
| Study tools | The [reader](../src/entrypoints/reader/), [vocabulary page](../src/entrypoints/vocab/) and [side panel](../src/entrypoints/sidepanel/) share [UI components](../src/ui/). |
| AI | The [background worker](../src/entrypoints/background.ts) routes requests to the [gateway](../src/lib/ai/gateway.ts). The [provider registry](../src/lib/ai/registry.ts), [prompts](../src/lib/ai/prompts.ts) and [settings](../src/lib/settings.ts) define the available choices. |

The YouTube adapter can retry a caption request after the player's token arrives. Netflix uses the player's manifest for subtitle tracks and the player API for seeking. Apple TV+ reads subtitle renditions from HLS and uses MusicKit for playback. See [Apple TV+ player notes](research/apple-tv-web.md).

## Third-party notices

- The [extension fonts](../public/fonts/) and [website fonts](../site/fonts/) include SIL Open Font License notices for Bricolage Grotesque, Atkinson Hyperlegible Next and Atkinson Hyperlegible Mono.
- The [extension build](../wxt.config.ts) copies the Japanese dictionary from kuromoji along with `dict/ja/NOTICE.md` and `dict/ja/LICENSE-2.0.txt`. The notice includes the IPAdic terms.
- [FrequencyWords](https://github.com/hermitdave/FrequencyWords) supplies word-frequency data derived from OpenSubtitles. [Wiktionary](https://en.wiktionary.org/) supplies English definitions on request.
- The hint and translation previews use the [Captionary demo](https://captionary.nihongo.day/#demo). The Reader and Review screenshots use [NASA Goddard's Earth Science Overview](https://svs.gsfc.nasa.gov/13523/) and an excerpt of its transcript. See the [screenshot credits](chrome-web-store/release-0.2.4.md).
