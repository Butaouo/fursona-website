import { expect, test } from '@playwright/test';
import { characterText } from '../src/config/characterCopy';
import { expectThemeColors } from './theme';

for (const [width, height] of [[375, 667], [390, 844], [393, 852], [430, 932]]) {
  // This is the first view on each phone, not a page resizing an existing
  // mobile context (which can retain the device viewport on WebKit).
  test.describe(`portrait on a fresh ${width}×${height} viewport`, () => {
    test.use({ viewport: { width, height }, reducedMotion: 'reduce' });
    test('the full portrait and heading fit before scrolling', async ({ page }) => {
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

test('the original portrait opens at full size and restores focus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const trigger = page.getByRole('button', { name: '查看完整圖片' });
  await trigger.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('img').evaluate((node: HTMLImageElement) => node.decode());
  await page.getByRole('button', { name: '全螢幕檢視' }).click();
  await expect(dialog).toHaveAttribute('data-expanded', 'true');
  await page.getByRole('button', { name: '關閉', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  // Not all touch platforms focus a button on pointer activation.
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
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
  const quote = page.locator('.hero-tagline .theme-copy-ink');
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
