import { PortTransit } from './PortTransit';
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
  const image = <Artwork linkOnError={false} className="hero-image" src={portrait} srcSet={portraitSources} sizes={portraitSizes} width="1407" height="1760" alt={t('portraitAlt')} fetchPriority="high" decoding={theme === 'light' ? 'sync' : 'async'} />;
  const socials = <>
    {(['instagram', 'x'] as const).map(id => {
      const social = site.socials.find(account => account.id === id)!;
      return <a key={id} href={social.href} target="_blank" rel="noopener noreferrer" aria-label={`${id === 'x' ? 'X' : 'Instagram'} (${t('external')})`}><BrandIcon name={id} /></a>;
    })}
  </>;

  if (theme === 'light') return <section className="edgeSky" id="home" aria-labelledby="hero-heading">
    <PortTransit />
    <div className="cover">
      <h1 id="hero-heading" className="mast" aria-label="LongDay · 哈古久天">
        <span className="meta">H A G O O<b>✦</b>久天</span>
        <svg viewBox="0 0 1000 290" aria-hidden="true">
          <text x="495" y="202" textAnchor="middle" textLength="975" lengthAdjust="spacingAndGlyphs">LongDay</text>
        </svg>
      </h1>
      <div className="art-glow">{image}</div>
      <div className="side-name" aria-hidden="true"><span>久</span><i>✦</i><span>天</span><small>LYONT</small></div>
      <div className="aside-line">
        <i aria-hidden="true">✦</i>
        <ThemeCopy position="home" theme={theme} language={language} />
      </div>
    </div>
    <div className="home-links">
      <ThemeCopy position="artwork" theme={theme} language={language} className="art-note" />
      <div className="quick">{socials}<a href="#connect" aria-label={t('scroll')}><Icon name="down" /></a></div>
    </div>
  </section>;

  return <section className="hero page-width" id="home" aria-labelledby="hero-heading">
    <div className="hero-heading">
      <div className="eyebrow"><span className="sun-dot" />HAGOO LONGDAY</div>
      <h1 id="hero-heading" className={language === 'en' ? 'english-heading' : undefined}>
        <AnimatedText>{t('heroTitle')}</AnimatedText><span className="heading-star" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M12 2v20M2 12h20M5 5l14 14M5 19 19 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></span>
      </h1>
    </div>
    <figure className="hero-art art-frame">
      <div className="hero-portrait">{image}</div>
      <figcaption className="art-caption">
        <span className="floating-note">{t('heroArtwork')}</span>
        <ThemeCopy position="artwork" theme={theme} language={language} />
        <span className="hero-artwork-socials">{socials}</span>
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
  </section>;
}
