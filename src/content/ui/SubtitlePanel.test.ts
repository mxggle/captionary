import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VocabItem } from '@/lib/vocab';
import { SessionController } from '../controller';
import { sessionStore, setSession } from '../store';
import { SubtitlePanel } from './SubtitlePanel';

const media = { id: 'local:Lesson.webm:100:123', title: 'Lesson', url: '' };
const item = (text: string, time: number, mediaId?: string): VocabItem => ({
  id: text,
  text,
  key: text,
  lang: 'ja',
  kind: 'word',
  status: 'learning',
  createdAt: 0,
  updatedAt: 0,
  context: { site: 'local', title: media.title, mediaId, url: '', sentence: text, time },
});

describe('subtitle panel', () => {
  let host: HTMLElement;
  let root: Root;
  let controller: SessionController;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    controller = new SessionController({
      site: 'local',
      getVideo: () => null,
      seek: vi.fn(),
      play: vi.fn(),
      pause: vi.fn(),
      loadTrack: async () => [],
      setNativeSubtitlesHidden: vi.fn(),
    });
    setSession({
      site: 'local',
      status: 'ready',
      media,
      lang: 'ja',
      cues: [
        { start: 0, end: 2, text: '東京へ' },
        { start: 2, end: 4, text: 'ありがとう' },
      ],
      translations: ['To Tokyo', 'Thank you'],
      readings: [[{ start: 0, end: 2, reading: 'とうきょう' }], []],
    });
    flushSync(() => root.render(createElement(SubtitlePanel, { controller, variant: 'page' })));
  });

  afterEach(() => {
    root.unmount();
    host.remove();
    setSession(sessionStore.getInitialState());
  });

  it('updates the saved count and lists this file’s saves, including older title-only entries, in time order', () => {
    const saved = host.querySelector<HTMLButtonElement>('.cap-panel__chips button:last-child')!;
    expect(saved.textContent).toContain('0');
    flushSync(() =>
      setSession({
        vocab: {
          current: item('東京', 10, media.id),
          otherFile: item('大阪', 20, 'local:Lesson.webm:200:123'),
          older: item('京都', 1),
          web: { ...item('長崎', 4), context: { site: 'youtube', title: media.title, sentence: '長崎' } },
          otherLanguage: { ...item('北京', 5, media.id), lang: 'zh' },
        },
      }),
    );
    expect(saved.textContent).toContain('2');
    flushSync(() => saved.click());
    expect(Array.from(host.querySelectorAll('.cap-panel__word'), (el) => el.textContent)).toEqual(['京都', '東京']);
    host.querySelector<HTMLButtonElement>('.cap-cue__time')!.click();
    expect(controller.adapter.seek).toHaveBeenCalledWith(1);
  });

  it('keeps readings, highlight and keyboard lookup active when filtering by either subtitle line', () => {
    const lookup = vi.spyOn(controller, 'openPopup').mockImplementation(() => {});
    flushSync(() => host.querySelector<HTMLButtonElement>('.cap-panel__head button[aria-pressed]')!.click());
    const input = host.querySelector<HTMLInputElement>('.cap-panel__search input')!;
    const search = (text: string) =>
      flushSync(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
    search('東京');
    expect(host.querySelectorAll('.cap-cue')).toHaveLength(1);
    expect(host.querySelector('.cap-cue__match')?.textContent).toBe('東京');
    expect(host.querySelector('rt')?.textContent).toBe('とうきょう');
    const word = host.querySelector<HTMLElement>('.cap-w[tabindex="0"]')!;
    word.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(lookup).toHaveBeenCalledWith(expect.objectContaining({ text: '東京', surface: 'sidebar', cueIndex: 0 }));
    search('TOKYO');
    expect(host.querySelector('.cap-cue__tr .cap-cue__match')?.textContent).toBe('Tokyo');
    expect(host.querySelector('rt')?.textContent).toBe('とうきょう');
  });
});
