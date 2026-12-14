import type { Language } from './config/site';
import { Music } from './components/Music';
import { Socials } from './components/Socials';

export default function Connect({ language }: { language: Language }) {
  return <><Socials /><Music language={language} /></>;
}
