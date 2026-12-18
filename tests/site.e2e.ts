import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expectThemeColors } from './theme';
const pageFailures = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, baseURL }) => {
  const failures: string[] = [];
  pageFailures.set(page, failures);
  // Subscribe before navigation so startup errors and missing bundles are not missed.
  page.on('pageerror', error => failures.push(error.message));
  page.on('console', message => { if (message.type() === 'error') failures.push(message.text()); });
  page.on('response', response => {
    if (response.url().startsWith(baseURL!) && response.status() >= 400)
      failures.push(`${response.status()} ${response.url()}`);
  });
  await page.goto('./');
});
test.afterEach(async ({ page }) => { expect(pageFailures.get(page), 'runtime, console and local resource errors').toEqual([]); });
test('homepage and optimized assets load without clipping or JavaScript errors', async ({ page }, info) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/久天/);
  await page.locator('.hero-image').evaluate((img: HTMLImageElement) => img.decode());
  expect(await page.locator('.hero-image').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const fullImage = await page.locator('.hero-image').boundingBox();
  expect(fullImage!.x).toBeGreaterThanOrEqual(0);
  expect(fullImage!.x + fullImage!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(page.locator('.fursona-section,.character-notes')).toHaveCount(0);
  await page.screenshot({ path: `reports/${info.project.name}-home-clean.png`, fullPage: true });
  await page.getByRole('link', { name: '設定', exact: true }).click();
  await expect(page.locator('main h1')).toContainText('久天');
  await page.getByRole('tab', { name: '角色插畫', exact: true }).click();
  const illustration = page.locator('#panel-artwork img');
  await expect(illustration).toHaveAttribute('src', /lyont-illustration\.webp$/);
  await expect(illustration).toHaveJSProperty('complete', true);
  await expect.poll(() => illustration.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.screenshot({ path: `reports/${info.project.name}-light.png`, fullPage: true });
});
test('theme and language choices persist; system changes are observed', async ({ page }, info) => {
  await page.getByTestId('theme-dark').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Switch to English', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/LongDay/);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.screenshot({ path: `reports/${info.project.name}-dark-en.png`, fullPage: true });
  await page.getByTestId('theme-system').click();
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
test.describe('homepage omits the old introduction and actions', () => {
  test.use({ reducedMotion: 'reduce' });
  for (const language of ['zh-TW', 'en'] as const) {
    for (const [mode, scheme] of [['light', 'light'], ['dark', 'dark'], ['system', 'light'], ['system', 'dark']] as const) {
      test(`in ${language}, ${mode} setting with ${scheme} system palette`, async ({ page }, info) => {
        test.setTimeout(75000);
        const press = (button: ReturnType<Page['getByRole']>) => info.project.use.hasTouch ? button.tap() : button.click();
        const hero = page.locator('#home');
        const quote = hero.locator('[data-copy-position="home"]');
        if (language === 'en') await press(page.getByRole('button', { name: 'Switch to English', exact: true }));
        await expect(page.locator('html')).toHaveAttribute('lang', language);
        await page.emulateMedia({ colorScheme: scheme });
        await press(page.getByTestId(`theme-${mode}`));
        await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
        await expect(hero.locator('.hero-fullname,.hero-intro,.hero-actions')).toHaveCount(0);
        await expect(hero).not.toContainText(/Lyont HaGoo LongDay|我是哈古久天、叫我久天就行！|I’m HaGoo LongDay\. Just call me LongDay!/);
        await expect(hero.getByRole('link', { name: /來打個招呼|角色設定|Come say hello|Character reference/ })).toHaveCount(0);
        await expect(quote.locator('.theme-copy-ink')).toBeVisible();
        await expect(hero.locator('button, dialog, a[href*="archive"], [role="button"]')).toHaveCount(0);
        if (scheme === 'light') {
          await expect(hero.locator('.mast')).toBeVisible();
          await expect(hero.locator('.art-glow .hero-image')).toBeVisible();
          await expect(hero.locator('.home-links .quick a')).toHaveCount(3);
          await expect(hero.locator('.identity-card')).toHaveCount(0);
          return;
        }
        await expect(hero.locator('.hero-heading > .eyebrow + #hero-heading')).toHaveCount(1);
        await expect(quote.locator('.theme-copy-ink')).toBeVisible();
        await expect(hero.locator('.hero-details > .hero-tagline + .identity-card')).toBeVisible();
        await expect(hero.locator('.hero-heading + .hero-art .hero-image')).toBeVisible();
        const gap = await hero.evaluate(section => {
          const quote = section.querySelector('.hero-tagline')!.getBoundingClientRect();
          const card = section.querySelector('.identity-card')!.getBoundingClientRect();
          return card.top - quote.bottom;
        });
        expect(gap).toBeGreaterThanOrEqual(8);
        expect(gap).toBeLessThanOrEqual(24);
      });
    }
  }
});
test('all configured social destinations are exact and external links are safe', async ({ page }) => {
  const links = page.locator('.social-link'); await expect(links).toHaveCount(12);
  await expect(page.getByRole('link', { name: /^Kemori @longday/ })).toHaveAttribute('target', '_blank');
  const destinations = await page.locator('a.social-link').evaluateAll(nodes => nodes.map(n => n.getAttribute('href')).sort());
  expect(destinations).toEqual([
    'https://x.com/minigrapesJTHG',
    'https://www.instagram.com/hg_long_day',
    'https://bsky.app/profile/jthg.bsky.social',
    'https://www.threads.com/@hg_long_day',
    'https://b23.tv/i2oyJC2',
    'https://steamcommunity.com/profiles/76561199012366040',
    'https://bump.app/p/pDMCRg7QgkQSZ',
    'https://www.facebook.com/share/17jzGmXyGU/?mibextid=wwXIfr',
    'https://www.kemori.app/@longday',
    'mailto:Buta0318@outlook.com',
  ].sort());
  const externals = await page.locator('a[target="_blank"]').evaluateAll(nodes => nodes.every(n => n.getAttribute('rel')?.includes('noopener')));
  expect(externals).toBe(true);
  await expect(page.getByRole('button', { name: '複製 Discord Butaouo', exact: true })).toBeVisible();
});
test('QQ copy sends the exact account to clipboard', async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (s: string) => { document.body.dataset.copied = s; } } });
  });
  await page.getByRole('button', { name: '複製 QQ 3505606117', exact: true }).click();
  await expect(page.locator('body')).toHaveAttribute('data-copied', '3505606117');
  await expect(page.getByRole('status')).toContainText('QQ 已複製');
});
test('denied clipboard exposes a selectable fallback without losing the account', async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('denied'); } } });
    document.execCommand = () => false;
  });
  await page.getByRole('button', { name: '複製 QQ 3505606117', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('textbox', { name: '帳號', exact: true })).toHaveValue('3505606117');
  await page.getByRole('button', { name: '關閉', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
});
test('music does not autoplay; explicit click loads only the official player', async ({ page }) => {
  // Validate our integration without pretending to test Apple subscription playback.
  await page.route('https://embed.music.apple.com/**', route => route.fulfill({ contentType: 'text/html', body: '<p>Apple embed test fixture</p>' }));
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Younger', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '載入 Apple Music 播放器', exact: true }).click();
  await expect(page.getByTestId('apple-player')).toHaveAttribute('src', 'https://embed.music.apple.com/tw/album/younger/1814208594?i=1814208601');
  await expect(page.getByRole('link', { name: '在 Apple Music 聆聽', exact: true })).toHaveAttribute('href', 'https://music.apple.com/tw/album/younger/1814208594?i=1814208601');
});
test('gallery tabs, enlarged artwork and Escape work', async ({ page }) => {
  await page.goto('./#/about');
  await page.getByRole('tab', { name: '毛色設定', exact: true }).click();
  await expect(page.getByRole('tabpanel')).toHaveAttribute('id', 'panel-natural');
  await page.getByRole('button', { name: '查看完整圖片', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.getByRole('tab', { name: '毛色設定', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: '角色插畫', exact: true })).toHaveAttribute('aria-selected', 'true');
});
test('reduced motion and visitor animation control are respected', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'still');
  await expect(page.locator('.art-glow')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.linewide:visible,.linetall:visible').first()).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.orb-one')).toHaveCSS('animation-name', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('button', { name: '暫停動態效果', exact: true }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'still');
});
test('light and dark screens have no serious accessibility violations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'still');
  for (const theme of ['light', 'dark']) {
    await page.getByTestId(`theme-${theme}`).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    // A data attribute can update before the browser resolves inherited text styles.
    // Verify the remaining primary button, then audit the fully applied theme.
    await expect(page.getByRole('button', { name: '載入 Apple Music 播放器', exact: true })).toHaveCSS('color', theme === 'dark' ? 'rgb(39, 32, 20)' : 'rgb(255, 250, 240)');
    await expectThemeColors(page, theme);
    const result = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
    expect(result.violations).toEqual([]);
  }
});
test('compact phone and tablet layouts retain full artwork and reachable controls in both languages', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 768]) {
    await page.setViewportSize({ width, height: 960 });
    // Initialize each simulated device before navigation, as Playwright recommends.
    // A live mobile resize can change innerWidth before its device-width layout resets.
    await page.goto('./');
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width);
    for (const language of ['zh-TW', 'en']) {
      if (await page.locator('html').getAttribute('lang') !== language)
        await page.getByRole('button', { name: 'Switch to English', exact: true }).click();
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      const layout = await page.evaluate(() => ({ viewport: innerWidth, scroll: document.documentElement.scrollWidth }));
      expect(layout.scroll).toBeLessThanOrEqual(width);
      expect(layout.viewport).toBe(width);
      const artwork = await page.locator('.hero-image').boundingBox();
      expect(artwork!.x).toBeGreaterThanOrEqual(0);
      expect(artwork!.x + artwork!.width).toBeLessThanOrEqual(width);
    }
    if (width === 320) await page.screenshot({ path: `reports/${info.project.name}-320-en.png` });
    await page.getByRole('button', { name: '切換為繁體中文', exact: true }).click();
  }
});
