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
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', effectiveTheme === 'dark' ? '#1b1915' : '#f7f2e8');
  }, [effectiveTheme]);
  useEffect(() => {
    const root = document.documentElement;
    if (!('registerProperty' in CSS)) root.dataset.themeInterpolation = 'legacy';
    // The inline bootstrap supplies the first palette. Enable transitions
    // after its computed values are established, including on a cold load.
    const frame = requestAnimationFrame(() => {
      getComputedStyle(root).getPropertyValue('--bg');
      root.dataset.themeReady = '';
    });
    return () => cancelAnimationFrame(frame);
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
