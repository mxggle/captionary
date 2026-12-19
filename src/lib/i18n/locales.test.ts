import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { getMessages, resolveUILocale, UI_LANGUAGE_OPTIONS } from './index';
import { isSupportedLocale } from './locales';

const directories = resolve(process.cwd(), 'public/_locales');
const storeLocale = (code: string) => (code === 'pt' ? 'pt_BR' : code.replace('-', '_'));

describe('extension and store locales', () => {
  it('ships one Chrome catalog per interface language', () => {
    const codes = UI_LANGUAGE_OPTIONS.map(({ value }) => storeLocale(value));
    const packaged = readdirSync(directories, { withFileTypes: true })
      .filter((f) => f.isDirectory())
      .map((f) => f.name);
    expect(packaged.sort()).toEqual(codes.sort());
  });
  it.each(UI_LANGUAGE_OPTIONS)('checks the manifest and menu text for $value', ({ value }) => {
    const dir = storeLocale(value);
    const strings = JSON.parse(readFileSync(resolve(directories, dir, 'messages.json'), 'utf8'));
    expect(strings.extName.message).toBe('Captionary');
    expect(strings.extDescription.message.trim().length).toBeGreaterThan(0);
    expect(strings.extDescription.message.length).toBeLessThanOrEqual(132);
    expect(strings.actionTitle.message).toBe('Captionary');
    expect(strings.commandToggleSidepanel.message.trim().length).toBeGreaterThan(0);
    expect(resolveUILocale({ uiLanguage: value })).toBe(value);
    const m = getMessages(value);
    expect(m.background.contextExplainSelection.match(/%s/g)).toHaveLength(1);
    expect(m.content.panel.playFromAria('17:42')).toContain('17:42');
    expect(m.vocab.confirmDeleteEntry('Elephant')).toContain('Elephant');
    expect(m.runtime.ai.providerProblems(503)).toContain('503');
    expect(m.options.aiProviders.connectedResult(219, 11, undefined, 'example.org')).toContain('example.org');
    expect(m.options.aiProviders.hints.ollama).toContain('OLLAMA_ORIGINS="chrome-extension://*"');
    expect(m.options.aiProviders.hints['openai-compatible']).toContain('/v1/chat/completions');
  });
  it('honors a regional browser locale until a supported preference takes precedence', () => {
    vi.stubGlobal('navigator', { language: 'pt-BR' });
    try {
      expect(resolveUILocale({ uiLanguage: 'auto', nativeLanguage: 'nl' })).toBe('pt');
      expect(resolveUILocale({ uiLanguage: 'en', nativeLanguage: 'fr' })).toBe('en');
      expect(resolveUILocale({ uiLanguage: 'auto', nativeLanguage: 'fr-CA' })).toBe('fr');
      expect(isSupportedLocale('toString')).toBe(false);
      expect(isSupportedLocale(null)).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
