// Resolve the locale before first paint on both the landing page and privacy policy.
(() => {
  'use strict';

  const locales = {
    en: 'en_US', 'zh-CN': 'zh_CN', 'zh-TW': 'zh_TW', ja: 'ja_JP',
    es: 'es_ES', fr: 'fr_FR', de: 'de_DE', 'pt-BR': 'pt_BR', ko: 'ko_KR', it: 'it_IT', id: 'id_ID',
  };
  const storageKey = 'captionary-site-lang';

  function normalize(raw) {
    const [language, ...tags] = String(raw || '').trim().toLowerCase().split(/[-_]/);
    if (language === 'zh') {
      if (tags.includes('hans')) return 'zh-CN';
      return tags.some((tag) => ['tw', 'hk', 'mo', 'hant'].includes(tag)) ? 'zh-TW' : 'zh-CN';
    }
    if (language === 'pt') return 'pt-BR';
    if (language === 'in') return 'id';
    return Object.hasOwn(locales, language) ? language : null;
  }

  let lang = normalize(new URLSearchParams(location.search).get('lang'));
  if (!lang) {
    try {
      lang = normalize(localStorage.getItem(storageKey));
    } catch (_) {}
  }
  const languages = navigator.languages?.length ? navigator.languages : [navigator.language];
  lang ||= languages.map(normalize).find(Boolean) || 'en';
  window.CaptionaryLanguage = { lang, locales, storageKey };
  document.documentElement.lang = lang;
  if (lang !== 'en') document.documentElement.classList.add('i18n-pending');
})();
