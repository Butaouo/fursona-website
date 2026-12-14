import { expect, test } from '@playwright/test';
import { characterText } from '../src/config/characterCopy';
import { expectThemeColors } from './theme';

for (const [width, height] of [[375, 667], [390, 844], [393, 852], [430, 932]]) {
  // This is the first view on each phone, not a page resizing an existing
  // mobile context (which can retain the device viewport on WebKit).
  test.describe(`portrait on a fresh ${width}×${height} viewport`, () => {
    test.use({ colorScheme: 'dark', viewport: { width, height }, reducedMotion: 'reduce' });
    test('the full night portrait and heading fit before scrolling', async ({ page }) => {
      await page.goto('./');
      const image = page.locator('.hero-image');
      await expect(image).toBeVisible();
      await image.evaluate((node: HTMLImageElement) => node.decode());
      await expect(async () => {
        const layout = await image.evaluate(node => {
          const rect = node.getBoundingClientRect();
          return {
            portrait: rect,
            viewport: window.visualViewport?.height ?? innerHeight,
            heading: document.querySelector('#hero-heading')!.getBoundingClientRect(),
            quote: document.querySelector('.hero-tagline')!.getBoundingClientRect(),
            layoutWidth: document.documentElement.clientWidth,
            scrollWidth: document.documentElement.scrollWidth,
          };
        });
        // A headed desktop reserves a native scrollbar; compare the image
        // against the drawable width without losing the no-overflow check.
        expect(layout.layoutWidth).toBeLessThanOrEqual(width);
        expect(layout.layoutWidth).toBeGreaterThanOrEqual(width - 20);
        expect(layout.scrollWidth).toBeLessThanOrEqual(layout.layoutWidth);
        expect(layout.heading.bottom).toBeLessThan(layout.portrait.top);
        expect(layout.portrait.width).toBeGreaterThan(layout.layoutWidth * .87);
        expect(layout.portrait.bottom).toBeLessThanOrEqual(layout.viewport);
        expect(layout.portrait.bottom).toBeLessThan(layout.quote.top);
      }).toPass({ timeout: 3000 });
    });
  });
}

test('day port fills the first screen and pauses both vehicle layers in place', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('longday:opening', 'seen'));
  await page.goto('./');
  const train = page.locator('.linewide:visible,.linetall:visible').first();
  const flyer = page.locator('.airwide0:visible,.airtall0:visible');
  await expect(train).toHaveCSS('animation-duration', '8s');
  await expect(flyer).toHaveCSS('animation-duration', '16s');
  await page.locator('.motion-control').click();
  for (const vehicle of [train, flyer]) await expect(vehicle).toHaveCSS('animation-play-state', 'paused');
  const pose = () => Promise.all([train, flyer].map(node => node.evaluate(el => getComputedStyle(el).transform)));
  const still = await pose();
  await page.waitForTimeout(150);
  expect(await pose()).toEqual(still);
  await page.locator('.motion-control').click();
  await expect.poll(pose).not.toEqual(still);
  const gap = await page.locator('#home').evaluate(node => node.getBoundingClientRect().bottom - innerHeight);
  expect(Math.abs(gap)).toBeLessThan(2);
});

test('home artwork is a plain image and never opens a viewer or suggests a diary', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  for (const theme of ['light', 'dark']) {
    await page.getByTestId(`theme-${theme}`).click();
    await page.locator('.hero-image').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('main a[href*="archive"], main a[href*="lyont-hero"], .hero-artwork-trigger, .hero-artwork-dialog')).toHaveCount(0);
    await expect(page.locator('a[href="#/archive"]')).toBeVisible();
  }
});

test('palette, selector and copy retarget while the background remains paused', async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('longday:opening', 'seen');
    localStorage.setItem('longday:theme', 'light');
    localStorage.setItem('longday:motion', 'paused');
  });
  await page.goto('./');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme-ready', '');
  await expect(root).toHaveAttribute('data-motion', 'still');
  const quote = page.locator('[data-copy-position="home"] .theme-copy-ink');
  await expect(quote).toHaveText(characterText('home', 'light', 'zh-TW'));
  const choose = async (theme: string) => {
    const button = page.getByTestId(`theme-${theme}`);
    if (testInfo.project.use.hasTouch) await button.tap();
    else await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
  };
  const selection = page.locator('.theme-selection');
  // Subscribe before the trusted input so a busy runner cannot miss the
  // animation between the click and the next Playwright round trip.
  const before = await selection.evaluate(node => {
    const slider = node as HTMLElement;
    const style = getComputedStyle(slider);
    const initial = { transform: style.transform, duration: style.transitionDuration };
    slider.addEventListener('transitionrun', event => {
      if (event.propertyName === 'transform') slider.dataset.transitionRan = 'true';
    });
    return initial;
  });
  expect(before.duration).toBe('0.7s');
  await choose('dark');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(selection).toHaveAttribute('data-transition-ran', 'true');
  await expect(selection).not.toHaveCSS('transform', before.transform);
  await choose('light');
  await choose('dark');
  await expect(quote).toHaveText(characterText('home', 'dark', 'zh-TW'));
  await expect(quote).toHaveCount(1);
  await expectThemeColors(page, 'dark');
  await expect(page.locator('.orb-one')).toHaveCSS('animation-name', 'none');
  await expect(page.getByTestId('opening')).toHaveCount(0);
  await choose('system');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expectThemeColors(page, 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expectThemeColors(page, 'light');
  await expect(quote).toHaveText(characterText('home', 'light', 'zh-TW'));
});
