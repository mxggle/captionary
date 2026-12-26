const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { mkdirSync, readFileSync, writeFileSync, readdirSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { webkit } = require('playwright-core');
const sharp = require('sharp');
const copy = require('./listings.json');
const captions = require('./captions.json');
const translations = require('./subtitles.json');

const root = resolve(__dirname, '../../..');
const inputs = join(root, 'release/store-assets/v5');
const out = join(root, 'release/store-assets/v6');
const digest = (data) => createHash('sha256').update(data).digest('hex');
const hashes = JSON.parse(readFileSync(join(inputs, 'screenshots.json')));
const locales = Object.keys(copy);
const results = {};
const url = (path) => pathToFileURL(path).href;
const frame = url(join(__dirname, 'frame.html'));
const size = { width: 1280, height: 800 };

// Render a bilingual example with the extension's real subtitle component. The fixture has no
// browser storage, live translations or frequency tooltips, so it needs no reactive locale store.
async function subtitleExamples() {
  const { createElement } = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const { createServer } = await import(require.resolve('vite', { paths: [require.resolve('vitest')] }));
  const server = await createServer({
    root,
    configFile: false,
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    resolve: { alias: { '@/lib/i18n': 'virtual:static-i18n', '@': join(root, 'src') } },
    plugins: [
      {
        name: 'static-subtitle',
        resolveId(id) {
          if (id === 'virtual:static-i18n') return id;
        },
        load(id) {
          if (id === 'virtual:static-i18n') return 'export const useI18n = () => ({ m: {} });';
        },
      },
    ],
  });
  try {
    const { TokenizedText } = await server.ssrLoadModule('/src/ui/TokenizedText.tsx');
    const examples = {};
    for (const locale of locales) {
      const spanish = locale === 'en';
      assert(translations[locale], 'Missing translation in ' + locale);
      examples[locale] = renderToStaticMarkup(
        createElement(TokenizedText, {
          text: spanish ? 'Te espero en el muelle.' : 'I’ll wait for you at the pier.',
          lang: spanish ? 'es' : 'en',
          index: { words: new Map() },
          highlight: 'none',
        }),
      );
    }
    return examples;
  } finally {
    await server.close();
  }
}

function exportCopy(locale) {
  const { summary, intro, features, notes } = copy[locale];
  const messages = JSON.parse(readFileSync(join(root, 'public/_locales', locale, 'messages.json')));
  assert.equal(messages.extDescription.message, summary, 'Update extDescription for ' + locale);
  assert.equal(messages.extName.message, 'Captionary');
  const desc = [intro, features.map((f) => '• ' + f).join('\n'), ...notes].join('\n\n');
  assert(summary.length <= 132 && !summary.includes('\n'));
  assert(desc.length <= 16000 && features.length === 6 && notes.length === 3);
  for (const name of ['YouTube', 'Netflix', 'Apple TV+', 'Anki', 'SRT', 'VTT', 'Wiktionary'])
    assert(desc.includes(name), locale + ': ' + name);
  for (const [name, content] of Object.entries({ summary, description: desc })) {
    writeFileSync(join(out, locale, name + '.txt'), content + '\n');
  }
  return { summary, description: desc, captions: captions[locale].map(([, , caption]) => caption.replaceAll('\n', ' ')) };
}

async function save(pipeline, file, width, height) {
  const { data, info } = await pipeline.removeAlpha().png().toBuffer({ resolveWithObject: true });
  assert.equal(info.width, width);
  assert.equal(info.height, height);
  assert.equal(info.channels, 3);
  assert.equal(data[24], 8);
  assert.equal(data[25], 2);
  results[file] = { width, height, sha256: digest(data) };
  writeFileSync(join(out, file), data);
}

async function render() {
  mkdirSync(out, { recursive: true });
  const listings = {};
  const expected = readdirSync(join(root, 'public/_locales'), { withFileTypes: true })
    .filter((x) => x.isDirectory())
    .map((x) => x.name);
  assert.deepEqual(locales.toSorted(), expected.toSorted());
  assert.deepEqual(locales, Object.keys(captions));
  const examples = await subtitleExamples();
  const graphic = join(__dirname, 'promo.svg');
  await save(sharp(graphic), 'promo-marquee.png', 1400, 560);
  await save(sharp(graphic).resize(440, 280), 'promo-small.png', 440, 280);
  const browser = await webkit.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: size });
    await page.route(/^https?:/i, (route) => route.abort());
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.error(msg.text());
    });
    for (const locale of locales) {
      mkdirSync(join(out, locale), { recursive: true });
      listings[locale] = exportCopy(locale);
      const typography = [];
      for (let index = 1; index <= 5; index++) {
        const source = index === 1 ? 'site/media/spanish.webp' : locale + '/0' + [2, 1, 3, 4][index - 2] + '.png';
        const path = join(index === 1 ? root : inputs, source);
        if (index !== 1) assert.equal(digest(readFileSync(path)), hashes[source], source);
        await page.goto(frame);
        const fontSizes = await page.evaluate((data) => window.draw(data), {
          locale,
          index,
          source: url(path),
          example: index === 1 ? examples[locale] : null,
          translation: translations[locale],
          text: captions[locale][index - 1],
        });
        typography.push(fontSizes.join('/'));
        const name = locale + '/0' + index + '.png';
        await save(sharp(await page.screenshot()), name, size.width, size.height);
        results[name].source = source;
      }
      console.log(locale, typography.join(' '));
    }
  } finally {
    await browser.close();
  }
  assert.equal(new Set(Object.values(results).map((v) => v.sha256)).size, 57);
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(results, null, 2) + '\n');
  writeFileSync(join(out, 'gallery.html'), gallery());
  // Embed the copy and logo so the preview also works when opened directly from disk.
  const icon = readFileSync(join(root, 'public/icon/128.png')).toString('base64');
  const preview = readFileSync(join(__dirname, 'preview.html'), 'utf8')
    .replaceAll('@@ICON@@', icon)
    .replace('"@@COPY@@"', () => JSON.stringify(listings).replaceAll('<', '\\u003c'));
  writeFileSync(join(out, 'preview.html'), preview);
  console.log('Checked', Object.keys(results).length, 'distinct RGB images.');
}

function gallery() {
  const thumb = (file) => '<a href="' + file + '"><img loading="lazy" src="' + file + '" alt="' + file + '"></a>';
  return (
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Captionary • Store artwork</title>' +
    '<style>body{max-width:1600px;margin:auto;padding:24px;background:#fbf8ee;color:#171914;font:16px system-ui}section{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))}img{display:block;width:100%}header{display:grid;gap:12px;grid-template-columns:1.59fr 1fr;max-width:820px}h2 a{font-size:14px;color:#171914;margin-left:18px}</style>' +
    '<h1>Captionary</h1><header>' +
    thumb('promo-marquee.png') +
    thumb('promo-small.png') +
    '</header>' +
    locales
      .map(
        (l) =>
          '<h2>' +
          l +
          '<a href="' +
          l +
          '/summary.txt">Summary</a><a href="' +
          l +
          '/description.txt">Description</a></h2><section>' +
          [1, 2, 3, 4, 5].map((n) => thumb(l + '/0' + n + '.png')).join('') +
          '</section>',
      )
      .join('')
  );
}

render().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
