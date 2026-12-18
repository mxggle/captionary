import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useI18n } from '@/lib/i18n';
import { sameLang } from '@/lib/languages';
import { bg } from '@/lib/messaging';
import { updateSettings, type Settings } from '@/lib/settings';
import {
  IconBook,
  IconBookmark,
  IconCaptions,
  IconCheck,
  IconEye,
  IconGlyph,
  IconList,
  IconPause,
  IconSettings,
  IconTranslate,
} from '@/ui/icons';
import { keyName, type SessionController } from '../controller';
import { useSession, type AnchorRect } from '../store';
import {
  MenuBack,
  MenuGroup,
  MenuRadio,
  MenuRow,
  MenuSwitch,
  OriginalChoices,
  originalTracks,
  originalValue,
  TranslationChoices,
} from './menus';
import { measureClearance, playerOf } from './clearance';
import { hintLevelLabel } from '../hints';
import { HINT_SCALES, hintLevelFor, hintLevelName, hintScaleFor } from '@/lib/text/hints';
import { useMenuKeys } from './focus';
import { pickTranslation, sourceKey, trackLabel, translationChoices, translationValue } from './subtitles';
import { useContainWheel } from './wheel';

type Page = 'main' | 'original' | 'translation' | 'hints';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Above the button that opened it and the host's progress bar (`clearance`), or below the button when
 * it is in the top half; inside the player.
 */
function placeMenu(anchor: AnchorRect | null, bounds: DOMRect, width: number, alignRight: boolean, clearance: number): CSSProperties {
  const maxRight = Math.max(12, bounds.width - width - 12);
  if (!anchor) return { right: 12, bottom: Math.max(64, clearance + 12), maxHeight: bounds.height - 76 };
  const right = alignRight ? 12 : clamp(bounds.right - (anchor.left + anchor.width), 12, maxRight);
  if (anchor.top - bounds.top > bounds.height / 2) {
    const bottom = Math.max(bounds.bottom - anchor.top + 12, clearance + 12);
    return { right, bottom, maxHeight: Math.max(160, bounds.height - bottom - 12) };
  }
  const top = anchor.top + anchor.height - bounds.top + 8;
  return { right, top, maxHeight: Math.max(160, bounds.height - top - 12) };
}

/**
 * One row of the Netflix panel, in Netflix's own idiom: grey text, white with a check once chosen.
 * Choices (radio), options (checkbox) and links share it, so the whole panel reads as one list.
 */
function NetflixOption({
  label,
  keyHint,
  meta,
  checked,
  role = 'menuitemradio',
  onClick,
}: {
  label: string;
  /** The shortcut, right after the name. */
  keyHint?: string;
  meta?: string;
  checked?: boolean;
  role?: 'menuitemradio' | 'menuitemcheckbox' | 'menuitem';
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="cap-menu__opt"
      role={role}
      aria-checked={role === 'menuitem' ? undefined : !!checked}
      onClick={onClick}
    >
      <IconCheck />
      <span className="cap-menu__opt-label">
        {label}
        {keyHint && <span className="cap-menu__key"> ({keyHint})</span>}
      </span>
      {meta && <small>{meta}</small>}
    </button>
  );
}

/**
 * Captionary's settings for the video being watched, opened from the player button and shaped like
 * the host's own settings menu (`PlayerMenu`): rows with sub-pages on YouTube, inline sections with
 * checks on Apple TV+, two columns on Netflix.
 */
export function PlayerMenu({ controller, boundsRef }: { controller: SessionController; boundsRef: RefObject<HTMLElement | null> }) {
  const { m, locale } = useI18n();
  const s = useSession(
    useShallow((st) => ({
      menuOpen: st.menuOpen,
      menuAnchor: st.menuAnchor,
      theme: st.theme,
      settings: st.settings,
      site: st.site,
      localAIAllowed: st.localAIAllowed,
      tracks: st.tracks,
      originalTrackId: st.originalTrackId,
      translationSource: st.translationSource,
      aiStatus: st.aiStatus,
      lang: st.lang,
      vocab: st.vocab,
      off: st.off,
      drawerOpen: st.drawerOpen,
      fullscreen: st.fullscreen,
    })),
  );
  const [page, setPage] = useState<Page>('main');
  // Measured as the menu opens: Netflix hides its control bar once the pointer is over the menu, and
  // the menu should not drop onto where the bar was.
  const [clearance, setClearance] = useState(0);
  useLayoutEffect(() => {
    if (s.menuOpen) setClearance(measureClearance(playerOf(boundsRef.current), controller.adapter.controlBars));
  }, [s.menuOpen, s.menuAnchor]);
  const ref = useRef<HTMLDivElement>(null);
  const choices = useMemo(
    () => translationChoices(s),
    [s.tracks, s.originalTrackId, s.site, s.localAIAllowed, s.settings, s.aiStatus, locale],
  );
  const learning = useMemo(
    () => Object.values(s.vocab).filter((v) => v.status === 'learning' && (!s.lang || sameLang(v.lang, s.lang))).length,
    [s.vocab, s.lang],
  );

  useEffect(() => {
    if (!s.menuOpen) return setPage('main');
    // Close on a click anywhere else, except on the button that toggles the menu.
    const onDown = (e: PointerEvent) => {
      const path = e.composedPath();
      if (ref.current && path.includes(ref.current)) return;
      if (path.some((n) => n instanceof Element && (n.localName === 'captionary-button' || n.classList?.contains('cap-overlay__fab'))))
        return;
      controller.closeMenu();
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => window.removeEventListener('pointerdown', onDown, true);
  }, [s.menuOpen, controller]);
  useContainWheel(ref, s.menuOpen);
  const onMenuKey = useMenuKeys(ref, s.menuOpen, () => controller.closeMenu(), page);

  if (!s.menuOpen) return null;
  const bounds = boundsRef.current?.getBoundingClientRect();
  if (!bounds) return null;

  const skin = s.theme === 'netflix' ? 'netflix' : s.theme === 'appletv' ? 'appletv' : 'youtube';
  // Netflix's own panel is about as wide as the viewport is tall; its type is sized in vh too.
  const width =
    skin === 'netflix' ? Math.min(bounds.width - 24, Math.max(480, Math.round(window.innerHeight))) : skin === 'appletv' ? 250 : 360;
  const style = { ...placeMenu(s.menuAnchor, bounds, width, skin === 'youtube', clearance), width };
  const { settings } = s;
  const set = (fn: (st: Settings) => void) => void updateSettings(fn);
  const keys = settings.shortcuts;
  const open = (page: 'vocab' | 'options', hash?: string) => {
    controller.closeMenu();
    void bg({ type: 'open.page', page, hash }).catch(() => undefined);
  };

  // YouTube's settings rows each lead with an icon; Apple TV+'s menu has none.
  const icon = (Glyph: typeof IconGlyph) => (skin === 'youtube' ? <Glyph className="cap-menu__icon" /> : undefined);
  const pause = (
    <MenuSwitch
      icon={icon(IconPause)}
      label={m.content.playerMenu.pauseAfterEachLine}
      keyName={skin === 'appletv' ? undefined : keyName(keys.toggleAutoPause, m.common.space)}
      checked={settings.playback.autoPause}
      onChange={(v) => set((st) => void (st.playback.autoPause = v))}
    />
  );
  const blur = (
    <MenuSwitch
      icon={icon(IconEye)}
      label={m.content.playerMenu.blurTranslation}
      checked={settings.subtitles.blurTranslation}
      onChange={(v) => set((st) => void (st.subtitles.blurTranslation = v))}
    />
  );
  const list = (
    <MenuSwitch
      icon={icon(IconList)}
      label={m.content.playerMenu.subtitleList}
      keyName={skin === 'appletv' ? undefined : keyName(keys.toggleSidebar, m.common.space)}
      checked={controller.isListOpen()}
      onChange={() => {
        controller.toggleList();
        if (controller.listMode() === 'drawer') controller.closeMenu();
      }}
    />
  );
  // Definition hints: off, or the level words are judged against, on the scale of this video's language.
  const hintScale = hintScaleFor(s.lang || settings.targetLanguage);
  const hintsValue = settings.subtitles.definitionHints ? hintLevelLabel(settings, s.lang || settings.targetLanguage) : m.common.off;
  const setHints = (on: boolean, level?: string) => {
    if (on) controller.primeHints();
    set((st) => {
      st.subtitles.definitionHints = on;
      if (level) st.subtitles.hintLevels = { ...st.subtitles.hintLevels, [hintScale]: level };
    });
  };
  const hintsRow = (
    <MenuRow icon={icon(IconBook)} label={m.content.playerMenu.definitionHints} value={hintsValue} onClick={() => setPage('hints')} />
  );
  const links = (
    <>
      <MenuRow
        icon={icon(IconBookmark)}
        label={m.content.playerMenu.savedWords}
        value={m.content.playerMenu.learningCount(learning)}
        onClick={() => open('vocab')}
      />
      <MenuRow icon={icon(IconSettings)} label={m.content.playerMenu.allSettings} onClick={() => open('options', 'subtitles')} />
    </>
  );

  let body;
  if (page === 'hints') {
    const current = hintLevelFor(hintScale, settings.subtitles.hintLevels, settings.learnerLevel).id;
    body = (
      <>
        <MenuBack title={m.content.playerMenu.definitionHints} onBack={() => setPage('main')} />
        <MenuRadio label={m.common.off} checked={!settings.subtitles.definitionHints} onClick={() => setHints(false)} />
        {HINT_SCALES[hintScale].levels.map((l) => (
          <MenuRadio
            key={l.id}
            label={hintLevelName(hintScale, l)}
            checked={settings.subtitles.definitionHints && l.id === current}
            onClick={() => {
              setHints(true, l.id);
              setPage('main');
            }}
          />
        ))}
      </>
    );
  } else if (page === 'original') {
    body = (
      <>
        <MenuBack title={m.content.playerMenu.originalSubtitles} onBack={() => setPage('main')} />
        <OriginalChoices
          controller={controller}
          tracks={originalTracks(s.tracks)}
          originalTrackId={s.originalTrackId}
          shown={settings.subtitles.showOriginal}
          onDone={() => setPage('main')}
        />
      </>
    );
  } else if (page === 'translation') {
    body = (
      <>
        <MenuBack title={m.content.playerMenu.translation} onBack={() => setPage('main')} />
        <TranslationChoices
          controller={controller}
          choices={choices}
          current={s.translationSource}
          aiStatus={s.aiStatus}
          onDone={() => setPage('main')}
        />
      </>
    );
  } else if (skin === 'netflix') {
    const current = sourceKey(s.translationSource);
    body = (
      <>
        <div className="cap-menu__head">
          <IconGlyph className="cap-ico-lg" />
          <span className="cap-menu__label">Captionary</span>
          <NetflixOption
            role="menuitemcheckbox"
            label={s.off ? m.content.playerMenu.offForTitle : m.content.playerMenu.onForTitle}
            checked={!s.off}
            onClick={() => controller.setOff(!s.off)}
          />
        </div>
        <div className="cap-menu__cols">
          <div className="cap-menu__col" role="group" aria-label={m.content.playerMenu.originalSubtitles}>
            <div className="cap-menu__colhead" aria-hidden="true">
              {m.content.playerMenu.originalShort}
            </div>
            {originalTracks(s.tracks).length > 0 && (
              <NetflixOption
                label={m.common.off}
                checked={!settings.subtitles.showOriginal}
                onClick={() => settings.subtitles.showOriginal && void controller.chooseOriginal(null)}
              />
            )}
            {originalTracks(s.tracks).map((t) => {
              const checked = settings.subtitles.showOriginal && t.id === s.originalTrackId;
              return (
                <NetflixOption
                  key={t.id}
                  label={trackLabel(t)}
                  checked={checked}
                  onClick={() => !checked && void controller.chooseOriginal(t.id)}
                />
              );
            })}
          </div>
          <div className="cap-menu__col" role="group" aria-label={m.content.playerMenu.translation}>
            <div className="cap-menu__colhead" aria-hidden="true">
              {m.content.playerMenu.translationShort}
            </div>
            {choices.map((c, i) => (
              <Fragment key={c.key}>
                {!c.primary && choices[i - 1]?.primary && (
                  <div className="cap-menu__colsub" aria-hidden="true">
                    {m.content.playerMenu.otherLanguages}
                  </div>
                )}
                <NetflixOption
                  label={c.label}
                  meta={c.meta}
                  checked={c.key === current}
                  onClick={() => (c.key !== current || c.setup) && pickTranslation(controller, c, s.aiStatus)}
                />
              </Fragment>
            ))}
          </div>
        </div>
        <div className="cap-menu__cols cap-menu__cols--options" role="group" aria-label="Captionary">
          <NetflixOption
            role="menuitemcheckbox"
            label={m.content.playerMenu.pauseAfterEachLine}
            keyHint={keyName(keys.toggleAutoPause, m.common.space)}
            checked={settings.playback.autoPause}
            onClick={() => set((st) => void (st.playback.autoPause = !st.playback.autoPause))}
          />
          <NetflixOption
            role="menuitemcheckbox"
            label={m.content.playerMenu.subtitleList}
            keyHint={keyName(keys.toggleSidebar, m.common.space)}
            checked={controller.isListOpen()}
            onClick={() => {
              controller.toggleList();
              if (controller.listMode() === 'drawer') controller.closeMenu();
            }}
          />
          <NetflixOption
            role="menuitemcheckbox"
            label={m.content.playerMenu.blurTranslation}
            checked={settings.subtitles.blurTranslation}
            onClick={() => set((st) => void (st.subtitles.blurTranslation = !st.subtitles.blurTranslation))}
          />
          <NetflixOption
            role="menuitemcheckbox"
            label={m.content.playerMenu.definitionHints}
            meta={settings.subtitles.definitionHints ? hintsValue : undefined}
            checked={settings.subtitles.definitionHints}
            onClick={() => setHints(!settings.subtitles.definitionHints)}
          />
          <NetflixOption
            role="menuitem"
            label={m.content.playerMenu.savedWords}
            meta={`${m.content.playerMenu.learningCount(learning)} ›`}
            onClick={() => open('vocab')}
          />
        </div>
      </>
    );
  } else if (skin === 'appletv') {
    // Shaped like Apple's own player menus: grouped rows with checks (never switches), and a two-line row
    // with the current choice under its name that opens a sub-menu, like Apple's Language row.
    const check = (label: string, checked: boolean, toggle: () => void) => (
      <MenuRadio role="menuitemcheckbox" label={label} checked={checked} onClick={toggle} />
    );
    body = (
      <>
        <MenuGroup label="Captionary">
          {check(s.off ? m.content.playerMenu.offForTitle : m.content.playerMenu.onForTitle, !s.off, () => controller.setOff(!s.off))}
          <MenuRow
            label={m.content.playerMenu.originalSubtitles}
            value={originalValue(s.tracks, s.originalTrackId, settings.subtitles.showOriginal)}
            onClick={() => setPage('original')}
          />
          <MenuRow
            label={m.content.playerMenu.translation}
            value={translationValue(choices, s.translationSource)}
            onClick={() => setPage('translation')}
          />
          {hintsRow}
        </MenuGroup>
        <MenuGroup label={m.content.playerMenu.options} titled={false}>
          {check(m.content.playerMenu.pauseAfterEachLine, settings.playback.autoPause, () =>
            set((st) => void (st.playback.autoPause = !st.playback.autoPause)),
          )}
          {check(m.content.playerMenu.blurTranslation, settings.subtitles.blurTranslation, () =>
            set((st) => void (st.subtitles.blurTranslation = !st.subtitles.blurTranslation)),
          )}
          {check(m.content.playerMenu.subtitleList, controller.isListOpen(), () => {
            controller.toggleList();
            if (controller.listMode() === 'drawer') controller.closeMenu();
          })}
        </MenuGroup>
        <MenuGroup label={m.content.playerMenu.savedWords} titled={false}>
          {links}
        </MenuGroup>
      </>
    );
  } else {
    // Laid out like YouTube's own settings menu: one list of icon rows, no header or rules.
    body = (
      <>
        <MenuSwitch icon={icon(IconGlyph)} label="Captionary" checked={!s.off} onChange={(on) => controller.setOff(!on)} />
        <MenuRow
          icon={icon(IconCaptions)}
          label={m.content.playerMenu.originalSubtitles}
          value={originalValue(s.tracks, s.originalTrackId, settings.subtitles.showOriginal)}
          onClick={() => setPage('original')}
        />
        <MenuRow
          icon={icon(IconTranslate)}
          label={m.content.playerMenu.translation}
          value={translationValue(choices, s.translationSource)}
          onClick={() => setPage('translation')}
        />
        {hintsRow}
        {pause}
        {blur}
        {list}
        {links}
      </>
    );
  }

  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Captionary"
      className={`cap-menu cap-overlay__menu${skin === 'netflix' ? ' cap-menu--wide' : ''}`}
      style={style}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        // The host's own shortcuts (volume on the arrows, seeking) stay out of the menu.
        e.stopPropagation();
        onMenuKey(e);
      }}
    >
      {body}
    </div>
  );
}
