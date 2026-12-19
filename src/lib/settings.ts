import type { UILocale } from './i18n/locales';
import { storage } from '#imports';
import type { AISettings, AITask, TaskRoute } from './ai/types';
import { normalizeLang } from './languages';
import type { JapaneseReadingScript } from './text/furigana';
import type { HintScale } from './text/hints';

export type ShortcutAction =
  | 'prevLine'
  | 'nextLine'
  | 'repeatLine'
  | 'togglePlay'
  | 'toggleAutoPause'
  | 'toggleTranslation'
  | 'toggleOriginal'
  | 'toggleSidebar'
  | 'slower'
  | 'faster'
  | 'explainLine'
  | 'saveLine';

export const SHORTCUT_LABELS: Record<ShortcutAction, string> = {
  prevLine: 'Previous subtitle',
  nextLine: 'Next subtitle',
  repeatLine: 'Repeat current subtitle',
  togglePlay: 'Play / pause',
  toggleAutoPause: 'Pause after each line',
  toggleTranslation: 'Show / hide translation',
  toggleOriginal: 'Show / hide original subtitle',
  toggleSidebar: 'Show / hide subtitle list',
  slower: 'Slower playback',
  faster: 'Faster playback',
  explainLine: 'Explain current subtitle with the tutor',
  saveLine: 'Save current subtitle as a phrase',
};

export type WordStatusHighlight = 'learning' | 'all' | 'none';

/** Colour scheme of the extension's own pages; video sites always follow the site. */
export type PageTheme = 'system' | 'light' | 'dark';

/** Interface language for the extension's menus, buttons, and settings pages. */
export type UILanguage = 'auto' | UILocale;

export interface Settings {
  enabled: boolean;
  sites: { youtube: boolean; netflix: boolean; appletv: boolean };
  /** Language being learned. 'auto' = use the video's original language. */
  targetLanguage: string;
  /** The learner's language (translations, explanations). */
  nativeLanguage: string;
  learnerLevel: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  pageTheme: PageTheme;
  uiLanguage?: UILanguage;
  subtitles: {
    showOriginal: boolean;
    showTranslation: boolean;
    /** Pinyin / romaji / romanization line for non-Latin scripts. */
    showRomanization: boolean;
    /** Japanese readings: furigana in hiragana or katakana over the kanji, or romaji over every word. */
    japaneseReading: JapaneseReadingScript;
    /** Underline words by how rare they are (downloads a frequency list per language). */
    frequencyColors: boolean;
    /** A short translation under words that are difficult at the learner's vocabulary level. */
    definitionHints: boolean;
    /**
     * Vocabulary level per scale (JLPT for Japanese, HSK for Chinese, TOPIK for Korean, CEFR otherwise);
     * a scale without one follows `learnerLevel` (see `hintLevelFor`).
     */
    hintLevels: Partial<Record<HintScale, string>>;
    /**
     * Where hints come from: Chrome's on-device translator (free, private, one word at a time) or the
     * tutor (reads the line, so it picks the right sense; costs requests and sends the lines).
     */
    hintSource: 'chrome' | 'ai';
    blurTranslation: boolean;
    fontSize: number;
    translationScale: number;
    bottomOffset: number;
    hideNativeSubtitles: boolean;
    /** Where translations come from when the platform has none; 'none' turns translation off altogether. */
    translationEngine: 'platform' | 'chrome' | 'ai' | 'none';
    /** The engine last in use, which turning translation back on after 'none' returns to. */
    lastTranslationEngine: Exclude<Settings['subtitles']['translationEngine'], 'none'>;
    highlight: WordStatusHighlight;
  };
  playback: {
    autoPause: boolean;
    pauseOnHover: boolean;
    rateStep: number;
  };
  sidebar: {
    open: boolean;
    width: number;
    showTranslations: boolean;
    autoScroll: boolean;
  };
  shortcuts: Record<ShortcutAction, string>;
  dictionary: {
    wiktionary: boolean;
    quickTranslate: boolean;
    speechRate: number;
  };
}

/**
 * Single keys, case-insensitive. Chosen to avoid the sites' own shortcuts
 * (YouTube/Netflix use f, t, c, m, k, j, l, space and the arrow keys). '' = unassigned.
 */
export const DEFAULT_SHORTCUTS: Record<ShortcutAction, string> = {
  prevLine: 'a',
  nextLine: 'd',
  repeatLine: 's',
  togglePlay: '',
  toggleAutoPause: 'q',
  toggleTranslation: 'x',
  toggleOriginal: 'z',
  toggleSidebar: 'w',
  slower: '[',
  faster: ']',
  explainLine: 'e',
  saveLine: 'g',
};

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  sites: { youtube: true, netflix: true, appletv: true },
  targetLanguage: 'auto',
  nativeLanguage: defaultNativeLanguage(),
  learnerLevel: 'B1',
  pageTheme: 'system',
  uiLanguage: 'auto',
  subtitles: {
    showOriginal: true,
    showTranslation: true,
    showRomanization: true,
    japaneseReading: 'hiragana',
    frequencyColors: false,
    definitionHints: false,
    hintLevels: {},
    hintSource: 'chrome',
    blurTranslation: false,
    fontSize: 26,
    translationScale: 0.8,
    bottomOffset: 9,
    hideNativeSubtitles: true,
    translationEngine: 'platform',
    lastTranslationEngine: 'platform',
    highlight: 'learning',
  },
  playback: {
    autoPause: false,
    pauseOnHover: true,
    rateStep: 0.1,
  },
  sidebar: {
    open: true,
    width: 380,
    showTranslations: true,
    autoScroll: true,
  },
  shortcuts: DEFAULT_SHORTCUTS,
  dictionary: {
    wiktionary: true,
    quickTranslate: true,
    speechRate: 0.9,
  },
};

const route = (r: Partial<TaskRoute>): TaskRoute => ({
  connectionId: null,
  model: '',
  temperature: null,
  maxOutputTokens: 1200,
  effort: 'low',
  ...r,
});

/**
 * Defaults follow a few principles:
 *  - AI is opt-in: nothing is sent until the user adds a provider.
 *  - Explanations are generated on demand (autoExplain off) to keep cost and data flow
 *    under the user's control.
 *  - Temperature is left to the provider (null) because current reasoning models reject
 *    non-default values; translation explicitly requests 0 when the model allows it.
 *  - Quick tasks use low reasoning effort for latency; chat gets more room.
 */
export const DEFAULT_AI_SETTINGS: AISettings = {
  enabled: true,
  connections: [],
  defaultConnectionId: null,
  fallbackConnectionId: null,
  routes: {
    word: route({ maxOutputTokens: 900 }),
    sentence: route({ maxOutputTokens: 1500 }),
    chat: route({ maxOutputTokens: 2000, effort: 'default' }),
    story: route({ maxOutputTokens: 1000 }),
    translate: route({ maxOutputTokens: 4000, temperature: 0, effort: 'minimal' }),
    hint: route({ maxOutputTokens: 800, temperature: 0, effort: 'minimal' }),
  },
  explanationLanguage: 'native',
  contextScope: 'surrounding',
  shareMediaTitle: true,
  story: { enabled: false, spoilers: 'avoid' },
  autoExplain: false,
  stream: true,
  timeoutSec: 60,
  maxRetries: 2,
  cacheEnabled: true,
  cacheTtlDays: 30,
  dailyRequestLimit: 300,
  prompts: {},
};

export const TASK_LABELS: Record<AITask, { name: string; description: string }> = {
  word: { name: 'Word look-up', description: 'Explains a clicked word or phrase in its sentence.' },
  sentence: { name: 'Sentence breakdown', description: 'Translates a line and explains its grammar.' },
  chat: { name: 'Follow-up chat', description: 'Answers your questions in the look-up card and the side panel.' },
  story: { name: 'In the show', description: 'Explains a name or term from what the episode says about it.' },
  translate: {
    name: 'Subtitle translation',
    description: 'Translates whole subtitle tracks when the site has none in your language. Long videos make many requests.',
  },
  hint: {
    name: 'Definition hints',
    description: 'Short meanings under difficult words, when hints come from the tutor. About one request per fifteen lines watched.',
  },
};

function defaultNativeLanguage(): string {
  try {
    return normalizeLang(globalThis.navigator?.language ?? 'en') || 'en';
  } catch {
    return 'en';
  }
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Deep-merge stored values over defaults so new settings fields get default values. */
export function mergeDefaults<T>(defaults: T, stored: unknown): T {
  if (!isPlainObject(defaults) || !isPlainObject(stored)) {
    return (stored === undefined || stored === null ? defaults : stored) as T;
  }
  const out: Record<string, unknown> = { ...defaults };
  for (const [k, v] of Object.entries(stored)) {
    const d = (defaults as Record<string, unknown>)[k];
    out[k] = isPlainObject(d) && isPlainObject(v) ? mergeDefaults(d, v) : v;
  }
  return out as T;
}

export const settingsItem = storage.defineItem<Settings>('local:settings', {
  fallback: DEFAULT_SETTINGS,
  version: 1,
});

export const aiSettingsItem = storage.defineItem<AISettings>('local:aiSettings', {
  fallback: DEFAULT_AI_SETTINGS,
  version: 1,
});

export async function getSettings(): Promise<Settings> {
  return mergeDefaults(DEFAULT_SETTINGS, await settingsItem.getValue());
}

export async function getAISettings(): Promise<AISettings> {
  return mergeDefaults(DEFAULT_AI_SETTINGS, await aiSettingsItem.getValue());
}

/** Writes run one at a time per page: two read-modify-writes in flight would each start from the old value and the later one would erase the earlier. */
let settingsWrites: Promise<unknown> = Promise.resolve();
let aiSettingsWrites: Promise<unknown> = Promise.resolve();

function serial<T>(queue: 'settings' | 'ai', run: () => Promise<T>): Promise<T> {
  const prev = queue === 'settings' ? settingsWrites : aiSettingsWrites;
  const next = prev.then(run, run);
  const tail = next.catch(() => undefined);
  if (queue === 'settings') settingsWrites = tail;
  else aiSettingsWrites = tail;
  return next;
}

/** Set the translation engine, remembering it (unless 'none') for {@link translationEngineToRestore}. */
export function setTranslationEngine(subtitles: Settings['subtitles'], engine: Settings['subtitles']['translationEngine']) {
  subtitles.translationEngine = engine;
  if (engine !== 'none') subtitles.lastTranslationEngine = engine;
}

/** The engine to turn translation back on with: the one in use, or after 'none' the one last in use. */
export function translationEngineToRestore(subtitles: Settings['subtitles']): Settings['subtitles']['lastTranslationEngine'] {
  return subtitles.translationEngine === 'none' ? subtitles.lastTranslationEngine : subtitles.translationEngine;
}

export function updateSettings(patch: (s: Settings) => Settings | void): Promise<Settings> {
  return serial('settings', async () => {
    const draft = structuredClone(await getSettings());
    const next = patch(draft) ?? draft;
    // Whoever changed the engine (the options page included), the one in use is the one to come back to.
    setTranslationEngine(next.subtitles, next.subtitles.translationEngine);
    await settingsItem.setValue(next);
    return next;
  });
}

export function updateAISettings(patch: (s: AISettings) => AISettings | void): Promise<AISettings> {
  return serial('ai', async () => {
    const draft = structuredClone(await getAISettings());
    const next = patch(draft) ?? draft;
    await aiSettingsItem.setValue(next);
    return next;
  });
}

export function watchSettings(cb: (s: Settings) => void): () => void {
  return settingsItem.watch((v) => cb(mergeDefaults(DEFAULT_SETTINGS, v)));
}

export function watchAISettings(cb: (s: AISettings) => void): () => void {
  return aiSettingsItem.watch((v) => cb(mergeDefaults(DEFAULT_AI_SETTINGS, v)));
}
