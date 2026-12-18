import { getMessages, resolveUILocale, syncUILocaleFromSettings } from '@/lib/i18n';
import { baseLang, normalizeLang, sameLang } from '@/lib/languages';
import { bg } from '@/lib/messaging';
import {
  getSettings,
  setTranslationEngine,
  translationEngineToRestore,
  updateSettings,
  watchAISettings,
  watchSettings,
  type Settings,
  type ShortcutAction,
} from '@/lib/settings';
import { alignTracks, cueIndexAt, cueIndexBefore } from '@/lib/subtitles/parse';
import { buildRankMap } from '@/lib/text/frequency-map';
import type { RubySpan } from '@/lib/text/furigana';
import { canRomanize } from '@/lib/text/romanize';
import { SubtitleLoadError, type Cue, type TrackInfo, type TranslationSource } from '@/lib/subtitles/types';
import { chromeTranslatorState, translateLines } from '@/lib/translate';
import { listVocab, saveVocab, watchVocab, type SaveInput, type VocabItem } from '@/lib/vocab';
import { HintLoader } from './hints';
import { getSession, sessionStore, setSession, type AnchorRect, type MediaInfo, type PopupTarget, type SessionState } from './store';

export interface SiteAdapter {
  site: 'youtube' | 'netflix' | 'appletv' | 'local';
  getVideo(): HTMLVideoElement | null;
  seek(seconds: number): void;
  play(): void;
  pause(): void;
  loadTrack(trackId: string): Promise<Cue[]>;
  /** Platform machine translation (YouTube's auto-translate). */
  loadPlatformTranslation?(trackId: string, lang: string): Promise<Cue[]>;
  setNativeSubtitlesHidden(hidden: boolean): void;
  /**
   * Whether the host's own captions button is on; null while it can't say (an ad is playing). Where a
   * site has this, Captionary starts each video the way the button stands, and follows it from there.
   */
  hostCaptionsOn?(): boolean | null;
  /** Press the host's captions button on. */
  showHostCaptions?(): void;
  /**
   * The host's bottom controls (progress bar, control bar), looked up inside the player while they
   * are on screen; the captions sit above the highest of them.
   */
  readonly controlBars?: readonly string[];
  /**
   * Height of controls the browser draws itself (`<video controls>`), which can't be looked up like
   * `controlBars`; the captions clear it while those controls show (paused, or the pointer moving).
   */
  readonly nativeControlsHeight?: number;
  /**
   * Fade the host's own controls layer out while Captionary is in use (the pointer is on its captions,
   * look-up or menu, or a look-up is open), as Netflix does by itself; it comes back once the pointer is
   * elsewhere. Sites whose controls already step aside leave it out.
   */
  quietControls?(quiet: boolean): void;
  /**
   * Narrow the host's player by `px` on the right, so the video and its controls sit beside the
   * subtitle drawer instead of under it; 0 gives the room back. Sites without it keep the drawer
   * over the video.
   */
  reserveRight?(px: number): void;
}

/** Frequency ranks are needed for frequency colours and for picking the words that get definition hints. */
function wantsFrequency(s: Settings): boolean {
  return s.subtitles.frequencyColors || s.subtitles.definitionHints;
}

/** Seconds before a cue's end at which auto-pause triggers (one animation frame of slack). */
const AUTO_PAUSE_LEAD = 0.06;

/** How long the pointer rests on the captions before "pause on hover" pauses; passing over does not. */
export const HOVER_INTENT_MS = 300;

/** Controls that Space presses; Space on one of Captionary's own is left to it instead of a shortcut. */
const ACTIVATES_ON_SPACE = 'button, a[href], summary, [role="button"], [role="link"], [role^="menuitem"], [role="switch"], [role="tab"]';

/** A short confirmation over the video (`VideoToast`); one at a time, a new one replaces the old. */
export interface ToastMessage {
  text: string;
  /** The key that triggered the change, shown after the text. */
  key?: string;
  /** A dot before the text: the highlighter for something switched on, warn for a problem. */
  tone?: 'learn' | 'warn';
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export const toastListeners = new Set<(message: ToastMessage | null) => void>();
export function toast(text: string, opts: Omit<ToastMessage, 'text'> = {}) {
  const message = { text, ...opts };
  toastListeners.forEach((l) => l(message));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastListeners.forEach((l) => l(null)), 1600);
}

/** What the toolbar pop-up shows under "On this tab". */
export interface TabStatus {
  site: SiteAdapter['site'];
  /** Captionary is on, globally and for this site. */
  enabled: boolean;
  title: string | null;
  status: 'idle' | 'loading' | 'ready' | 'none' | 'error';
  message?: string;
  lines: number;
  off: boolean;
  listOpen: boolean;
  autoPause: boolean;
}

/** Provides the on-screen rectangle of the current subtitle line (set by the overlay). */
export const lineAnchor: { get: (() => AnchorRect | null) | null } = { get: null };

/** Provides the on-screen rectangle of the subtitle drawer while it is open (set by the drawer). */
export const drawerAnchor: { get: (() => AnchorRect | null) | null } = { get: null };

export class SessionController {
  private video: HTMLVideoElement | null = null;
  private raf = 0;
  /** Cue index for which auto-pause is armed; -1 = none. */
  private armed = -1;
  private pausedByHover = false;
  private generation = 0;
  private translationRevision = 0;
  private translationAbort: AbortController | null = null;
  private cleanups: (() => void)[] = [];
  /** The learner's last input was a key, not the pointer: what it opens takes focus. */
  private keyboardInput = false;
  /** What the host's captions button last said for this video (see {@link syncHostCaptions}). */
  private hostCaptions: boolean | null = null;

  private hints = new HintLoader((text) => toast(text, { tone: 'warn' }));

  constructor(public adapter: SiteAdapter) {}

  async init(): Promise<void> {
    const settings = await getSettings();
    syncUILocaleFromSettings(settings);
    setSession({ settings, site: this.adapter.site, localAIAllowed: false });
    this.applyNativeHidden();
    // The host's captions follow everything that decides whether Captionary draws its own.
    this.cleanups.push(
      sessionStore.subscribe((next, prev) => {
        if (
          next.settings !== prev.settings ||
          next.media !== prev.media ||
          next.status !== prev.status ||
          next.off !== prev.off ||
          next.adShowing !== prev.adShowing ||
          next.translationSource !== prev.translationSource
        ) {
          this.applyNativeHidden();
        }
        if (
          next.settings !== prev.settings ||
          next.localAIAllowed !== prev.localAIAllowed ||
          next.cues !== prev.cues ||
          next.lang !== prev.lang ||
          next.activeIndex !== prev.activeIndex ||
          next.lastIndex !== prev.lastIndex ||
          next.frequency !== prev.frequency ||
          next.vocab !== prev.vocab ||
          next.status !== prev.status ||
          next.off !== prev.off
        ) {
          this.hints.update();
        }
      }),
    );
    this.cleanups.push(
      watchSettings((next) => {
        const prev = getSession().settings;
        syncUILocaleFromSettings(next);
        setSession({ settings: next });
        if (!this.siteEnabled(next)) {
          this.suspendTasks();
          return;
        }
        const engine = next.subtitles.translationEngine;
        if (
          !this.siteEnabled(prev) ||
          prev.nativeLanguage !== next.nativeLanguage ||
          prev.targetLanguage !== next.targetLanguage ||
          // A new engine picked in the player menu is already showing.
          (prev.subtitles.translationEngine !== engine && engineOf(getSession().translationSource) !== engine)
        ) {
          void this.reloadForSettings(prev);
        }
        if (!prev.subtitles.showRomanization && next.subtitles.showRomanization) void this.loadRomanizations(this.generation);
        if (wantsFrequency(next) && !wantsFrequency(prev)) void this.loadFrequency();
      }),
    );
    const items = await listVocab();
    setSession({ vocab: Object.fromEntries(items.map((i) => [i.id, i])) });
    this.cleanups.push(
      watchVocab((changes) => {
        const vocab = { ...getSession().vocab };
        for (const { id, item } of changes) {
          if (item) vocab[id] = item;
          else delete vocab[id];
        }
        setSession({ vocab });
      }),
    );
    void this.refreshAIStatus();
    // The look-up follows the tutor's settings changed on another page (Explain words automatically, In the show).
    this.cleanups.push(watchAISettings(() => void this.refreshAIStatus()));
    const onKey = (e: KeyboardEvent) => {
      this.keyboardInput = true;
      this.onKeyDown(e);
    };
    const onPointer = () => void (this.keyboardInput = false);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer, true);
    this.cleanups.push(() => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer, true);
    });
    const onFs = () => setSession({ fullscreen: !!document.fullscreenElement });
    document.addEventListener('fullscreenchange', onFs);
    this.cleanups.push(() => document.removeEventListener('fullscreenchange', onFs));
  }

  destroy() {
    this.detachVideo();
    this.cleanups.forEach((c) => c());
    this.cleanups = [];
    this.generation++;
    this.translationRevision++;
    this.translationAbort?.abort();
    this.hints.cancel();
    clearTimeout(this.hoverTimer);
    // Without Captionary the host's own captions come back.
    this.adapter.setNativeSubtitlesHidden(false);
  }

  async refreshAIStatus() {
    try {
      setSession({ aiStatus: await bg({ type: 'ai.status' }) });
    } catch {
      // Keep what was known; with nothing known yet, the tutor counts as not set up (null means "still asking").
      setSession({ aiStatus: getSession().aiStatus ?? { enabled: false, configured: false, autoExplain: false } });
    }
  }

  // ---------- video binding & sync loop ----------

  attachVideo(video: HTMLVideoElement | null) {
    if (video === this.video) return;
    this.detachVideo();
    this.video = video;
    if (!video) return;
    const onPlay = () => {
      setSession({ playing: true });
      this.startLoop();
    };
    const onPause = () => {
      setSession({ playing: false });
      this.sync();
    };
    const onRate = () => setSession({ rate: video.playbackRate });
    const onSeeked = () => {
      this.sync();
      // Arm auto-pause for the cue we landed in, so it pauses at its end.
      const idx = cueIndexAt(getSession().cues, video.currentTime);
      this.armed = idx;
    };
    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('ratechange', onRate);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('timeupdate', this.sync);
    this.cleanupVideo = () => {
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('ratechange', onRate);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('timeupdate', this.sync);
    };
    setSession({ playing: !video.paused, rate: video.playbackRate });
    if (!video.paused) this.startLoop();
  }

  private cleanupVideo: (() => void) | null = null;

  private detachVideo() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.cleanupVideo?.();
    this.cleanupVideo = null;
    this.video = null;
  }

  private startLoop() {
    if (this.raf) return;
    const tick = () => {
      this.raf = 0;
      this.sync();
      if (this.video && !this.video.paused) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  currentTime(): number {
    return this.video?.currentTime ?? 0;
  }

  private sync = () => {
    const video = this.video;
    if (!video) return;
    const state = getSession();
    const { cues, activeIndex, settings } = state;
    const t = video.currentTime;
    if (state.adShowing) return;

    // Auto-pause at the end of the armed cue (checked before switching cues so
    // back-to-back subtitles still pause between them).
    if (settings.playback.autoPause && !video.paused && this.armed >= 0 && this.armed < cues.length) {
      const cue = cues[this.armed];
      if (t >= cue.end - AUTO_PAUSE_LEAD && t < cue.end + 1.5) {
        this.armed = -1;
        this.adapter.pause();
        return;
      }
    }

    const idx = cueIndexAt(cues, t);
    if (idx !== activeIndex) {
      const patch: Partial<typeof state> = { activeIndex: idx };
      if (idx >= 0) {
        patch.lastIndex = idx;
        if (!video.paused) this.armed = idx;
      }
      setSession(patch);
    }
  };

  // ---------- navigation ----------

  /** The cue the learner is "on": the active one, or the last one heard during a gap. */
  currentCueIndex(): number {
    const { activeIndex, cues } = getSession();
    if (activeIndex >= 0) return activeIndex;
    return cueIndexBefore(cues, this.currentTime());
  }

  playCue(index: number) {
    const { cues } = getSession();
    if (index < 0 || index >= cues.length) return;
    this.armed = index;
    this.adapter.seek(cues[index].start + 0.01);
    setSession({ activeIndex: index, lastIndex: index });
    this.adapter.play();
  }

  prev() {
    this.playCue(Math.max(0, this.currentCueIndex() - 1));
  }

  next() {
    const { cues } = getSession();
    this.playCue(Math.min(cues.length - 1, this.currentCueIndex() + 1));
  }

  repeat() {
    this.playCue(Math.max(0, this.currentCueIndex()));
  }

  togglePlay() {
    if (!this.video) return;
    if (this.video.paused) this.adapter.play();
    else this.adapter.pause();
  }

  setRate(rate: number) {
    if (!this.video) return;
    const clamped = Math.round(Math.min(4, Math.max(0.25, rate)) * 100) / 100;
    this.video.playbackRate = clamped;
    setSession({ rate: clamped });
    const m = getMessages(resolveUILocale(getSession().settings));
    toast(m.content.toast.speed(clamped));
  }

  private hoverTimer: ReturnType<typeof setTimeout> | undefined;

  /**
   * The pointer came onto the captions: pause once it has rested there for {@link HOVER_INTENT_MS}.
   * `stillHovered` is asked again then: a line that ended meanwhile took its captions (and their
   * mouseleave) with it, and pausing in the gap would leave nothing to resume from.
   */
  hoverStart(stillHovered: () => boolean = () => true) {
    clearTimeout(this.hoverTimer);
    if (!getSession().settings.playback.pauseOnHover) return;
    this.hoverTimer = setTimeout(() => {
      if (getSession().settings.playback.pauseOnHover && stillHovered() && this.video && !this.video.paused) {
        this.pausedByHover = true;
        this.adapter.pause();
      }
    }, HOVER_INTENT_MS);
  }

  hoverEnd() {
    clearTimeout(this.hoverTimer);
    if (this.pausedByHover && !getSession().popup) {
      this.pausedByHover = false;
      this.adapter.play();
    }
  }

  /** Stop the hover logic from resuming playback (e.g. after a click). */
  keepPaused() {
    clearTimeout(this.hoverTimer);
    this.pausedByHover = false;
    if (this.video && !this.video.paused) this.adapter.pause();
  }

  // ---------- Captionary on/off for this video, the player menu, the subtitle list ----------

  /** Captionary is on for this site, globally and in the site list (always in the reader). */
  siteEnabled(settings = getSession().settings): boolean {
    const { site } = this.adapter;
    return settings.enabled && (site === 'local' || settings.sites[site]);
  }

  /**
   * Hide the site's own captions only while Captionary draws its own (see {@link nativeHidden});
   * loading, no subtitles, an error or a page without a video leave the host's captions alone.
   */
  applyNativeHidden() {
    this.adapter.setNativeSubtitlesHidden(nativeHidden(getSession(), this.siteEnabled()));
  }

  /**
   * Turn Captionary off (or back on) for the video being watched; off restores the host's captions.
   * On presses the host's captions button if it is off, since the player only fetches captions (and the
   * token they need) with it on, and loads what was held back while off.
   */
  setOff(off: boolean) {
    const { drawerOpen, originalTrackId, status } = getSession();
    setSession({ off, popup: null, drawerOpen: off ? false : drawerOpen });
    if (off) {
      this.suspendTasks();
      return;
    }
    if (this.adapter.hostCaptionsOn?.() === false) this.adapter.showHostCaptions?.();
    if (originalTrackId && (status === 'idle' || status === 'error')) void this.selectOriginalTrack(originalTrackId);
    else if (status === 'ready' && getSession().translationStatus === 'idle' && getSession().translationSource.type !== 'none') {
      void this.selectTranslation(getSession().translationSource);
    }
  }

  private suspendTasks() {
    this.translationAbort?.abort();
    this.hints.cancel();
    if (getSession().translationStatus === 'loading') setSession({ translationStatus: 'idle' });
  }

  /** Never persist permission to automatically send a local file's text to a tutor. */
  setLocalAIAllowed(allowed: boolean) {
    if (this.adapter.site !== 'local' || getSession().localAIAllowed === allowed) return;
    if (!allowed && getSession().translationSource.type === 'ai') this.translationAbort?.abort();
    setSession({ localAIAllowed: allowed });
    if (getSession().status === 'ready') void this.selectDefaultTranslation();
  }

  private canUseAI() {
    return this.adapter.site !== 'local' || getSession().localAIAllowed;
  }

  /**
   * Captionary goes with the host's captions button: each change of it turns Captionary on or off for
   * this video. A choice in Captionary's own menu lasts until the button next changes.
   */
  syncHostCaptions() {
    const on = this.adapter.hostCaptionsOn?.() ?? null;
    if (on === null || on === this.hostCaptions) return;
    this.hostCaptions = on;
    if (getSession().media) this.setOff(!on);
  }

  openMenu(anchor: AnchorRect | null) {
    setSession({ menuOpen: true, menuAnchor: anchor, popup: null });
    // The translation choices say whether AI still needs setting up, which another tab may have changed.
    void this.refreshAIStatus();
  }

  closeMenu() {
    if (getSession().menuOpen) setSession({ menuOpen: false });
  }

  toggleMenu(anchor: AnchorRect | null) {
    if (getSession().menuOpen) this.closeMenu();
    else this.openMenu(anchor);
  }

  /**
   * Where the subtitle list lives right now: YouTube's side column (and the reader's), or a drawer
   * at the player's right edge in fullscreen and on Netflix and Apple TV+.
   */
  listMode(): 'panel' | 'drawer' {
    const { site, fullscreen } = getSession();
    if (site === 'local') return 'panel';
    return site === 'youtube' && !fullscreen ? 'panel' : 'drawer';
  }

  isListOpen(): boolean {
    const { settings, drawerOpen } = getSession();
    return this.listMode() === 'panel' ? settings.sidebar.open : drawerOpen;
  }

  toggleList() {
    if (this.listMode() === 'panel') void updateSettings((s) => void (s.sidebar.open = !s.sidebar.open));
    else setSession({ drawerOpen: !getSession().drawerOpen, popup: null });
  }

  tabStatus(): TabStatus {
    const { settings, media, status, message, cues, off } = getSession();
    const site = this.adapter.site;
    return {
      site,
      enabled: this.siteEnabled(settings),
      title: media?.title ?? null,
      status,
      message,
      lines: cues.length,
      off,
      listOpen: this.isListOpen(),
      autoPause: settings.playback.autoPause,
    };
  }

  // ---------- pop-up ----------

  openPopup(target: Omit<PopupTarget, 'lang' | 'before' | 'after' | 'sentence' | 'translation' | 'time'> & Partial<PopupTarget>) {
    const { cues, translations, lang } = getSession();
    const i = target.cueIndex;
    const cue = cues[i];
    this.keepPaused();
    setSession({
      menuOpen: false,
      popup: {
        lang,
        sentence: cue?.text ?? target.text,
        translation: translations[i],
        before: i > 0 ? cues.slice(Math.max(0, i - 2), i).map((c) => c.text) : [],
        after: cue ? cues.slice(i + 1, i + 3).map((c) => c.text) : [],
        time: cue?.start,
        byKeyboard: this.keyboardInput,
        ...target,
      },
    });
  }

  closePopup() {
    setSession({ popup: null });
  }

  private fallbackAnchor(): AnchorRect {
    const r = this.video?.getBoundingClientRect();
    if (!r) return { left: innerWidth / 2 - 100, top: innerHeight - 160, width: 200, height: 40 };
    return { left: r.left + r.width / 2 - 150, top: r.bottom - r.height * 0.2, width: 300, height: 40 };
  }

  explainCurrentLine() {
    const i = this.currentCueIndex();
    const cue = getSession().cues[i];
    if (!cue) return;
    this.openPopup({
      kind: 'sentence',
      text: cue.text,
      cueIndex: i,
      rect: lineAnchor.get?.() ?? this.fallbackAnchor(),
      surface: 'overlay',
    });
  }

  async saveCurrentLine() {
    await this.saveLine(this.currentCueIndex());
  }

  /** Save a subtitle line as a phrase. */
  async saveLine(i: number) {
    const { cues, translations, lang, media, settings } = getSession();
    const cue = cues[i];
    if (!cue || !lang) return;
    await saveVocab({
      lang,
      text: cue.text,
      translation: translations[i],
      context: this.contextFor(i, media),
    });
    const m = getMessages(resolveUILocale(settings));
    toast(m.content.toast.lineSaved, { key: keyName(settings.shortcuts.saveLine, m.common.space), tone: 'learn' });
  }

  /** Load the subtitles again after an error. */
  retry() {
    const { originalTrackId } = getSession();
    if (originalTrackId) void this.selectOriginalTrack(originalTrackId);
    else location.reload();
  }

  contextFor(i: number, media: MediaInfo | null) {
    const { cues, translations, site } = getSession();
    return {
      sentence: cues[i]?.text ?? '',
      translation: translations[i],
      title: media?.title,
      url: media?.url ?? location.href,
      ...(site === 'local' && media ? { mediaId: media.id } : {}),
      time: cues[i]?.start,
      site,
    };
  }

  // ---------- keyboard ----------

  private onKeyDown(e: KeyboardEvent) {
    const { settings, cues, media } = getSession();
    // Where Captionary is off (globally or for this site) or has no video, every key belongs to the page.
    if (!this.siteEnabled(settings) || !media || e.ctrlKey || e.metaKey || e.altKey) return;
    // Esc closes the look-up (even while typing a follow-up question in it), then the menu, then the drawer.
    if (e.key === 'Escape') {
      const { popup, menuOpen, drawerOpen } = getSession();
      if (popup) this.closePopup();
      else if (menuOpen) this.closeMenu();
      else if (drawerOpen && this.listMode() === 'drawer') setSession({ drawerOpen: false });
      else return;
      e.stopPropagation();
      return;
    }
    const target = (e.composedPath()[0] ?? e.target) as HTMLElement | null;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    // Space on one of Captionary's own buttons, links or menu items presses it.
    if (e.key === ' ' && target?.closest?.(ACTIVATES_ON_SPACE)?.closest('.cap-root')) return;
    const key = e.key.toLowerCase();
    const action = (Object.entries(settings.shortcuts) as [ShortcutAction, string][]).find(([, k]) => k && k.toLowerCase() === key)?.[0];
    if (!action) return;
    // Subtitle navigation only makes sense once subtitles are loaded.
    if (!cues.length && ['prevLine', 'nextLine', 'repeatLine', 'explainLine', 'saveLine'].includes(action)) return;
    // While Captionary is off for this video, only the key that shows the list still works.
    if (getSession().off && action !== 'toggleSidebar') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    this.runAction(action);
  }

  runAction(action: ShortcutAction) {
    const { settings } = getSession();
    const m = getMessages(resolveUILocale(settings));
    const patchSettings = (fn: (s: Settings) => void) => void updateSettings(fn);
    const key = keyName(settings.shortcuts[action], m.common.space);
    switch (action) {
      case 'prevLine':
        return this.prev();
      case 'nextLine':
        return this.next();
      case 'repeatLine':
        return this.repeat();
      case 'togglePlay':
        return this.togglePlay();
      case 'toggleAutoPause': {
        const on = !settings.playback.autoPause;
        toast(on ? m.content.toast.autoPauseOn : m.content.toast.autoPauseOff, { key, tone: on ? 'learn' : undefined });
        return patchSettings((s) => void (s.playback.autoPause = on));
      }
      case 'toggleTranslation':
        // Translation is off altogether, so there is nothing to hide: the key brings back the engine last used.
        if (settings.subtitles.translationEngine === 'none') {
          toast(m.content.toast.translationShown, { key });
          return patchSettings((s) => {
            setTranslationEngine(s.subtitles, translationEngineToRestore(s.subtitles));
            s.subtitles.showTranslation = true;
          });
        }
        toast(settings.subtitles.showTranslation ? m.content.toast.translationHidden : m.content.toast.translationShown, { key });
        return patchSettings((s) => void (s.subtitles.showTranslation = !s.subtitles.showTranslation));
      case 'toggleOriginal':
        toast(settings.subtitles.showOriginal ? m.content.toast.originalHidden : m.content.toast.originalShown, { key });
        return patchSettings((s) => void (s.subtitles.showOriginal = !s.subtitles.showOriginal));
      case 'toggleSidebar':
        if (getSession().off) this.setOff(false);
        return this.toggleList();
      case 'slower':
        return this.setRate((this.video?.playbackRate ?? 1) - settings.playback.rateStep);
      case 'faster':
        return this.setRate((this.video?.playbackRate ?? 1) + settings.playback.rateStep);
      case 'explainLine':
        return this.explainCurrentLine();
      case 'saveLine':
        return void this.saveCurrentLine();
    }
  }

  // ---------- tracks & translations ----------

  /** Pick the subtitle track for the language being learned. */
  pickOriginalTrack(tracks: TrackInfo[], defaultTrackId: string | null, settings: Settings): TrackInfo | null {
    const usable = tracks.filter((t) => !t.forced);
    const byPreference = (list: TrackInfo[]) => list.find((t) => !t.auto) ?? list[0] ?? null;
    if (settings.targetLanguage !== 'auto') {
      const match = byPreference(usable.filter((t) => sameLang(t.lang, settings.targetLanguage)));
      if (match) return match;
    }
    const def = usable.find((t) => t.id === defaultTrackId);
    if (def) {
      // Prefer a human track in the same language over automatic captions.
      return byPreference(usable.filter((t) => sameLang(t.lang, def.lang))) ?? def;
    }
    return byPreference(usable.filter((t) => t.auto)) ?? byPreference(usable);
  }

  /** Start a new video. */
  async startMedia(media: MediaInfo, tracks: TrackInfo[], defaultTrackId: string | null) {
    const gen = ++this.generation;
    this.translationAbort?.abort();
    const { settings } = getSession();
    const m = getMessages(resolveUILocale(settings));
    // Undefined where the site has no button to follow; unknown (during an ad) counts as on until the button says otherwise.
    const hostCaptions = this.adapter.hostCaptionsOn?.();
    this.hostCaptions = hostCaptions ?? null;
    setSession({
      media,
      tracks,
      cues: [],
      translations: [],
      romanizations: [],
      readings: [],
      activeIndex: -1,
      lastIndex: -1,
      popup: null,
      off: hostCaptions === false,
      translationStatus: 'idle',
      translationMessage: undefined,
      translationSource: { type: 'none' },
    });
    const track = this.pickOriginalTrack(tracks, defaultTrackId, settings);
    if (!track) {
      setSession({ status: 'none', message: m.content.errors.noSubtitles, originalTrackId: null, lang: '' });
      return;
    }
    await this.selectOriginalTrack(track.id, gen);
  }

  async selectOriginalTrack(trackId: string, gen = ++this.generation) {
    const track = getSession().tracks.find((t) => t.id === trackId);
    if (!track) return;
    this.translationAbort?.abort();
    const m = getMessages(resolveUILocale(getSession().settings));
    const { off, lang: prevLang } = getSession();
    const lang = normalizeLang(track.lang);
    setSession({
      status: off ? 'idle' : 'loading',
      message: undefined,
      originalTrackId: trackId,
      lang,
      // Another language's ranks would mark the wrong words until this language's list arrives.
      ...(lang !== prevLang ? { frequency: null } : {}),
      cues: [],
      translations: [],
      romanizations: [],
      readings: [],
      activeIndex: -1,
    });
    // Nothing is fetched while Captionary is off; turning it on loads this track.
    if (off) {
      const source = await this.defaultTranslationSource();
      if (gen === this.generation) setSession({ translationSource: source });
      return;
    }
    try {
      const cues = await this.adapter.loadTrack(trackId);
      if (gen !== this.generation) return;
      if (!cues.length) {
        setSession({ status: 'none', message: m.content.errors.emptyTrack });
        return;
      }
      setSession({ cues, status: 'ready', translations: new Array(cues.length).fill(undefined) });
      this.sync();
      void this.loadRomanizations(gen);
      void this.loadFrequency();
      await this.selectDefaultTranslation();
    } catch (err) {
      if (gen !== this.generation) return;
      const raw = (err as Error)?.message;
      // The site's own explanation reads on its own; anything else is a technical detail behind the general message.
      const message =
        err instanceof SubtitleLoadError
          ? raw
          : raw
            ? `${m.content.errors.loadSubtitlesFailed} (${raw})`
            : m.content.errors.loadSubtitlesFailed;
      setSession({ status: 'error', message });
    }
  }

  private frequencyCache = new Map<string, Map<string, number> | null>();

  /** From a click that turns definition hints on: gets the on-device translator ready (see {@link HintLoader.prime}). */
  primeHints() {
    this.hints.prime();
  }

  /** Frequency ranks for the current language (downloaded once per language), for colours and hints. */
  async loadFrequency() {
    const { lang, settings } = getSession();
    if (!wantsFrequency(settings) || !lang) return setSession({ frequency: null });
    if (!this.frequencyCache.has(lang)) {
      try {
        const words = await bg({ type: 'freq.list', lang });
        this.frequencyCache.set(lang, words ? buildRankMap(words, lang) : null);
      } catch {
        return; // offline: try again next time
      }
    }
    if (getSession().lang === lang) setSession({ frequency: this.frequencyCache.get(lang) ?? null });
  }

  /** Pinyin / romanization for the whole track, computed in the background. */
  async loadRomanizations(gen: number) {
    const { cues, lang, settings, romanizations, readings } = getSession();
    if (!settings.subtitles.showRomanization || !cues.length || !canRomanize(lang) || romanizations.length) return;
    // Japanese readings sit over the words (furigana), not on a line of their own.
    if (baseLang(lang) === 'ja') {
      if (readings.length) return;
      try {
        const out: RubySpan[][] = [];
        for (let i = 0; i < cues.length; i += 500) {
          out.push(...(await bg({ type: 'text.furigana', lines: cues.slice(i, i + 500).map((c) => c.text) })));
          if (gen !== this.generation) return;
        }
        setSession({ readings: out });
        return;
      } catch {
        // No dictionary: fall back to romanizing the kana on a line below.
      }
    }
    try {
      const out: string[] = [];
      for (let i = 0; i < cues.length; i += 500) {
        out.push(...(await bg({ type: 'text.romanize', lang, lines: cues.slice(i, i + 500).map((c) => c.text) })));
        if (gen !== this.generation) return;
      }
      setSession({ romanizations: out });
    } catch {
      // Romanization is optional.
    }
  }

  async defaultTranslationSource(): Promise<TranslationSource> {
    const { settings, tracks, lang, originalTrackId, aiStatus } = getSession();
    const native = settings.nativeLanguage;
    if (!lang || sameLang(lang, native)) return { type: 'none' };
    const engine = settings.subtitles.translationEngine;
    if (engine === 'none') return { type: 'none' };
    // A human subtitle track in the learner's language always comes first.
    const human = tracks.find((t) => !t.forced && !t.auto && t.id !== originalTrackId && sameLang(t.lang, native));
    if (human) return { type: 'track', trackId: human.id };
    if (engine === 'ai') return this.canUseAI() ? { type: 'ai', lang: native } : { type: 'none' };
    if (engine === 'chrome') return { type: 'chrome', lang: native };
    // 'platform': platform MT → on-device → AI
    if (this.adapter.loadPlatformTranslation) return { type: 'platform-mt', lang: native };
    // Only when the language pack is already on the device: downloading one needs a click.
    if ((await chromeTranslatorState(lang, native)) === 'available') return { type: 'chrome', lang: native };
    if (aiStatus?.configured && this.canUseAI()) return { type: 'ai', lang: native };
    return { type: 'none' };
  }

  /**
   * The original line picked in a menu: a track shows it (and loads that track), `null` turns it off.
   * Picking a track is asking to see it, so it also turns the original line back on.
   */
  async chooseOriginal(trackId: string | null) {
    const { settings, originalTrackId } = getSession();
    const shown = trackId !== null;
    if (settings.subtitles.showOriginal !== shown) {
      // In the session before the write comes back, so the menu shows the choice at once.
      setSession({ settings: { ...settings, subtitles: { ...settings.subtitles, showOriginal: shown } } });
      void updateSettings((s) => void (s.subtitles.showOriginal = shown));
    }
    if (trackId !== null && trackId !== originalTrackId) await this.selectOriginalTrack(trackId);
  }

  /**
   * The learner picks a translation in a menu: show it (turning the translation line on if it was off), and keep a machine translation's engine or
   * "off" as the default for later videos (the "when the video has no subtitles in your language"
   * setting). A subtitle track stays with this video, and ends "off" for later videos too; a human track
   * in the learner's language still comes first elsewhere.
   */
  async chooseTranslation(source: TranslationSource) {
    if (source.type === 'ai' && !this.canUseAI()) return;
    const { settings } = getSession();
    const current = settings.subtitles.translationEngine;
    // A subtitle track has no engine of its own: after "off" it brings back the engine last used.
    const engine = engineOf(source) ?? translationEngineToRestore(settings.subtitles);
    // Picking a translation to read is asking to see it, so it also turns the translation line back on.
    const reveal = source.type !== 'none' && !settings.subtitles.showTranslation;
    if (engine !== current || reveal) {
      // In the session before the write comes back, so the settings watcher leaves this choice showing.
      const subtitles = { ...settings.subtitles, showTranslation: settings.subtitles.showTranslation || reveal };
      setTranslationEngine(subtitles, engine);
      setSession({ settings: { ...settings, subtitles } });
      void updateSettings((s) => {
        setTranslationEngine(s.subtitles, engine);
        if (reveal) s.subtitles.showTranslation = true;
      });
    }
    await this.selectTranslation(source);
  }

  private async selectDefaultTranslation() {
    const gen = this.generation;
    const revision = ++this.translationRevision;
    const source = await this.defaultTranslationSource();
    if (revision === this.translationRevision && gen === this.generation) await this.selectTranslation(source, gen);
  }

  async selectTranslation(source: TranslationSource, gen = this.generation) {
    if (gen !== this.generation || (source.type === 'ai' && !this.canUseAI())) return;
    this.translationRevision++;
    this.translationAbort?.abort();
    const abort = new AbortController();
    this.translationAbort = abort;
    const { cues, lang, originalTrackId, settings } = getSession();
    const m = getMessages(resolveUILocale(settings));
    const paused = getSession().off || !this.siteEnabled(settings);
    setSession({
      translationSource: source,
      translations: new Array(cues.length).fill(undefined),
      translationStatus: paused || source.type === 'none' ? 'idle' : 'loading',
      translationMessage: undefined,
    });
    if (paused || source.type === 'none' || !cues.length) return;
    const stale = () => abort.signal.aborted || gen !== this.generation;
    try {
      if (source.type === 'track') {
        const other = await this.adapter.loadTrack(source.trackId);
        if (stale()) return;
        setSession({ translations: alignTracks(cues, other), translationStatus: 'ready' });
      } else if (source.type === 'platform-mt') {
        const other = await this.adapter.loadPlatformTranslation!(originalTrackId!, source.lang);
        if (stale()) return;
        setSession({ translations: alignTracks(cues, other), translationStatus: 'ready' });
      } else {
        await translateLines(
          cues.map((c) => c.text),
          {
            engine: source.type,
            sourceLang: lang,
            targetLang: source.lang,
            startIndex: Math.max(0, this.currentCueIndex()),
            signal: abort.signal,
            onBatch: (start, out) => {
              if (stale()) return;
              const translations = [...getSession().translations];
              out.forEach((t, k) => (translations[start + k] = t));
              setSession({ translations });
            },
          },
        );
        if (stale()) return;
        setSession({ translationStatus: 'ready' });
      }
    } catch (err) {
      if (stale()) return;
      setSession({ translationStatus: 'error', translationMessage: (err as Error).message || m.content.errors.translationFailed });
      // A failed AI translation may mean the tutor is not set up (any more); the error then offers setup.
      if (source.type === 'ai') void this.refreshAIStatus();
    }
  }

  private async reloadForSettings(prev: Settings) {
    const { tracks, media, settings } = getSession();
    if (!media) return;
    if (prev.targetLanguage !== settings.targetLanguage) {
      const track = this.pickOriginalTrack(tracks, getSession().originalTrackId, settings);
      if (track && track.id !== getSession().originalTrackId) return this.selectOriginalTrack(track.id);
    }
    await this.selectDefaultTranslation();
  }

  // ---------- vocabulary ----------

  async saveWord(entry: Pick<SaveInput, 'text' | 'form' | 'translation' | 'notes'>, status: VocabItem['status'], cueIndex: number) {
    const { lang, media } = getSession();
    if (!lang) return;
    await saveVocab({ lang, ...entry, status, context: cueIndex >= 0 ? this.contextFor(cueIndex, media) : undefined });
  }
}

/**
 * Whether the host's own captions are hidden: only while Captionary draws its own, that is on for
 * the site, with a video whose subtitles are loaded, not turned off for it, not during an ad, and
 * with at least one of its lines shown (a translation line counts only with a translation to show).
 */
export function nativeHidden(
  state: Pick<SessionState, 'settings' | 'media' | 'status' | 'off' | 'adShowing' | 'translationSource'>,
  siteEnabled: boolean,
): boolean {
  const { subtitles } = state.settings;
  return (
    siteEnabled &&
    !!state.media &&
    state.status === 'ready' &&
    !state.off &&
    !state.adShowing &&
    (subtitles.showOriginal || (subtitles.showTranslation && state.translationSource.type !== 'none')) &&
    subtitles.hideNativeSubtitles
  );
}

/** The translation setting a source comes from; a subtitle track is not one. */
function engineOf(source: TranslationSource): Settings['subtitles']['translationEngine'] | null {
  switch (source.type) {
    case 'ai':
      return 'ai';
    case 'chrome':
      return 'chrome';
    case 'platform-mt':
      return 'platform';
    case 'none':
      return 'none';
    default:
      return null;
  }
}

/** A shortcut key as it is shown next to a label ("Q", "Space"); empty when unassigned. */
export function keyName(key: string | undefined, spaceLabel = 'Space'): string | undefined {
  if (!key) return undefined;
  return key === ' ' ? spaceLabel : key.toUpperCase();
}
