import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { asset, site, type Language } from '../config/site';
import { BrandIcon, Icon } from './Icon';
import { Artwork } from './Artwork';
import { AnimatedText } from './AnimatedText';
import { ThemeCopy } from './ThemeCopy';
import type { EffectiveTheme } from '../config/characterCopy';

const portraitSizes = '(max-width: 535px) calc(100vw - 36px), (max-width: 760px) 500px, (max-width: 1100px) 43vw, 520px';
const portrait = asset(site.images.hero);
const portraitSources = `${asset(site.images.heroSmall)} 640w, ${asset(site.images.heroMedium)} 768w, ${portrait} 1120w`;

export function Hero({ language, theme }: { language: Language; theme: EffectiveTheme }) {
  const { t } = useTranslation();
  const viewer = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);
  const [expanded, setExpanded] = useState(false);

  return <section className="hero page-width" id="home" aria-labelledby="hero-heading">
    <div className="hero-heading">
      <div className="eyebrow"><span className="sun-dot" />HAGOO LONGDAY</div>
      <h1 id="hero-heading" className={language === 'en' ? 'english-heading' : undefined}>
        <AnimatedText>{t('heroTitle')}</AnimatedText><span className="heading-star" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M12 2v20M2 12h20M5 5l14 14M5 19 19 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></span>
      </h1>
    </div>
    <figure className="hero-art art-frame">
      <div className="hero-portrait">
        <Artwork className="hero-image" src={portrait} srcSet={portraitSources} sizes={portraitSizes} width="1407" height="1760" alt={t('portraitAlt')} fetchPriority="high" decoding="async" />
        <button className="hero-artwork-trigger" type="button" aria-label={t('viewFull')} aria-haspopup="dialog" onClick={() => {
          setOpened(true);
          viewer.current?.showModal();
        }}>
          <span className="hero-artwork-expand" aria-hidden="true"><Icon name="expand" /></span>
        </button>
      </div>
      <figcaption className="art-caption">
        <span className="floating-note">{t('heroArtwork')}</span>
        <ThemeCopy position="artwork" theme={theme} language={language} />
        <span className="hero-artwork-socials">
          {(['instagram', 'x'] as const).map(id => {
            const social = site.socials.find(account => account.id === id)!;
            return <a key={id} href={social.href} target="_blank" rel="noopener noreferrer" aria-label={`${id === 'x' ? 'X' : 'Instagram'} (${t('external')})`}><BrandIcon name={id} /></a>;
          })}
        </span>
      </figcaption>
    </figure>
    <div className="hero-details">
      <p className="hero-tagline"><ThemeCopy position="home" theme={theme} language={language} /></p>
      <div className="identity-card">
        <img src={asset(site.images.avatar)} alt={t('avatarAlt')} width="44" height="44" />
        <div><span className="identity-label">{t('identity')}</span><div className="traits">{site.person.traits[language].map(trait => <span key={trait}>{trait}</span>)}</div></div>
      </div>
      <a className="scroll-hint" href="#connect"><span className="scroll-line" />{t('scroll')}<Icon name="down" /></a>
    </div>
    <dialog ref={viewer} className="hero-artwork-dialog" data-expanded={expanded} aria-label={t('portraitAlt')} onClose={() => setExpanded(false)} onClick={event => {
      if (event.target === event.currentTarget) viewer.current?.close();
    }}>
      <div className="hero-artwork-view">
        <div className="hero-artwork-tools">
          <button className="icon-button" type="button" aria-label={t('fullscreen')} aria-pressed={expanded} onClick={() => setExpanded(value => !value)}><Icon name="expand" /></button>
          <button className="icon-button" type="button" aria-label={t('close')} autoFocus onClick={() => viewer.current?.close()}><Icon name="close" /></button>
        </div>
        {opened && <Artwork src={portrait} alt={t('portraitAlt')} width="1407" height="1760" />}
      </div>
    </dialog>
  </section>;
}
