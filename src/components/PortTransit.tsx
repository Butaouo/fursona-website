import { memo, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AnimationContext } from './AnimatedText';

const portrait = matchMedia('(max-aspect-ratio: 1/1)');
const orientation = () => portrait.matches ? 'tall' : 'wide';
function subscribe(update: () => void) {
  portrait.addEventListener('change', update);
  return () => portrait.removeEventListener('change', update);
}

// Leave the first paint to the cover and the opening. Share a single
// rendering opportunity across the port and below-fold panels. Later
// navigation and orientation changes can load their assets immediately.
let firstPaint: Promise<void> | undefined;
export function afterCoverPaint() {
  if (!firstPaint) {
    const dayHome = document.documentElement.dataset.theme === 'light'
      && !location.hash.startsWith('#/') && location.hash !== '#connect';
    firstPaint = dayHome && !document.hidden
      ? new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      : Promise.resolve();
  }
  return firstPaint;
}

// Keep both vector files out of the initial script. Fetch only the matching
// layout, after React has committed the portrait and the opening screen.
const scenes = {
  tall: () => import('./port-tall.svg?raw'),
  wide: () => import('./port-wide.svg?raw'),
};
type Layout = keyof typeof scenes;
type Artwork = { __html: string };
const cache = new Map<Layout, Artwork>();

export const PortTransit = memo(function PortTransit() {
  const host = useRef<HTMLDivElement>(null);
  const moving = useContext(AnimationContext);
  const layout = useSyncExternalStore(subscribe, orientation);
  const [art, setArt] = useState(() => cache.get(layout));

  useEffect(() => {
    const cached = cache.get(layout);
    if (cached) {
      setArt(cached);
      return;
    }
    let current = true;
    // Only bundled, local SVGs are inserted. Ignore late results after a
    // rotation or route change. A missing chunk leaves a readable sky.
    afterCoverPaint().then(() => scenes[layout]()).then(({ default: svg }) => {
      const artwork = { __html: svg };
      cache.set(layout, artwork);
      if (current) setArt(artwork);
    }).catch(() => {
      if (current) setArt(undefined);
    });
    return () => { current = false; };
  }, [layout]);

  // WebKit can commit a pending CSS pause a frame late. Pin all vehicles
  // to their current positions before that frame, including the rail shadow.
  useLayoutEffect(() => {
    if (!host.current || moving) return;
    const animations = host.current.getAnimations({ subtree: true });
    for (const animation of animations) {
      const time = animation.currentTime;
      animation.pause();
      if (time !== null) animation.currentTime = time;
    }
    return () => {
      for (const animation of animations) {
        if (animation.playState === 'paused') animation.play();
      }
    };
  }, [art, moving]);

  return <div ref={host} className="port-transit" aria-hidden="true"
    style={art ? undefined : { background: 'linear-gradient(#16233a, #34334b 18%, #954347 32%, #ef6629 45%, #ffd684 55%, #152035 80%)' }}
    dangerouslySetInnerHTML={art} />;
});
