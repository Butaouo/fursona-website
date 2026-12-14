import { lazy, Suspense, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { site } from './config/site';
import { usePreferences } from './hooks/usePreferences';
import { Header } from './components/Header';
import { afterCoverPaint } from './components/PortTransit';
import { Hero } from './components/Hero';
import { Background } from './components/Background';
import { GlassFilters } from './components/Glass';
import { Icon } from './components/Icon';
import { AnimationContext } from './components/AnimatedText';
import { routePath, useRoute } from './router';
import { copy } from './content';
import { Opening, SceneMotion } from './components/SceneMotion';
import { usePageMetadata } from './hooks/usePageMetadata';
// The social grid, music panel and their icon set sit below the cover.
const Connect = lazy(() => afterCoverPaint().then(() => import('./Connect')));
const ContentPages = lazy(() => import('./pages/ContentPages'));
export default function App() {
  const { t } = useTranslation();
  const preferences = usePreferences();
  const route = useRoute();
  const path = routePath(route);
  usePageMetadata(route, preferences.language);

  // The two covers have different heights. Keep the social panel in place
  // when a system palette change arrives while the visitor is reading it.
  const connectOffset = useRef<number | null>(null);
  useLayoutEffect(() => {
    const panel = document.getElementById('connect');
    if (path || !panel) { connectOffset.current = null; return; }
    const remember = () => {
      if (scrollY === 0) { connectOffset.current = null; return; }
      const top = panel.getBoundingClientRect().top;
      connectOffset.current = top < innerHeight ? top : null;
    };
    const anchor = connectOffset.current;
    let frame = 0;
    if (anchor !== null && scrollY > 0) {
      const align = () => {
        const top = Math.round(scrollY + panel.getBoundingClientRect().top - anchor);
        window.scrollTo({ top, behavior: 'instant' });
      };
      align();
      // WebKit may reflow the visual viewport again after viewport-fit changes.
      frame = requestAnimationFrame(align);
    }
    remember();
    window.addEventListener('scroll', remember, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', remember);
    };
  }, [preferences.effectiveTheme, path]);

  useLayoutEffect(() => {
    if (preferences.effectiveTheme !== 'light' || (path && path !== 'archive')) return;
    const root = document.documentElement;
    const tint = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const original = viewport?.content;
    if (viewport) viewport.content = 'width=device-width, initial-scale=1, viewport-fit=cover';
    let frame = 0;
    function sync() {
      frame = 0;
      const box = document.querySelector('.edgeSky')?.getBoundingClientRect();
      const height = window.visualViewport?.height || innerHeight;
      root.toggleAttribute('data-sky-start', !!box && box.top >= -1);
      root.toggleAttribute('data-sky-visible', !!box && box.bottom > height - 34);
      const color = !box || box.bottom <= 0 ? '#f7f2e8' : box.bottom < 90 ? '#152035' : '#16233a';
      if (tint && tint.content !== color) tint.content = color;
    }
    function queue() { if (!frame) frame = requestAnimationFrame(sync); }
    sync();
    const observer = new ResizeObserver(queue);
    observer.observe(document.getElementById('main')!);
    window.addEventListener('scroll', queue, { passive: true });
    window.visualViewport?.addEventListener('resize', queue);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', queue);
      window.visualViewport?.removeEventListener('resize', queue);
      root.removeAttribute('data-sky-start');
      root.removeAttribute('data-sky-visible');
      if (viewport && original) viewport.content = original;
      if (tint) tint.content = '#f7f2e8';
    };
  }, [preferences.effectiveTheme, path]);
  return <AnimationContext value={preferences.motionEnabled}>
    <a className="skip-link" href="#main">{t('skip')}</a>
    <GlassFilters /><Background enabled={preferences.motionEnabled} route={path} /><Opening enabled={preferences.motionEnabled} route={route} />
    <Header preferences={preferences} />
    <main id="main" tabIndex={-1}><span className="page-rule page-rule-top" aria-hidden="true" /><div key={path === 'world' || path.startsWith('world/') ? 'world' : path} className="route-scene" data-enter={route && preferences.motionEnabled ? '' : undefined}><SceneMotion enabled={preferences.motionEnabled}>{preferences.motionEnabled && <div className="route-light" aria-hidden="true" />}
    {route ? <Suspense fallback={<p className="page-width content-loading" role="status">{copy('loading', preferences.language)}</p>}><ContentPages route={route} language={preferences.language} theme={preferences.effectiveTheme} /></Suspense> : <><Hero language={preferences.language} theme={preferences.effectiveTheme} />
      <div className="section-divider page-width" aria-hidden="true"><span />✳<span /></div>
      <section id="connect" className="connect-section page-width" aria-labelledby="connect-heading">
        <Suspense fallback={<div aria-hidden="true" style={{ minHeight: 600 }} />}>
          <Connect language={preferences.language} />
        </Suspense>
      </section>
      </>}
    </SceneMotion></div><span className="page-rule page-rule-bottom" aria-hidden="true" />
    </main>
    <footer className="page-width site-footer"><div><a className="footer-brand" href="#home">{site.name}<span>.</span></a><p>{t('footerLine')}</p></div><div className="footer-right"><a href="#home" className="back-top">{t('backTop')}<Icon name="up" /></a><p>© {new Date().getFullYear()} {site.englishName}</p><small>{t('rights')}</small></div></footer>
    <button className="motion-control glass-button" type="button" onClick={() => preferences.setPaused(v => !v)} aria-label={preferences.paused ? t('resumeMotion') : t('pauseMotion')} aria-pressed={preferences.paused} title={preferences.paused ? t('resumeMotion') : t('pauseMotion')}><Icon name={preferences.paused ? 'play' : 'pause'} /><span className="motion-tooltip">{preferences.paused ? t('resumeMotion') : t('pauseMotion')}</span></button>
  </AnimationContext>;
}
