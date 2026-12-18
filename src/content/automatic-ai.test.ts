import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { updateSettings } from '@/lib/settings';
import { SessionController, type SiteAdapter } from './controller';
import { getSession, sessionStore, setSession } from './store';

const job = vi.hoisted(() => vi.fn());
vi.mock('@/lib/messaging', () => ({
  runJob: job,
  bg: async () => ({ enabled: true, configured: true, autoExplain: false }),
}));

const adapter: SiteAdapter = {
  site: 'youtube',
  getVideo: () => null,
  seek() {},
  play() {},
  pause() {},
  loadTrack: async () => Array.from({ length: 200 }, (_, start) => ({ start, end: start + 1, text: 'Hello' })),
  setNativeSubtitlesHidden() {},
};
const media = { id: 'test', title: 'test video', url: '' };
const tracks = [{ id: 'en', lang: 'en', label: 'English' }];
const start = (controller: SessionController) => controller.startMedia(media, tracks, 'en');
const reply = async ({ lines }: { lines: string[] }) => ({ text: JSON.stringify(lines.map(() => '你好')) });

describe('automatic AI requests', () => {
  let controller: SessionController;
  beforeEach(async () => {
    fakeBrowser.reset();
    setSession(sessionStore.getInitialState());
    job.mockReset().mockImplementation(reply);
    await updateSettings((settings) => {
      settings.nativeLanguage = 'zh-CN';
      settings.subtitles.translationEngine = 'ai';
      settings.subtitles.showRomanization = false;
    });
  });
  afterEach(() => {
    controller.destroy();
    setSession(sessionStore.getInitialState());
  });

  it.each(['player', 'CC', 'site', 'global', 'destroy'])('stops queued translations and late retries on %s switch-off', async (method) => {
    let on = true;
    controller = new SessionController({ ...adapter, hostCaptionsOn: () => on });
    await controller.init();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    job.mockImplementation(async () => {
      await gate;
      return { text: 'malformed' };
    });
    const pending = start(controller);
    await vi.waitFor(() => expect(job).toHaveBeenCalledTimes(2));
    if (method === 'player') controller.setOff(true);
    else if (method === 'CC') {
      on = false;
      controller.syncHostCaptions();
    } else if (method === 'destroy') controller.destroy();
    else
      await updateSettings((s) => {
        if (method === 'site') s.sites.youtube = false;
        else s.enabled = false;
      });
    await vi.waitFor(() => expect(job.mock.calls.every(([, , signal]) => signal.aborted)).toBe(true));
    release();
    await pending;
    expect(job).toHaveBeenCalledTimes(2);
    expect(getSession().translations.every((line) => line === undefined)).toBe(true);
    if (method === 'player') {
      job.mockImplementation(reply);
      controller.setOff(false);
      await vi.waitFor(() => expect(getSession().translationStatus).toBe('ready'));
      expect(getSession().translations[199]).toBe('你好');
    }
  });

  it('does not start translating after the track finishes loading while off', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    controller = new SessionController({
      ...adapter,
      loadTrack: async () => {
        await gate;
        return adapter.loadTrack('en');
      },
    });
    await controller.init();
    const pending = start(controller);
    controller.setOff(true);
    release();
    await pending;
    expect(job).not.toHaveBeenCalled();
    controller.setOff(false);
    await vi.waitFor(() => expect(getSession().translationStatus).toBe('ready'));
  });

  it.each(['platform', 'ai'] as const)('requires local file consent even when the default is %s', async (engine) => {
    await updateSettings((s) => void (s.subtitles.translationEngine = engine));
    controller = new SessionController({ ...adapter, site: 'local' });
    await controller.init();
    await start(controller);
    expect(getSession().translationSource).toEqual({ type: 'none' });
    await controller.selectTranslation({ type: 'ai', lang: 'zh-CN' });
    expect(job).not.toHaveBeenCalled();
    controller.setLocalAIAllowed(true);
    await vi.waitFor(() => expect(job).toHaveBeenCalledTimes(5));
    controller.setLocalAIAllowed(false);
    await vi.waitFor(() => expect(getSession().translationSource.type).toBe('none'));
    expect(controller.contextFor(0, media).mediaId).toBe(media.id);
  });
});
