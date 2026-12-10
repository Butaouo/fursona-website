import { useContext, useLayoutEffect, useRef } from 'react';
import { characterText, characterVariants, type CopyPlacement, type EffectiveTheme } from '../config/characterCopy';
import type { Language } from '../config/site';
import { AnimationContext } from './AnimatedText';

export function ThemeCopy({ position, theme, language, className = '' }: { position: CopyPlacement; theme: EffectiveTheme; language: Language; className?: string }) {
  const enabled = useContext(AnimationContext);
  const text = characterText(position, theme, language);
  const ink = useRef<HTMLSpanElement>(null);
  const firstText = useRef(text);
  const previous = useRef({ theme, text });
  const active = useRef<Animation | null>(null);
  const deadline = useRef<number | undefined>(undefined);

  useLayoutEffect(() => {
    const node = ink.current;
    const last = previous.current;
    previous.current = { theme, text };
    if (!node || last.text === text) return;
    const themeChanged = last.theme !== theme;
    const opacity = active.current ? Number(getComputedStyle(node).opacity) : 1;
    active.current?.cancel();
    active.current = null;
    window.clearTimeout(deadline.current);

    // React owns the reserved layout and accessible value. This single visual
    // leaf swaps only after fading out, and can reverse without queuing exits.
    if ((!enabled && !themeChanged) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      node.textContent = text;
      return;
    }

    const fadeOutTime = themeChanged ? 300 : 250;
    const fadeInTime = themeChanged ? 400 : 250;
    const fadeIn = (start: number) => {
      const enter = node.animate([{ opacity: start }, { opacity: 1 }], { duration: fadeInTime, easing: 'cubic-bezier(.22,.68,.33,1)' });
      active.current = enter;
      void enter.finished.then(() => {
        if (active.current === enter) active.current = null;
      }, () => {});
    };
    if (node.textContent === text) {
      fadeIn(opacity);
      return;
    }

    const exit = node.animate([{ opacity }, { opacity: 0 }], { duration: fadeOutTime, easing: 'cubic-bezier(.4,.02,.41,1)', fill: 'forwards' });
    active.current = exit;
    // A compositor can defer its completion notification while no frames
    // are painted. Don't leave the old quote showing in the new palette.
    const swap = (animate: boolean) => {
      if (active.current !== exit) return;
      window.clearTimeout(deadline.current);
      node.textContent = text;
      exit.cancel();
      active.current = null;
      if (animate) fadeIn(0);
    };
    deadline.current = window.setTimeout(() => swap(false), fadeOutTime + 100);
    void exit.finished.then(() => swap(true), () => {});
  }, [enabled, text, theme]);

  useLayoutEffect(() => () => {
    window.clearTimeout(deadline.current);
    active.current?.cancel();
  }, []);

  return <span className={`theme-copy ${className}`} data-copy-position={position}>
    <span className="sr-only" data-copy-current>{text}</span>
    {characterVariants(position).map(value => <span key={value} className="theme-copy-reserve" aria-hidden="true">{value}</span>)}
    <span className="theme-copy-stage" aria-hidden="true"><span ref={ink} className="theme-copy-ink">{firstText.current}</span></span>
  </span>;
}
