/** UI catalogs use primary language codes, except for the two written forms of Chinese. */
export const UI_LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'zh-CN', label: '简体中文' },
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'ja', label: '日本語' },
  { value: 'es', label: 'Español' },
  { value: 'fr', label: 'Français' },
  { value: 'de', label: 'Deutsch' },
  { value: 'pt', label: 'Português (Brasil)' },
  { value: 'ko', label: '한국어' },
  { value: 'it', label: 'Italiano' },
  { value: 'id', label: 'Bahasa Indonesia' },
] as const;

export type UILocale = (typeof UI_LANGUAGE_OPTIONS)[number]['value'];

export function isSupportedLocale(code: string | null): code is UILocale {
  return UI_LANGUAGE_OPTIONS.some(({ value }) => value === code);
}
