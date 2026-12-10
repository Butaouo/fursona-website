import { expect, test } from '@playwright/test';
import { characterText } from '../src/config/characterCopy';
import { expectThemeColors } from './theme';

test('the whole portrait is in the mobile first view and opens at full size', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const image = page.locator('.hero-image');
  for (const [width, height] of [[375, 667], [390, 844], [393, 852], [430, 932]]) {
    await page.setViewportSize({ width, height });
    // A desktop-to-mobile resize can expose the new visual viewport before
    // the browser recomputes the old desktop type metrics. Assert on a
    // painted mobile layout, with the same strict first-view limits.
    await expect(async () => {
      const layout = await image.evaluate(node => {
        const rect = node.getBoundingClientRect();
        return {
          portrait: rect,
          viewport: window.visualViewport?.height ?? innerHeight,
          heading: document.querySelector('#hero-heading')!.getBoundingClientRect(),
          quote: document.querySelector('.hero-tagline')!.getBoundingClientRect(),
          scrollWidth: document.documentElement.scrollWidth,
        };
      });
      expect(layout.scrollWidth).toBeLessThanOrEqual(width);
      expect(layout.heading.bottom).toBeLessThan(layout.portrait.top);
      expect(layout.portrait.width).toBeGreaterThan(width * .87);
      expect(layout.portrait.bottom).toBeLessThanOrEqual(layout.viewport);
      expect(layout.portrait.bottom).toBeLessThan(layout.quote.top);
    }).toPass({ timeout: 3000 });
  }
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

test('palette, selector and copy retarget while the background remains paused', async ({ page }) => {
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
  await page.getByTestId('theme-dark').dispatchEvent('click');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  // CSS transitions can begin on the next compositor frame. Inspect the
  // transition itself rather than assume the test runner can sample a frame.
  await expect.poll(() => root.evaluate(node => node.getAnimations().some(animation =>
    animation.effect?.getTiming().duration === 700))).toBe(true);
  await page.getByTestId('theme-light').dispatchEvent('click');
  await page.getByTestId('theme-dark').dispatchEvent('click');
  await expect(quote).toHaveText(characterText('home', 'dark', 'zh-TW'));
  await expect(quote).toHaveCount(1);
  await expectThemeColors(page, 'dark');
  await expect(page.locator('.orb-one')).toHaveCSS('animation-name', 'none');
  await expect(page.getByTestId('opening')).toHaveCount(0);
  await page.getByTestId('theme-system').dispatchEvent('click');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expectThemeColors(page, 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expectThemeColors(page, 'light');
  await expect(quote).toHaveText(characterText('home', 'light', 'zh-TW'));
});
