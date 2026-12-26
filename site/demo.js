// The hero demo: a subtitle line you can click, drag across or Shift+click, and the look-up card the
// extension shows on a video site. Answers are written by hand for this page; in the extension they
// come from the dictionary, the translator and the AI the learner connects.
(() => {
  'use strict';

  const W = (t, pos, tr, ex, extra = {}) => ({ t, pos, tr, ex, ...extra });

  const FALLBACK_PACK = {
    ui: {
      listen: 'Listen',
      close: 'Close (Esc)',
      lookupTitle: (text) => `Look up “${text}” instead`,
      phraseBadge: 'Phrase',
      learning: 'Learning',
      save: 'Save',
      known: 'Known',
      explain: 'Explain',
      savedAs: (baseHtml) => `Saved as ${baseHtml}, its dictionary form.`,
      sampleAnswer: 'Sample answer. In Captionary, the AI you connect writes this.',
      lookupAria: (text) => `Look-up: ${text}`,
      otherEx:
        'That’s a word-by-word gloss. This page only knows a few phrases; in the extension, your tutor explains any selection in the context of the line.',
    },
    es: {
      lang: 'es',
      speech: 'es-ES',
      hint: 'Try it. Click a word in the top line, or drag across “se dio cuenta”.',
      translation: 'In the end, my brother realized I was right.',
      startPhrase: 'cuenta',
      line: [
        W('Al', 'contraction', 'to the; at the', 'A contraction of *a* + *el*. With *final* it makes *al final*, “in the end”.', {
          chunk: 'alfinal',
        }),
        ' ',
        W('final', 'noun', 'end', '*Final* is “end”. *Al final* is a set phrase: “in the end”, “eventually”.', { chunk: 'alfinal' }),
        ', ',
        W('mi', 'determiner', 'my', '*Mi* means “my”.', { warn: 'Without an accent. *Mí*, with one, means “me” after a preposition.' }),
        ' ',
        W('hermano', 'noun', 'brother', '*Hermano* is “brother”. *Hermana* is “sister”, and *hermanos* can mean “siblings”.'),
        ' ',
        W(
          'se',
          'pronoun',
          'himself (reflexive)',
          'Here *se* belongs to *darse cuenta*: the verb is used reflexively, so word by word it reads “he gave himself account”.',
          { chunk: 'cuenta' },
        ),
        ' ',
        W('dio', 'verb', 'gave', '*Dio* is the past tense of *dar*, “to give”. With *se* and *cuenta* it means “realized”.', {
          chunk: 'cuenta',
        }),
        ' ',
        W(
          'cuenta',
          'noun',
          'bill; account',
          'On its own *cuenta* is a bill or an account. In this line it’s part of *darse cuenta*, “to realize”.',
          {
            chunk: 'cuenta',
            warn: 'Don’t read it as “bill” here.',
          },
        ),
        ' ',
        W(
          'de',
          'preposition',
          'of; from',
          '*Darse cuenta de algo* is “to realize something”, so this *de* belongs to the phrase before it.',
          { chunk: 'cuenta' },
        ),
        ' ',
        W('que', 'conjunction', 'that', '*Que* is “that”. It introduces what he realized.'),
        ' ',
        W('yo', 'pronoun', 'I', '*Yo* is “I”. Spanish usually leaves it out; here it adds stress: _I_ was the one who was right.'),
        ' ',
        W('tenía', 'verb', 'had', '*Tenía* is the imperfect of *tener*, “to have”. With *razón* it means “was right”.', { chunk: 'razon' }),
        ' ',
        W('razón', 'noun', 'reason', '*Razón* is “reason”. *Tener razón* means “to be right”.', {
          chunk: 'razon',
          warn: 'Spanish says you “have reason”; English says you “are right”.',
        }),
        '.',
      ],
      phrases: {
        alfinal: {
          range: [0, 1],
          base: 'al final',
          pos: 'phrase',
          tr: 'in the end',
          meaning: 'in the end, eventually',
          ex: '*Al final* means “in the end” or “eventually”. It’s a set phrase, so read it as one unit.',
        },
        cuenta: {
          range: [4, 6],
          base: 'darse cuenta',
          pos: 'phrase',
          tr: 'realized',
          meaning: 'to realize, to notice',
          ex: '*Darse cuenta (de)* means “to realize” or “to notice”. *Se dio cuenta* is the past: “he realized”. The same pattern gives *me di cuenta*, “I realized”.',
          warn: 'No single word in it means “realize”.',
        },
        razon: {
          range: [10, 11],
          base: 'tener razón',
          pos: 'phrase',
          tr: 'was right',
          meaning: 'to be right',
          ex: '*Tener razón* means “to be right”. *Tenía razón* is the imperfect: “I was right”.',
        },
      },
    },
    ja: {
      lang: 'ja',
      speech: 'ja-JP',
      hint: 'Try it. Click a word in the top line, or drag across “気がついたら”.',
      translation: 'Before I knew it, it was already morning.',
      startPhrase: 'kigatsuku',
      line: [
        W(
          '気',
          'noun',
          'mind; attention',
          '*気* (ki) is “mind” or “attention”. *気がつく*, literally “attention attaches”, means “to notice”.',
          { chunk: 'kigatsuku' },
        ),
        W('が', 'particle', 'subject marker', '*が* marks *気* as the subject of *つく*.', { chunk: 'kigatsuku' }),
        W(
          'ついたら',
          'verb',
          'when it attached',
          '*ついたら* is *つく* (“to attach”) with *～たら* (“when”). After *気が* it means “when I noticed”.',
          {
            chunk: 'kigatsuku',
          },
        ),
        '、',
        W('もう', 'adverb', 'already', '*もう* means “already”. With a past verb it stresses that the change has already happened.'),
        W('朝', 'noun', 'morning', '*朝* (asa) is “morning”. *朝になる*, “to become morning”, is how Japanese says morning comes.', {
          chunk: 'asa',
        }),
        W('に', 'particle', 'into; to', '*に* marks what something turns into, as in *朝になる*.', { chunk: 'asa' }),
        W(
          'なっていた',
          'verb',
          'had become',
          '*なっていた* is *なる* (“to become”) in the *～ていた* form: a state that was already in place.',
          { chunk: 'asa' },
        ),
        '。',
      ],
      phrases: {
        kigatsuku: {
          range: [0, 2],
          base: '気がつく',
          pos: 'phrase',
          tr: 'before I knew it',
          meaning: 'to notice',
          ex: '*気がつく* means “to notice” or “to come to”. With *～たら*, *気がついたら* is a set way to say “before I knew it”.',
        },
        asa: {
          range: [4, 6],
          base: '朝になる',
          pos: 'phrase',
          tr: 'it had become morning',
          meaning: 'morning comes',
          ex: '*朝になる* means “morning comes”. *になっていた* says it was already morning by the time I noticed.',
        },
      },
    },
  };

  function getPack() {
    const i18n = window.CaptionaryI18n;
    if (i18n && typeof i18n.getDemoPack === 'function') {
      return i18n.getDemoPack(i18n.getLang());
    }
    return FALLBACK_PACK;
  }

  function getSiteLang() {
    const i18n = window.CaptionaryI18n;
    return i18n && typeof i18n.getLang === 'function' ? i18n.getLang() : 'en';
  }

  const $ = (id) => document.getElementById(id);
  const demo = $('demo');
  const player = $('player');
  const orig = $('cap-orig');
  const trLine = $('cap-tr');
  const card = $('lk');
  const live = $('lk-live');
  const hint = $('demo-hint');
  const modes = demo?.querySelector('.demo-modes');
  if (!demo || !player || !orig || !trLine || !card || !modes) return;

  const canSpeak = 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function';
  const state = {
    lang: getSiteLang() === 'es' ? 'ja' : 'es',
    mode: 'full',
    sel: null, // [first, last] word index
    fromChunk: false,
    entry: null,
    explain: false,
    saved: { es: {}, ja: {} }, // dictionary form -> { status, range }
  };

  let words = []; // word objects for the current line, in order
  let buttons = []; // their buttons
  let gaps = []; // the text between words
  const gloss = document.createElement('button');
  gloss.type = 'button';
  gloss.className = 'phrase-hint';

  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // *term* is a word of the sample line, in its language; _word_ is stress in the page's own language.
  const md = (s, lang) =>
    esc(s)
      .replace(/\*([^*]+)\*/g, `<i lang="${lang}">$1</i>`)
      .replace(/_([^_]+)_/g, '<em>$1</em>');
  const icon = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

  // ---------- the line ----------
  function renderLine() {
    const pack = getPack();
    const d = pack[state.lang];
    if (live) live.textContent = '';
    orig.lang = d.lang;
    player.dataset.sample = d.lang;
    $('example-translation').textContent = pack.ja.translation;
    orig.textContent = '';
    words = [];
    buttons = [];
    gaps = [];
    const { range, tr, brief = tr } = d.phrases[d.startPhrase];
    const phrase = document.createElement('span');
    phrase.className = 'sample-phrase';
    const phraseWords = phrase.appendChild(document.createElement('span'));
    for (const part of d.line) {
      if (typeof part === 'string') {
        // The text between two words, so a selection or an underline can run across it.
        const g = document.createElement('span');
        g.className = 'gap';
        g.textContent = part;
        g.dataset.after = String(words.length - 1);
        gaps.push(g);
        const inPhrase = words.length > range[0] && words.length <= range[1];
        if (words.length === range[1] + 1 && part === '、') {
          // Keep the Japanese comma on the same line as its phrase, outside the underline.
          const run = orig.appendChild(document.createElement('span'));
          run.className = 'phrase-run';
          run.append(phrase, g);
        } else (inPhrase ? phraseWords : orig).append(g);
        continue;
      }
      const i = words.length;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'w';
      b.textContent = part.t;
      b.dataset.i = String(i);
      words.push(part);
      buttons.push(b);
      if (i === range[0]) orig.append(phrase);
      (i >= range[0] && i <= range[1] ? phraseWords : orig).append(b);
    }
    gloss.textContent = brief;
    gloss.lang = getSiteLang();
    gloss.setAttribute('aria-label', pack.ui.lookupAria(textOf(range)) + ' · ' + brief);
    phrase.append(gloss);
    trLine.textContent = d.translation;
    trLine.lang = getSiteLang();
    if (hint) hint.textContent = d.hint;
    paintLine();
  }

  function paintLine() {
    const sample = getPack()[state.lang];
    const phrase = sample.phrases[sample.startPhrase];
    gloss.hidden = state.mode !== 'hints' || state.saved[state.lang][phrase.base]?.status === 'known';
    trLine.hidden = state.mode !== 'full';
    const learning = Object.values(state.saved[state.lang]).filter((s) => s.status === 'learning');
    const sel = state.sel;
    buttons.forEach((b, i) => {
      b.classList.toggle('is-sel', !!sel && i >= sel[0] && i <= sel[1]);
      b.classList.toggle(
        'is-learn',
        learning.some((s) => i >= s.range[0] && i <= s.range[1]),
      );
    });
    gaps.forEach((g) => {
      const i = Number(g.dataset.after);
      g.classList.toggle('is-sel', !!sel && i >= sel[0] && i < sel[1]);
      g.classList.toggle(
        'is-learn',
        learning.some((s) => i >= s.range[0] && i < s.range[1]),
      );
    });
  }

  // The text exactly as written between two words, separators included.
  function textOf([a, b]) {
    const d = getPack()[state.lang];
    let out = '';
    let i = -1;
    for (const part of d.line) {
      if (typeof part === 'string') {
        if (i >= a && i < b) out += part;
        continue;
      }
      i += 1;
      if (i >= a && i <= b) out += part.t;
    }
    return out.trim();
  }

  // ---------- what a selection looks up ----------
  function resolve(range, fromChunk) {
    const pack = getPack();
    const d = pack[state.lang];
    const [a, b] = range;
    if (a === b && !fromChunk) {
      const w = words[a];
      return {
        kind: 'word',
        text: w.t,
        pos: w.pos,
        tr: w.tr,
        ex: w.ex,
        warn: w.warn,
        base: w.t,
        chunk: w.chunk ? d.phrases[w.chunk] : null,
        range,
      };
    }
    // A selection inside a known phrase, or a phrase with at most one extra word, looks up that phrase.
    let best = null;
    for (const p of Object.values(d.phrases)) {
      const overlap = Math.min(b, p.range[1]) - Math.max(a, p.range[0]) + 1;
      const extra = b - a + 1 - overlap;
      if (overlap >= 2 && extra <= 1 && (!best || overlap > best.overlap)) best = { p, overlap };
    }
    const text = textOf(range);
    if (best) {
      const p = best.p;
      return {
        kind: 'phrase',
        text,
        pos: p.pos || pack.ui.phraseBadge,
        tr: p.tr,
        ex: p.ex,
        warn: p.warn,
        base: p.base,
        chunk: null,
        range,
      };
    }
    const gloss = words
      .slice(a, b + 1)
      .map((w) => w.tr.split(/[;；]/)[0])
      .join(' · ');
    return {
      kind: 'other',
      text,
      pos: '',
      tr: gloss,
      ex: pack.ui.otherEx,
      base: text,
      chunk: null,
      range,
    };
  }

  function open(range, { fromChunk = false, explain = false, quiet = false } = {}) {
    state.sel = [Math.min(...range), Math.max(...range)];
    state.fromChunk = fromChunk;
    state.entry = resolve(state.sel, fromChunk);
    // Following a phrase the tutor named explains it at once, as the extension does.
    state.explain = explain || fromChunk;
    paintLine();
    renderCard(!quiet);
    if (live && !quiet) {
      const e = state.entry;
      live.textContent = `${getPack().ui.lookupAria(e.text)}. ${e.tr}`;
    }
  }

  function close() {
    // With the card gone focus would drop to the page, so hand it back to the word the card came from.
    if (card.contains(document.activeElement) && state.sel) buttons[state.sel[0]]?.focus();
    state.sel = null;
    state.entry = null;
    if (live) live.textContent = '';
    card.hidden = true;
    paintLine();
  }

  // ---------- the card ----------
  function renderCard(animate) {
    const e = state.entry;
    if (!e) return;
    const pack = getPack();
    const ui = pack.ui;
    const d = pack[state.lang];
    const saved = state.saved[state.lang][e.base];
    const learning = saved?.status === 'learning';
    const known = saved?.status === 'known';
    const showChunk = state.explain && e.chunk;

    let html = '<div class="lk-body"><div class="lk-entry">';
    html += '<div class="lk-head">';
    html += `<span class="lk-word" lang="${d.lang}">${esc(e.text)}</span>`;
    if (canSpeak)
      html += `<button type="button" class="lk-icon" data-act="speak" aria-label="${esc(ui.listen)}">${icon('i-speaker')}</button>`;
    if (e.pos) html += `<span class="lk-pos">${esc(e.pos)}</span>`;
    html += `<button type="button" class="lk-icon" data-act="close" aria-label="${esc(ui.close)}"${e.pos ? '' : ' style="margin-left:auto"'}>${icon('i-close')}</button>`;
    html += '</div>';
    html += `<div class="lk-tr">${esc(e.tr)}</div>`;
    if (showChunk) {
      const c = e.chunk;
      html += `<button type="button" class="lk-chunk" data-act="chunk" title="${esc(ui.lookupTitle(textOf(c.range)))}">`;
      html += `<span class="lk-chunk-label">${esc(ui.phraseBadge)}</span><span class="lk-chunk-text" lang="${d.lang}">${esc(c.base)}</span>`;
      html += `<span class="lk-chunk-meaning">${esc(c.meaning)}</span>${icon('i-chevron')}</button>`;
    }
    html += '<div class="lk-sep"></div>';
    html += '<div class="lk-actions">';
    html += `<button type="button" class="lk-btn" data-act="save" aria-pressed="${learning}">${learning ? icon('i-bookmark-on', 'is-learn') : icon('i-bookmark')}${esc(learning ? ui.learning : ui.save)}</button>`;
    html += `<button type="button" class="lk-btn" data-act="known" aria-pressed="${known}">${icon('i-check')}${esc(ui.known)}</button>`;
    html += `<button type="button" class="lk-btn" data-act="explain" aria-pressed="${state.explain}">${icon('i-spark')}${esc(ui.explain)}</button>`;
    html += '</div>';
    if (saved && e.base !== e.text) {
      html += `<p class="lk-note">${ui.savedAs(`<b lang="${d.lang}">${esc(e.base)}</b>`)}</p>`;
    }
    html += '</div>';
    if (state.explain) {
      html += '<div class="lk-ai">';
      html += `<p>${md(e.ex, d.lang)}</p>`;
      if (e.warn) html += `<p class="lk-warn">⚠ ${md(e.warn, d.lang)}</p>`;
      if (e.kind !== 'other') html += `<p class="lk-meta">${esc(ui.sampleAnswer)}</p>`;
      html += '</div>';
    }
    html += '</div>';

    // Rebuilding the card drops the focused button, so put focus back on the same action, or on Save
    // when that action is gone (after following the phrase the tutor named).
    const act = card.contains(document.activeElement) ? document.activeElement.dataset.act : null;
    card.innerHTML = html;
    if (act) (card.querySelector(`[data-act="${act}"]`) || card.querySelector('[data-act="save"]')).focus();
    card.setAttribute('aria-label', ui.lookupAria(e.text));
    card.hidden = false;
    if (animate) {
      card.classList.remove('is-in');
      void card.offsetWidth;
      card.classList.add('is-in');
    }
  }

  function setStatus(status) {
    const e = state.entry;
    const book = state.saved[state.lang];
    if (book[e.base]?.status === status) delete book[e.base];
    else book[e.base] = { status, range: e.range };
    paintLine();
    renderCard(false);
  }

  card.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-act]');
    if (!btn || !state.entry) return;
    const act = btn.dataset.act;
    if (act === 'close') return close();
    if (act === 'save') return setStatus('learning');
    if (act === 'known') return setStatus('known');
    if (act === 'explain') {
      state.explain = !state.explain;
      return renderCard(false);
    }
    if (act === 'chunk' && state.entry.chunk) return open(state.entry.chunk.range, { fromChunk: true });
    if (act === 'speak' && canSpeak) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(state.entry.text);
      u.lang = getPack()[state.lang].speech;
      u.rate = 0.9;
      speechSynthesis.speak(u);
    }
  });

  // ---------- selecting: click, drag, Shift+click ----------
  let anchor = null;
  let dragging = false;

  const wordAt = (x, y) => {
    const el = document.elementFromPoint(x, y);
    const b = el && el.closest ? el.closest('.w') : null;
    return b && orig.contains(b) ? Number(b.dataset.i) : null;
  };

  orig.addEventListener('pointerdown', (ev) => {
    const b = ev.target.closest('.w');
    if (!b || ev.button !== 0) return;
    ev.preventDefault();
    const i = Number(b.dataset.i);
    if (ev.shiftKey && state.sel && anchor !== null) {
      open([anchor, i]);
      return;
    }
    anchor = i;
    dragging = true;
    state.sel = [i, i];
    paintLine();
  });

  window.addEventListener('pointermove', (ev) => {
    if (!dragging) return;
    const i = wordAt(ev.clientX, ev.clientY);
    if (i === null) return;
    state.sel = [Math.min(anchor, i), Math.max(anchor, i)];
    paintLine();
  });

  const finish = () => {
    if (!dragging) return;
    dragging = false;
    if (state.sel) open(state.sel);
  };
  window.addEventListener('pointerup', finish);
  window.addEventListener('pointercancel', () => {
    dragging = false;
  });

  // Keyboard: Enter or Space on a word looks it up; Shift+Enter stretches the selection to it.
  orig.addEventListener('click', (ev) => {
    if (ev.detail !== 0) return; // pointer clicks are handled above
    const b = ev.target.closest('.w');
    if (!b) return;
    const i = Number(b.dataset.i);
    if (ev.shiftKey && state.sel && anchor !== null) open([anchor, i]);
    else {
      anchor = i;
      open([i, i]);
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (!ev.defaultPrevented && ev.key === 'Escape' && !card.hidden) close();
  });

  // Compare two possible subtitle setups. The extension exposes these settings independently.
  modes.hidden = false;
  const modeButtons = modes.querySelectorAll('[data-mode]');
  modeButtons.forEach((btn) =>
    btn.addEventListener('click', () => {
      if (btn.dataset.mode === state.mode) return;
      state.mode = btn.dataset.mode;
      modeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      close();
      if (live) live.textContent = trLine.hidden ? (gloss.hidden ? '' : gloss.textContent) : trLine.textContent;
    }),
  );
  gloss.addEventListener('click', () => {
    const d = getPack()[state.lang];
    const { range } = d.phrases[d.startPhrase];
    anchor = range[0];
    open(range);
  });

  // ---------- demo language switch (Spanish / Japanese sample line) ----------
  const seg = document.querySelectorAll('.seg [data-lang]');
  seg.forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === state.lang));
    btn.addEventListener('click', () => {
      if (btn.dataset.lang === state.lang) return;
      close();
      state.lang = btn.dataset.lang;
      seg.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      anchor = null;
      showSample();
    });
  });

  // ---------- site UI language switch ----------
  window.addEventListener('captionary:langchange', () => {
    renderLine();
    if (!card.hidden && state.sel) {
      state.entry = resolve(state.sel, state.fromChunk);
      renderCard(false);
    }
  });

  // Start with a bilingual lookup. The optional hints view leaves the original line unobstructed.
  function showSample() {
    renderLine();
    if (state.mode !== 'full') return;
    const sample = getPack()[state.lang];
    const { range } = sample.phrases[sample.startPhrase];
    anchor = range[0];
    open(range, { quiet: true });
  }

  showSample();
})();
