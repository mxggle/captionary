import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { isRtl } from '@/lib/languages';
import type { WordStatusHighlight } from '@/lib/settings';
import { rubyPieces, sharedReadings, type JapaneseReadingScript, type RubySpan } from '@/lib/text/furigana';
import { frequencyClass, frequencyRank } from '@/lib/text/frequency-map';
import type { LineHints } from '@/lib/text/hints';
import { findPhrases, normalizeWord, tokenize } from '@/lib/text/tokenize';
import type { VocabStatus } from '@/lib/vocab';
import type { AnchorRect } from '@/content/store';
import type { VocabIndex } from './vocab-index';

export interface WordSelection {
  text: string;
  /** Number of word tokens selected. */
  words: number;
  rect: AnchorRect;
  /** First and last token index of the selection, to keep it marked while its look-up is open. */
  range: [number, number];
  /** Dictionary form, when the selection is the chunk the tutor suggested (see `PopupTarget.base`). */
  base?: string;
}

interface Props {
  text: string;
  lang: string;
  index: VocabIndex;
  highlight: WordStatusHighlight;
  onSelect?: (sel: WordSelection) => void;
  className?: string;
  /** Frequency ranks; when set, rarer words are underlined by band. */
  freq?: Map<string, number> | null;
  /** Token range whose look-up is open. */
  selected?: [number, number] | null;
  /** Over a video Space plays and pauses, so only Enter looks a word up. */
  spaceIsPlayback?: boolean;
  /**
   * Definition hints: a short gloss under a difficult word (never one saved as known), and one under the
   * whole of a phrase.
   */
  hints?: LineHints;
  /**
   * Definition hints are on for this line: an underline then promises a meaning, so only words with a
   * hint are underlined (by rarity), and none while the line's hints are still loading.
   */
  hintsOn?: boolean;
  /** Japanese readings over the words (furigana, or romaji), written in `rubyScript`. */
  ruby?: RubySpan[];
  rubyScript?: JapaneseReadingScript;
  searchQuery?: string;
}

// Find whole-line matches first, including phrases crossing word or ruby boundaries.
function highlighter(text: string, query?: string) {
  if (!query) return (value: string, _offset: number) => value;
  const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu');
  const matches = Array.from(text.matchAll(pattern), (m) => ({ start: m.index, end: m.index + m[0].length }));
  return (value: string, offset: number): React.ReactNode => {
    const parts: React.ReactNode[] = [];
    let at = 0;
    for (const { start, end } of matches) {
      if (start >= offset + value.length) break;
      if (end <= offset) continue;
      const from = Math.max(0, start - offset);
      if (from > at) parts.push(value.slice(at, from));
      at = end - offset;
      parts.push(
        <strong key={start} className="cap-cue__match">
          {value.slice(from, at)}
        </strong>,
      );
    }
    if (!parts.length) return value;
    if (at < value.length) parts.push(value.slice(at));
    return parts;
  };
}

export function Highlighted({ text, query }: { text: string; query: string }) {
  return <>{highlighter(text, query)(text, 0)}</>;
}

function unionRect(a: DOMRect, b: DOMRect): AnchorRect {
  const left = Math.min(a.left, b.left);
  const top = Math.min(a.top, b.top);
  return { left, top, width: Math.max(a.right, b.right) - left, height: Math.max(a.bottom, b.bottom) - top };
}

const STATUS_CLASS = { learning: 'is-learn', known: 'is-known' } as const;

/**
 * Subtitle/sentence text split into clickable words. Click a word to look it up;
 * press on one word and drag to another, or Shift+click a second word, to select a phrase.
 * From the keyboard the line is one tab stop: arrow keys move between words, Enter or Space looks one up,
 * and Shift+Enter grows the last selection to the focused word.
 * Saved words and phrases are marked by learning status (a dotted underline; see `cap-w` in components.css).
 */
export const TokenizedText = memo(function TokenizedText({
  text,
  lang,
  index,
  highlight,
  onSelect,
  className,
  freq,
  selected,
  spaceIsPlayback,
  hints,
  hintsOn,
  ruby,
  rubyScript = 'hiragana',
  searchQuery,
}: Props) {
  const { m } = useI18n();
  const tokens = useMemo(() => tokenize(text, lang), [text, lang]);
  const mark = useMemo(() => highlighter(text, searchQuery), [text, searchQuery]);
  const groups = useMemo(() => ruby && sharedReadings(text, tokens, ruby, rubyScript), [text, tokens, ruby, rubyScript]);
  const phraseOf = useMemo(() => {
    const map = new Map<number, VocabStatus>();
    if (highlight === 'none') return map;
    for (const m of findPhrases(tokens, lang, index.phrases)) {
      const status = index.phraseStatus.get(m.key);
      if (!status || (highlight === 'learning' && status !== 'learning')) continue;
      for (let i = m.start; i <= m.end; i++) map.set(i, status);
    }
    return map;
  }, [tokens, lang, index, highlight]);

  const [drag, setDrag] = useState<{ start: number; end: number } | null>(null);
  const dragRef = useRef(drag);
  dragRef.current = drag;
  const spans = useRef(new Map<number, HTMLSpanElement>());
  // The last selection in this line, which Shift+click extends. A ref outlives the look-up: the same
  // press closes it (and clears `selected`) before reaching the word.
  const lastSelection = useRef<{ text: string; range: [number, number] } | null>(null);
  useEffect(() => {
    if (selected) lastSelection.current = { text, range: selected };
  }, [text, selected?.[0], selected?.[1]]);

  const commit = (start: number, end: number) => {
    if (!onSelect) return;
    const a = Math.min(start, end);
    const b = Math.max(start, end);
    const first = spans.current.get(a);
    const last = spans.current.get(b);
    if (!first || !last) return;
    const selected = text.slice(tokens[a].index, tokens[b].index + tokens[b].text.length);
    const words = tokens.slice(a, b + 1).filter((t) => t.word).length;
    lastSelection.current = { text, range: [a, b] };
    onSelect({
      text: selected,
      words,
      rect: unionRect(first.getBoundingClientRect(), last.getBoundingClientRect()),
      range: [a, b],
    });
  };
  // Where a selection starts: the word itself, or (Shift) the far end of the last selection in this line.
  const anchorFor = (i: number, extend: boolean) => {
    const prev = extend && lastSelection.current?.text === text ? lastSelection.current.range : null;
    return prev ? (i < prev[0] ? prev[1] : prev[0]) : i;
  };

  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    const finish = () => {
      const d = dragRef.current;
      setDrag(null);
      if (d) commit(d.start, d.end);
    };
    window.addEventListener('pointerup', finish, { once: true });
    return () => window.removeEventListener('pointerup', finish);
  }, [dragging]);

  // The word that holds the line's one tab stop (roving tabindex).
  const [cursor, setCursor] = useState(-1);
  const wordIndexes = useMemo(() => tokens.flatMap((t, i) => (t.word ? [i] : [])), [tokens]);
  const tabStop = wordIndexes.includes(cursor) ? cursor : (wordIndexes[0] ?? -1);
  const rtl = isRtl(lang);
  const onWordKey = (e: React.KeyboardEvent, i: number) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    let next = -1;
    const at = wordIndexes.indexOf(i);
    if (e.key === 'Enter' || (e.key === ' ' && !spaceIsPlayback)) {
      e.preventDefault();
      e.stopPropagation();
      commit(anchorFor(i, e.shiftKey), i);
      return;
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const forward = (e.key === 'ArrowRight') !== rtl;
      next = wordIndexes[at + (forward ? 1 : -1)] ?? -1;
    } else if (e.key === 'Home') next = wordIndexes[0];
    else if (e.key === 'End') next = wordIndexes[wordIndexes.length - 1];
    else return;
    // Arrow keys stay in the line rather than seeking the video or scrolling the page.
    e.preventDefault();
    e.stopPropagation();
    if (next < 0) return;
    setCursor(next);
    spans.current.get(next)?.focus();
  };

  const lo = drag ? Math.min(drag.start, drag.end) : (selected?.[0] ?? -1);
  const hi = drag ? Math.max(drag.start, drag.end) : (selected?.[1] ?? -1);

  const withReading = (base: React.ReactNode, pronunciation: string, key: number) => (
    <ruby key={key} className="cap-furi" data-script={rubyScript}>
      {base}
      <rt className="cap-furi__text">{pronunciation}</rt>
    </ruby>
  );

  const reading = (i: number): React.ReactNode => {
    const t = tokens[i];
    // Romaji reads kana too, so a line without kanji still gets it.
    if (!ruby || groups?.has(i) || (!ruby.length && rubyScript !== 'romaji')) return mark(t.text, t.index);
    const pieces = rubyPieces(text, t.index, t.index + t.text.length, ruby, rubyScript);
    if (pieces.every((p) => !p.reading)) return mark(t.text, t.index);
    let offset = t.index;
    return pieces.map((p, k) => {
      const base = mark(p.text, offset);
      offset += p.text.length;
      return p.reading ? withReading(base, p.reading, k) : base;
    });
  };

  const nodes: React.ReactNode[] = tokens.map((t, i) => {
    const inPhrase = phraseOf.get(i);
    if (!t.word) {
      const between = inPhrase && phraseOf.get(i - 1) && phraseOf.get(i + 1);
      const gapCls = [between ? `cap-gap ${STATUS_CLASS[inPhrase]}` : '', i > lo && i < hi ? 'cap-gap is-selected' : '']
        .filter(Boolean)
        .join(' ');
      return (
        <span key={i} className={gapCls || undefined}>
          {mark(t.text, t.index)}
        </span>
      );
    }
    const key = normalizeWord(t.text, lang);
    const wordStatus = index.words.get(key);
    const status =
      inPhrase ?? (highlight === 'none' ? undefined : highlight === 'learning' && wordStatus !== 'learning' ? undefined : wordStatus);
    // Rarity underline, unless the learner already tracks this word.
    const flaggable = !!freq && !wordStatus && !inPhrase && !/^\p{N}+$/u.test(key);
    const rank = flaggable ? frequencyRank(freq, key, lang) : undefined;
    const gloss = wordStatus === 'known' ? undefined : hints?.words[key];
    // With hints on, an underline comes with the word's meaning under it (a phrase's hint has its own rule).
    const freqCls = !flaggable ? '' : !hintsOn ? frequencyClass(rank) : gloss ? frequencyClass(rank) || 'f-mid' : '';
    const cls = ['cap-w', status ? STATUS_CLASS[status] : freqCls, i >= lo && i <= hi ? 'is-selected' : '', gloss ? 'has-hint' : '']
      .filter(Boolean)
      .join(' ');
    return (
      <span
        key={i}
        ref={(el) => {
          if (el) spans.current.set(i, el);
          else spans.current.delete(i);
        }}
        className={cls}
        title={freqCls ? (rank ? m.lookup.freqRankTitle(rank.toLocaleString()) : m.lookup.rareWordTitle) : undefined}
        role={onSelect ? 'button' : undefined}
        tabIndex={onSelect ? (i === tabStop ? 0 : -1) : undefined}
        onFocus={onSelect ? () => setCursor(i) : undefined}
        onKeyDown={onSelect ? (e) => onWordKey(e, i) : undefined}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.stopPropagation();
          // Shift+click grows the last selection in this line to take in this word (a word inside it trims it back).
          setDrag({ start: anchorFor(i, e.shiftKey), end: i });
        }}
        onPointerEnter={() => {
          if (dragRef.current) setDrag({ ...dragRef.current, end: i });
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {gloss ? (
          <ruby className="cap-hint">
            {reading(i)}
            <rt className="cap-hint__text">{gloss}</rt>
          </ruby>
        ) : (
          reading(i)
        )}
      </span>
    );
  });

  // Wrap the existing interactive words together without changing their token indices.
  if (groups) {
    for (const [i, group] of groups) {
      if (i === group.start) nodes[i] = withReading(nodes.slice(i, group.end + 1), group.reading, i);
      else nodes[i] = null;
    }
  }

  // A phrase hint sits under the phrase's words together (their own word hints are left out upstream).
  const phrases = (hints?.phrases ?? [])
    .filter((p) => p.end < tokens.length)
    .map((p) => ({ ...p, start: groups?.get(p.start)?.start ?? p.start, end: groups?.get(p.end)?.end ?? p.end }))
    .sort((a, b) => a.start - b.start);
  const out: React.ReactNode[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const p = phrases.find((x) => x.start === i);
    if (!p) {
      out.push(nodes[i]);
      continue;
    }
    out.push(
      <ruby key={`p${i}`} className="cap-hint cap-hint--phrase">
        {nodes.slice(p.start, p.end + 1)}
        <rt className="cap-hint__text">{p.gloss}</rt>
      </ruby>,
    );
    i = p.end;
  }

  return (
    <span className={className} dir={rtl ? 'rtl' : undefined} lang={lang}>
      {out}
    </span>
  );
});
