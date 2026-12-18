import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { TokenizedText } from './TokenizedText';
import { buildVocabIndex } from './vocab-index';

const index = buildVocabIndex({}, 'ja');

it('places compound ruby over both clickable words and highlights a match across them', () => {
  const host = document.createElement('div');
  const root = createRoot(host);
  const onSelect = vi.fn();
  try {
    flushSync(() =>
      root.render(
        createElement(TokenizedText, {
          text: '東京大学',
          lang: 'ja',
          index,
          highlight: 'none',
          onSelect,
          searchQuery: '京大',
          ruby: [{ start: 0, end: 4, reading: 'とうきょうだいがく' }],
        }),
      ),
    );
    expect(host.querySelectorAll('ruby')).toHaveLength(1);
    expect(host.querySelector('rt')?.textContent).toBe('とうきょうだいがく');
    const words = host.querySelectorAll('ruby .cap-w');
    expect(Array.from(words, (el) => el.textContent)).toEqual(['東京', '大学']);
    expect(Array.from(host.querySelectorAll('.cap-cue__match'), (el) => el.textContent).join('')).toBe('京大');
    words[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ text: '大学', words: 1 }));
  } finally {
    root.unmount();
  }
});

it.each([
  ['行った', 'itta'],
  ['わかった', 'wakatta'],
  ['待ってください', 'mattekudasai'],
])('shows the complete romaji for %s in the player', (text, expected) => {
  const host = document.createElement('div');
  const root = createRoot(host);
  const ruby = text.startsWith('わ') ? [] : [{ start: 0, end: 1, reading: text.startsWith('行') ? 'い' : 'ま' }];
  try {
    flushSync(() => root.render(createElement(TokenizedText, { text, lang: 'ja', index, highlight: 'none', ruby, rubyScript: 'romaji' })));
    expect(Array.from(host.querySelectorAll('rt'), (el) => el.textContent).join('')).toBe(expected);
  } finally {
    root.unmount();
  }
});
