import { useEffect, useLayoutEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { readPreference, resolveTheme, savePreference, type ThemeChoice } from '../lib';
import type { Language } from '../config/site';

export function usePreferences() {
  const { i18n } = useTranslation();
  const [theme, setTheme] = useState<ThemeChoice>(() => resolveTheme(readPreference('theme')));
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const effectiveTheme = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
  const [paused, setPaused] = useState(() => readPreference('motion') === 'paused');
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const language: Language = i18n.resolvedLanguage === 'en' ? 'en' : 'zh-TW';
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const update = () => setSystemDark(media.matches);
    media.addEventListener('change', update);
    update();
    return () => media.removeEventListener('change', update);
  }, []);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = effectiveTheme;
    const dark = effectiveTheme === 'dark';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1b1915' : '#f7f2e8');
    if (!root.hasAttribute('data-theme-ready')) return;
    // A paused compositor can leave CSS transitions holding an old
    // palette. If that happens, commit the selected theme explicitly,
    // without touching the ambient animations or resetting the scene.
    root.dataset.themeChanging = '';
    let release = 0;
    const settle = window.setTimeout(() => {
      delete root.dataset.themeChanging;
      const expected = dark ? 'rgb(27, 25, 21)' : 'rgb(247, 242, 232)';
      if (getComputedStyle(document.body).backgroundColor === expected) return;
      root.dataset.themeSettling = '';
      // Flush the subtree, not just the body: inheriting controls may
      // otherwise keep an older palette until they become visible.
      void document.body.offsetHeight;
      release = window.setTimeout(() => { delete root.dataset.themeSettling; }, 40);
    }, 800);
    return () => {
      window.clearTimeout(settle);
      window.clearTimeout(release);
      delete root.dataset.themeChanging;
      delete root.dataset.themeSettling;
    };
  }, [effectiveTheme]);
  useEffect(() => {
    const root = document.documentElement;
    if (!('registerProperty' in CSS)) root.dataset.themeInterpolation = 'legacy';
    // The inline bootstrap already installed the initial theme. Flush that
    // palette before enabling transitions, even when the browser defers
    // animation frames on a motion-paused or not-yet-painted page.
    getComputedStyle(root).getPropertyValue('--bg');
    root.dataset.themeReady = '';
  }, []);
  useEffect(() => { savePreference('theme', theme); }, [theme]);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    media.addEventListener('change', update);
    // Catch a preference change between the initial render and subscribing.
    update();
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    savePreference('language', language);
  }, [language]);
  useEffect(() => {
    document.documentElement.dataset.motion = paused || reduced ? 'still' : 'full';
    savePreference('motion', paused ? 'paused' : 'full');
  }, [paused, reduced]);
  const toggleLanguage = () => void i18n.changeLanguage(language === 'zh-TW' ? 'en' : 'zh-TW');
  return { theme, effectiveTheme, setTheme, language, toggleLanguage, paused, setPaused, motionEnabled: !paused && !reduced };
}
