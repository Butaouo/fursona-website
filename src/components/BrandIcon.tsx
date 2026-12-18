import { Icon, BrandIcon as QuickIcon } from './Icon';
import { siDiscord, siBilibili, siGithub, siSteam, siQq, siFacebook, siBluesky, siThreads, siTelegram, siApplemusic } from 'simple-icons';
import { asset, type SocialId } from '../config/site';
const brands = { discord: siDiscord, bilibili: siBilibili, github: siGithub, steam: siSteam, qq: siQq, facebook: siFacebook, bluesky: siBluesky, threads: siThreads, telegram: siTelegram, apple: siApplemusic };
export function BrandIcon({ name }: { name: SocialId | 'apple' }) {
  if (name === 'instagram' || name === 'x') return <QuickIcon name={name} />;
  if (name === 'bump') return <img className="bump-icon" src={asset('brand/bump.webp')} width="24" height="24" alt="" aria-hidden="true" />;
  if (name === 'kemori') return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="icon"><path d="M4 2h4.5v8.2L16.1 2H22l-8.7 9.4L22 22h-5.9l-6-7.5-1.6 1.7V22H4Z" /></svg>;
  if (name === 'email') return <Icon name="mail" />;
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="icon"><path d={brands[name].path} /></svg>;
}
